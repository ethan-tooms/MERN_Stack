const express = require('express');
const router = express.Router();

const users = require('../controllers/usersController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.patch('/me', users.updateMe);

module.exports = router