// Auth: register, login, and "who am I" for the logged-in user.
// Routes: routes/auth.js (mounted at /api/auth).
// Every response that contains a user goes through toUser(), so all routes
// return the same user shape and never the password.

const { User } = require('../models');
const { createToken } = require('../middleware/auth');
const { toUser } = require('../utils/toUser');
const { isValidEmail, normalizePhone } = require('../utils/validate');


// POST /api/auth/register  { firstName, lastName, login, password, email?, phone? }
// 201 { message, token, user } — the user is logged in straight away
// 400 missing login/password, bad email or bad phone · 409 login taken
exports.register = async (req, res) => {
    const { firstName, lastName, login, password, email } = req.body;
    if(!(login && password)) {
        return res.status(400).json({ error: 'Login and password are required' });
    }
    // String() so an object like { "$ne": null } can't be used as a query (NoSQL injection)
    if(await User.findOne({ login: String(login) })){
        return res.status(409).json({ error: 'Login already exists'})
    }
    // If email => check email
    if (req.body.email !== undefined && !isValidEmail(req.body.email)){
        return res.status(400).json({ error: 'Please enter a valid email. (e.g., janedoe@gmail.com)' });
    }

    // if phone => check phone
    // Any 10-digit format is accepted; it's saved as (xxx) xxx-xxxx.
    // req.body.phone is replaced with the formatted value, and that's what gets saved below.
    if (req.body.phone !== undefined && req.body.phone !== '') {
        const phone = normalizePhone(req.body.phone);
        if (!phone) {
            return res.status(400).json({ error: 'Please enter a 10-digit phone number.' });
        }
        req.body.phone = phone;
    }
    // role is always 'user': a role sent in the body is ignored.
    // The password is hashed by the pre('save') hook in models/User.js.
    const user = await User.create({
        firstName, lastName, login, password, email, phone:  req.body.phone, role: 'user'
    });
    return res.status(201).json({ message: 'User successfully registered',
                            token: createToken(user), user: toUser(user) });

}

// POST /api/auth/login  { login, password }
// 200 { message, token, user } · 400 missing fields · 401 wrong login or password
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
