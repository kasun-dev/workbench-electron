const test = require('node:test');
const assert = require('node:assert');
const { summarize } = require('../electron/healthMath');

const now = new Date('2026-12-04T00:00:00Z');
const base = { sex: 'male', birthYear: 1996, heightCm: 170, weightKg: 80, activity: 'light', goalType: 'lose', targetWeightKg: 70, kgPerMonth: 2 };

test('matches the worked example in the plan', () => {
  const s = summarize(base, now);
  assert.strictEqual(s.bmi, 27.7);
  assert.strictEqual(s.maintenance, 2362);
  assert.strictEqual(s.target, 1848);
  assert.strictEqual(s.expectedKgPerMonth, 2);
  assert.ok(s.finishDate > '2027-04');
});
test('caps the daily deficit at 1000 kcal', () => {
  const s = summarize({ ...base, weightKg: 120, targetWeightKg: 90, kgPerMonth: 8 }, now);
  assert.strictEqual(s.dailyChange, -1000);
  assert.strictEqual(s.warnings.length, 1);
});
test('never goes below the safe minimum', () => {
  const s = summarize({ ...base, sex: 'female', heightCm: 155, weightKg: 60, activity: 'sedentary', targetWeightKg: 50, kgPerMonth: 4 }, now);
  assert.strictEqual(s.target, 1200);
});
test('refuses a cut below a healthy weight', () => {
  const s = summarize({ ...base, targetWeightKg: 45 }, now);
  assert.strictEqual(s.target, s.maintenance);
  assert.strictEqual(s.finishDate, null);
});
test('gain adds calories', () => {
  assert.ok(summarize({ ...base, goalType: 'gain', targetWeightKg: 85 }, now).dailyChange > 0);
});
