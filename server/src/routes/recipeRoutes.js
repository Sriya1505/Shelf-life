const express = require('express');
const validate = require('../middleware/validate');
const { protect, requireHousehold } = require('../middleware/auth');
const { suggestionsQuery } = require('../validators/reportValidators');
const ctrl = require('../controllers/recipeController');

const router = express.Router();

router.use(protect);

router.get('/', ctrl.listRecipes);
router.get('/suggestions', requireHousehold, validate({ query: suggestionsQuery }), ctrl.getSuggestions);

module.exports = router;
