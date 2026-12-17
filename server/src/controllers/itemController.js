const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const itemService = require('../services/itemService');
const barcodeService = require('../services/barcodeService');

const listItems = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await itemService.listItems(req.user, req.query) });
});

const getItem = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await itemService.getItem(req.user, req.params.id) });
});

const createItem = asyncHandler(async (req, res) => {
  const item = await itemService.createItem(req.user, req.body);
  sendSuccess(res, { status: 201, message: 'Item added', data: item });
});

const updateItem = asyncHandler(async (req, res) => {
  const item = await itemService.updateItem(req.user, req.params.id, req.body);
  sendSuccess(res, { message: 'Item updated', data: item });
});

const deleteItem = asyncHandler(async (req, res) => {
  await itemService.deleteItem(req.user, req.params.id);
  sendSuccess(res, { message: 'Item deleted' });
});

/** PATCH /:id/claim  body {} -> claim; body { shared: bool } -> owner toggles "free for anyone". */
const claimItem = asyncHandler(async (req, res) => {
  if (typeof req.body.shared === 'boolean') {
    const item = await itemService.setShared(req.user, req.params.id, req.body.shared);
    return sendSuccess(res, {
      message: req.body.shared ? 'Marked as free for anyone' : 'No longer shared',
      data: item,
    });
  }
  const item = await itemService.claimItem(req.user, req.params.id);
  return sendSuccess(res, { message: 'Item claimed', data: item });
});

const releaseClaim = asyncHandler(async (req, res) => {
  const item = await itemService.releaseClaim(req.user, req.params.id);
  sendSuccess(res, { message: 'Claim released', data: item });
});

const updateStatus = asyncHandler(async (req, res) => {
  const item = await itemService.setConsumedStatus(req.user, req.params.id, req.body.status);
  sendSuccess(res, { message: `Marked as ${req.body.status}`, data: item });
});

const listExpiring = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await itemService.listExpiring(req.user, req.query) });
});

const lookupBarcode = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await barcodeService.lookupBarcode(req.params.code) });
});

module.exports = {
  listItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  claimItem,
  releaseClaim,
  updateStatus,
  listExpiring,
  lookupBarcode,
};
