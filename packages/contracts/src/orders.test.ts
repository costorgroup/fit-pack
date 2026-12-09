import { describe, expect, it } from 'vitest';
import { liveEtaText } from './orders';

describe('liveEtaText', () => {
  it('describes the range and the queue, or nothing without an estimate', () => {
    expect(liveEtaText(null, null)).toBeNull();
    expect(liveEtaText('18:35–19:05', 0)).toEqual({
      title: 'Kurir stiže okvirno 18:35–19:05',
      detail: 'Vi ste sledeći. Procena se osvežava tokom vožnje.',
    });
    expect(liveEtaText('19:00–19:30', 1)!.detail).toContain('još 1 dostava');
    expect(liveEtaText('19:00–19:30', 3)!.detail).toContain('Pre vas su još 3 dostave.');
    expect(liveEtaText('19:00–19:30', 5)!.detail).toContain('Pre vas su još 5 dostava.');
  });
});
