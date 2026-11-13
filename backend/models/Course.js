const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
    {
        courseName: {
            type: String,
            required: [true, 'Course name is required'],
            trim: true
        },

        osm: {
            type: { type: String, enum: ['node', 'way', 'relation'] },
            id: { type: Number }
        },
        city: { type: String, trim: true },
        state: { type: String, trim: true },
        website: { type: String, trim: true },
        holesStatus: {
            type: String,
            enum: ['not-loaded', 'complete', 'partial', 'none'],
            default: 'complete'
        },
        address: { type: String, trim: true, default: '' },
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
    },
    
);

courseSchema.index({ location: '2dsphere' });
courseSchema.index(
  { 'osm.type': 1, 'osm.id': 1 },
  { unique: true, partialFilterExpression: { 'osm.id': { $exists: true } } }
);

module.exports = mongoose.model('Course', courseSchema);