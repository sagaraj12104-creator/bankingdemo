const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

// GET /api/balance — Protected route
router.get('/balance', authMiddleware, async (req, res) => {
    const { username } = req.user;

    try {
        const [rows] = await pool.execute(
            'SELECT balance, username FROM KodUser WHERE username = ?',
            [username]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        return res.status(200).json({
            success: true,
            username: rows[0].username,
            balance: parseFloat(rows[0].balance).toFixed(2)
        });
    } catch (err) {
        console.error('Balance error:', err);
        return res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// GET /api/me — Get logged-in user info
router.get('/me', authMiddleware, async (req, res) => {
    return res.status(200).json({ success: true, username: req.user.username, role: req.user.role });
});

// GET /api/token-info — Return JWT expiry + remaining time
router.get('/token-info', authMiddleware, (req, res) => {
    const user = req.user;
    const nowSec = Math.floor(Date.now() / 1000);
    const remainingSec = user.exp - nowSec;
    const issuedAt = new Date(user.iat * 1000).toISOString();
    const expiresAt = new Date(user.exp * 1000).toISOString();

    return res.status(200).json({
        success: true,
        username: user.username,
        role: user.role,
        issuedAt,
        expiresAt,
        remainingSeconds: remainingSec > 0 ? remainingSec : 0,
        expired: remainingSec <= 0
    });
});

module.exports = router;
