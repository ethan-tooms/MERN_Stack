const { Round, Course } = require('../models');

// Handlers for /api/rounds. Each one is a stub that answers 501 until it is built.
// The full request / response for each is in docs/API_REQUESTS.md (numbers match).
// Rules for all of them:
//   - The user is req.user.id (from the token). Only ever read or change that user's rounds.
//   - A round that isn't theirs (or a bad id) is 404 { error: 'Round not found.' }.
//   - Errors are { error: 'Message for people' }. Thrown errors go to middleware/errorHandler.js.

const notBuilt = (res) => res.status(501).json({ error: 'Not implemented yet.' });

// #13 GET /api/rounds?status=completed
// 200 Round[] for the user, newest first (startedAt descending), including score[] with
// strokes, putts, par and shots (the phone calculates Stats from them).
exports.listRounds = async (req, res) => notBuilt(res);

// #8 POST /api/rounds  { courseId }
// 201 new Round: status 'in-progress', startedAt now, courseName + totalPar copied from the
// course, score[] = one entry per course hole { holeNumber, par, strokes: null, putts: null, shots: [] }.
// 400 bad courseId, 404 'Course not found.'
// Also accept the web app's body (a finished round with score[]): save it as given + totals.
exports.startRound = async (req, res) => notBuilt(res);

// #14 GET /api/rounds/:id
// 200 Round, 404 'Round not found.'
exports.getRound = async (req, res) => notBuilt(res);

// #11 PATCH /api/rounds/:id  { status: 'completed' }
// 200 Round with status 'completed', finishedAt now, totals recalculated.
// 400 'Score at least one hole before ending the round.' if no hole has strokes.
exports.finishRound = async (req, res) => notBuilt(res);

// #12 DELETE /api/rounds/:id
// 204 no body, 404 'Round not found.' (later: also delete its uploaded videos)
exports.deleteRound = async (req, res) => notBuilt(res);

// #9 PUT /api/rounds/:id/holes/:holeNumber  { strokes, putts }
// 200 updated Round (totalStrokes, totalPutts, holesPlayed recalculated).
// 400 strokes not 1-15, putts not 0..strokes, or holeNumber not on the course.
exports.saveHole = async (req, res) => notBuilt(res);

// #10 POST /api/rounds/:id/holes/:holeNumber/shots  { club, result, location? }
// 201 { _id, shotNumber, club, result, location, videoUrl: null, loggedAt }
// shotNumber = shots already on the hole + 1. result is Pure | Fade | Draw | Fat | Thin.
// location { lat, lng, accuracy } is where the shot finished; it is optional.
exports.logShot = async (req, res) => notBuilt(res);

// #15 POST /api/rounds/:id/holes/:holeNumber/shots/:shotId/video  (multipart, field 'video')
// Needs multer. Accept video/mp4 or video/quicktime up to 15 MB, store the file on disk or in
// cloud storage (never in MongoDB), save its URL on the shot.
// 200 { videoUrl }, 400 no file / wrong type, 404 round or shot not found, 413 too large.
exports.uploadShotVideo = async (req, res) => notBuilt(res);

// Keep the models in scope for whoever builds the handlers above.
void Round;
void Course;
