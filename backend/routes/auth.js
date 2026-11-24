// /api/auth routes. Register and login are public (no token exists yet);
// only /me needs one.
const express = require('express');
const router = express.Router();

const auth = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

router.post('/register', auth.register);   // POST /api/auth/register
router.post('/login', auth.login);         // POST /api/auth/login

// requireAuth checks the token first; auth.me only runs if it's valid
router.get('/me', requireAuth, auth.me);   // GET /api/auth/me

module.exports = router;
