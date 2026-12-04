const { Schema, model } = require('mongoose');

const num = (min, max) => ({ type: Number, required: true, min, max });

// Personal Health is deliberately separate from the work models.
const HealthProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    sex: { type: String, enum: ['male', 'female'], required: true },
    birthYear: num(1900, 2100),
    heightCm: num(100, 250),
    weightKg: num(30, 350),
    activity: { type: String, enum: ['sedentary', 'light', 'moderate', 'very'], required: true },
    units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
    goalType: { type: String, enum: ['lose', 'gain', 'maintain'], required: true },
    targetWeightKg: num(30, 350),
    kgPerMonth: num(0, 8),
    eatStart: { type: String, default: '' },
    eatEnd: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = model('HealthProfile', HealthProfileSchema);
