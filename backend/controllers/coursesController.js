const mongoose = require('mongoose');
const { Course } = require('../models');


exports.list = async (req, res) => {
    try{
        const courses = await Course.find().sort({courseName: 1}) // 1 -> A-Z
        return res.status(200).json(courses)
    }
    catch{
        return res.status(500).json({error: 'Server error'})
    }
}

exports.listNearby = async (req, res) => {
    try{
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
    catch{
        return res.status(500).json({error: 'Server error'})
    }
}

exports.getCourse = async (req, res) => {
    try{
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ error:'Course not found.'})
        }
        const course = await Course.findById(req.params.id);
        if(!course){
            return res.status(404).json({ error: 'Course not found.'})
        } 
        return res.status(200).json(course)
    }
    catch{
        return res.status(500).json({error: 'Server error'})
    }
}