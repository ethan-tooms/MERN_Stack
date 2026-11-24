// Unit tests for the OpenStreetMap helpers (no database, no real network).
// Overpass is faked with a spy on fetch, like Photon in api.test.js.
import { describe, test, beforeEach, afterEach, expect, vi } from 'vitest';
import { fetchHoles } from '../utils/osm';
import { parseLocation, lineLengthMeters, METERS_PER_YARD } from '../utils/geo';

// --- Helpers --------------------------------------------------------------

// What Overpass sends back
const overpassAnswer = (elements) => ({
  ok: true,
  json: async () => ({ elements })
});

// One hole as Overpass describes it: a way from tee to green.
// The default line is ~366 m (~400 yd) straight north.
const hole = (ref, par, extraTags = {}, geometry = [
  { lat: 28.5700, lon: -81.3900 },
  { lat: 28.5733, lon: -81.3900 }
]) => ({
  type: 'way',
  tags: { golf: 'hole', ...(ref !== undefined && { ref: String(ref) }), ...(par !== undefined && { par: String(par) }), ...extraTags },
  geometry
});

// A full course: holes 1..n, all par 4
const fullCourse = (n) => Array.from({ length: n }, (_, i) => hole(i + 1, 4));

const wayCourse = {
  osm: { type: 'way', id: 123 },
  location: { type: 'Point', coordinates: [-81.39, 28.57] }
};
const nodeCourse = {
  osm: { type: 'node', id: 456 },
  location: { type: 'Point', coordinates: [-81.39, 28.57] }
};

let fetchSpy;
beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(overpassAnswer([]));
});
afterEach(() => {
  fetchSpy.mockRestore();
});

// The Overpass query text sent in the POST body
const sentQuery = () => new URLSearchParams(fetchSpy.mock.calls[0][1].body).get('data');

// --- fetchHoles: when it does nothing --------------------------------------

describe('fetchHoles: nothing to look up or lookup failed', () => {
  test('a course without OSM data returns null and never calls Overpass', async () => {
    expect(await fetchHoles({ location: wayCourse.location })).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('Overpass down (network error) returns null, so nothing gets saved', async () => {
    fetchSpy.mockRejectedValue(new Error('network down'));
    expect(await fetchHoles(wayCourse)).toBeNull();
  });

  test('Overpass error status returns null', async () => {
    fetchSpy.mockResolvedValue({ ok: false, json: async () => ({}) });
    expect(await fetchHoles(wayCourse)).toBeNull();
  });
});

// --- fetchHoles: the query --------------------------------------------------

describe('fetchHoles: the Overpass query', () => {
  test('way course: searches inside the course outline, POST with the app name', async () => {
    await fetchHoles(wayCourse);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toContain('overpass');
    expect(options.method).toBe('POST');
    expect(options.headers['User-Agent']).toContain('PinPointGolf');
    expect(sentQuery()).toContain('way(123)');
    expect(sentQuery()).toContain('map_to_area');
    expect(sentQuery()).toContain('way["golf"="hole"](area.course);');
    expect(sentQuery()).toContain('out geom;');
  });

  test('node course: searches around the point, in lat,lng order', async () => {
    await fetchHoles(nodeCourse);
    expect(sentQuery()).toContain('way["golf"="hole"](around:1000,28.57,-81.39);');
    expect(sentQuery()).not.toContain('map_to_area');
  });
});

// --- fetchHoles: status and totals ------------------------------------------

describe('fetchHoles: holesStatus and totals', () => {
  test('18 numbered holes with pars: complete, with numberOfHoles and total par', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer(fullCourse(18)));
    const r = await fetchHoles(wayCourse);
    expect(r.holesStatus).toBe('complete');
    expect(r.numberOfHoles).toBe(18);
    expect(r.par).toBe(72);
  });

  test('a 9-hole course is complete too', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer(fullCourse(9)));
    expect((await fetchHoles(wayCourse)).holesStatus).toBe('complete');
  });

  test('no holes in OSM: none (the lookup worked, there is just nothing)', async () => {
    const r = await fetchHoles(wayCourse);
    expect(r).toEqual({ holes: [], holesStatus: 'none', numberOfHoles: 0, par: null });
  });

  test('a gap in the numbers (1-8 and 10) is partial even with 9 holes', async () => {
    const holes = [...fullCourse(8), hole(10, 4)];
    fetchSpy.mockResolvedValue(overpassAnswer(holes));
    expect((await fetchHoles(wayCourse)).holesStatus).toBe('partial');
  });

  test('a hole without par: partial, and no total par', async () => {
    const holes = fullCourse(18);
    holes[6] = hole(7, undefined);
    fetchSpy.mockResolvedValue(overpassAnswer(holes));
    const r = await fetchHoles(wayCourse);
    expect(r.holesStatus).toBe('partial');
    expect(r.par).toBeNull();
    expect(r.holes[6].par).toBeNull();
  });
});

// --- fetchHoles: cleaning the holes -----------------------------------------

describe('fetchHoles: cleaning the holes', () => {
  test('holes come back sorted by number (10 after 2, not before)', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(10, 4), hole(2, 3), hole(1, 5)]));
    const r = await fetchHoles(wayCourse);
    expect(r.holes.map((h) => h.number)).toEqual([1, 2, 10]);
  });

  test('holes without a usable ref are dropped', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(1, 4), hole(undefined, 4), hole('abc', 4)]));
    const r = await fetchHoles(wayCourse);
    expect(r.holes.map((h) => h.number)).toEqual([1]);
  });

  test('a hole mapped twice is kept once', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(1, 4), hole(1, 4), hole(2, 3)]));
    const r = await fetchHoles(wayCourse);
    expect(r.numberOfHoles).toBe(2);
  });
});

// --- fetchHoles: yards ------------------------------------------------------

describe('fetchHoles: yards', () => {
  test('no dist tag: yards measured from the hole line (~400 yd)', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(1, 4)]));
    const { yards } = (await fetchHoles(wayCourse)).holes[0];
    expect(yards).toBeGreaterThan(390);
    expect(yards).toBeLessThan(410);
  });

  test('dist without a unit is meters (OSM default) and is converted to yards', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(1, 4, { dist: '365.76' })]));
    expect((await fetchHoles(wayCourse)).holes[0].yards).toBe(400);
  });

  test('dist written in yards is used as is', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(1, 4, { dist: '412 yd' })]));
    expect((await fetchHoles(wayCourse)).holes[0].yards).toBe(412);
  });

  test('no dist and no line: yards is null, not 0', async () => {
    fetchSpy.mockResolvedValue(overpassAnswer([hole(1, 4, {}, [])]));
    expect((await fetchHoles(wayCourse)).holes[0].yards).toBeNull();
  });
});

// --- utils/geo -------------------------------------------------------------

describe('utils/geo lineLengthMeters', () => {
  test('one segment: 0.0033° of latitude is about 367 m', () => {
    const m = lineLengthMeters([{ lat: 28.57, lon: -81.39 }, { lat: 28.5733, lon: -81.39 }]);
    expect(m).toBeGreaterThan(360);
    expect(m).toBeLessThan(375);
  });

  test('a dogleg adds up both segments', () => {
    const straight = lineLengthMeters([{ lat: 28.57, lon: -81.39 }, { lat: 28.572, lon: -81.39 }]);
    const dogleg = lineLengthMeters([
      { lat: 28.57, lon: -81.39 }, { lat: 28.572, lon: -81.39 }, { lat: 28.572, lon: -81.388 }
    ]);
    expect(dogleg).toBeGreaterThan(straight);
  });

  test('fewer than 2 points is 0', () => {
    expect(lineLengthMeters([])).toBe(0);
    expect(lineLengthMeters([{ lat: 1, lon: 1 }])).toBe(0);
  });

  test('METERS_PER_YARD is the exact conversion', () => {
    expect(METERS_PER_YARD).toBe(0.9144);
  });
});

describe('utils/geo parseLocation', () => {
  test('valid lat/lng (strings from the URL) become numbers', () => {
    expect(parseLocation({ lat: '28.6', lng: '-81.2' })).toEqual({ lat: 28.6, lng: -81.2 });
  });

  test('the edges are valid: poles and the date line', () => {
    expect(parseLocation({ lat: '90', lng: '180' })).toEqual({ lat: 90, lng: 180 });
    expect(parseLocation({ lat: '-90', lng: '-180' })).toEqual({ lat: -90, lng: -180 });
  });

  test('longitude past 90 is still valid (e.g. Hawaii)', () => {
    expect(parseLocation({ lat: '21.3', lng: '-157.8' })).toEqual({ lat: 21.3, lng: -157.8 });
  });

  test('out of range, not a number, or missing returns null', () => {
    expect(parseLocation({ lat: '91', lng: '0' })).toBeNull();
    expect(parseLocation({ lat: '0', lng: '181' })).toBeNull();
    expect(parseLocation({ lat: 'abc', lng: '0' })).toBeNull();
    expect(parseLocation({ lat: '', lng: '0' })).toBeNull();
    expect(parseLocation({})).toBeNull();
  });
});