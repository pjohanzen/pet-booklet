import { describe, expect, it } from 'vitest';
import {
  formatWeight,
  formatWeightDelta,
  kgToLb,
  lbToKg,
  parseWeightInput,
} from '../../src/lib/weight';

const kg = (text: string, unit: 'kg' | 'lb') => {
  const result = parseWeightInput(text, unit);
  return result.ok ? result.weight_kg : result.error;
};

describe('weight', () => {
  it('converts both ways', () => {
    expect(kgToLb(1)).toBeCloseTo(2.2046, 4);
    expect(lbToKg(kgToLb(7.35))).toBeCloseTo(7.35, 10);
  });

  it('stores kilograms whatever unit is typed', () => {
    expect(kg('4.2', 'kg')).toBe(4.2);
    expect(kg('4,2', 'kg')).toBe(4.2);
    expect(kg('10', 'lb')).toBe(4.5359);
  });

  it('shows the pounds that were typed, for every tenth up to 200 lb', () => {
    for (let tenth = 1; tenth <= 2000; tenth += 1) {
      const typed = (tenth / 10).toFixed(1);
      const result = parseWeightInput(typed, 'lb');
      expect(result.ok && formatWeight(result.weight_kg, 'lb')).toBe(`${typed} lb`);
    }
  });

  it('shows the pounds that were typed to two decimals at every size', () => {
    for (let hundredth = 100; hundredth <= 2000; hundredth += 1) {
      const typed = (hundredth / 100).toFixed(2);
      const result = parseWeightInput(typed, 'lb');
      const shown = result.ok ? formatWeight(result.weight_kg, 'lb') : result.error;
      const [value, unit] = shown.split(' ');
      expect(unit, typed).toBe('lb');
      expect(Number(value), typed).toBeCloseTo(hundredth / 100, 9);
      expect(value.split('.')[1].length, typed).toBeGreaterThanOrEqual(1);
      expect(value.split('.')[1].length, typed).toBeLessThanOrEqual(2);
    }
    for (const [typed, shown] of [
      ['10.25', '10.25 lb'],
      ['10.20', '10.2 lb'],
      ['12.50', '12.5 lb'],
      ['100.75', '100.75 lb'],
      ['199.99', '199.99 lb'],
      ['200.00', '200.0 lb'],
    ]) {
      const result = parseWeightInput(typed, 'lb');
      expect(result.ok && formatWeight(result.weight_kg, 'lb'), typed).toBe(shown);
    }
  });

  it('rejects what cannot be a weight', () => {
    for (const text of ['', '  ', 'abc', '0', '-3', '1e9', '4.2.1', 'Infinity', '1001']) {
      expect(typeof kg(text, 'kg')).toBe('string');
    }
    expect(typeof kg('0.00001', 'kg')).toBe('string');
  });

  it('asks instead of guessing what "1,100" means', () => {
    expect(typeof kg('1,100', 'lb')).toBe('string');
    expect(typeof kg('4,250', 'kg')).toBe('string');
    expect(kg('0,035', 'kg')).toBe(0.035);
    expect(kg('4,25', 'kg')).toBe(4.25);
  });

  it('shows small animals precisely', () => {
    expect([0.035, 0.3, 0.9995, 1.234].map((w) => formatWeight(w, 'kg'))).toEqual(['0.035 kg', '0.30 kg', '1.00 kg', '1.23 kg']);
    expect([0.035, lbToKg(1.25), lbToKg(9.2), 5].map((w) => formatWeight(w, 'lb'))).toEqual(['0.077 lb', '1.25 lb', '9.2 lb', '11.02 lb']);
    expect(formatWeightDelta(0.028, 0.032, 'kg')).toBe('+0.004 kg');
    expect(formatWeightDelta(4.1731, 4.2638, 'kg')).toBe('+0.09 kg');
    // As precise as the smaller of the two.
    expect(formatWeightDelta(0.985, 1.02, 'kg')).toBe('+0.035 kg');
    expect(formatWeightDelta(lbToKg(9.5), lbToKg(10.25), 'lb')).toBe('+0.75 lb');
  });

  it('uses the smaller weight for precision across the 1 kg and 10 lb boundaries', () => {
    expect(formatWeightDelta(0.985, 1.02, 'kg')).toBe('+0.035 kg');
    expect(formatWeightDelta(1.02, 0.985, 'kg')).toBe('-0.035 kg');
    expect(formatWeightDelta(lbToKg(9.5), lbToKg(10.25), 'lb')).toBe('+0.75 lb');
    expect(formatWeightDelta(lbToKg(10.25), lbToKg(9.5), 'lb')).toBe('-0.75 lb');
  });

  it('never shows a signed zero', () => {
    expect(formatWeightDelta(4, 4, 'kg')).toBe('0.00 kg');
    expect(formatWeightDelta(4.001, 4, 'kg')).toBe('0.00 kg');
    expect(formatWeightDelta(20, 20.002, 'lb')).toBe('0.0 lb');
    expect(formatWeightDelta(20.002, 20, 'lb')).toBe('0.0 lb');
    expect(formatWeightDelta(4, 4.3, 'kg')).toBe('+0.30 kg');
    expect(formatWeightDelta(4.3, 4, 'kg')).toBe('-0.30 kg');
  });
});
