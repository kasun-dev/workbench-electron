const test = require('node:test');
const assert = require('node:assert');
const { totals, checkWindow } = require('../electron/dayRules');

test('only ticked food counts as eaten', () => {
  const t = totals([
    { grams: 150, kcal100: 130, sodium100: 2, eaten: true },
    { grams: 200, kcal100: 100, sodium100: 300, eaten: false },
  ]);
  assert.deepStrictEqual(t, { plannedKcal: 395, eatenKcal: 195, eatenSodium: 3, eatenCount: 1 });
});
test('eating window is optional but must be in order', () => {
  assert.deepStrictEqual(checkWindow('', ''), { eatStart: '', eatEnd: '' });
  assert.strictEqual(checkWindow('11:00', '19:00').eatEnd, '19:00');
  assert.throws(() => checkWindow('19:00', '11:00'));
  assert.throws(() => checkWindow('11:00', ''));
});
