const mongoose = require('mongoose');

const recipeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, unique: true },
    // Stored lowercase so the suggestion pipeline can match case-insensitively.
    ingredients: {
      type: [{ type: String, trim: true, lowercase: true, minlength: 1 }],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'A recipe needs at least one ingredient'],
    },
    steps: { type: [String], default: [] },
    prepTime: { type: Number, min: 1, default: 15 }, // minutes
    tags: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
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

module.exports = mongoose.model('Recipe', recipeSchema);
