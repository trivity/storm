const express = require('express');
const { body } = require('express-validator');
const db = require('../../config/database');
const { requireAdmin, logAdminAction } = require('../../middleware/adminAuth');
const { validate } = require('../../middleware/validation');

const router = express.Router();

// GET /api/admin/users  — list all users with search/filter/pagination
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const {
      search = '',
      tier,
      status,
      role,
      limit = 25,
      offset = 0,
      sort = 'created_at',
      dir = 'desc',
    } = req.query;

    const allowed_sorts = ['created_at', 'email', 'company_name', 'subscription_tier', 'last_login_at'];
    const safeSort = allowed_sorts.includes(sort) ? sort : 'created_at';
    const safeDir = dir === 'asc' ? 'ASC' : 'DESC';

    const params = [];
    let where = 'WHERE 1=1';

    if (search) {
      params.push(`%${search}%`);
      where += ` AND (u.email ILIKE $${params.length} OR u.company_name ILIKE $${params.length} OR u.first_name ILIKE $${params.length})`;
    }
    if (tier) { params.push(tier); where += ` AND u.subscription_tier = $${params.length}`; }
    if (status) { params.push(status); where += ` AND u.subscription_status = $${params.length}`; }
    if (role) { params.push(role); where += ` AND u.role = $${params.length}`; }

    const countQ = await db.query(`SELECT COUNT(*) FROM users u ${where}`, params);
    const total = parseInt(countQ.rows[0].count);

    params.push(parseInt(limit), parseInt(offset));
    const { rows } = await db.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.company_name, u.phone,
              u.subscription_tier, u.subscription_status, u.role, u.is_suspended,
              u.email_verified, u.trial_ends_at, u.last_login_at, u.stripe_customer_id,
              u.admin_notes, u.created_at,
              (SELECT COUNT(*) FROM service_areas WHERE user_id = u.id) as service_area_count,
              (SELECT COUNT(*) FROM storm_events WHERE user_id = u.id) as storm_count,
              (SELECT COUNT(*) FROM generated_ads WHERE user_id = u.id) as ad_count,
              (SELECT COUNT(*) FROM facebook_campaigns WHERE user_id = u.id) as campaign_count,
              (SELECT COALESCE(SUM(spend),0) FROM performance_metrics WHERE user_id = u.id) as total_spend
       FROM users u
       ${where}
       ORDER BY u.${safeSort} ${safeDir}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({ users: rows, total, limit: parseInt(limit), offset: parseInt(offset) });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users/:id  — full user detail
router.get('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT u.*,
              (SELECT COUNT(*) FROM service_areas WHERE user_id = u.id) as service_area_count,
              (SELECT COUNT(*) FROM storm_events WHERE user_id = u.id) as storm_count,
              (SELECT COUNT(*) FROM generated_ads WHERE user_id = u.id) as ad_count,
              (SELECT COUNT(*) FROM facebook_campaigns WHERE user_id = u.id) as campaign_count,
              (SELECT COALESCE(SUM(spend),0) FROM performance_metrics WHERE user_id = u.id) as total_spend,
              (SELECT COALESCE(SUM(leads),0) FROM performance_metrics WHERE user_id = u.id) as total_leads
       FROM users u WHERE u.id = $1`,
      [req.params.id]
    );

    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    const user = rows[0];
    delete user.password_hash;
    delete user.refresh_token;

    // Get service areas
    const { rows: areas } = await db.query(
      'SELECT id, name, state_code, is_active, created_at FROM service_areas WHERE user_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );

    // Get recent storms
    const { rows: storms } = await db.query(
      'SELECT id, event_type, severity, location_name, event_start FROM storm_events WHERE user_id = $1 ORDER BY event_start DESC LIMIT 10',
      [req.params.id]
    );

    // Get connected accounts (without secrets)
    const { rows: accounts } = await db.query(
      'SELECT id, provider, account_name, is_active, last_verified_at FROM connected_accounts WHERE user_id = $1',
      [req.params.id]
    );

    res.json({ ...user, service_areas: areas, recent_storms: storms, connected_accounts: accounts });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/users/:id  — edit user (tier, role, notes, suspension)
router.put(
  '/:id',
  requireAdmin,
  [
    body('subscription_tier').optional().isIn(['starter', 'professional', 'enterprise']),
    body('subscription_status').optional().isIn(['active', 'inactive', 'trial', 'cancelled']),
    body('role').optional().isIn(['user', 'admin', 'superadmin']),
  ],
  validate,
  async (req, res, next) => {
    try {
      const {
        subscription_tier, subscription_status, role, admin_notes,
        email_verified,
      } = req.body;

      // Only superadmins can set admin/superadmin roles
      if (role && ['admin', 'superadmin'].includes(role) && req.user.role !== 'superadmin') {
        return res.status(403).json({ error: 'Only superadmins can grant admin roles' });
      }

      const { rows } = await db.query(
        `UPDATE users SET
          subscription_tier   = COALESCE($1, subscription_tier),
          subscription_status = COALESCE($2, subscription_status),
          role                = COALESCE($3, role),
          admin_notes         = COALESCE($4, admin_notes),
          email_verified      = COALESCE($5, email_verified)
         WHERE id = $6
         RETURNING id, email, company_name, subscription_tier, subscription_status, role, admin_notes`,
        [subscription_tier, subscription_status, role, admin_notes, email_verified, req.params.id]
      );

      if (!rows.length) return res.status(404).json({ error: 'User not found' });

      await logAdminAction(req.user.id, 'update_user', 'user', req.params.id, req.body, req.ip);
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/admin/users/:id/suspend
router.post(
  '/:id/suspend',
  requireAdmin,
  [body('reason').notEmpty().withMessage('Suspension reason is required')],
  validate,
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      await db.query(
        `UPDATE users SET is_suspended = TRUE, suspended_reason = $1, suspended_at = NOW()
         WHERE id = $2`,
        [reason, req.params.id]
      );
      await logAdminAction(req.user.id, 'suspend_user', 'user', req.params.id, { reason }, req.ip);
      res.json({ message: 'User suspended' });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/admin/users/:id/unsuspend
router.post('/:id/unsuspend', requireAdmin, async (req, res, next) => {
  try {
    await db.query(
      'UPDATE users SET is_suspended = FALSE, suspended_reason = NULL, suspended_at = NULL WHERE id = $1',
      [req.params.id]
    );
    await logAdminAction(req.user.id, 'unsuspend_user', 'user', req.params.id, null, req.ip);
    res.json({ message: 'User unsuspended' });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/impersonate  — get a token to act as this user
router.post('/:id/impersonate', requireAdmin, async (req, res, next) => {
  try {
    const jwt = require('jsonwebtoken');
    const { rows } = await db.query(
      'SELECT id, email, company_name, subscription_tier FROM users WHERE id = $1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    // Short-lived impersonation token (30 min), carries impersonator info
    const token = jwt.sign(
      { userId: req.params.id, impersonatedBy: req.user.id },
      process.env.JWT_SECRET,
      { expiresIn: '30m' }
    );

    await logAdminAction(req.user.id, 'impersonate_user', 'user', req.params.id, null, req.ip);
    res.json({ accessToken: token, user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id  — permanently delete (superadmin only)
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only superadmins can delete users' });
    }
    await db.query('DELETE FROM users WHERE id = $1', [req.params.id]);
    await logAdminAction(req.user.id, 'delete_user', 'user', req.params.id, null, req.ip);
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
