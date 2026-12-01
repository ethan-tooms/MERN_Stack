// Auth: register, login, and "who am I" for the logged-in user,
// plus email verification and password reset (6-digit codes sent by email).
// Routes: routes/auth.js (mounted at /api/auth).
// Every response that contains a user goes through toUser(), so all routes
// return the same user shape and never the password.

const { User } = require('../models');
const { createToken } = require('../middleware/auth');
const { toUser } = require('../utils/toUser');
const { isValidEmail, normalizePhone } = require('../utils/validate');
const { newCode, checkCode } = require('../utils/codes');
// Not destructured, so the tests can replace mailer.sendCodeEmail with a fake
const mailer = require('../utils/mailer');

// One message for every bad code (wrong, expired, too many tries, never sent),
// so a wrong guess doesn't reveal anything about the account.
const BAD_CODE = 'That code is wrong or has expired. You can ask for a new one.';


// POST /api/auth/register  { firstName, lastName, login, password, email, phone? }
// 201 { message, user } — no token: the user must verify their email first
//     (a 6-digit code is emailed; POST /api/auth/verify-email logs them in)
// 400 missing login/password, missing or bad email, bad phone · 409 login taken
exports.register = async (req, res) => {
    const { firstName, lastName, login, password, email } = req.body;
    if (typeof login !== 'string' || typeof password !== 'string' || !login || !password) {
        return res.status(400).json({ error: 'Login and password are required' });
    }
    // Check email (required: the verification code is sent there)
    if (typeof email !== 'string' || !isValidEmail(email)){
        return res.status(400).json({ error: 'Please enter a valid email. (e.g., janedoe@gmail.com)' });
    }

    // Check phone
    // Any 10-digit format is accepted; it's saved as (xxx) xxx-xxxx.
    // req.body.phone is replaced with the formatted value, and that's what gets saved below.
    if (req.body.phone !== undefined && req.body.phone !== '') {
        const phone = normalizePhone(req.body.phone);
        if (!phone) {
            return res.status(400).json({ error: 'Please enter a 10-digit phone number.' });
        }
        req.body.phone = phone;
    }
    
    // Check if login taken
    if(await User.findOne({ login: String(login) })){
        return res.status(409).json({ error: 'Login already exists'})
    }
    // The password is hashed
    // emailVerified: false + a code: login is refused until the code is entered.
    const { code, stored } = await newCode();
    const user = await User.create({
        firstName, lastName, login, password, email, phone:  req.body.phone, role: 'user',
        emailVerified: false, verifyCode: stored
    });

    // The account exists even if the email fails; the user can ask for a new code.
    try {
        await mailer.sendCodeEmail(user.email, code, 'verify');
    } catch (err) {
        console.error('[register] could not send the verification email:', err.message);
        return res.status(201).json({
            message: "Account created, but we couldn't send the verification email. Ask for a new code.",
            user: toUser(user)
        });
    }
    return res.status(201).json({ message: 'Account created. Check your email for a 6-digit code.',
                            user: toUser(user) });

}

// POST /api/auth/login  { login, password }
// 200 { message, token, user } · 400 missing fields · 401 wrong login or password
// 403 right password but the email isn't verified yet
exports.login = async (req, res) => {
    const {login, password} = req.body;
    if(!(login && password)) {
        return res.status(400).json({ error: 'login and password are required' });
    }
    const user = await User.findOne({ login: String(login) })
    // Same 401 message for an unknown login and a wrong password,
    // so nobody can find out which logins exist.
    if(!user){
        return res.status(401).json({ error: 'Invalid login or password'})
    }
    // checkPassword compares with the bcrypt hash (models/User.js)
    const correctPassword = await user.checkPassword(String(password));
    if(!correctPassword){
        return res.status(401).json({ error: 'Invalid login or password'})
    }
    // Checked after the password, so only the account's owner learns it's unverified.
    // 403, not 401: the web app logs the user out on any 401.
    if(!user.emailVerified){
        return res.status(403).json({ error: 'Please verify your email before logging in.' })
    }
    return res.status(200).json({ message: 'User logged in',
                                token: createToken(user), user: toUser(user) });
}

// GET /api/auth/me  (needs a token: requireAuth runs first in routes/auth.js)
// 200 { user } · 401 bad/expired token (from requireAuth) · 404 account deleted
// The apps call this on load to check the saved login is still valid.
exports.me = async (req, res) => {
  // req.user.id is set by requireAuth from the token's "sub"
  const user = await User.findById(req.user.id);
  if(!user){
      return res.status(404).json({ error: 'User not found.'})
  }
  return res.status(200).json({ user: toUser(user)});
}

// POST /api/auth/refresh  (needs a token: requireAuth runs first in routes/auth.js)
// 200 { token, user } — a new token with a full lifetime (JWT_EXPIRES_IN)
// 401 bad/expired token (from requireAuth) · 404 account deleted
// The phone app calls this on launch, when it comes back to the screen, and every so often
// while open, so a round longer than the token's lifetime doesn't sign the golfer out.
exports.refresh = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
      return res.status(404).json({ error: 'User not found.' });
  }
  return res.status(200).json({ token: createToken(user), user: toUser(user) });
}

// Checks a code typed by the user against user[field] ('verifyCode' or 'resetCode').
// A wrong guess is counted (and saved), so the code locks after too many tries.
// Returns true only for the right, unexpired code.
const codeMatches = async (user, field, code) => {
    const result = await checkCode(user[field], code);
    if (result === 'wrong') {
        user[field].attempts += 1;
        await user.save();
    }
    return result === 'ok';
}

// POST /api/auth/verify-email  { login, code }
// 200 { message, token, user } — verified and logged in
// 400 missing fields, bad code, or already verified
exports.verifyEmail = async (req, res) => {
    const { login, code } = req.body;
    if (typeof login !== 'string' || typeof code !== 'string' || !login || !code) {
        return res.status(400).json({ error: 'Login and code are required.' });
    }
    const user = await User.findOne({ login });
    // Unknown login: same answer as a bad code
    if (!user) {
        return res.status(400).json({ error: BAD_CODE });
    }
    if (user.emailVerified) {
        return res.status(400).json({ error: 'This email is already verified. You can log in.' });
    }
    if (!(await codeMatches(user, 'verifyCode', code))) {
        return res.status(400).json({ error: BAD_CODE });
    }
    user.emailVerified = true;
    user.verifyCode = undefined;   // a code works only once
    await user.save();
    return res.status(200).json({ message: 'Email verified.',
                                token: createToken(user), user: toUser(user) });
}

// POST /api/auth/resend-code  { login }
// 200 always the same message, whether or not the account exists or needs a code,
//     so this can't be used to find out which logins exist
// 400 missing login · 502 the email couldn't be sent
exports.resendCode = async (req, res) => {
    const { login } = req.body;
    if (typeof login !== 'string' || !login) {
        return res.status(400).json({ error: 'Login is required.' });
    }
    const user = await User.findOne({ login });
    if (user && !user.emailVerified) {
        // A new code replaces the old one (and resets the wrong-guess count)
        const { code, stored } = await newCode();
        user.verifyCode = stored;
        await user.save();
        try {
            await mailer.sendCodeEmail(user.email, code, 'verify');
        } catch (err) {
            console.error('[resend-code] could not send the email:', err.message);
            return res.status(502).json({ error: "We couldn't send the email. Please try again later." });
        }
    }
    return res.status(200).json({ message: 'If this account needs verifying, a new code has been sent.' });
}

// POST /api/auth/forgot-password  { login }
// Emails a 6-digit reset code to the account's email.
// 200 always the same message (see resend-code) · 400 missing login · 502 email failed
exports.forgotPassword = async (req, res) => {
    const { login } = req.body;
    if (typeof login !== 'string' || !login) {
        return res.status(400).json({ error: 'Login is required.' });
    }
    const user = await User.findOne({ login });
    // Accounts from before emails were required may have none: nothing to send to
    if (user && user.email) {
        const { code, stored } = await newCode();
        user.resetCode = stored;
        await user.save();
        try {
            await mailer.sendCodeEmail(user.email, code, 'reset');
        } catch (err) {
            console.error('[forgot-password] could not send the email:', err.message);
            return res.status(502).json({ error: "We couldn't send the email. Please try again later." });
        }
    }
    return res.status(200).json({ message: 'If this account exists, a reset code has been sent to its email.' });
}

// POST /api/auth/reset-password  { login, code, password }
// 200 { message } — the user then logs in with the new password
// 400 missing fields or bad code
exports.resetPassword = async (req, res) => {
    const { login, code, password } = req.body;
    if (typeof login !== 'string' || typeof code !== 'string' || typeof password !== 'string'
        || !login || !code || !password) {
        return res.status(400).json({ error: 'Login, code and new password are required.' });
    }
    const user = await User.findOne({ login });
    if (!user || !(await codeMatches(user, 'resetCode', code))) {
        return res.status(400).json({ error: BAD_CODE });
    }
    // save() runs the pre('save') hook, which hashes the new password
    // (findByIdAndUpdate would skip it and store plain text).
    user.password = password;
    user.resetCode = undefined;   // a code works only once
    // The code arrived by email, so the email is proven to be theirs
    user.emailVerified = true;
    user.verifyCode = undefined;
    await user.save();
    return res.status(200).json({ message: 'Password updated. You can log in now.' });
}
