const express = require('express');
const router = express.Router();

const stats = require('../controllers/statsController');
const { requireAuth } = require('../middleware/auth');


router.use(requireAuth);


module.exports = router