const express = require('express');
const router = express.Router();

const rounds = require('../controllers/roundsController');
const { requireAuth } = require('../middleware/auth');


router.use(requireAuth);

router.get('/', rounds.listRounds);
router.post('/', rounds.startRound);
router.get('/:id', rounds.getRound);
router.patch('/:id', rounds.finishRound);
router.delete('/:id', rounds.deleteRound);
router.put('/:id/holes/:holeNumber', rounds.saveHole);
router.post('/:id/holes/:holeNumber/shots', rounds.logShot);
router.delete('/:id/holes/:holeNumber/shots/:shotId', rounds.deleteShot);
router.post('/:id/holes/:holeNumber/shots/:shotId/video', rounds.uploadShotVideo);

module.exports = router