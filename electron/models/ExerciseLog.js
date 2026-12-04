const { Schema, model } = require('mongoose');
const { MET } = require('../progressRules');

const ExerciseLogSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    activity: { type: String, enum: Object.keys(MET), required: true },
    minutes: { type: Number, required: true, min: 1, max: 600 },
    kcal: { type: Number, required: true, min: 0, max: 5000 },
  },
  { timestamps: true }
);
ExerciseLogSchema.index({ user: 1, date: 1 });

module.exports = model('ExerciseLog', ExerciseLogSchema);
