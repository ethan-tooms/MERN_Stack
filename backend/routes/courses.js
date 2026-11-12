const express = require('express');
const router = express.Router();

const courses = require('../controllers/coursesController');

router.get('/', courses.list);
router.get('/nearby', courses.listNearby);
router.get('/search', courses.search);
router.get('/:id', courses.getCourse);

module.exports = router