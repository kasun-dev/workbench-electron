const test = require('node:test');
const assert = require('node:assert');
const r = require('../electron/progressRules');

test('week starts on Monday', () => {
  assert.strictEqual(r.weekStart('2026-12-04'), '2026-11-30');
  assert.strictEqual(r.weekStart('2026-12-06'), '2026-11-30');
  assert.strictEqual(r.weekStart('2026-12-07'), '2026-12-07');
});
test('exercise counts only calories above resting', () => {
  assert.strictEqual(r.exerciseKcal('walk_fast', 60, 80), 320);
});
test('deficit uses completed days only and includes exercise', () => {
  const rows = r.dayRows(
    [{ date: '2026-12-01', maintenance: 2360, target: 1850 }],
    [{ date: '2026-12-01', eaten: true, kcal100: 100, grams: 1800 }, { date: '2026-12-02', eaten: true, kcal100: 100, grams: 500 }],
    [{ date: '2026-12-01', kcal: 200 }]
  );
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].deficit, 760);
  const s = r.periodStats(rows, [], '2026-11-30', '2026-12-04');
  assert.strictEqual(s.expectedKg, -0.1);
  assert.strictEqual(s.actualKg, null);
});
test('actual change compares weekly averages and needs a baseline', () => {
  const weights = [{ date: '2026-11-25', weightKg: 81 }, { date: '2026-11-28', weightKg: 81 }, { date: '2026-12-03', weightKg: 80 }];
  assert.strictEqual(r.actualChange(weights, '2026-11-30', '2026-12-04'), -1);
  assert.strictEqual(r.actualChange(weights.slice(2), '2026-11-30', '2026-12-04'), null);
});
