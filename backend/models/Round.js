const mongoose = require('mongoose');

const roundSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'User ID is required'],
            index: true
        },
        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Course',
            required: [true, 'Course ID is required'],
            index: true
        },
        courseName: {
            type: String,
            required: [true, 'Course name is required'],
            trim: true
        },
        date: {
            type: Date,
            default: Date.now
        },
        status: {
            type: String,
            enum: ['not-started', 'in-progress', 'completed'],
            default: 'not-started'
        },
        totalStrokes: {
            type: Number
        },
        totalPar: {
            type: Number
        },
        score: [
            {
                holeNumber: Number,
                par: Number,
                swing: [
                    {
                        club: {type: String, trim: true},
                        swingType: {type: String, enum: ['stroke', 'putt'], default: 'stroke'},
                        video: {type: String, trim: true} // Store video as file path
                    } 
                ]
            }
        ]
        
    },
    {
        collection: 'rounds',
        versionKey: false
    }
);

module.exports = mongoose.model('Round', roundSchema);