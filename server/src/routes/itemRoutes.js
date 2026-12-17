const express = require('express');
const validate = require('../middleware/validate');
const { protect, requireHousehold } = require('../middleware/auth');
const { idParams } = require('../validators/common');
const v = require('../validators/itemValidators');
const ctrl = require('../controllers/itemController');

const router = express.Router();

router.use(protect, requireHousehold);

router
  .route('/')
  .get(validate({ query: v.listItemsQuery }), ctrl.listItems)
  .post(validate({ body: v.createItemSchema }), ctrl.createItem);

// Must be declared before '/:id' so "expiring" and "barcode" aren't parsed as an id.
router.get('/expiring', validate({ query: v.expiringQuery }), ctrl.listExpiring);
router.get('/barcode/:code', validate({ params: v.barcodeParams }), ctrl.lookupBarcode);

router
  .route('/:id')
  .get(validate({ params: idParams }), ctrl.getItem)
  .put(validate({ params: idParams, body: v.updateItemSchema }), ctrl.updateItem)
  .delete(validate({ params: idParams }), ctrl.deleteItem);

router
  .route('/:id/claim')
  .patch(validate({ params: idParams, body: v.claimSchema }), ctrl.claimItem)
  .delete(validate({ params: idParams }), ctrl.releaseClaim);

router.patch('/:id/status', validate({ params: idParams, body: v.statusSchema }), ctrl.updateStatus);

module.exports = router;
