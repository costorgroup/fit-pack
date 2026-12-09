import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { ThemeModeSwitch } from './index';

describe('ThemeModeSwitch', () => {
  it('defaults to system with no attribute on <html>', () => {
    renderWithTheme(<ThemeModeSwitch />);
    expect(screen.getByRole('radio', { name: 'Sistemska' })).toHaveProperty('checked', true);
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('applies and persists an explicit choice, and clears it for system', async () => {
    renderWithTheme(<ThemeModeSwitch />);
    await userEvent.click(screen.getByRole('radio', { name: 'Tamna' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('fp-theme-mode')).toBe('dark');

    await userEvent.click(screen.getByRole('radio', { name: 'Sistemska' }));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(window.localStorage.getItem('fp-theme-mode')).toBeNull();
  });

  it('restores a stored preference', () => {
    window.localStorage.setItem('fp-theme-mode', 'light');
    renderWithTheme(<ThemeModeSwitch />);
    expect(screen.getByRole('radio', { name: 'Svetla' })).toHaveProperty('checked', true);
  });
});
