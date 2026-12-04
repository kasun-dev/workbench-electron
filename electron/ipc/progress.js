const { WeightLog, ExerciseLog, HealthDay, MealEntry, HealthProfile } = require('../models');
const { handle, AppError, oneOf, oid, dateStr } = require('./helpers');
const rules = require('../progressRules');

const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const pastDate = (v) => { const d = dateStr(v); if (d > today()) throw new AppError('The date cannot be in the future'); return d; };
const range = (v, min, max, label) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new AppError(`${label} must be between ${min} and ${max}`);
  return n;
};
const FLOOR = { male: 1500, female: 1200 };

async function assertOpen(userId, date) {
  if (await HealthDay.exists({ user: userId, date })) throw new AppError('That day is complete. Reopen it on Today first.');
}

async function overview(userId) {
  const now = today();
  // far enough back for this month, this week and the week before each
  const since = rules.addDays(rules.monthStart(now), -14);
  const [profile, weights, exercise, days, meals] = await Promise.all([
    HealthProfile.findOne({ user: userId }).lean(),
    WeightLog.find({ user: userId }).sort({ date: -1 }).limit(120).lean(),
    ExerciseLog.find({ user: userId, date: { $gte: since } }).sort({ date: -1 }).lean(),
    HealthDay.find({ user: userId, date: { $gte: since } }).lean(),
    MealEntry.find({ user: userId, date: { $gte: since }, eaten: true }).lean(),
  ]);
  const rows = rules.dayRows(days, meals, exercise);
  const week = rules.periodStats(rows, weights, rules.weekStart(now), now);
  const month = rules.periodStats(rows, weights, rules.monthStart(now), now);
  const average = rules.average(weights, rules.addDays(now, -6), now);
  return {
    units: profile?.units || 'metric',
    activity: profile?.activity || null,
    periods: { today: rules.periodStats(rows, weights, now, now), week, month },
    rows: rows.filter((r) => r.date >= rules.monthStart(now)),
    weights: weights.slice(0, 14),
    exercise: exercise.slice(0, 14),
    average: average == null ? null : Math.round(average * 10) / 10,
    // offer a new target once the weekly average has moved 2 kg from the profile weight
    suggestWeight: profile && average != null && Math.abs(average - profile.weightKg) >= 2 ? Math.round(average * 10) / 10 : null,
    lowIntake: !!profile && week.days >= 3 && week.averageEaten < FLOOR[profile.sex],
  };
}

function registerProgressHandlers() {
  handle('progress:get', async ({ userId }) => overview(userId));

  handle('progress:saveWeight', async ({ userId, payload }) => {
    const date = pastDate(payload.date);
    const weightKg = Math.round(range(payload.weightKg, 30, 350, 'Weight (kg)') * 100) / 100;
    await WeightLog.updateOne({ user: userId, date }, { $set: { weightKg } }, { upsert: true });
    return overview(userId);
  });
  handle('progress:deleteWeight', async ({ userId, payload }) => {
    await WeightLog.deleteOne({ _id: oid(payload.id), user: userId });
    return overview(userId);
  });

  handle('progress:addExercise', async ({ userId, payload }) => {
    const date = pastDate(payload.date);
    await assertOpen(userId, date);
    const activity = oneOf(payload.activity, Object.keys(rules.MET));
    const minutes = range(payload.minutes, 1, 600, 'Minutes');
    let kcal;
    if (payload.kcal === '' || payload.kcal == null) {
      const [latest, profile] = await Promise.all([
        WeightLog.findOne({ user: userId }).sort({ date: -1 }).lean(),
        HealthProfile.findOne({ user: userId }).lean(),
      ]);
      const weightKg = latest?.weightKg ?? profile?.weightKg;
      if (!weightKg) throw new AppError('Save your profile or a weight first');
      kcal = rules.exerciseKcal(activity, minutes, weightKg);
    } else kcal = Math.round(range(payload.kcal, 0, 5000, 'Calories burned'));
    await ExerciseLog.create({ user: userId, date, activity, minutes, kcal });
    return overview(userId);
  });
  handle('progress:deleteExercise', async ({ userId, payload }) => {
    const entry = await ExerciseLog.findOne({ _id: oid(payload.id), user: userId });
    if (entry) { await assertOpen(userId, entry.date); await entry.deleteOne(); }
    return overview(userId);
  });

  handle('progress:useAverageWeight', async ({ userId }) => {
    const { suggestWeight } = await overview(userId);
    if (suggestWeight == null) throw new AppError('No update is needed');
    const p = await HealthProfile.findOne({ user: userId });
    p.weightKg = suggestWeight;
    const reached = (p.goalType === 'lose' && suggestWeight <= p.targetWeightKg) || (p.goalType === 'gain' && suggestWeight >= p.targetWeightKg);
    if (reached || p.goalType === 'maintain') { p.goalType = 'maintain'; p.targetWeightKg = suggestWeight; p.kgPerMonth = 0; }
    await p.save();
    return overview(userId);
  });
}

module.exports = { registerProgressHandlers };
