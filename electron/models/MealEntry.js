const { Schema, model } = require('mongoose');
const { SLOTS } = require('../dayRules');

// Name and nutrients are copied from the food, so editing a food later does not rewrite history.
const MealEntrySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    slot: { type: String, enum: SLOTS, required: true },
    name: { type: String, required: true, maxlength: 80 },
    grams: { type: Number, required: true, min: 1, max: 2000 },
    kcal100: { type: Number, required: true, min: 0, max: 900 },
    sodium100: { type: Number, required: true, min: 0, max: 40000 },
    eaten: { type: Boolean, default: false },
  },
  { timestamps: true }
);
MealEntrySchema.index({ user: 1, date: 1 });

module.exports = model('MealEntry', MealEntrySchema);
