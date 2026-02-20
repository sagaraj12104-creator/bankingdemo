const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const pool = require('../db');
require('dotenv').config();

// POST /api/register
router.post('/register', async (req, res) => {
    const { uid, username, email, password, phone, role } = req.body;

    // Validate required fields
    if (!uid || !username || !email || !password || !phone) {
        return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    // Only Customer role allowed
    if (role && role !== 'Customer') {
        return res.status(403).json({ success: false, message: 'Only Customer role is allowed for registration.' });
    }

    try {
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        await pool.execute(
            'INSERT INTO KodUser (uid, username, email, password, balance, phone, role) VALUES (?, ?, ?, ?, 100000.00, ?, ?)',
            [uid, username, email, hashedPassword, phone, 'Customer']
        );

        return res.status(201).json({ success: true, message: 'Registration successful! Please login.' });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: 'Username or email already exists.' });
        }
        console.error('Register error:', err);
        return res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// POST /api/login
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required.' });
    }

    try {
        const [rows] = await pool.execute('SELECT * FROM KodUser WHERE username = ?', [username]);

        if (rows.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid username or password.' });
        }

        const user = rows[0];
        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            return res.status(401).json({ success: false, message: 'Invalid username or password.' });
        }

        // Generate JWT (1 hour expiry)
        const token = jwt.sign(
            { sub: user.username, username: user.username, role: user.role, uid: user.uid },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        // Calculate expiry time
        const expiry = new Date(Date.now() + 3600000); // 1 hour from now

        // Store token in UserToken table
        const tid = uuidv4();
        await pool.execute(
            'INSERT INTO UserToken (tid, token, uid, expiry) VALUES (?, ?, ?, ?)',
            [tid, token, user.uid, expiry]
        );

        // Send token as HTTP-only cookie
        res.cookie('kodbank_token', token, {
            httpOnly: true,
            maxAge: 3600000, // 1 hour
            sameSite: 'lax'
        });

        return res.status(200).json({ success: true, message: 'Login successful!', username: user.username });
    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// POST /api/logout
router.post('/logout', (req, res) => {
    res.clearCookie('kodbank_token');
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
});

module.exports = router;
