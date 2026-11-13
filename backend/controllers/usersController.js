// Users: the logged-in user's own profile.
// Routes: routes/users.js (mounted at /api/users, every route needs a token).
// The user always comes from the token (req.user.id), never from the URL or body.

const { User } = require('../models');
const { toUser } = require('../utils/toUser');
const { isValidEmail, normalizePhone, isValidBag } = require('../utils/validate');

// PATCH /api/users/me  — send only the fields to change
// { firstName?, lastName?, email?, phone?, bag? }
// 200 { message, user } · 400 invalid field · 401 bad token · 404 account deleted
// All checks run BEFORE anything is saved, so a rejected request changes nothing.
exports.updateMe = async (req, res) => {
    // Only these fields can be changed here. Anything else in the body
    // (role, login, password...) is ignored. The password needs its own route,
    // because findByIdAndUpdate skips the hashing hook in models/User.js.
    const allowed = ['firstName', 'lastName', 'email', 'phone', 'bag'];
    const updates = {};

    const bag = req.body.bag;

    // Check valid club(s): 1–14 different clubs from CLUBS (utils/validate.js)
    if (req.body.bag !== undefined && !isValidBag(req.body.bag)) {
        return res.status(400).json({ error: 'Your bag needs 1 to 14 different' +
                                                ' clubs from the list.' });
    }

    // Check email
    if (req.body.email !== undefined && !isValidEmail(req.body.email)){
        return res.status(400).json({ error: 'Please enter a valid email. (e.g., janedoe@gmail.com)' });
    }

    // Check phone number
    // Any 10-digit format is accepted and saved as (xxx) xxx-xxxx; "" removes the phone.
    // req.body.phone is replaced so the loop below copies the formatted value.
    if (req.body.phone !== undefined && req.body.phone !== '') {
        const phone = normalizePhone(req.body.phone);
        if (!phone) {
            return res.status(400).json({ error: 'Please enter a 10-digit phone number.' });
        }
        req.body.phone = phone;
    }

    // Copy only the allowed fields that were sent
    for (const key of allowed) {
        if(req.body[key] !== undefined) {updates[key] = req.body[key]};
    }

    //returnDocument: 'after' -> returns body after update
    // runValidators: true -> apply the schema rules (trim, types) to updates too
    const user = await User.findByIdAndUpdate(req.user.id, updates,
        { returnDocument: 'after', runValidators: true });

    // The token is still valid but the account was deleted
    if (!user) return res.status(404).json({ error: 'User not found.' });

    return res.status(200).json({ message: 'Profile updated.',
                                user: toUser(user)});
}
