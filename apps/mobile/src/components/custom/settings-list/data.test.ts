import { SETTINGS_GROUPS, searchSettings } from './data';

describe('settings search', () => {
  it('finds rows by label or keywords, without diacritics', () => {
    expect(searchSettings(SETTINGS_GROUPS, 'obavestenja').map((r) => r.item.key)).toEqual([
      'notifications',
    ]);
    expect(searchSettings(SETTINGS_GROUPS, 'lozinka').map((r) => r.item.key)).toEqual(['security']);
    expect(searchSettings(SETTINGS_GROUPS, 'TAMNA tema').map((r) => r.item.key)).toEqual([
      'appearance',
    ]);
    expect(searchSettings(SETTINGS_GROUPS, 'xyz')).toHaveLength(0);
  });
});
