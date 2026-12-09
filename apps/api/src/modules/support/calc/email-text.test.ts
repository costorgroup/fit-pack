import { describe, expect, it } from 'vitest';
import { cleanSubject, replySubject, stripQuoted, threadNumberFrom } from './email-text.js';

describe('support e-mail text (ADR 032)', () => {
  it('keeps only the new part of a Gmail reply', () => {
    const text = [
      'Hvala, može u utorak.',
      '',
      'On Mon, 1 Dec 2026 at 10:00, FitPack podrška <podrska@fitpack.rs> wrote:',
      '> Da li vam odgovara utorak?',
      '> Pozdrav',
    ].join('\n');
    expect(stripQuoted(text)).toBe('Hvala, može u utorak.');
  });

  it('understands Serbian headers, > quotes and signatures', () => {
    expect(stripQuoted('Super.\n\npon, 1. dec 2026. u 10:00 FitPack je napisao/la:\n> staro')).toBe(
      'Super.',
    );
    expect(stripQuoted('Novo pitanje\n> citat\n> citat')).toBe('Novo pitanje');
    expect(stripQuoted('Pozdrav\n-- \nAna\n064 111 222')).toBe('Pozdrav');
    expect(stripQuoted('Od: FitPack <x@fitpack.rs>')).toBe('Od: FitPack <x@fitpack.rs>');
  });

  it('reads and writes the thread reference in subjects', () => {
    expect(threadNumberFrom('Re: Dostava [#S-1042]')).toBe(1042);
    expect(threadNumberFrom('Dostava')).toBeNull();
    expect(cleanSubject('RE: Odg: Fwd: Dostava kasni [#S-1042]')).toBe('Dostava kasni');
    expect(cleanSubject('   ')).toBe('(bez naslova)');
    expect(replySubject('Re: Dostava kasni', 1042)).toBe('Re: Dostava kasni [#S-1042]');
  });
});
