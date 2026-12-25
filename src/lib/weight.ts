export type WeightUnit = 'kg' | 'lb';

const KG_PER_LB = 0.45359237;
const MAX_WEIGHT_KG = 1000;

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/**
 * Two decimals of a kilogram say little about a hamster, so small weights get more.
 * Pounds keep two decimals at every size, so what was typed comes back as typed.
 */
function format(value: number, unit: WeightUnit, weight: number): string {
  const decimals = unit === 'kg' ? 2 : 1;
  const extra = weight < 1 ? 3 : 2;
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: extra,
    useGrouping: false,
  })} ${unit}`;
}

const inUnit = (kg: number, unit: WeightUnit) =>
  unit === 'lb' ? kgToLb(kg) : kg;

export function formatWeight(weightKg: number, unit: WeightUnit): string {
  const weight = inUnit(weightKg, unit);
  return format(weight, unit, weight);
}

export function formatWeightDelta(
  fromKg: number,
  toKg: number,
  unit: WeightUnit
): string {
  const from = inUnit(fromKg, unit);
  const to = inUnit(toKg, unit);
  const text = format(Math.abs(to - from), unit, Math.min(from, to));
  const sign = parseFloat(text) === 0 ? '' : to > from ? '+' : '-';
  return sign + text;
}

export function parseWeightInput(
  text: string,
  unit: WeightUnit
): { ok: true; weight_kg: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (/^[1-9]\d{0,2},\d{3}$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Use a point for decimals, and no comma between thousands.',
    };
  }
  const normalized = trimmed.replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(normalized)) {
    return { ok: false, error: `Enter the weight as a number in ${unit}.` };
  }
  const typed = Number(normalized);
  const kg = unit === 'lb' ? lbToKg(typed) : typed;
  // Four decimals keep every tenth of a pound exact when it is shown again.
  const weight_kg = Math.round(kg * 10000) / 10000;
  if (weight_kg <= 0) {
    return { ok: false, error: 'The weight has to be more than zero.' };
  }
  if (weight_kg > MAX_WEIGHT_KG) {
    return {
      ok: false,
      error: `That looks too heavy. Check the number and the unit (${unit}).`,
    };
  }
  return { ok: true, weight_kg };
}
