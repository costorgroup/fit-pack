import { describe, expect, it } from 'vitest';
import { dec } from './decimal.js';
import { convertQuantity, toBaseUnit, UnitConversionError } from './units.js';

const none = { densityGPerMl: null, pieceWeightG: null };

describe('unit normalization', () => {
  it('converts kg ↔ g and L ↔ ml exactly', () => {
    expect(toBaseUnit(dec('1.25'), 'KG').quantity.toString()).toBe('1250');
    expect(convertQuantity(dec('0.5'), 'L', 'ML', none).toString()).toBe('500');
    expect(convertQuantity(dec(250), 'G', 'G', none).toString()).toBe('250');
  });

  it('crosses mass and volume only with a measured density', () => {
    const oil = { densityGPerMl: dec('0.91'), pieceWeightG: null };
    expect(convertQuantity(dec(100), 'ML', 'G', oil).toString()).toBe('91');
    expect(convertQuantity(dec(91), 'G', 'ML', oil).toString()).toBe('100');
    expect(() => convertQuantity(dec(100), 'ML', 'G', none)).toThrow(UnitConversionError);
  });

  it('crosses pieces and grams only with a measured piece weight', () => {
    const egg = { densityGPerMl: null, pieceWeightG: dec('60') };
    expect(convertQuantity(dec(3), 'PIECE', 'G', egg).toString()).toBe('180');
    expect(convertQuantity(dec('0.12'), 'KG', 'PIECE', egg).toString()).toBe('2');
    expect(() => convertQuantity(dec(3), 'PIECE', 'G', none)).toThrow(/pieceWeightG/);
  });

  it('never assumes grams equal millilitres', () => {
    expect(() => convertQuantity(dec(1), 'G', 'ML', none)).toThrow(/densityGPerMl/);
  });
});
