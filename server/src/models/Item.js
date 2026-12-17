const mongoose = require('mongoose');
const {
  ITEM_STATUSES,
  CATEGORIES,
  UNITS,
  LOCATIONS,
  CONSUMED_TTL_DAYS,
} = require('../constants');

const { ObjectId } = mongoose.Schema.Types;

const itemSchema = new mongoose.Schema(
  {
    household: { type: ObjectId, ref: 'Household', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, default: 'Other' },
    quantity: { type: Number, required: true, min: [0.01, 'Quantity must be positive'] },
    unit: { type: String, enum: UNITS, default: 'pcs' },
    location: { type: String, enum: LOCATIONS, default: 'fridge' },
    owner: { type: ObjectId, ref: 'User', required: true },
    // Calendar day stored as midnight UTC (see utils/dates.js).
    expiryDate: { type: Date, required: true },
    status: { type: String, enum: ITEM_STATUSES, default: 'Fresh' },

    // Claim system
    claimedBy: { type: ObjectId, ref: 'User', default: null },
    claimedAt: { type: Date, default: null },
    claimedWhileStatus: { type: String, enum: [...ITEM_STATUSES, null], default: null },
    isShared: { type: Boolean, default: false },

    // Set ONLY when the item becomes Eaten/Wasted. The TTL index below only
    // deletes documents that have this field, so it must not get a default.
    consumedAt: { type: Date },
    consumedBy: { type: ObjectId, ref: 'User' },
    // True if it was eaten while in "Use soon" (or claimed while "Use soon").
    rescued: { type: Boolean },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Main dashboard / radar query: household + status filter, ordered by expiry.
itemSchema.index({ household: 1, status: 1, expiryDate: 1 });
// Report query: household + consumedAt month range.
itemSchema.index({ household: 1, consumedAt: 1 });
// Auto-delete consumed/wasted records 90 days after consumption.
itemSchema.index({ consumedAt: 1 }, { expireAfterSeconds: CONSUMED_TTL_DAYS * 24 * 60 * 60 });

module.exports = mongoose.model('Item', itemSchema);
