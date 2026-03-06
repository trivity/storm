const express = require('express');
const { body } = require('express-validator');
const db = require('../../config/database');
const { requireAdmin, requireSuperAdmin, logAdminAction } = require('../../middleware/adminAuth');
const { encrypt, decrypt } = require('../../config/encryption');
const { validate } = require('../../middleware/validation');

const router = express.Router();

// GET /api/admin/settings  — list all platform settings (secrets masked)
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT ps.*, u.email as updated_by_email
       FROM platform_settings ps
       LEFT JOIN users u ON u.id = ps.updated_by
       ORDER BY ps.key`
    );

    const settings = rows.map((s) => ({
      ...s,
      value: s.is_secret && s.value ? '••••••••' : s.value,
      has_value: !!s.value,
    }));

    res.json(settings);
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/settings  — bulk update settings
router.put(
  '/',
  requireAdmin,
  [body('settings').isArray().withMessage('settings must be an array')],
  validate,
  async (req, res, next) => {
    try {
      const { settings } = req.body;

      for (const { key, value } of settings) {
        if (!key) continue;

        // Check if setting exists and if it's secret
        const { rows } = await db.query(
          'SELECT is_secret FROM platform_settings WHERE key = $1',
          [key]
        );

        if (!rows.length) continue; // Don't allow creating arbitrary settings via PUT

        // For secret values, encrypt before storing if a real value was provided
        const storeValue = rows[0].is_secret && value && value !== '••••••••'
          ? encrypt(value)
          : (value === '••••••••' ? undefined : value); // Skip if masked placeholder

        if (storeValue === undefined) continue;

        await db.query(
          `UPDATE platform_settings SET value = $1, updated_by = $2, updated_at = NOW()
           WHERE key = $3`,
          [storeValue, req.user.id, key]
        );
      }

      await logAdminAction(req.user.id, 'update_settings', 'platform_settings', null,
        { keys: settings.map((s) => s.key) }, req.ip);

      res.json({ message: 'Settings updated' });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/admin/settings/:key  — update single setting
router.put('/:key', requireAdmin, async (req, res, next) => {
  try {
    const { value } = req.body;
    const { key } = req.params;

    const { rows } = await db.query(
      'SELECT * FROM platform_settings WHERE key = $1',
      [key]
    );
    if (!rows.length) return res.status(404).json({ error: 'Setting not found' });

    const setting = rows[0];
    const storeValue = setting.is_secret && value && value !== '••••••••'
      ? encrypt(value)
      : value;

    await db.query(
      'UPDATE platform_settings SET value = $1, updated_by = $2, updated_at = NOW() WHERE key = $3',
      [storeValue, req.user.id, key]
    );

    await logAdminAction(req.user.id, 'update_setting', 'platform_settings', null, { key }, req.ip);

    res.json({ key, updated: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/settings/decrypted/:key  — get decrypted secret (superadmin only)
router.get('/decrypted/:key', requireSuperAdmin, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT key, value, is_secret FROM platform_settings WHERE key = $1',
      [req.params.key]
    );
    if (!rows.length) return res.status(404).json({ error: 'Setting not found' });

    const setting = rows[0];
    const value = setting.is_secret && setting.value ? decrypt(setting.value) : setting.value;

    await logAdminAction(req.user.id, 'view_secret', 'platform_settings', null,
      { key: req.params.key }, req.ip);

    res.json({ key: setting.key, value });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/settings/activity-log
router.get('/activity-log', requireAdmin, async (req, res, next) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const { rows } = await db.query(
      `SELECT al.*, u.email as admin_email, u.first_name, u.last_name
       FROM admin_activity_log al
       JOIN users u ON u.id = al.admin_id
       ORDER BY al.created_at DESC
       LIMIT $1 OFFSET $2`,
      [parseInt(limit), parseInt(offset)]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
