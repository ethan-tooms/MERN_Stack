const mongoose = require('mongoose');
const { Round, Course } = require('../models');
const { fetchHoles } = require('../utils/osm');

// ---------------------------- Helpers ---------------------------------------

const isInt = Number.isInteger;

const roundNotFound = (res) => res.status(404).json({ error: 'Round not found.' });

async function findOwnedRound(req) {

    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {

        return null;

    }

    return Round.findOne({ _id: id, userId: req.user.id });

}

function parseHoleNumber(value) {

    return /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : null;

}

function recalcTotals(round) {

    const played = round.score.filter((h) => h.strokes != null);

    round.holesPlayed = played.length;
    round.totalStrokes = played.reduce((sum, h) => sum + h.strokes, 0);
    round.totalPutts = played.reduce((sum, h) => sum + (h.putts ?? 0), 0);
    round.totalPar = round.score.reduce((sum, h) => sum + (h.par ?? 0), 0);

}

function strokesPuttsError(strokes, putts) {

    if (!isInt(strokes) || strokes < 1 || strokes > 15) {

        return 'Strokes must be a whole number from 1 to 15.';

    }
    if (!isInt(putts) || putts < 0 || putts > strokes) {

        return 'Putts must be a whole number from 0 to the number of strokes.';

    }
    return null;

}

const NO_HOLE_SCORED = 'Score at least one hole before ending the round.';

// ---------------------------- Handlers --------------------------------------

// GET /api/rounds?status=completed
// 200 Round[] for the user, newest first, including score[] with
// strokes, putts, par and shots.
exports.listRounds = async (req, res) => {

    const filter = { userId: req.user.id };

    if (req.query.status !== undefined) {

        if (!Round.schema.path('status').enumValues.includes(req.query.status)) {

            return res.status(400).json({ error: 'That status filter is not valid.' });

        }

        filter.status = req.query.status;

    }

    const rounds = await Round.find(filter).sort({ startedAt: -1 });

    return res.status(200).json(rounds);

};

// POST /api/rounds  { courseId }
// 201 new Round: status 'in-progress', startedAt now, courseName + totalPar copied from the course, 
// score[] = one entry per course hole { holeNumber, par, strokes: null, putts: null, shots: [] }.
// 400 bad courseId, 404 'Course not found.'
// Also accept the web app's body (a finished round with score[]): save it as given + totals.
exports.startRound = async (req, res) => {

    const body = req.body ?? {};

    if (!mongoose.isObjectIdOrHexString(body.courseId)) {

        return res.status(400).json({ error: 'A valid course is required to start a round.' });

    }

    const course = await Course.findById(body.courseId);

    if (!course) {

        return res.status(404).json({ error: 'Course not found.' });

    }

    // userId always comes from the token, never from the body.
    const round = new Round({

        userId: req.user.id,
        courseId: course._id,
        courseName: course.courseName

    });

    if (Array.isArray(body.score) && body.score.length > 0) {

        // --- Web app: a whole round that is already played ---
        const date = body.date ? new Date(body.date) : new Date();

        if (Number.isNaN(date.getTime())) {

            return res.status(400).json({ error: 'The round date is not valid.' });

        }

        const seen = new Set();
        const score = [];

        for (const h of body.score) {

            if (!h || !isInt(h.holeNumber) || h.holeNumber < 1 || !isInt(h.par) || h.par < 1) {

                return res.status(400).json({ error: 'Each hole needs a hole number and a par.' });

            }

            if (seen.has(h.holeNumber)) {

                return res.status(400).json({ error: 'Each hole number can only appear once.' });

            }
            seen.add(h.holeNumber);

            const hasStrokes = h.strokes !== undefined && h.strokes !== null;

            if (hasStrokes) {

                const problem = strokesPuttsError(h.strokes, h.putts ?? 0);
                if (problem) return res.status(400).json({ error: problem });

            }
            score.push({

                holeNumber: h.holeNumber,
                par: h.par,
                strokes: hasStrokes ? h.strokes : null,
                putts: hasStrokes ? (h.putts ?? 0) : null,
                shots: []

            });
        }

        score.sort((a, b) => a.holeNumber - b.holeNumber);

        const completed = body.status !== 'in-progress';

        if (completed && !score.some((h) => h.strokes !== null)) {

            return res.status(400).json({ error: NO_HOLE_SCORED });

        }

        round.score = score;
        round.status = completed ? 'completed' : 'in-progress';
        round.date = date;
        round.startedAt = date;
        round.finishedAt = completed ? date : null;

    } else {

        // --- Phone: a fresh round, one empty entry per course hole ---
        let courseHoles = course.holes ?? [];

        // A course found by search but never opened: load its holes from OpenStreetMap
        // now and save them (same as GET /api/courses/:id). null = lookup failed, so the
        // course stays 'not-loaded' and is retried next time.
        if (course.holesStatus === 'not-loaded') {

            const loaded = await fetchHoles(course);

            if (loaded) {

                await Course.findByIdAndUpdate(course._id, { $set: loaded });
                courseHoles = loaded.holes;

            }

        }

        const holes = [...courseHoles].sort((a, b) => a.number - b.number);

        const now = new Date();
        round.status = 'in-progress';
        round.startedAt = now;
        round.date = now;

        // Holes with no par start at 4 and are flagged so the app can let the user fix it.
        // No holes at all (OpenStreetMap has none, or the lookup failed): 18 holes at par 4,
        // all flagged, so the round can still be played and saved.
        round.score = holes.length > 0
            ? holes.map((h) => ({
                holeNumber: h.number,
                par: h.par ?? 4,
                ...(h.par == null && { parEstimated: true }),
                strokes: null,
                putts: null,
                shots: []
            }))
            : Array.from({ length: 18 }, (_, i) => ({
                holeNumber: i + 1,
                par: 4,
                parEstimated: true,
                strokes: null,
                putts: null,
                shots: []
            }));
    }

    recalcTotals(round);
    await round.save();
    return res.status(201).json(round);

};

exports.getRound = async (req, res) => {
    const round = await findOwnedRound(req);
    if (!round) return roundNotFound(res);
    return res.status(200).json(round);
};

// PATCH /api/rounds/:id  { status: 'completed' }
// 200 Round with status 'completed', finishedAt now, totals recalculated.
// 400 'Score at least one hole before ending the round.' if no hole has strokes
exports.finishRound = async (req, res) => {
    const round = await findOwnedRound(req);
    if (!round) return roundNotFound(res);

    if (req.body?.status !== 'completed') {
        return res.status(400).json({ error: "Only { status: 'completed' } can be sent to end a round." });
    }
    if (!round.score.some((h) => h.strokes != null)) {
        return res.status(400).json({ error: NO_HOLE_SCORED });
    }

    // Ending a round twice is harmless: keep the original finish time.
    if (round.status !== 'completed') {
        round.status = 'completed';
        round.finishedAt = new Date();
    }
    recalcTotals(round);
    await round.save();
    return res.status(200).json(round);
};

// DELETE /api/rounds/:id
// 204 no body, 404 'Round not found.' (later: also delete its uploaded videos)
exports.deleteRound = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return roundNotFound(res);

    const deleted = await Round.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) return roundNotFound(res);
    return res.status(204).end();
};

// PUT /api/rounds/:id/holes/:holeNumber  { strokes, putts }
// 200 updated Round (totalStrokes, totalPutts, holesPlayed recalculated).
// 400 strokes not 1-15, putts not 0..strokes, or holeNumber not on the course.
exports.saveHole = async (req, res) => {
    const round = await findOwnedRound(req);
    if (!round) return roundNotFound(res);

    const holeNumber = parseHoleNumber(req.params.holeNumber);
    const hole = round.score.find((h) => h.holeNumber === holeNumber);
    if (!hole) {
        return res.status(400).json({ error: 'That hole is not on this course.' });
    }

    const { strokes, putts } = req.body ?? {};
    const problem = strokesPuttsError(strokes, putts);
    if (problem) return res.status(400).json({ error: problem });

    hole.strokes = strokes;
    hole.putts = putts;
    recalcTotals(round);
    await round.save();
    return res.status(200).json(round);
};

// POST /api/rounds/:id/holes/:holeNumber/shots  { club, result, location? }
// 201 { _id, shotNumber, club, result, location, videoUrl: null, loggedAt }
// shotNumber = shots already on the hole + 1. result is Pure | Fade | Draw | Fat | Thin.
// location { lat, lng, accuracy } is where the shot finished; it is optional.
exports.logShot = async (req, res) => {
    const round = await findOwnedRound(req);
    if (!round) return roundNotFound(res);

    const holeNumber = parseHoleNumber(req.params.holeNumber);
    const hole = round.score.find((h) => h.holeNumber === holeNumber);
    if (!hole) {
        return res.status(400).json({ error: 'That hole is not on this course.' });
    }

    const { club, result, location } = req.body ?? {};
    if (typeof club !== 'string' || !Round.CLUBS.includes(club)) {
        return res.status(400).json({ error: 'Pick a club for this shot.' });
    }
    if (!Round.SHOT_RESULTS.includes(result)) {
        return res.status(400).json({ error: `Pick how the shot went: ${Round.SHOT_RESULTS.join(', ')}.` });
    }

    let shotLocation = null;
    if (location !== undefined && location !== null) {
        const { lat, lng, accuracy } = location;
        const valid =
            Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
            Number.isFinite(lng) && lng >= -180 && lng <= 180 &&
            (accuracy === undefined || (Number.isFinite(accuracy) && accuracy >= 0));
        if (!valid) {
            return res.status(400).json({ error: 'The shot location is not valid.' });
        }
        shotLocation = { lat, lng, ...(accuracy !== undefined && { accuracy }) };
    }

    hole.shots.push({
        shotNumber: hole.shots.length + 1,
        club,
        result,
        location: shotLocation
    });
    await round.save();

    return res.status(201).json(hole.shots[hole.shots.length - 1]);

};