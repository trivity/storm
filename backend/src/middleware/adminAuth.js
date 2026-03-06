const { authenticate } = require('./auth');
const db = require('../config/database');

async function requireAdmin(req, res, next) {
  // First run normal JWT auth
  await new Promise((resolve, reject) => {
    authenticate(req, res, (err) => (err ? reject(err) : resolve()));
  }).catch(() => {
    return res.status(401).json({ error: 'Authentication required' });
  });

  if (res.headersSent) return;

  const { rows } = await db.query(
    'SELECT role, is_suspended FROM users WHERE id = $1',
    [req.user.id]
  );

  if (!rows.length || !['admin', 'superadmin'].includes(rows[0].role)) {
    return res.status(403).json({ error: 'Admin access required' });
  }

  if (rows[0].is_suspended) {
    return res.status(403).json({ error: 'Account suspended' });
  }

  req.user.role = rows[0].role;
  next();
}

async function requireSuperAdmin(req, res, next) {
  await requireAdmin(req, res, () => {});
  if (res.headersSent) return;
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Superadmin access required' });
  }
  next();
}

async function logAdminAction(adminId, action, targetType, targetId, details, ip) {
  await db.query(
    `INSERT INTO admin_activity_log (admin_id, action, target_type, target_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [adminId, action, targetType, targetId, details ? JSON.stringify(details) : null, ip]
  );
}

module.exports = { requireAdmin, requireSuperAdmin, logAdminAction };
