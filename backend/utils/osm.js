// Talks to OpenStreetMap's Photon search (https://photon.komoot.io).
// Free, no key. Their rules: name the app in User-Agent and keep traffic light.

const PHOTON_URL = 'https://photon.komoot.io/api/';
const USER_AGENT = 'PinPointGolf/1.0 (+https://pinpointgolf.duckdns.org)';

// OpenStreetMap stores everything as one of three kinds of object:
//   node     = a single point (a course mapped as just a pin)
//   way      = a line or outline made of points (a course outline, or one hole's tee-to-green line)
//   relation = a group of objects (a big course made of several outlines)
// The id alone isn't unique (way 123 and relation 123 are different things),
// so a course is identified by type + id together.
const OSM_TYPES = { N: 'node', W: 'way', R: 'relation' };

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
        location: { type: 'Point', coordinates: feature.geometry.coordinates },   // already [lng, lat]
        holesStatus: 'not-loaded',   // Photon gives names and places, not holes
        holes: []
    };
};

// Golf courses whose name matches `q`.
// With a location: only within about 100 km (a box of ±0.9° around it).
// Returns [] if Photon is slow or down, so search still works on our own courses.
const searchPhoton = async (q, loc) => {
    const params = new URLSearchParams({ q, osm_tag: 'leisure:golf_course', limit: '10' });
    if (loc) {
        params.set('bbox', [loc.lng - 0.9, loc.lat - 0.9, loc.lng + 0.9, loc.lat + 0.9].join(','));
    }
    try {
        const res = await fetch(`${PHOTON_URL}?${params}`, {
            headers: { 'User-Agent': USER_AGENT },
            signal: AbortSignal.timeout(5000)   // give up after 5 seconds
        });
        if (!res.ok) return [];
        const data = await res.json();
        return data.features
            .filter((f) => f.properties.name && OSM_TYPES[f.properties.osm_type])   // skip unnamed courses
            .map(toCourse);
    } catch {
    return [];   // timeout or network error
    }
};

module.exports = { searchPhoton, toCourse };