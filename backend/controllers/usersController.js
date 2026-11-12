const { User } = require('../models');
const { toUser } = require('../utils/toUser');
const { isValidEmail, normalizePhone, isValidBag } = require('../utils/validate');

exports.updateMe = async (req, res) => {
    const allowed = ['firstName', 'lastName', 'email', 'phone', 'bag'];
    const updates = {};

    const bag = req.body.bag;
    
    // Check valid club(s)
    if (req.body.bag !== undefined && !isValidBag(req.body.bag)) {
        return res.status(400).json({ error: 'Your bag needs 1 to 14 different' +
                                                ' clubs from the list.' });
    }

    // Check email
    if (req.body.email !== undefined && !isValidEmail(req.body.email)){
        return res.status(400).json({ error: 'Please enter a valid email. (e.g., janedoe@gmail.com)' });
    }

    // Check phone number
    if (req.body.phone !== undefined && req.body.phone !== '') {
        const phone = normalizePhone(req.body.phone);
        if (!phone) {
            return res.status(400).json({ error: 'Please enter a 10-digit phone number.' });
        }
        req.body.phone = phone;
    }

    for (const key of allowed) {
        if(req.body[key] !== undefined) {updates[key] = req.body[key]};
    }

    //returnDocument: 'after' -> returns body after update
    const user = await User.findByIdAndUpdate(req.user.id, updates,
        { returnDocument: 'after', runValidators: true });
    
    if (!user) return res.status(404).json({ error: 'User not found.' });

    return res.status(200).json({ message: 'Profile updated.', 
                                user: toUser(user)});
}
