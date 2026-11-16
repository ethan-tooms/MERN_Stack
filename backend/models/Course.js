const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
    {
        courseName: {
            type: String,
            required: [true, 'Course name is required'],
            trim: true
        },
        osm: {
            // node = point -> location, way = shape -> course outline, relation = group of shapes
            type: { type: String, enum: ['node', 'way', 'relation'] },
            id: { type: Number }
        },
        city: { type: String, trim: true },
        state: { type: String, trim: true },
        website: { type: String, trim: true },
        // checks if all/ partial/ no holes have par and yeards on osm
        holesStatus: {
            type: String,
            enum: ['not-loaded', 'complete', 'partial', 'none'],
            default: 'complete'
        },
        address: { type: String, trim: true, default: '' },
        location: {
            type: { type: String, default: 'Point', enum: ['Point']},
            coordinates: { type: [Number], required: true } // [longitude, latitude]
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
    },
    
);

// only the area around a point instead of scanning every course
courseSchema.index({ location: '2dsphere' });
courseSchema.index(
    { 'osm.type': 1, 'osm.id': 1 }, // one course per osm object (type + id)
    // Partial filter: only courses with an osm.id are indexed, so manually added
    // courses (no OSM data) don't collide as duplicate (null, null) entries.
    { unique: true, partialFilterExpression: { 'osm.id': { $exists: true } } }
);

module.exports = mongoose.model('Course', courseSchema);