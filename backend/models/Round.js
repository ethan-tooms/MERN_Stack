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
        // TODO: Check that this field doesnt need to be copied through the schema formatting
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
            enum: ['in-progress', 'completed'],
            default: 'in-progress'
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
                strokes: Number,
                putts: Number
            }
        ]
        
    },
    {
        collection: 'rounds',
        versionKey: false
    }
);

module.exports = mongoose.model('Round', roundSchema);