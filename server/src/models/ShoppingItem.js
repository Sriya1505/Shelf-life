const mongoose = require('mongoose');
const { CATEGORIES, UNITS } = require('../constants');

const { ObjectId } = mongoose.Schema.Types;

const shoppingItemSchema = new mongoose.Schema(
  {
    household: { type: ObjectId, ref: 'Household', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, default: 'Other' },
    quantity: { type: Number, default: 1, min: [0.01, 'Quantity must be positive'] },
    unit: { type: String, enum: UNITS, default: 'pcs' },
    source: { type: String, enum: ['auto', 'manual'], default: 'manual' },
    checked: { type: Boolean, default: false },
    addedBy: { type: ObjectId, ref: 'User' },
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

shoppingItemSchema.index({ household: 1, checked: 1, createdAt: -1 });

module.exports = mongoose.model('ShoppingItem', shoppingItemSchema);
