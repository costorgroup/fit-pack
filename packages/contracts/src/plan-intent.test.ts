import { describe, expect, it } from 'vitest';
import { parsePlanIntent, planIntentQuery, type TPlanIntent } from './plan-intent';

const query = (text: string) => {
  const pairs = new Map(text.split('&').map((p) => p.split('=') as [string, string]));
  return { get: (key: string) => pairs.get(key) ?? null };
};

describe('plan choice carried from the website to sign-up', () => {
  it('survives the link', () => {
    const intent: TPlanIntent = {
      programId: '3ccb9ef6-d0a7-4832-af0d-5c18ddcb188b',
      sex: 'MALE',
      tier: 'KCAL_2600',
      kind: 'PARTIAL',
      mealDays: 15,
    };
    expect(parsePlanIntent(query(planIntentQuery(intent)))).toEqual(intent);
  });

  it('drops what it does not know', () => {
    expect(parsePlanIntent(query(''))).toBeNull();
    expect(parsePlanIntent(query('ishrana=<script>&kcal=9999&dana=-3&pol=x'))).toBeNull();
    expect(parsePlanIntent(query('kcal=1300&dana=abc'))).toEqual({
      programId: null,
      sex: null,
      tier: 'KCAL_1300',
      kind: null,
      mealDays: null,
    });
  });
});
