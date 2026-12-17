const express = require('express');
const validate = require('../middleware/validate');
const { protect, requireHousehold } = require('../middleware/auth');
const { idParams } = require('../validators/common');
const v = require('../validators/shoppingValidators');
const ctrl = require('../controllers/shoppingController');

const router = express.Router();

router.use(protect, requireHousehold);

router
  .route('/')
  .get(ctrl.list)
  .post(validate({ body: v.createShoppingItemSchema }), ctrl.create);

router.post('/sync', ctrl.sync);
router.delete('/checked', ctrl.clearChecked);

router
  .route('/:id')
  .patch(validate({ params: idParams, body: v.updateShoppingItemSchema }), ctrl.update)
  .delete(validate({ params: idParams }), ctrl.remove);

module.exports = router;
