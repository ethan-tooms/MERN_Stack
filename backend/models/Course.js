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
        location: {
            type: {
                type: String,
                default: 'Point',
                enum: ['Point']
            },
            coordinates: {
                type: [Number],
                required: true
            }
        },
        numberOfHoles: {
            type: Number
        },
        par: {
            type: Number
        },
        holes: [
            {number: Number, par: Number, yards: Number}
        ]
    },
    {
        collection: 'courses',
        versionKey: false
    }
);

courseSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Course', courseSchema);