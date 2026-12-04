const { HealthProfile } = require('../models');
const { handle, AppError, oneOf } = require('./helpers');
const { summarize, ACTIVITY } = require('../healthMath');

const range = (v, min, max, label) => {
  const n = Number(v);
  if (v === '' || v == null || !Number.isFinite(n) || n < min || n > max) throw new AppError(`Check ${label}`);
  return n;
};

function pick(p) {
  const year = new Date().getFullYear();
  const o = {
    sex: oneOf(p.sex, ['male', 'female']),
    birthYear: Math.trunc(range(p.birthYear, year - 100, year - 18, 'birth year (adults 18+ only)')),
    heightCm: range(p.heightCm, 100, 250, 'height'),
    weightKg: range(p.weightKg, 30, 350, 'current weight'),
    activity: oneOf(p.activity, Object.keys(ACTIVITY)),
    units: oneOf(p.units, ['metric', 'imperial']),
    goalType: oneOf(p.goalType, ['lose', 'gain', 'maintain']),
  };
  if (o.goalType === 'maintain') {
    o.targetWeightKg = o.weightKg;
    o.kgPerMonth = 0;
  } else {
    o.targetWeightKg = range(p.targetWeightKg, 30, 350, 'target weight');
    o.kgPerMonth = range(p.kgPerMonth, 0.1, 8, 'monthly target');
    if (o.goalType === 'lose' && o.targetWeightKg >= o.weightKg) throw new AppError('Target weight must be below your current weight');
    if (o.goalType === 'gain' && o.targetWeightKg <= o.weightKg) throw new AppError('Target weight must be above your current weight');
  }
  return o;
}

function registerHealthHandlers() {
  handle('health:get', async ({ userId }) => {
    const profile = await HealthProfile.findOne({ user: userId }).lean();
    return { profile, summary: profile ? summarize(profile) : null };
  });

  handle('health:preview', async ({ payload }) => summarize(pick(payload)));

  handle('health:save', async ({ userId, payload }) => {
    const data = pick(payload);
    const profile = await HealthProfile.findOneAndUpdate(
      { user: userId }, { $set: data }, { new: true, upsert: true, runValidators: true }
    ).lean();
    return { profile, summary: summarize(profile) };
  });
}

module.exports = { registerHealthHandlers, pickProfile: pick };
