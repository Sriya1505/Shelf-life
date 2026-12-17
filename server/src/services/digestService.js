const Household = require('../models/Household');
const Item = require('../models/Item');
const Recipe = require('../models/Recipe');
const AppError = require('../utils/AppError');
const { todayUTC, daysUntil, DAY_MS } = require('../utils/dates');
const { buildSuggestionPipeline } = require('./recipeService');

/**
 * Build a weekly pantry digest for one household:
 *  - items expiring soon or already expired
 *  - last 7 days saved vs wasted counts
 *  - top 3 cook-with-what-you-have recipe suggestions
 */
async function buildWeeklyDigest(householdId, now = new Date()) {
  const household = await Household.findById(householdId).populate('members.user', 'name email');
  if (!household) throw AppError.notFound('Household not found');

  const today = todayUTC(now);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const firstUserId = household.members.find((m) => m.user)?.user?._id;

  const [atRiskDocs, recentConsumed, topRecipes] = await Promise.all([
    Item.find({ household: household._id, status: { $in: ['Use soon', 'Expired'] } })
      .sort({ expiryDate: 1, name: 1 })
      .limit(20)
      .lean(),
    Item.find({
      household: household._id,
      status: { $in: ['Eaten', 'Wasted'] },
      consumedAt: { $gte: weekAgo, $lte: now },
    })
      .select('status')
      .lean(),
    firstUserId
      ? Recipe.aggregate(buildSuggestionPipeline({ householdId: household._id, userId: firstUserId, today, limit: 3 }))
      : [],
  ]);

  const expiringSoon = [];
  const expired = [];
  for (const doc of atRiskDocs) {
    const entry = {
      _id: doc._id,
      name: doc.name,
      quantity: doc.quantity,
      unit: doc.unit,
      location: doc.location,
      daysLeft: daysUntil(doc.expiryDate, today),
    };
    if (doc.status === 'Expired') expired.push(entry);
    else expiringSoon.push(entry);
  }

  const savedThisWeek = recentConsumed.filter((i) => i.status === 'Eaten').length;
  const wastedThisWeek = recentConsumed.filter((i) => i.status === 'Wasted').length;
  const recipients = household.members.map((m) => m.user?.email).filter(Boolean);

  const lines = [
    `ShelfLife Weekly Digest — ${household.name}`,
    '',
    `This week: ${savedThisWeek} saved, ${wastedThisWeek} wasted.`,
    '',
    `Use soon (${expiringSoon.length}):`,
    ...(expiringSoon.length
      ? expiringSoon.map((i) => `  - ${i.name} (${i.quantity} ${i.unit}, ${i.daysLeft === 0 ? 'today' : `${i.daysLeft}d left`})`)
      : ['  - None']),
    '',
    `Expired (${expired.length}):`,
    ...(expired.length
      ? expired.map((i) => `  - ${i.name} (${Math.abs(i.daysLeft)}d ago)`)
      : ['  - None']),
    '',
    'Top recipes to cook now:',
    ...(topRecipes.length
      ? topRecipes.map((r) => `  - ${r.title} (${Math.round(r.matchRatio * 100)}% match)`)
      : ['  - Add items to unlock recipe ideas']),
  ];

  return {
    householdName: household.name,
    recipients,
    subject: `ShelfLife Weekly Digest: ${household.name} (${expiringSoon.length} expiring soon)`,
    text: lines.join('\n'),
    summary: {
      expiringSoon,
      expired,
      savedThisWeek,
      wastedThisWeek,
      topRecipes: topRecipes.map((r) => ({ title: r.title, matchRatio: r.matchRatio, prepTime: r.prepTime })),
    },
  };
}

/**
 * Send the digest via Resend HTTP API if RESEND_API_KEY is configured,
 * otherwise return a clean preview payload so local/dev setups never break.
 */
async function sendWeeklyDigest(householdId, now = new Date()) {
  const digest = await buildWeeklyDigest(householdId, now);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.DIGEST_FROM_EMAIL || 'ShelfLife <digest@shelflife.dev>';

  if (!apiKey || digest.recipients.length === 0) {
    return { sent: false, mode: 'preview', ...digest };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: digest.recipients,
      subject: digest.subject,
      text: digest.text,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new AppError('Email digest delivery failed', 502);
  }

  const delivery = await res.json();
  return { sent: true, mode: 'email', emailId: delivery.id || null, ...digest };
}

async function runWeeklyDigestJob(now = new Date()) {
  const householdIds = await Item.distinct('household', {
    status: { $in: ['Use soon', 'Expired'] },
  });
  let householdsProcessed = 0;
  for (const hid of householdIds) {
    await sendWeeklyDigest(hid, now);
    householdsProcessed += 1;
  }
  return { householdsProcessed };
}

module.exports = { buildWeeklyDigest, sendWeeklyDigest, runWeeklyDigestJob };
