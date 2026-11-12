const mongoose = require('mongoose');
const { Course } = require('../models');
const { parseLocation, nearPipeline,  } = require('../utils/geo');


exports.list = async (req, res) => {
    const courses = await Course.find().sort({ courseName: 1 }); // 1 -> A-Z
    return res.status(200).json(courses);
}

exports.listNearby = async (req, res) => {
    if(!req.query.lat || !req.query.lng){
        return res.status(400).json({
                    error: 'Your location is needed to find nearby courses.' +
                            ' Allow location access or browse all courses.'})
    }
    const loc = parseLocation(req.query);
    if (!loc) {
        return res.status(400).json({ error: 'We couldn\'t read your location.' + 
                                                ' Please try again.' });
    }
    const maxDistance = Number(req.query.maxDistance) || 80000; // ~50 miles
    const courses = await Course.aggregate(nearPipeline({ ...loc, maxDistance }));
    return res.status(200).json(courses);
}
exports.search = async (req, res) => {
    const q = req.query.q;

    if (!q || q.length < 2) {
        return res.status(400).json({ error: 'Type at least 2 letters to search.' });
    }

    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = { courseName: { $regex: safe, $options: 'i' } };
    const loc = parseLocation(req.query);
    const courses = loc
        ? await Course.aggregate(nearPipeline({ ...loc, maxDistance: 100000, filter }))
        : await Course.find(filter).sort({ courseName: 1 }).limit(10);
    return res.status(200).json(courses);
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