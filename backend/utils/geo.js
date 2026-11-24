// Location helpers for the courses routes (nearby and search).

const METERS_PER_YARD = 0.9144;
const EARTH_RADIUS_M = 6371000;

// { lat, lng } if both are valid numbers, otherwise null
const parseLocation = (query) => {
	if (!query.lat || !query.lng) return null;
	const lat = Number(query.lat);
	const lng = Number(query.lng);
	if (!(Number.isFinite(lat) && lat >= -90 && lat <= 90)) return null;
	if (!(Number.isFinite(lng) && lng >= -180 && lng <= 180)) return null;
	return { lat, lng };
};

// [{ geoNear(closest first) }, { set(distanceMeters -> rounded) }, { limit(n# of courses) }]
//   lat, lng     the user's location
//   maxDistance  meters
//   filter       optional extra conditions (e.g. a name search), like find()'s filter
//   limit        how many courses at most (default 10)
const nearPipeline = ({ lat, lng, maxDistance, filter = {}, limit = 10 }) => [
	{ $geoNear: {
		near: { type: 'Point', coordinates: [lng, lat] }, // GeoJSON order: lng FIRST
		distanceField: 'distanceMeters',
		maxDistance,
		query: filter,
		spherical: true
	} },
	{ $set: { distanceMeters: { $round: ['$distanceMeters', 0] } } }, // whole meters
	{ $limit: limit }
];

// Distance between two points on the earth, in meters (haversine formula)
const distanceMeters = (a, b) => {
    const toRad = (deg) => deg * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 +
              Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};

// Length of a hole's line (tee to green, following doglegs), in meters
const lineLengthMeters = (points) => {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
        total += distanceMeters(points[i - 1], points[i]);
    }
    return total;
};

module.exports = { parseLocation, nearPipeline, lineLengthMeters, METERS_PER_YARD };