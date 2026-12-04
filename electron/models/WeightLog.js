const { Schema, model } = require('mongoose');

const WeightLogSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    weightKg: { type: Number, required: true, min: 30, max: 350 },
  },
  { timestamps: true }
);
WeightLogSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = model('WeightLog', WeightLogSchema);
