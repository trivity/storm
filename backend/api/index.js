// Vercel serverless entry point. Vercel invokes the exported Express app as the
// request handler, so nothing here may call listen() or start an in-process cron.
module.exports = require('../src/app');
