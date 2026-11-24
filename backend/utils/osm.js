// OpenStreetMap lookups: Photon (course search) and Overpass (holes).

const { lineLengthMeters, METERS_PER_YARD } = require('./geo');

const PHOTON_URL = 'https://photon.komoot.io/api/';
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const USER_AGENT = 'PinPointGolf/1.0 (+https://pinpointgolf.duckdns.org)';

// OpenStreetMap stores everything as one of three kinds of object:
//   node     = a single point (a course mapped as just a pin)
//   way      = a line or outline made of points (a course outline)
//   relation = a group of objects (a big course made of several outlines)
// The id alone isn't unique (way 123 and relation 123 are different things),
// so a course is identified by type + id together.
const OSM_TYPES = { N: 'node', W: 'way', R: 'relation' };


// ============================ Photon: course search ============================

// One Photon result -> a course object for our database
const toCourse = (feature) => {
    const p = feature.properties;
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const cityLine = [p.state, p.postcode].filter(Boolean).join(' ');

    return {
        courseName: p.name,
        osm: { type: OSM_TYPES[p.osm_type], id: p.osm_id },
        address: [street, p.city, cityLine].filter(Boolean).join(', '),   // "street, city, ST zip"
        city: p.city,
        state: p.state,
        location: { type: 'Point', coordinates: feature.geometry.coordinates },   // [lng, lat]
        holesStatus: 'not-loaded',   // Photon gives names and places, not holes
        holes: []
    };
};

// Golf courses whose name matches `q`.
// With a location: only within about 100 km (a box of ±0.9° around it).
// Returns [] on any failure, so search still works on our own courses.
const searchPhoton = async (q, loc) => {
    const params = new URLSearchParams({ q, osm_tag: 'leisure:golf_course', limit: '10' });
    if (loc) {
        params.set('bbox', [loc.lng - 0.9, loc.lat - 0.9, loc.lng + 0.9, loc.lat + 0.9].join(','));
    }

    try {
        const res = await fetch(`${PHOTON_URL}?${params}`, {
            headers: { 'User-Agent': USER_AGENT },
            signal: AbortSignal.timeout(5000)
        });
        if (!res.ok) return [];

        const data = await res.json();
        return data.features
            .filter((f) => f.properties.name && OSM_TYPES[f.properties.osm_type])
            .map(toCourse);
    } catch {
        return [];
    }
};


// ============================== Overpass: holes ================================

// Holes of one course.
// way/relation: holes inside the course outline. node: just a pin, so holes within 1 km.
const buildHolesQuery = (course) => {
    const { type, id } = course.osm;
    let holes;

    if (type === 'node') {
        const [lng, lat] = course.location.coordinates;
        holes = `way["golf"="hole"](around:1000,${lat},${lng});`;   // Overpass takes lat,lng
    } else {
        holes = `${type}(${id}); map_to_area->.course; way["golf"="hole"](area.course);`;
    }

    return `[out:json][timeout:25]; ${holes} out geom;`;
};

// dist tag -> yards (OSM default is meters unless "yd" is written)
const parseDistYards = (dist) => {
    const value = parseFloat(dist);
    if (!Number.isFinite(value)) return null;
    return /yd|yard/i.test(dist) ? value : value / METERS_PER_YARD;
};

// One Overpass hole -> { number, par, yards }
// yards: dist tag if present, otherwise measured from the hole's line
const toHole = (el) => {
    const yards = parseDistYards(el.tags.dist)
        ?? lineLengthMeters(el.geometry ?? []) / METERS_PER_YARD;

    return {
        number: parseInt(el.tags.ref, 10),
        par: parseInt(el.tags.par, 10) || null,
        yards: yards ? Math.round(yards) : null
    };
};

// Holes for a course, ready to $set: { holes, holesStatus, numberOfHoles, par }.
// null = nothing to look up (no OSM data) or Overpass failed: save nothing,
// so the course stays 'not-loaded' and is retried on the next visit.
const fetchHoles = async (course) => {
    if (!course.osm?.type || !course.osm?.id) return null;

    let elements;
    try {
        const res = await fetch(OVERPASS_URL, {
            method: 'POST',
            headers: { 'User-Agent': USER_AGENT },
            body: new URLSearchParams({ data: buildHolesQuery(course) }),
            signal: AbortSignal.timeout(15000)
        });
        if (!res.ok) return null;
        elements = (await res.json()).elements ?? [];
    } catch {
        return null;
    }

    // A hole without a usable number can't go on a scorecard
    const holes = elements
        .map(toHole)
        .filter((h) => Number.isInteger(h.number) && h.number >= 1);

    // The same hole can be mapped twice (e.g. one line per tee box): keep one per number
    const unique = [...new Map(holes.map((h) => [h.number, h])).values()];
    unique.sort((a, b) => a.number - b.number);

    // complete: a full 9 or 18, numbered 1..n with no gaps, a par for each
    // partial:  some holes found, but missing ones, gaps, or no par
    // none:     OSM has no holes for this course
    const isFull = (unique.length === 9 || unique.length === 18)
        && unique.every((h, i) => h.number === i + 1 && h.par);

    const holesStatus = unique.length === 0 ? 'none'
        : isFull ? 'complete'
        : 'partial';

    // Course par only when every hole has one (a partial total would look right but be wrong)
    const par = unique.length > 0 && unique.every((h) => h.par)
        ? unique.reduce((sum, h) => sum + h.par, 0)
        : null;

    return { holes: unique, holesStatus, numberOfHoles: unique.length, par };
};

module.exports = { searchPhoton, toCourse, fetchHoles };