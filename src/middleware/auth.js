const jwt = require('jsonwebtoken');
require('dotenv').config();

function authMiddleware(req, res, next) {
    const token = req.cookies && req.cookies.kodbank_token;

    if (!token) {
        return res.status(401).json({ success: false, message: 'No token provided. Please login first.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ success: false, message: 'Token has expired. Please login again.' });
        }
        return res.status(401).json({ success: false, message: 'Invalid token. Please login again.' });
    }
}

module.exports = authMiddleware;
