// Courses: list, nearby, search and one course.
// Routes: routes/courses.js (mounted at /api/courses). All public: no token needed.

const mongoose = require('mongoose');
const { Course } = require('../models');
const { parseLocation, nearPipeline,  } = require('../utils/geo');
const { searchPhoton, fetchHoles } = require('../utils/osm');


// GET /api/courses
// 200 every course, A to Z ([] if there are none)
exports.list = async (req, res) => {
    const courses = await Course.find().sort({ courseName: 1 }); // 1 -> A-Z
    return res.status(200).json(courses);
}

// GET /api/courses/nearby?lat=&lng=&maxDistance=
// 200 up to 10 courses, closest first, each with distanceMeters
// 400 lat/lng missing or not numbers
// maxDistance is in meters (default ~50 miles).
exports.listNearby = async (req, res) => {
    // Missing or empty
    if(!req.query.lat || !req.query.lng){
        return res.status(400).json({
                    error: 'Your location is needed to find nearby courses.' +
                            ' Allow location access or browse all courses.'})
    }
    // Sent but not numbers (e.g. "abc")
    const loc = parseLocation(req.query);
    if (!loc) {
        return res.status(400).json({ error: 'We couldn\'t read your location.' +
                                                ' Please try again.' });
    }
    const maxDistance = Number(req.query.maxDistance) || 80000; // ~50 miles
    // Course.aggregate with a $geoNear stage (utils/geo.js): sorts by distance AND adds
    // distanceMeters to each course.
    const courses = await Course.aggregate(nearPipeline({ ...loc, maxDistance }));
    return res.status(200).json(courses);
}

// A course we added by hand (no osm id) counts as the same course as an OSM result
// when it has the same name (ignoring case) and is within this distance of it.
const SAME_COURSE_KM = 2;
const EARTH_RADIUS_KM = 6378.1;   // $centerSphere takes its radius in radians (km / earth radius)

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The hand-added copy of an OSM result, or null if there isn't one
const findHandAddedCopy = (c) => Course.findOne({
    'osm.id': { $exists: false },
    courseName: { $regex: `^${escapeRegex(c.courseName.trim())}$`, $options: 'i' },
    location: { $geoWithin: { $centerSphere: [c.location.coordinates, SAME_COURSE_KM / EARTH_RADIUS_KM] } }
});

// Saves courses found on OpenStreetMap. One per osm type + id:
// a course already saved is left as it is ($setOnInsert only writes when it's new).
// If we already added the same course by hand, it gets the osm id instead of a second
// copy being saved: it keeps its holes and yards, and later searches match it by osm id.
const cacheCourses = async (courses) => {
    if (courses.length === 0) return;
    const ops = [];
    const linked = new Set();   // hand-added courses already given an osm id in this batch
    for (const c of courses) {
        const osmFilter = { 'osm.type': c.osm.type, 'osm.id': c.osm.id };
        // Only when this osm id isn't saved yet: the unique index allows one course per osm id
        const copy = !(await Course.exists(osmFilter)) && await findHandAddedCopy(c);
        if (copy && !linked.has(String(copy._id))) {
            linked.add(String(copy._id));
            ops.push({ updateOne: { filter: { _id: copy._id }, update: { $set: { osm: c.osm } } } });
        } else {
            ops.push({ updateOne: { filter: osmFilter, update: { $setOnInsert: c }, upsert: true } });
        }
    }
    await Course.bulkWrite(ops);
};

// GET /api/courses/search?q=&lat=&lng=
// Matches part of the course name, ignoring case.
// With lat/lng: courses within ~100 km, closest first, with distanceMeters.
// Without (or invalid) lat/lng: A to Z.
// 400 q missing or shorter than 2 characters
exports.search = async (req, res) => {
    const q = req.query.q;

    if (!q || q.length < 2) {
        return res.status(400).json({ error: 'Type at least 2 letters to search.' });
    }
    // check special chars for regex safe
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = { courseName: { $regex: safe, $options: 'i' } };
    const loc = parseLocation(req.query);

   // The database search as a function
    const findCourses = () => loc
        ? Course.aggregate(nearPipeline({ ...loc, maxDistance: 100000, filter }))
        : Course.find(filter).sort({ courseName: 1 }).limit(10);

    // Find in db with findCourses
    let courses = await findCourses();

    // Not enough (10) in our db: ask OpenStreetMap, save what it finds, findCourses again
    if (courses.length < 10) {
        const found = await searchPhoton(q, loc);
        if (found.length > 0) {
            await cacheCourses(found);
            courses = await findCourses();
        }
    }
    return res.status(200).json(courses);
};

// GET /api/courses/:id
// 200 the course with its holes · 400 not a valid id · 404 no course with that id
exports.getCourse = async (req, res) => {
    // Checked first: an invalid id would make findById throw a CastError (500)
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error:'Course not found.'})
    }
    let course = await Course.findById(req.params.id);
    if(!course){
        return res.status(404).json({ error: 'Course not found.'})
    }
    // First visit to an OSM course: load its holes once and save them.
    // null (no OSM data or Overpass failed): return the course as it is, retried next visit.
    if (course.holesStatus === 'not-loaded') {
        const loaded = await fetchHoles(course);
        if (loaded) {
            course = await Course.findByIdAndUpdate(course._id, { $set: loaded },
                { returnDocument: 'after' });
        }
    }

    return res.status(200).json(course);
};