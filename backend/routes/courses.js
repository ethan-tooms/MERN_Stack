const express = require('express');
const router = express.Router();

const courses = require('../controllers/coursesController');

router.get('/', courses.list);
router.get('/nearby', courses.listNearby);
router.get('/search', courses.searchOsm); // #6, must stay above '/:id'
router.get('/:id', courses.getCourse);

module.exports = router