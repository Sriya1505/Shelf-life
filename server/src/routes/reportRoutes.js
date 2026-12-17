const express = require('express');
const validate = require('../middleware/validate');
const { protect, requireHousehold } = require('../middleware/auth');
const { wasteReportQuery } = require('../validators/reportValidators');
const ctrl = require('../controllers/reportController');

const router = express.Router();

router.use(protect, requireHousehold);

router.get('/waste', validate({ query: wasteReportQuery }), ctrl.getWasteReport);
router.get('/digest', ctrl.getWeeklyDigest);
router.post('/digest/send', ctrl.sendWeeklyDigest);

module.exports = router;
