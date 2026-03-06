const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { validate } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');
const { logger } = require('../middleware/errorHandler');

const router = express.Router();

const JWT_EXPIRES_IN = '15m';
const REFRESH_EXPIRES_IN = '7d';

function generateTokens(userId) {
  const accessToken = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
  const refreshToken = jwt.sign({ userId, type: 'refresh' }, process.env.JWT_SECRET, {
    expiresIn: REFRESH_EXPIRES_IN,
  });
  return { accessToken, refreshToken };
}

// POST /api/auth/register
router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('company_name').notEmpty().withMessage('Company name is required'),
    body('first_name').notEmpty(),
    body('last_name').notEmpty(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password, company_name, first_name, last_name, phone } = req.body;

      const { rows: existing } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.length > 0) {
        return res.status(409).json({ error: 'Email already registered' });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const verificationToken = uuidv4();
      const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

      const { rows } = await db.query(
        `INSERT INTO users (email, password_hash, company_name, first_name, last_name, phone,
          email_verification_token, trial_ends_at, subscription_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'trial')
         RETURNING id, email, company_name, first_name, last_name, subscription_tier, subscription_status`,
        [email, passwordHash, company_name, first_name, last_name, phone || null, verificationToken, trialEndsAt]
      );

      const user = rows[0];
      const { accessToken, refreshToken } = generateTokens(user.id);

      await db.query('UPDATE users SET refresh_token = $1 WHERE id = $2', [refreshToken, user.id]);

      res.status(201).json({
        user,
        accessToken,
        refreshToken,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const { rows } = await db.query(
        'SELECT id, email, password_hash, company_name, first_name, last_name, subscription_tier, subscription_status FROM users WHERE email = $1',
        [email]
      );

      if (rows.length === 0) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = rows[0];
      const validPassword = await bcrypt.compare(password, user.password_hash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const { accessToken, refreshToken } = generateTokens(user.id);
      await db.query('UPDATE users SET refresh_token = $1 WHERE id = $2', [refreshToken, user.id]);

      const { password_hash, ...userWithoutPassword } = user;

      res.json({
        user: userWithoutPassword,
        accessToken,
        refreshToken,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/refresh-token
router.post('/refresh-token', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    if (decoded.type !== 'refresh') {
      return res.status(401).json({ error: 'Invalid token type' });
    }

    const { rows } = await db.query(
      'SELECT id, refresh_token FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (rows.length === 0 || rows[0].refresh_token !== refreshToken) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(decoded.userId);
    await db.query('UPDATE users SET refresh_token = $1 WHERE id = $2', [newRefreshToken, decoded.userId]);

    res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    await db.query('UPDATE users SET refresh_token = NULL WHERE id = $1', [req.user.id]);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/verify/:token
router.get('/verify/:token', async (req, res, next) => {
  try {
    const { token } = req.params;
    const { rows } = await db.query(
      'UPDATE users SET email_verified = TRUE, email_verification_token = NULL WHERE email_verification_token = $1 RETURNING id',
      [token]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired verification token' });
    }

    res.json({ message: 'Email verified successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
