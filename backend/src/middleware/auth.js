const jwt = require('jsonwebtoken');
const db = require('../config/database');

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await db.query(
      'SELECT id, email, company_name, subscription_tier, subscription_status FROM users WHERE id = $1',
      [decoded.userId]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }
    req.user = rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function requireSubscription(tiers) {
  return (req, res, next) => {
    if (!tiers.includes(req.user.subscription_tier)) {
      return res.status(403).json({
        error: 'Subscription upgrade required',
        required: tiers,
        current: req.user.subscription_tier,
      });
    }
    next();
  };
}

module.exports = { authenticate, requireSubscription };
