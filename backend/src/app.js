require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const accountRoutes = require('./routes/accounts');
const serviceAreaRoutes = require('./routes/serviceAreas');
const stormRoutes = require('./routes/storms');
const adRoutes = require('./routes/ads');
const campaignRoutes = require('./routes/campaigns');
const metricsRoutes = require('./routes/metrics');
const adminRoutes = require('./routes/admin/index');
const stripeRoutes = require('./routes/stripe');
const { errorHandler } = require('./middleware/errorHandler');
const { startStormDetectionJob } = require('./jobs/stormDetectionJob');
const { startMetricsSyncJob } = require('./jobs/metricsSync');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { error: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many auth attempts, please try again later.' },
});

app.use('/api/', apiLimiter);
app.use('/api/auth/', authLimiter);

// Stripe webhook needs raw body — must come BEFORE express.json()
app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/service-areas', serviceAreaRoutes);
app.use('/api/storms', stormRoutes);
app.use('/api/ads', adRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stripe', stripeRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`StormDetectAI API running on port ${PORT}`);

  // Start background jobs
  if (process.env.NODE_ENV !== 'test') {
    startStormDetectionJob();
    startMetricsSyncJob();
  }
});

module.exports = app;
