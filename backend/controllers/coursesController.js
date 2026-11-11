const mongoose = require('mongoose');
const { Course } = require('../models');

exports.list = async (req, res) => {
    let filter = {};   // empty = all courses

    if (req.query.search) {
    // escape special characters
    const safe = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter = {
        $or: [
            { courseName: { $regex: safe, $options: 'i' } },
            { address:    { $regex: safe, $options: 'i' } }
        ]
    };
    }

    const courses = await Course.find(filter).sort({ courseName: 1 }); // 1 -> A-Z
    return res.status(200).json(courses);
}

exports.listNearby = async (req, res) => {
    if(!req.query.lat || !req.query.lng){
        return res.status(400).json({
                    error: 'Your location is needed to find nearby courses.' +
                            ' Allow location access or browse all courses.'})
    }
    const latitude = Number(req.query.lat);
    const longitude = Number(req.query.lng);
    const maxDistance = Number(req.query.maxDistance) || 80000; // ~50 miles

    if(!Number.isFinite(latitude) || !Number.isFinite(longitude)){
        return res.status(400).json({
                        error: 'We couldn\'t read your location.' +
                                ' Please try again.'})
    }

    const courses = await Course.find({
        location: {
            $near: {
                $geometry: {type: 'Point', coordinates: [longitude, latitude]},
                $maxDistance: maxDistance
            }
        }
    })
    res.status(200).json(courses)
}

exports.getCourse = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error:'Course not found.'})
    }
    const course = await Course.findById(req.params.id);
    if(!course){
        return res.status(404).json({ error: 'Course not found.'})
    } 
    return res.status(200).json(course)
}

// #6 GET /api/courses/search?q=tusc&lat=28.6&lng=-81.2
// Search golf courses by name in OpenStreetMap through Photon (https://photon.komoot.io/api/),
// limited to osm_tag=leisure:golf_course, with a ~100 km bbox around lat/lng when sent.
// Upsert each result into Course by osm type + id, return up to 10 nearest with distanceMeters.
// 400 if q is shorter than 2 characters. Full steps: docs/API_REQUESTS.md "Searching by name".
// Stub: answers 501 until built.
exports.searchOsm = async (req, res) => {
    return res.status(501).json({ error: 'Not implemented yet.' });
}
