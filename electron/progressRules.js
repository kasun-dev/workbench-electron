// Pure rules for progress. Dates are YYYY-MM-DD strings; weights are kg.
const KCAL_PER_KG = 7700;
const MET = { walk_easy: 3, walk_brisk: 4.3, walk_fast: 5, cycle: 6.8, run: 8.3, strength: 3.5, other: 4 };

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekStart = (date) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7)); // Monday
const monthStart = (date) => `${date.slice(0, 7)}-01`;

// Calories on top of resting, so it is not counted twice with maintenance.
const exerciseKcal = (activity, minutes, weightKg) => Math.round(((MET[activity] - 1) * weightKg * minutes) / 60);

function average(weights, from, to) {
  const rows = weights.filter((w) => w.date >= from && w.date <= to);
  return rows.length ? rows.reduce((a, w) => a + w.weightKg, 0) / rows.length : null;
}

// Change in the 7-day average. Falls back to first week vs last week when nothing was logged before the period.
function actualChange(weights, from, to) {
  const end = average(weights, addDays(to, -6) > from ? addDays(to, -6) : from, to);
  let start = average(weights, addDays(from, -7), addDays(from, -1));
  if (start == null && addDays(from, 6) < addDays(to, -6)) start = average(weights, from, addDays(from, 6));
  return start == null || end == null ? null : Math.round((end - start) * 10) / 10;
}

// One row per completed day. Days not marked complete are left out entirely.
function dayRows(days, meals, exercise) {
  return days.map((d) => {
    const eaten = Math.round(meals.filter((m) => m.date === d.date && m.eaten).reduce((a, m) => a + (m.kcal100 * m.grams) / 100, 0));
    const burned = exercise.filter((x) => x.date === d.date).reduce((a, x) => a + x.kcal, 0);
    return { date: d.date, eaten, burned, deficit: d.maintenance + burned - eaten, planned: d.maintenance - d.target };
  }).sort((a, b) => (a.date < b.date ? 1 : -1));
}

// Positive deficit means weight should go down, so expected change is negative.
function periodStats(rows, weights, from, to) {
  const inside = rows.filter((r) => r.date >= from && r.date <= to);
  const sum = (k) => inside.reduce((a, r) => a + r[k], 0);
  const toKg = (kcal) => Math.round((-kcal / KCAL_PER_KG) * 100) / 100 || 0;
  return {
    from, to,
    days: inside.length,
    deficit: sum('deficit'),
    plannedDeficit: sum('planned'),
    averageEaten: inside.length ? Math.round(sum('eaten') / inside.length) : null,
    plannedKg: toKg(sum('planned')),
    expectedKg: toKg(sum('deficit')),
    actualKg: actualChange(weights, from, to),
  };
}

module.exports = { MET, addDays, weekStart, monthStart, exerciseKcal, average, actualChange, dayRows, periodStats };
