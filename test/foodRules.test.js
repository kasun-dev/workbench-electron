const test = require('node:test');
const assert = require('node:assert');
const { checkPer100, nameKey } = require('../electron/foodRules');

const rice = { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, sodium: 1 };

test('accepts sensible values and number strings', () => {
  assert.deepStrictEqual(checkPer100({ ...rice, kcal: '130' }), rice);
});
test('rejects impossible or missing values', () => {
  assert.throws(() => checkPer100({ ...rice, kcal: 1200 }));
  assert.throws(() => checkPer100({ ...rice, fat: -1 }));
  assert.throws(() => checkPer100({ ...rice, sodium: '' }));
  assert.throws(() => checkPer100({ ...rice, protein: 60, carbs: 60 }));
});
test('treats names that differ only in case or spacing as the same', () => {
  assert.strictEqual(nameKey('  Red   Rice '), nameKey('red rice'));
});
