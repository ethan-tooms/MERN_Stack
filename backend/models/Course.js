const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
    {
        courseName: {
            type: String,
            required: [true, 'Course name is required'],
            trim: true
        },
        address: {
            type: String,
            required: [true, 'Address is required'],
            trim: true  
        },
        holes: [
            {number: Number, par: Number}
        ]
    },
    {
        collection: 'courses',
        versionKey: false
    }
);

module.exports = mongoose.model('Course', courseSchema);