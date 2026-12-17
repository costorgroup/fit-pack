import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { ThemeModeIcon } from './index';

const shown = (container: HTMLElement) =>
  [...container.querySelectorAll('svg')]
    .filter((svg) => getComputedStyle(svg).display !== 'none')
    .map((svg) => svg.getAttribute('data-mode'));

describe('ThemeModeIcon', () => {
  it.each([
    ['system', 'system'],
    ['light', 'light'],
    ['dark', 'dark'],
  ])('shows only the %s icon for the %s preference', (preference, icon) => {
    document.documentElement.setAttribute('data-theme-preference', preference);
    const { container } = renderWithTheme(<ThemeModeIcon />);
    expect(shown(container)).toEqual([icon]);
  });
});
