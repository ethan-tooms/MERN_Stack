const express = require('express');
const router = express.Router();

const rounds = require('../controllers/roundsController');
const { requireAuth } = require('../middleware/auth');


router.use(requireAuth);


module.exports = router