import { describe, expect, it } from 'vitest';
import {
  configurationFor,
  diffSnapshots,
  nextCategoryVersions,
  type TSnapshot,
  type TSnapshotDefinition,
} from './snapshot.js';

const entry = (over: Partial<TSnapshotDefinition> = {}): TSnapshotDefinition => ({
  id: 'd1',
  name: '_pk_id',
  label: 'Merenje',
  provider: 'FitPack',
  party: 'FIRST_PARTY',
  technology: 'HTTP_COOKIE',
  purpose: 'Broji posete',
  integrationKey: null,
  privacyPolicyUrl: null,
  domain: null,
  path: '/',
  durationUnit: 'MONTHS',
  durationValue: 13,
  applications: ['WEBSITE'],
  ...over,
});

const snapshot = (
  analytics: TSnapshotDefinition[],
  necessary: TSnapshotDefinition[] = [],
): TSnapshot => ({
  categories: [
    {
      key: 'necessary',
      label: 'N',
      description: 'n',
      required: true,
      sortOrder: 1,
      definitions: necessary,
    },
    {
      key: 'analytics',
      label: 'A',
      description: 'a',
      required: false,
      sortOrder: 2,
      definitions: analytics,
    },
  ],
});

describe('diffSnapshots', () => {
  it('treats a new optional entry as material', () => {
    const changes = diffSnapshots(snapshot([]), snapshot([entry()]));
    expect(changes).toEqual([
      expect.objectContaining({ kind: 'ENTRY_ADDED', categoryKey: 'analytics', material: true }),
    ]);
  });

  it('treats a new provider or longer retention as material, a reworded purpose as not', () => {
    expect(
      diffSnapshots(snapshot([entry()]), snapshot([entry({ provider: 'Drugi' })]))[0],
    ).toMatchObject({
      kind: 'ENTRY_CHANGED',
      material: true,
    });
    expect(
      diffSnapshots(snapshot([entry()]), snapshot([entry({ durationValue: 24 })]))[0],
    ).toMatchObject({
      material: true,
    });
    expect(
      diffSnapshots(snapshot([entry()]), snapshot([entry({ purpose: 'Broji posete sajta' })]))[0],
    ).toMatchObject({
      kind: 'ENTRY_TEXT',
      material: false,
    });
  });

  it('never asks for consent again because of necessary entries or removals', () => {
    expect(diffSnapshots(snapshot([]), snapshot([], [entry()]))[0]).toMatchObject({
      material: false,
    });
    expect(diffSnapshots(snapshot([entry()]), snapshot([]))[0]).toMatchObject({
      kind: 'ENTRY_REMOVED',
      material: false,
    });
  });

  it('reports nothing when nothing changed', () => {
    expect(diffSnapshots(snapshot([entry()]), snapshot([entry()]))).toEqual([]);
  });
});

describe('nextCategoryVersions', () => {
  it('raises only material categories and starts new ones at 1', () => {
    const next = snapshot([entry()]);
    next.categories.push({
      key: 'marketing',
      label: 'M',
      description: '',
      required: false,
      sortOrder: 3,
      definitions: [],
    });
    expect(nextCategoryVersions({ necessary: 1, analytics: 2 }, next, ['analytics'])).toEqual({
      necessary: 1,
      analytics: 3,
      marketing: 1,
    });
  });
});

describe('configurationFor', () => {
  it('offers an optional category only where its entries are used', () => {
    const snap = snapshot(
      [entry({ applications: ['WEBSITE'] })],
      [entry({ id: 'n1', applications: ['API'] })],
    );
    expect(configurationFor(snap, {}, 'WEBSITE').map((c) => c.key)).toEqual([
      'necessary',
      'analytics',
    ]);
    expect(configurationFor(snap, {}, 'APP').map((c) => c.key)).toEqual(['necessary']);
    // API-host cookies are listed for the browser apps, not for the native app.
    expect(configurationFor(snap, {}, 'APP')[0]!.definitions).toHaveLength(1);
    expect(configurationFor(snap, {}, 'MOBILE')[0]!.definitions).toHaveLength(0);
  });
});
