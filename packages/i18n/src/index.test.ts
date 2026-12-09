import { describe, expect, it } from 'vitest';
import { createTranslator, t } from './index';

describe('translator', () => {
  it('resolves nested keys', () => {
    expect(t('theme.dark')).toBe('Tamna');
  });

  it('interpolates parameters', () => {
    expect(createTranslator()('shell.inProgressBody', { phase: 2 })).toBe(
      'Ova funkcionalnost se uvodi u fazi 2 implementacije.',
    );
  });
});
