import { describe, expect, it } from 'vitest';
import { nextState, stateAfterSave } from './onboarding.service.js';

describe('nextState', () => {
  it('advances to the following step', () => {
    expect(nextState('NOT_STARTED', 'PROFILE')).toBe('ADDRESS');
    expect(nextState('ADDRESS', 'ADDRESS')).toBe('PREFERENCES');
  });

  it('does not move backwards when an earlier step is edited', () => {
    expect(nextState('PREFERENCES', 'PROFILE')).toBe('PREFERENCES');
  });

  it('completes after review', () => {
    expect(nextState('REVIEW', 'REVIEW')).toBe('COMPLETE');
  });
});

describe('stateAfterSave', () => {
  it('moves forward like nextState when nothing changed', () => {
    expect(stateAfterSave('REVIEW', 'MEAL_PREFERENCES', false)).toBe('REVIEW');
    expect(stateAfterSave('MEAL_PREFERENCES', 'MEAL_PREFERENCES', true)).toBe('DELIVERY_MODE');
  });

  it('rewinds to the first dependent step when an answer changed', () => {
    expect(stateAfterSave('REVIEW', 'MEAL_PREFERENCES', true)).toBe('DELIVERY_MODE');
    expect(stateAfterSave('COMPLETE', 'DELIVERY_MODE', true)).toBe('DELIVERY_WINDOW');
    expect(stateAfterSave('COMPLETE', 'ALLERGEN_SAFETY', true)).toBe('REVIEW');
    expect(stateAfterSave('COMPLETE', 'PROFILE', true)).toBe('COMPLETE');
  });
});
