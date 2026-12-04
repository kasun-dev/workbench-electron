export const LB_PER_KG = 2.2046226218;
export const CM_PER_IN = 2.54;

export const kgToLb = (kg) => kg * LB_PER_KG;
export const lbToKg = (lb) => lb / LB_PER_KG;

export function cmToFtIn(cm) {
  const total = Math.round((cm / CM_PER_IN) * 10) / 10;
  const ft = Math.floor(total / 12);
  return { ft, inch: Math.round((total - ft * 12) * 10) / 10 };
}
export const ftInToCm = (ft, inch) => (Number(ft) * 12 + Number(inch)) * CM_PER_IN;
