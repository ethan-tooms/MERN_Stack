// Location helpers for the courses routes (nearby and search).

// { lat, lng } if both are valid numbers, otherwise null
// query values always arrive as strings, so they're converted with Number().
// The empty check comes first because Number("") is 0, which would pass as valid.
const parseLocation = (query) => {
  if (!query.lat || !query.lng) return null;
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
};

// aggregate pipeline: closest first, distanceMeters rounded, at most `limit`
// Use with Course.aggregate(...). Each { } is one step, run top to bottom.
//   lat, lng     the user's location
//   maxDistance  meters
//   filter       optional extra conditions (e.g. a name search), like find()'s filter
//   limit        how many courses at most (default 10)
// Needs the 2dsphere index on location (models/Course.js), and $geoNear must be the first step.
const nearPipeline = ({ lat, lng, maxDistance, filter = {}, limit = 10 }) => [
  { $geoNear: {
      near: { type: 'Point', coordinates: [lng, lat] }, // GeoJSON order: longitude FIRST
      distanceField: 'distanceMeters',                   // the field added to each course
      maxDistance,
      query: filter,
      spherical: true                                    // real distance on the earth, in meters
  } },
  { $set: { distanceMeters: { $round: ['$distanceMeters', 0] } } }, // whole meters
  { $limit: limit }
];

module.exports = { parseLocation, nearPipeline };
