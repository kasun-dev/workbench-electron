// Pure Personal Health formulas. Everything is metric (kg, cm).
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 };
const KCAL_PER_KG = 7700;
const DAYS_PER_MONTH = 30;
const MAX_ADJUST = 1000; // kcal/day, deficit or surplus
const FLOOR = { male: 1500, female: 1200 };
const HEALTHY_MIN_BMI = 18.5;

const bmi = (kg, cm) => kg / (cm / 100) ** 2;

// Mifflin-St Jeor
const restingKcal = ({ sex, weightKg, heightCm, age }) =>
  10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);

const bmiBand = (v) => (v < HEALTHY_MIN_BMI ? 'Underweight' : v < 25 ? 'Healthy range' : v < 30 ? 'Overweight' : 'Obese');

function summarize(p, now = new Date()) {
  const age = now.getFullYear() - p.birthYear;
  const value = bmi(p.weightKg, p.heightCm);
  const resting = restingKcal({ ...p, age });
  const maintenance = resting * ACTIVITY[p.activity];
  const warnings = [];

  let goal = p.goalType;
  const minKg = HEALTHY_MIN_BMI * (p.heightCm / 100) ** 2;
  if (goal === 'lose' && (p.targetWeightKg < minKg || value < HEALTHY_MIN_BMI)) {
    warnings.push('That goal goes below a healthy weight for your height, so no calorie cut is suggested.');
    goal = 'maintain';
  }

  let target = maintenance;
  if (goal !== 'maintain') {
    const wanted = (p.kgPerMonth * KCAL_PER_KG) / DAYS_PER_MONTH;
    const adjust = Math.min(wanted, MAX_ADJUST);
    if (wanted > MAX_ADJUST) warnings.push('Your monthly target is too fast. The daily change is limited to 1,000 kcal.');
    if (goal === 'gain') target = maintenance + adjust;
    else {
      const floor = FLOOR[p.sex];
      target = maintenance - adjust;
      if (target < floor) {
        target = Math.min(floor, maintenance);
        warnings.push(`The target is held at the safe minimum, so progress will be slower than planned.`);
      }
    }
  }

  const kgPerMonth = (Math.abs(target - maintenance) * DAYS_PER_MONTH) / KCAL_PER_KG;
  const remaining = goal === 'lose' ? p.weightKg - p.targetWeightKg : goal === 'gain' ? p.targetWeightKg - p.weightKg : 0;
  let finishDate = null;
  if (remaining > 0 && kgPerMonth > 0) {
    const d = new Date(now.getTime() + (remaining / kgPerMonth) * DAYS_PER_MONTH * 864e5);
    finishDate = d.toISOString().slice(0, 10);
  }

  return {
    age,
    bmi: Math.round(value * 10) / 10,
    bmiBand: bmiBand(value),
    resting: Math.round(resting),
    maintenance: Math.round(maintenance),
    target: Math.round(target),
    dailyChange: Math.round(target - maintenance),
    expectedKgPerMonth: Math.round(kgPerMonth * 10) / 10,
    finishDate,
    warnings,
  };
}

module.exports = { ACTIVITY, bmi, restingKcal, bmiBand, summarize };
