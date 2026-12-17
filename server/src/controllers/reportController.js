const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const reportService = require('../services/reportService');
const digestService = require('../services/digestService');

const getWasteReport = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await reportService.getWasteReport(req.user, req.query) });
});

const getWeeklyDigest = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: await digestService.buildWeeklyDigest(req.user.household) });
});

const sendWeeklyDigest = asyncHandler(async (req, res) => {
  const result = await digestService.sendWeeklyDigest(req.user.household);
  sendSuccess(res, {
    message: result.sent ? 'Weekly digest emailed to household' : 'Weekly digest generated (SMTP preview mode)',
    data: result,
  });
});

module.exports = { getWasteReport, getWeeklyDigest, sendWeeklyDigest };
