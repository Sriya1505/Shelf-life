const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const recipeService = require('../services/recipeService');

const listRecipes = asyncHandler(async (_req, res) => {
  sendSuccess(res, { data: await recipeService.listRecipes() });
});

const getSuggestions = asyncHandler(async (req, res) => {
  const suggestions = await recipeService.getSuggestions(req.user, req.query);
  sendSuccess(res, { data: suggestions });
});

module.exports = { listRecipes, getSuggestions };
