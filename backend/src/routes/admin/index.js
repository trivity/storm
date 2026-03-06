const express = require('express');
const router = express.Router();

router.use('/users',    require('./users'));
router.use('/settings', require('./settings'));
router.use('/metrics',  require('./metrics'));

module.exports = router;
