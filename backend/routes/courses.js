// /api/courses routes. All public: course data isn't private, so no token needed.
// (Anything user-specific about courses, like favorites, would go under /api/users/me.)
const express = require('express');
const router = express.Router();

const courses = require('../controllers/coursesController');

router.get('/', courses.list);               // GET /api/courses
router.get('/nearby', courses.listNearby);   // GET /api/courses/nearby?lat=&lng=
router.get('/search', courses.search);       // GET /api/courses/search?q=&lat=&lng=

// Keep /:id LAST: Express matches top to bottom, so above /nearby or /search
// it would read "nearby" or "search" as a course id.
router.get('/:id', courses.getCourse);       // GET /api/courses/:id

module.exports = router
