const express = require('express');
const router = express.Router();

const courses = require('../controllers/coursesController');
const { requireAuth } = require('../middleware/auth');


router.use(requireAuth);


module.exports = router