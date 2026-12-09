import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { ThemeModal } from './index';

describe('ThemeModal', () => {
  it('offers light, dark and system as radios and applies the choice immediately', () => {
    renderWithTheme(<ThemeModal open onClose={() => undefined} />);
    const dialog = screen.getByRole('dialog', { name: 'Izgled aplikacije' });
    expect(dialog).toBeTruthy();
    const dark = screen.getByRole('radio', { name: 'Tamna' }) as HTMLInputElement;
    expect((screen.getByRole('radio', { name: 'Sistemska' }) as HTMLInputElement).checked).toBe(
      true,
    );
    fireEvent.click(dark);
    expect(dark.checked).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('fp-theme-mode')).toBe('dark');

    fireEvent.click(screen.getByRole('radio', { name: 'Sistemska' }));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });
});
