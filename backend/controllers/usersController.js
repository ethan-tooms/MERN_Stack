const { User } = require('../models');

exports.updateMe = async (req, res) => {
    const allowed = ['firstName', 'lastName', 'email', 'phone'];
    const updates = {};

    for (const key of allowed) {
        if(req.body[key] !== undefined) {updates[key] = req.body[key]};
    }

    //returnDocument: 'after' -> returns body after update
    const user = await User.findByIdAndUpdate(req.user.id, updates,
        { returnDocument: 'after', runValidators: true });
    
    if (!user) return res.status(404).json({ error: 'User not found.' });

    return res.status(200).json({
    message: 'Profile updated.',
    user: {
        id: user._id,
        login: user.login,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone
    }
    });
}