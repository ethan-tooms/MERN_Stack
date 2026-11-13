// Courses: list, nearby, search and one course.
// Routes: routes/courses.js (mounted at /api/courses). All public: no token needed.
// For now these use the courses saved in MongoDB (seed/courses.js).
// Later: find courses in OpenStreetMap (see docs/API_REQUESTS.md on mobile-experimental).

const mongoose = require('mongoose');
const { Course } = require('../models');
const { parseLocation, nearPipeline,  } = require('../utils/geo');
const { searchPhoton } = require('../utils/osm');


// GET /api/courses
// 200 every course, A to Z ([] if there are none)
exports.list = async (req, res) => {
    const courses = await Course.find().sort({ courseName: 1 }); // 1 -> A-Z
    return res.status(200).json(courses);
}

// GET /api/courses/nearby?lat=&lng=&maxDistance=
// 200 up to 10 courses, closest first, each with distanceMeters
// 400 lat/lng missing or not numbers (messages are shown to the user by the apps)
// maxDistance is in meters; the web app sends it, mobile doesn't (default ~50 miles).
exports.listNearby = async (req, res) => {
    // Missing or empty: checked before Number(), because Number("") is 0 (a "valid" number)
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
    // aggregate + $geoNear (utils/geo.js) sorts by distance AND adds distanceMeters;
    // find() + $near can't add the distance.
    const courses = await Course.aggregate(nearPipeline({ ...loc, maxDistance }));
    return res.status(200).json(courses);
}

// Saves courses found on OpenStreetMap. One per osm type + id:
// a course already saved is left as it is ($setOnInsert only writes when it's new),
// so holes loaded later are never overwritten.
const cacheCourses = async (courses) => {
    if (courses.length === 0) return;
        await Course.bulkWrite(courses.map((c) => ({
        updateOne: {
            filter: { 'osm.type': c.osm.type, 'osm.id': c.osm.id },
            update: { $setOnInsert: c },
            upsert: true
        }
    })));
};

// GET /api/courses/search?q=&lat=&lng=
// Used by both apps. Matches part of the course name, ignoring case.
// With lat/lng: courses within ~100 km, closest first, with distanceMeters.
// Without (or invalid) lat/lng: A to Z. Always at most 10.
// 400 q missing or shorter than 2 characters
exports.search = async (req, res) => {
    const q = req.query.q;

    if (!q || q.length < 2) {
        return res.status(400).json({ error: 'Type at least 2 letters to search.' });
    }

    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = { courseName: { $regex: safe, $options: 'i' } };
    const loc = parseLocation(req.query);

   // The database search, as a function so it can run again after saving Photon's results
    const findCourses = () => loc
        ? Course.aggregate(nearPipeline({ ...loc, maxDistance: 100000, filter }))
        : Course.find(filter).sort({ courseName: 1 }).limit(10);

    let courses = await findCourses();

    // Not enough in our database: ask OpenStreetMap, save what it finds, search again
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
// Both errors say "Course not found." on purpose: for the user they mean the same thing.
// Must stay the LAST route in routes/courses.js, or it would catch /nearby and /search.
exports.getCourse = async (req, res) => {
    // Checked first: an invalid id would make findById throw a CastError (500)
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error:'Course not found.'})
    }
    const course = await Course.findById(req.params.id);
    if(!course){
        return res.status(404).json({ error: 'Course not found.'})
    }
    return res.status(200).json(course)
}
