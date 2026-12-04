const { MealEntry, HealthDay, HealthProfile, Food } = require('../models');
const { handle, AppError, oneOf, oid, dateStr } = require('./helpers');
const { summarize } = require('../healthMath');
const { SLOTS, totals, checkWindow } = require('../dayRules');

const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const grams = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 1 || n > 2000) throw new AppError('Grams must be between 1 and 2000');
  return n;
};
const notFuture = (date) => { if (date > today()) throw new AppError('You can plan a future day, but not mark it as eaten or complete'); };

// A completed day is locked so its totals cannot change by accident.
async function assertOpen(userId, date) {
  if (await HealthDay.exists({ user: userId, date })) throw new AppError('This day is complete. Reopen it to make changes.');
}

async function dayView(userId, date) {
  const [entries, done, profile] = await Promise.all([
    MealEntry.find({ user: userId, date }).sort('createdAt').lean(),
    HealthDay.findOne({ user: userId, date }).lean(),
    HealthProfile.findOne({ user: userId }).lean(),
  ]);
  const now = profile ? summarize(profile) : null;
  return {
    date,
    entries,
    totals: totals(entries),
    complete: !!done,
    target: done?.target ?? now?.target ?? null,
    maintenance: done?.maintenance ?? now?.maintenance ?? null,
    hasProfile: !!profile,
    eatStart: profile?.eatStart || '',
    eatEnd: profile?.eatEnd || '',
  };
}

async function findEntry(userId, id) {
  const entry = await MealEntry.findOne({ _id: oid(id), user: userId });
  if (!entry) throw new AppError('Entry not found', 'NOT_FOUND');
  await assertOpen(userId, entry.date);
  return entry;
}

function registerMealHandlers() {
  handle('meals:day', async ({ userId, payload }) => dayView(userId, dateStr(payload.date)));

  handle('meals:add', async ({ userId, payload }) => {
    const date = dateStr(payload.date);
    await assertOpen(userId, date);
    if (payload.eaten) notFuture(date);
    const food = await Food.findOne({ _id: oid(payload.foodId), user: userId }).lean();
    if (!food) throw new AppError('Food not found', 'NOT_FOUND');
    await MealEntry.create({
      user: userId, date, slot: oneOf(payload.slot, SLOTS), name: food.name, grams: grams(payload.grams),
      kcal100: food.per100.kcal, sodium100: food.per100.sodium, eaten: !!payload.eaten,
    });
    return dayView(userId, date);
  });

  handle('meals:update', async ({ userId, payload }) => {
    const entry = await findEntry(userId, payload.id);
    if (payload.grams !== undefined) entry.grams = grams(payload.grams);
    if (payload.eaten !== undefined) { if (payload.eaten) notFuture(entry.date); entry.eaten = !!payload.eaten; }
    await entry.save();
    return dayView(userId, entry.date);
  });

  handle('meals:delete', async ({ userId, payload }) => {
    const entry = await findEntry(userId, payload.id);
    await entry.deleteOne();
    return dayView(userId, entry.date);
  });

  handle('meals:copy', async ({ userId, payload }) => {
    const from = dateStr(payload.from), to = dateStr(payload.to);
    await assertOpen(userId, to);
    if (await MealEntry.exists({ user: userId, date: to })) throw new AppError('This day already has food. Remove it first.');
    const source = await MealEntry.find({ user: userId, date: from }).sort('createdAt').lean();
    if (!source.length) throw new AppError('There is nothing to copy from that day');
    await MealEntry.insertMany(source.map(({ slot, name, grams: g, kcal100, sodium100 }) => (
      { user: userId, date: to, slot, name, grams: g, kcal100, sodium100, eaten: false }
    )));
    return dayView(userId, to);
  });

  handle('meals:complete', async ({ userId, payload }) => {
    const date = dateStr(payload.date);
    if (!payload.complete) {
      await HealthDay.deleteOne({ user: userId, date });
      return dayView(userId, date);
    }
    notFuture(date);
    const view = await dayView(userId, date);
    if (!view.hasProfile) throw new AppError('Save your profile in Goals & profile first');
    if (!view.totals.eatenCount) throw new AppError('Tick what you ate before completing the day');
    if (!view.complete) await HealthDay.create({ user: userId, date, maintenance: view.maintenance, target: view.target });
    return dayView(userId, date);
  });

  handle('meals:window', async ({ userId, payload }) => {
    let window;
    try { window = checkWindow(payload.start, payload.end); } catch (e) { throw new AppError(e.message); }
    const r = await HealthProfile.updateOne({ user: userId }, { $set: window });
    if (!r.matchedCount) throw new AppError('Save your profile in Goals & profile first');
    return window;
  });
}

module.exports = { registerMealHandlers };
