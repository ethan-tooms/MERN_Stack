const express = require('express');
const router = express.Router();

const rounds = require('../controllers/roundsController');
const { requireAuth } = require('../middleware/auth');

// Every rounds route needs a logged-in user (req.user.id).
// Numbers match docs/API_REQUESTS.md.
router.use(requireAuth);

router.get('/', rounds.listRounds);                                      // #13
router.post('/', rounds.startRound);                                     // #8
router.get('/:id', rounds.getRound);                                     // #14
router.patch('/:id', rounds.finishRound);                                // #11
router.delete('/:id', rounds.deleteRound);                               // #12
router.put('/:id/holes/:holeNumber', rounds.saveHole);                   // #9
router.post('/:id/holes/:holeNumber/shots', rounds.logShot);             // #10
router.post('/:id/holes/:holeNumber/shots/:shotId/video', rounds.uploadShotVideo); // #15

module.exports = router;
