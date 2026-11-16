const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/auth');

// Creates the token sent back after login or registration.
// "sub" (subject) holds the user's id.
exports.createToken = (user) =>
    jwt.sign({ sub: String(user._id) }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

// Protects a route. Expects the header  Authorization: Bearer <token>
// On success, req.user.id is the logged-in user's id.
exports.requireAuth = (req, res, next) => {
    const header = req.get('Authorization') || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.user = { id: payload.sub };
        next();
    } catch {
        // Expired, tampered with, or signed with a different secret
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
};