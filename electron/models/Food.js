const { Schema, model } = require('mongoose');
const { LIMITS, SOURCES } = require('../foodRules');

const nutrient = (max) => ({ type: Number, required: true, min: 0, max });

const FoodSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, required: true },
    preparation: { type: String, default: '', trim: true, maxlength: 80 },
    portionGrams: { type: Number, default: 100, min: 1, max: 2000 },
    per100: Object.fromEntries(Object.entries(LIMITS).map(([k, max]) => [k, nutrient(max)])),
    source: { type: String, enum: SOURCES, default: 'manual' },
  },
  { timestamps: true }
);
FoodSchema.index({ user: 1, nameKey: 1 }, { unique: true });

module.exports = model('Food', FoodSchema);
