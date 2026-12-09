import { describe, expect, it } from 'vitest';
import { foldText, searchSettings } from './settings-ui';

const groups = [
  {
    title: 'Aplikacija',
    items: [
      { key: 'notifications', label: 'Obaveštenja', keywords: 'podsetnik push' },
      { key: 'appearance', label: 'Izgled', keywords: 'tema tamna' },
    ],
  },
  { title: 'Nalog', items: [{ key: 'security', label: 'Lozinka', keywords: 'šifra uređaji' }] },
];

describe('settings search', () => {
  it('ignores case and Serbian diacritics', () => {
    expect(foldText('Obaveštenja ĐAK Čaša')).toBe('obavestenja djak casa');
    expect(searchSettings(groups, 'obavestenja').map((r) => r.item.key)).toEqual(['notifications']);
    expect(searchSettings(groups, 'SIFRA').map((r) => r.item.key)).toEqual(['security']);
  });

  it('needs every word and matches the group title too', () => {
    expect(searchSettings(groups, 'tamna tema').map((r) => r.item.key)).toEqual(['appearance']);
    expect(searchSettings(groups, 'aplikacija').map((r) => r.item.key)).toEqual([
      'notifications',
      'appearance',
    ]);
    expect(searchSettings(groups, 'tamna lozinka')).toEqual([]);
    expect(searchSettings(groups, '   ')).toEqual([]);
  });
});
