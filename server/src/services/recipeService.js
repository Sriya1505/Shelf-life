const mongoose = require('mongoose');
const Recipe = require('../models/Recipe');
const { todayUTC, addDays, SOON_DAYS } = require('../utils/dates');

/** Each matched ingredient backed by an item expiring within SOON_DAYS adds this to the score. */
const URGENCY_WEIGHT = 0.2;

/**
 * Build the "cook with what you have" aggregation pipeline.
 *
 * score = matchRatio + URGENCY_WEIGHT * urgentMatches
 *   matchRatio    = matched ingredients / total ingredients        (0..1)
 *   urgentMatches = matched ingredients whose pantry item expires within 3 days
 *
 * Matching is case-insensitive: recipe ingredients are stored lowercase, and
 * pantry item names are lowercased + trimmed inside the pipeline. An
 * ingredient matches when the item name contains it ("amul milk" ⊇ "milk").
 */
function buildSuggestionPipeline({ householdId, userId, today = todayUTC(), limit = 10 }) {
  const soonCutoff = addDays(today, SOON_DAYS);
  const hid = new mongoose.Types.ObjectId(String(householdId));
  const uid = new mongoose.Types.ObjectId(String(userId));

  return [
    // 1. Attach this household's usable pantry to every recipe. The sub-pipeline
    //    is uncorrelated, so MongoDB runs it once and reuses the result.
    {
      $lookup: {
        from: 'items',
        pipeline: [
          {
            $match: {
              household: hid,
              status: { $in: ['Fresh', 'Use soon'] },
              // Don't suggest food a flatmate has already claimed.
              $or: [{ claimedBy: null }, { claimedBy: uid }],
            },
          },
          {
            $project: {
              name: { $toLower: { $trim: { input: '$name' } } },
              displayName: '$name',
              expiryDate: 1,
            },
          },
        ],
        as: 'pantry',
      },
    },

    // 2. For each ingredient, list the pantry items that satisfy it.
    {
      $addFields: {
        ingredientMatches: {
          $map: {
            input: '$ingredients',
            as: 'ing',
            in: {
              ingredient: '$$ing',
              items: {
                $filter: {
                  input: '$pantry',
                  as: 'p',
                  cond: { $gte: [{ $indexOfCP: ['$$p.name', { $toLower: '$$ing' }] }, 0] },
                },
              },
            },
          },
        },
      },
    },

    // 3. Keep matched ingredients, and those matched by something expiring soon.
    {
      $addFields: {
        matched: {
          $filter: { input: '$ingredientMatches', as: 'm', cond: { $gt: [{ $size: '$$m.items' }, 0] } },
        },
      },
    },
    {
      $addFields: {
        urgent: {
          $filter: {
            input: '$matched',
            as: 'm',
            cond: { $lte: [{ $min: '$$m.items.expiryDate' }, soonCutoff] },
          },
        },
      },
    },

    // 4. Counts, ratio, bonus, score.
    {
      $addFields: {
        totalCount: { $size: '$ingredients' },
        matchCount: { $size: '$matched' },
        urgentCount: { $size: '$urgent' },
        matchedIngredients: '$matched.ingredient',
        urgentIngredients: '$urgent.ingredient',
        // $filter (not $setDifference) to preserve the recipe's ingredient order.
        missingIngredients: {
          $filter: {
            input: '$ingredients',
            as: 'ing',
            cond: { $not: [{ $in: ['$$ing', '$matched.ingredient'] }] },
          },
        },
      },
    },
    {
      $addFields: {
        matchRatio: {
          $cond: [{ $gt: ['$totalCount', 0] }, { $divide: ['$matchCount', '$totalCount'] }, 0],
        },
        urgencyBonus: { $multiply: ['$urgentCount', URGENCY_WEIGHT] },
      },
    },
    { $addFields: { score: { $add: ['$matchRatio', '$urgencyBonus'] } } },

    // 5. Only recipes that use at least one thing we have, best first.
    { $match: { matchCount: { $gt: 0 } } },
    { $sort: { score: -1, matchRatio: -1, prepTime: 1, title: 1 } },
    { $limit: limit },

    // 6. Shape the response (drop the big intermediate arrays).
    {
      $project: {
        title: 1,
        ingredients: 1,
        steps: 1,
        prepTime: 1,
        tags: 1,
        matchCount: 1,
        totalCount: 1,
        urgentCount: 1,
        matchedIngredients: 1,
        missingIngredients: 1,
        urgentIngredients: 1,
        matchRatio: { $round: ['$matchRatio', 2] },
        urgencyBonus: { $round: ['$urgencyBonus', 2] },
        score: { $round: ['$score', 3] },
        usesItems: {
          $reduce: {
            input: '$matched.items',
            initialValue: [],
            in: {
              $concatArrays: [
                '$$value',
                { $map: { input: '$$this', as: 'i', in: { _id: '$$i._id', name: '$$i.displayName', expiryDate: '$$i.expiryDate' } } },
              ],
            },
          },
        },
      },
    },
  ];
}

async function getSuggestions(user, { limit }) {
  return Recipe.aggregate(buildSuggestionPipeline({ householdId: user.household, userId: user._id, limit }));
}

async function listRecipes() {
  return Recipe.find().sort({ title: 1 }).lean();
}

module.exports = { buildSuggestionPipeline, getSuggestions, listRecipes, URGENCY_WEIGHT };
