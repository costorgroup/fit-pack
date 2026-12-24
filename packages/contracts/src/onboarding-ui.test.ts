import { describe, expect, it } from 'vitest';
import {
  groupFoodTiles,
  ONBOARDING_SCREENS,
  ONBOARDING_SECTIONS,
  onboardingScreenLabel,
  sectionProgress,
} from './onboarding-ui';

describe('onboarding stepper', () => {
  it('names every screen it lists', () => {
    for (const step of ONBOARDING_SECTIONS.flatMap((s) => s.steps)) {
      const screens = ONBOARDING_SCREENS[step]!;
      expect(screens.base.length).toBeGreaterThan(0);
      for (const key of screens.base) expect(screens.labels[key]).toBeTruthy();
    }
    expect(onboardingScreenLabel('DELIVERY_WINDOW', 'some-id', 1, 2)).toBe('Termin 2');
    expect(onboardingScreenLabel('DELIVERY_WINDOW', 'some-id', 0, 1)).toBe('Termin');
  });

  it('never empties a finished section when the customer goes back', () => {
    const steps = ['PREFERENCES', 'ALLERGEN_SAFETY'];
    const done = new Set(steps);
    expect(sectionProgress(steps, done, { PREFERENCES: { count: 1, of: 2 } })).toBe(1);
    expect(sectionProgress(steps, new Set(['PREFERENCES']), {})).toBe(0.5);
    const first = sectionProgress(steps, new Set(), { PREFERENCES: { count: 1, of: 2 } });
    const second = sectionProgress(steps, new Set(), { PREFERENCES: { count: 2, of: 2 } });
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
  });
});

describe('foods a customer does not eat', () => {
  const tile = (id: string, name: string, category: string | null) => ({
    id,
    name,
    category,
    illustration: null,
    svgMarkup: null,
  });

  it('groups by category in the given order and shortens names', () => {
    const groups = groupFoodTiles([
      tile('1', 'Losos, file', 'Meso i riba'),
      tile('2', 'Jaja', 'Mleko i jaja'),
      tile('3', 'Tuna, komadi (oceđena)', 'Meso i riba'),
      tile('4', 'Tofu', null),
    ]);
    expect(groups.map((g) => [g.name, g.tiles.map((t) => t.label)])).toEqual([
      ['Meso i riba', ['Losos', 'Tuna']],
      ['Mleko i jaja', ['Jaja']],
      ['Ostalo', ['Tofu']],
    ]);
  });

  it('keeps full names that would read the same', () => {
    const [group] = groupFoodTiles([
      tile('1', 'Losos, file', 'Riba'),
      tile('2', 'Losos, dimljeni', 'Riba'),
    ]);
    expect(group!.tiles.map((t) => t.label)).toEqual(['Losos, file', 'Losos, dimljeni']);
  });
});
