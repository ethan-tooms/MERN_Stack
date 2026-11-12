// { lat, lng } if both are valid numbers, otherwise null
const parseLocation = (query) => {
  if (!query.lat || !query.lng) return null;
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
};

// aggregate pipeline: closest first, distanceMeters rounded, at most `limit`
const nearPipeline = ({ lat, lng, maxDistance, filter = {}, limit = 10 }) => [
  { $geoNear: {
      near: { type: 'Point', coordinates: [lng, lat] },
      distanceField: 'distanceMeters',
      maxDistance,
      query: filter,
      spherical: true
  } },
  { $set: { distanceMeters: { $round: ['$distanceMeters', 0] } } },
  { $limit: limit }
];

module.exports = { parseLocation, nearPipeline };
