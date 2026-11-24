const mongoose = require('mongoose');

const SHOT_RESULTS = ['Pure', 'Fade', 'Draw', 'Fat', 'Thin'];

const CLUBS = [
    'Driver', '3W', '5W', '7W', '3H', '4H', '5H',
    '3i', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW'
];

const shotSchema = new mongoose.Schema(
    {
        shotNumber: {
            type: Number,
            required: true
        },
        club: {
            type: String,
            required: true,
            trim: true,
            enum: CLUBS
        },
        result: {
            type: String,
            required: true,
            enum: SHOT_RESULTS
        },
        // Where the shot finished (the golfer logs it at the ball). Optional: GPS may be off.
        location: {
            type: new mongoose.Schema(
                {
                    lat: {
                        type: Number,
                        required: true,
                        min: -90,
                        max: 90
                    },
                    lng: {
                        type: Number,
                        required: true,
                        min: -180,
                        max: 180
                    },
                    accuracy: { type: Number, min: 0 } // meters
                },
                { _id: false }
            ),
            default: null
        },
        videoUrl: { type: String, trim: true, default: null }, // URL only, never the file itself
        videoBytes: { type: Number, default: null }, // file size, for each user's storage limit
        loggedAt: { type: Date, default: Date.now }
    }
);

const holeScoreSchema = new mongoose.Schema(
    {
        holeNumber: {
            type: Number,
            required: true
        },
        par: {
            type: Number,
            required: true
        },
        parEstimated: {
            type: Boolean
        }, // true when OpenStreetMap had no par (starts at 4)
        strokes: {
            type: Number,
            default: null
        },
        putts: {
            type: Number,
            default: null
        },
        shots: {
            type: [shotSchema],
            default: []
        }
    },
    { _id: false }
);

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
        startedAt: {
            type: Date,
            default: Date.now
        },
        finishedAt: {
            type: Date,
            default: null
        },
        totalStrokes: {
            type: Number,
            default: 0
        },
        totalPutts: {
            type: Number,
            default: 0
        },
        totalPar: {
            type: Number,
            default: 0
        },
        holesPlayed: {
            type: Number,
            default: 0
        },
        score: {
            type: [holeScoreSchema],
            default: []
        }


    },
    {
        collection: 'rounds',
        versionKey: false
    }
);


roundSchema.index({ userId: 1, startedAt: -1});

const Round = mongoose.model('Round', roundSchema);

Round.SHOT_RESULTS = SHOT_RESULTS;
Round.CLUBS = CLUBS;

module.exports = Round;