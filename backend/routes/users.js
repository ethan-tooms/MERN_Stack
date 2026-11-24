// /api/users routes: the logged-in user's own account.
// "/me" means the user from the token; no user id ever goes in the URL.
const express = require('express');
const router = express.Router();

const users = require('../controllers/usersController');
const { requireAuth } = require('../middleware/auth');

// Every route below needs a valid token (401 otherwise)
router.use(requireAuth);

router.patch('/me', users.updateMe);   // PATCH /api/users/me

module.exports = router
