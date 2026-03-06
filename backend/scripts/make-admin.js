/**
 * Usage:
 *   node scripts/make-admin.js <email> [role]
 *   node scripts/make-admin.js admin@example.com superadmin
 *
 * Run AFTER the user has registered through the normal signup flow.
 */
require('dotenv').config();
const db = require('../src/config/database');

async function main() {
  const email = process.argv[2];
  const role = process.argv[3] || 'admin';

  if (!email) {
    console.error('Usage: node scripts/make-admin.js <email> [admin|superadmin]');
    process.exit(1);
  }

  if (!['admin', 'superadmin'].includes(role)) {
    console.error('Role must be "admin" or "superadmin"');
    process.exit(1);
  }

  const { rows } = await db.query(
    `UPDATE users SET role = $1, subscription_status = 'active'
     WHERE email = $2 RETURNING id, email, role`,
    [role, email]
  );

  if (rows.length === 0) {
    console.error(`No user found with email: ${email}`);
    console.error('Make sure the user has registered first.');
    process.exit(1);
  }

  console.log(`✓ ${rows[0].email} is now ${rows[0].role} (id: ${rows[0].id})`);
  console.log(`  Login at /login then navigate to /admin`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
