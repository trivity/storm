const express = require('express');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validation');

const router = express.Router();

const SUBSCRIPTION_LIMITS = {
  starter: { serviceAreas: 5, price: 49.99 },
  professional: { serviceAreas: 25, price: 99.99 },
  enterprise: { serviceAreas: Infinity, price: 299 },
};

// GET /api/users/profile
router.get('/profile', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, email, company_name, first_name, last_name, phone,
              subscription_tier, subscription_status, trial_ends_at,
              notification_email, notification_sms, email_verified, role, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/profile
router.put(
  '/profile',
  authenticate,
  [
    body('email').optional().isEmail().normalizeEmail(),
    body('first_name').optional().notEmpty(),
    body('last_name').optional().notEmpty(),
    body('company_name').optional().notEmpty(),
    body('phone').optional().isMobilePhone(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, first_name, last_name, company_name, phone, notification_email, notification_sms } = req.body;

      const { rows } = await db.query(
        `UPDATE users SET
          email = COALESCE($1, email),
          first_name = COALESCE($2, first_name),
          last_name = COALESCE($3, last_name),
          company_name = COALESCE($4, company_name),
          phone = COALESCE($5, phone),
          notification_email = COALESCE($6, notification_email),
          notification_sms = COALESCE($7, notification_sms)
         WHERE id = $8
         RETURNING id, email, company_name, first_name, last_name, phone, notification_email, notification_sms`,
        [email, first_name, last_name, company_name, phone, notification_email, notification_sms, req.user.id]
      );

      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/users/subscription
router.get('/subscription', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT subscription_tier, subscription_status, trial_ends_at,
              (SELECT COUNT(*) FROM service_areas WHERE user_id = $1 AND is_active = TRUE) as active_areas
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    const tier = rows[0].subscription_tier;
    const limits = SUBSCRIPTION_LIMITS[tier];

    res.json({
      ...rows[0],
      limits,
      active_areas: parseInt(rows[0].active_areas),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/change-password
router.put(
  '/change-password',
  authenticate,
  [
    body('current_password').notEmpty(),
    body('new_password').isLength({ min: 8 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { current_password, new_password } = req.body;
      const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);

      const valid = await bcrypt.compare(current_password, rows[0].password_hash);
      if (!valid) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }

      const newHash = await bcrypt.hash(new_password, 12);
      await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);

      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
