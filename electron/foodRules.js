// Pure rules for foods. All nutrient values are per 100 g.
const LIMITS = { kcal: 900, protein: 100, carbs: 100, fat: 100, sodium: 40000 };
const SOURCES = ['ai', 'edited', 'manual'];

function checkPer100(input = {}) {
  const out = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const raw = input[key];
    const n = Number(raw);
    if (raw === '' || raw == null || !Number.isFinite(n) || n < 0 || n > max) {
      throw new Error(`Check ${key}: it must be between 0 and ${max} per 100 g`);
    }
    out[key] = Math.round(n * 10) / 10;
  }
  if (out.protein + out.carbs + out.fat > 105) throw new Error('Protein, carbs and fat add up to more than 100 g');
  return out;
}

const nameKey = (name) => String(name).trim().replace(/\s+/g, ' ').toLowerCase();

module.exports = { LIMITS, SOURCES, checkPer100, nameKey };
