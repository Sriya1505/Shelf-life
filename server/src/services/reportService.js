const mongoose = require('mongoose');
const Item = require('../models/Item');
const Household = require('../models/Household');
const { monthRange } = require('../utils/dates');

/**
 * Waste report for one calendar month (in APP_TIMEZONE), computed in a single
 * aggregation with $facet so all three views share one scan of the month's
 * consumed items.
 */
function buildWastePipeline({ householdId, start, end }) {
  return [
    {
      $match: {
        household: new mongoose.Types.ObjectId(String(householdId)),
        status: { $in: ['Eaten', 'Wasted'] },
        consumedAt: { $gte: start, $lt: end },
      },
    },
    {
      $facet: {
        totals: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        wasteByCategory: [
          { $match: { status: 'Wasted' } },
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, category: '$_id', count: 1 } },
        ],
        byMember: [
          {
            $group: {
              _id: '$consumedBy',
              eaten: { $sum: { $cond: [{ $eq: ['$status', 'Eaten'] }, 1, 0] } },
              wasted: { $sum: { $cond: [{ $eq: ['$status', 'Wasted'] }, 1, 0] } },
              rescued: { $sum: { $cond: [{ $eq: ['$rescued', true] }, 1, 0] } },
            },
          },
        ],
      },
    },
  ];
}

async function getWasteReport(user, { month } = {}) {
  const { label, start, end } = monthRange(month);

  const [[facets], household, atRisk] = await Promise.all([
    Item.aggregate(buildWastePipeline({ householdId: user.household, start, end })),
    Household.findById(user.household).populate('members.user', 'name'),
    Item.aggregate([
      {
        $match: {
          household: new mongoose.Types.ObjectId(String(user.household)),
          status: { $in: ['Use soon', 'Expired'] },
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const count = (arr, key) => arr.find((x) => x._id === key)?.count ?? 0;
  const saved = count(facets.totals, 'Eaten');
  const wasted = count(facets.totals, 'Wasted');

  // Start from the member list so people with zero activity still appear.
  const statsByUser = new Map(facets.byMember.map((m) => [String(m._id), m]));
  const rescueScores = (household?.members ?? [])
    .filter((m) => m.user)
    .map((m) => {
      const s = statsByUser.get(String(m.user._id)) ?? {};
      return {
        userId: m.user._id,
        name: m.user.name,
        rescued: s.rescued ?? 0,
        eaten: s.eaten ?? 0,
        wasted: s.wasted ?? 0,
      };
    })
    .sort((a, b) => b.rescued - a.rescued || b.eaten - a.eaten || a.name.localeCompare(b.name));

  return {
    month: label,
    saved,
    wasted,
    wasteRate: saved + wasted ? Math.round((wasted / (saved + wasted)) * 100) : 0,
    wasteByCategory: facets.wasteByCategory,
    rescueScores,
    atRisk: { useSoon: count(atRisk, 'Use soon'), expired: count(atRisk, 'Expired') },
  };
}

module.exports = { getWasteReport, buildWastePipeline };
