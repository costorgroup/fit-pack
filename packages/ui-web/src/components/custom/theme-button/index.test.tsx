import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { ThemeButton } from './index';

describe('ThemeButton', () => {
  it('opens the theme modal and applies the choice', async () => {
    renderWithTheme(<ThemeButton />);
    const button = screen.getByRole('button', { name: 'Tema: Sistemska. Promeni temu' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    await userEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Izgled aplikacije' });
    await userEvent.click(screen.getByRole('radio', { name: 'Tamna' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.cookie).toContain('fp-theme=dark');
    expect(dialog).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tema: Tamna. Promeni temu' })).toBeTruthy();
  });
});
