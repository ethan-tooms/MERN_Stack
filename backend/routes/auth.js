// /api/auth routes. Register and login are public (no token exists yet);
// only /me needs one.
const express = require('express');
const router = express.Router();

const auth = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

router.post('/register', auth.register);   // POST /api/auth/register
router.post('/login', auth.login);         // POST /api/auth/login

// Email verification and password reset: public too (the user can't log in yet)
router.post('/verify-email', auth.verifyEmail);       // POST /api/auth/verify-email
router.post('/resend-code', auth.resendCode);         // POST /api/auth/resend-code
router.post('/forgot-password', auth.forgotPassword); // POST /api/auth/forgot-password
router.post('/reset-password', auth.resetPassword);   // POST /api/auth/reset-password

// requireAuth checks the token first; auth.me only runs if it's valid
router.get('/me', requireAuth, auth.me);   // GET /api/auth/me

// Swap a still-valid token for a fresh one, so the apps stay signed in while in use
router.post('/refresh', requireAuth, auth.refresh);   // POST /api/auth/refresh

module.exports = router;
