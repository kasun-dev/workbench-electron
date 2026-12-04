const { Schema, model } = require('mongoose');

// One record per completed day, keeping the numbers that applied on that day.
const HealthDaySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    maintenance: { type: Number, required: true },
    target: { type: Number, required: true },
  },
  { timestamps: true }
);
HealthDaySchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = model('HealthDay', HealthDaySchema);
