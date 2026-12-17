const express = require('express');
const validate = require('../middleware/validate');
const { protect, requireHousehold, requireRole } = require('../middleware/auth');
const { createHouseholdSchema, joinHouseholdSchema } = require('../validators/householdValidators');
const ctrl = require('../controllers/householdController');

const router = express.Router();

router.use(protect);

router.post('/', validate({ body: createHouseholdSchema }), ctrl.createHousehold);
router.post('/join', validate({ body: joinHouseholdSchema }), ctrl.joinHousehold);
router.get('/me', requireHousehold, ctrl.getMyHousehold);
router.post('/leave', requireHousehold, ctrl.leaveHousehold);
router.post('/invite-code', requireHousehold, requireRole('owner'), ctrl.regenerateInviteCode);

module.exports = router;
