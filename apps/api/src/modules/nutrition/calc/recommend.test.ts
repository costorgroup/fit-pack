import { describe, expect, it } from 'vitest';
import { fitPackages, slotKey } from './recommend.js';

const averages = new Map([
  [slotKey('BREAKFAST', 'STANDARD'), 450],
  [slotKey('LUNCH', 'STANDARD'), 650],
  [slotKey('DINNER', 'STANDARD'), 600],
  [slotKey('BREAKFAST', 'LARGE'), 600],
  [slotKey('LUNCH', 'LARGE'), 870],
  [slotKey('DINNER', 'LARGE'), 800],
]);
const packages = [
  {
    id: 'lunch',
    name: 'Ručak',
    slots: [{ code: 'LUNCH', quantity: 1 }],
    tiers: ['STANDARD', 'LARGE'] as ('STANDARD' | 'LARGE')[],
  },
  {
    id: 'trio',
    name: 'Trio',
    slots: [
      { code: 'BREAKFAST', quantity: 1 },
      { code: 'LUNCH', quantity: 1 },
      { code: 'DINNER', quantity: 1 },
    ],
    tiers: ['STANDARD', 'LARGE'] as ('STANDARD' | 'LARGE')[],
  },
  {
    id: 'snack',
    name: 'Užine',
    slots: [{ code: 'SNACK_1', quantity: 2 }],
    tiers: ['STANDARD'] as ('STANDARD' | 'LARGE')[],
  },
];

describe('fitPackages', () => {
  it('estimates each package from slot averages and picks the fullest fit up to 105%', () => {
    const { options, recommended } = fitPackages(packages, averages, 2300);
    expect(options.map((o) => [o.packageTemplateId, o.portionTier, o.estimatedKcal])).toEqual([
      ['lunch', 'STANDARD', 650],
      ['lunch', 'LARGE', 870],
      ['trio', 'STANDARD', 1700],
      ['trio', 'LARGE', 2270],
    ]);
    expect(recommended).toMatchObject({
      packageTemplateId: 'trio',
      portionTier: 'LARGE',
      coveragePercent: 99,
    });
  });

  it('falls back to the option closest to 85% when nothing fits', () => {
    const { recommended } = fitPackages(packages, averages, 4000);
    expect(recommended).toMatchObject({ packageTemplateId: 'trio', portionTier: 'LARGE' });
  });

  it('skips packages whose slots have no nutrition data', () => {
    const { options } = fitPackages(packages, averages, 2000);
    expect(options.some((o) => o.packageTemplateId === 'snack')).toBe(false);
  });
});
