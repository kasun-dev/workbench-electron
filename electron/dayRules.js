// Pure rules for meal days.
const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'];

const portion = (per100, grams) => (per100 * grams) / 100;

function totals(entries) {
  const t = { plannedKcal: 0, eatenKcal: 0, eatenSodium: 0, eatenCount: 0 };
  for (const e of entries) {
    t.plannedKcal += portion(e.kcal100, e.grams);
    if (!e.eaten) continue;
    t.eatenKcal += portion(e.kcal100, e.grams);
    t.eatenSodium += portion(e.sodium100, e.grams);
    t.eatenCount += 1;
  }
  for (const k of ['plannedKcal', 'eatenKcal', 'eatenSodium']) t[k] = Math.round(t[k]);
  return t;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
// Both empty means "no eating window".
function checkWindow(start, end) {
  if (!start && !end) return { eatStart: '', eatEnd: '' };
  if (!TIME.test(start) || !TIME.test(end) || start >= end) throw new Error('The eating window needs a start time before its end time');
  return { eatStart: start, eatEnd: end };
}

module.exports = { SLOTS, totals, checkWindow };
