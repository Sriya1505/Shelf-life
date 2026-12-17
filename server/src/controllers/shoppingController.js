const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const shoppingService = require('../services/shoppingService');

const list = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await shoppingService.listShoppingItems(req.user) });
});

const create = asyncHandler(async (req, res) => {
  const item = await shoppingService.addShoppingItem(req.user, req.body);
  sendSuccess(res, { status: 201, message: 'Added to shopping list', data: item });
});

const update = asyncHandler(async (req, res) => {
  const item = await shoppingService.updateShoppingItem(req.user, req.params.id, req.body);
  sendSuccess(res, { message: 'Shopping item updated', data: item });
});

const remove = asyncHandler(async (req, res) => {
  await shoppingService.deleteShoppingItem(req.user, req.params.id);
  sendSuccess(res, { message: 'Removed from shopping list' });
});

const clearChecked = asyncHandler(async (req, res) => {
  const result = await shoppingService.clearChecked(req.user);
  sendSuccess(res, { message: 'Cleared checked items', data: result });
});

const sync = asyncHandler(async (req, res) => {
  const result = await shoppingService.syncFromConsumed(req.user);
  sendSuccess(res, { message: `Added ${result.added} item(s) from consumed history`, data: result });
});

module.exports = { list, create, update, remove, clearChecked, sync };
