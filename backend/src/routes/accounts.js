const express = require('express');
const { body } = require('express-validator');
const axios = require('axios');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const { encrypt, decrypt } = require('../config/encryption');

const router = express.Router();

const VALID_PROVIDERS = ['meta', 'twilio', 'textgrid', 'resend', 'openweathermap', 'tomorrow_io', 'anthropic'];

// POST /api/accounts/connect
router.post(
  '/connect',
  authenticate,
  [
    body('provider').isIn(VALID_PROVIDERS),
    body('api_key').optional().notEmpty(),
    body('api_secret').optional().notEmpty(),
    body('account_name').optional().notEmpty(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { provider, api_key, api_secret, account_name, meta_ad_account_id, meta_page_id } = req.body;

      const encryptedKey = api_key ? encrypt(api_key) : null;
      const encryptedSecret = api_secret ? encrypt(api_secret) : null;

      const { rows } = await db.query(
        `INSERT INTO connected_accounts
           (user_id, provider, account_name, encrypted_api_key, encrypted_api_secret, meta_ad_account_id, meta_page_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id, provider) DO UPDATE SET
           account_name = EXCLUDED.account_name,
           encrypted_api_key = COALESCE(EXCLUDED.encrypted_api_key, connected_accounts.encrypted_api_key),
           encrypted_api_secret = COALESCE(EXCLUDED.encrypted_api_secret, connected_accounts.encrypted_api_secret),
           meta_ad_account_id = COALESCE(EXCLUDED.meta_ad_account_id, connected_accounts.meta_ad_account_id),
           meta_page_id = COALESCE(EXCLUDED.meta_page_id, connected_accounts.meta_page_id),
           is_active = TRUE,
           updated_at = NOW()
         RETURNING id, provider, account_name, meta_ad_account_id, meta_page_id, is_active, created_at`,
        [req.user.id, provider, account_name, encryptedKey, encryptedSecret, meta_ad_account_id, meta_page_id]
      );

      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/accounts
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, provider, account_name, meta_ad_account_id, meta_page_id,
              is_active, last_verified_at, created_at,
              (encrypted_api_key IS NOT NULL) as has_api_key
       FROM connected_accounts WHERE user_id = $1 ORDER BY provider`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/accounts/:id
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'DELETE FROM connected_accounts WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }

    res.json({ message: 'Account disconnected' });
  } catch (err) {
    next(err);
  }
});

// GET /api/accounts/meta/oauth-url
router.get('/meta/oauth-url', authenticate, async (req, res) => {
  const redirectUri = `${process.env.API_BASE_URL}/api/accounts/meta/oauth-callback`;
  const scopes = 'ads_management,ads_read,business_management,pages_manage_ads,leads_retrieval';
  const state = Buffer.from(JSON.stringify({ userId: req.user.id })).toString('base64');

  const oauthUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${process.env.META_APP_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scopes}&state=${state}&response_type=code`;

  res.json({ url: oauthUrl });
});

// GET /api/accounts/meta/oauth-callback
router.get('/meta/oauth-callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    const { userId } = JSON.parse(Buffer.from(state, 'base64').toString());

    const redirectUri = `${process.env.API_BASE_URL}/api/accounts/meta/oauth-callback`;

    const tokenResponse = await axios.get('https://graph.facebook.com/v19.0/oauth/access_token', {
      params: {
        client_id: process.env.META_APP_ID,
        client_secret: process.env.META_APP_SECRET,
        redirect_uri: redirectUri,
        code,
      },
    });

    const { access_token } = tokenResponse.data;

    const longTokenResponse = await axios.get('https://graph.facebook.com/v19.0/oauth/access_token', {
      params: {
        grant_type: 'fb_exchange_token',
        client_id: process.env.META_APP_ID,
        client_secret: process.env.META_APP_SECRET,
        fb_exchange_token: access_token,
      },
    });

    const longLivedToken = longTokenResponse.data.access_token;

    await db.query(
      `INSERT INTO connected_accounts (user_id, provider, access_token, is_active)
       VALUES ($1, 'meta', $2, TRUE)
       ON CONFLICT (user_id, provider) DO UPDATE SET
         access_token = EXCLUDED.access_token,
         is_active = TRUE,
         last_verified_at = NOW(),
         updated_at = NOW()`,
      [userId, encrypt(longLivedToken)]
    );

    res.redirect(`${process.env.FRONTEND_URL}/dashboard/accounts?meta=connected`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
