import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { ProgressBar } from './index';

describe('ProgressBar', () => {
  it('exposes value, range and a readable value text', () => {
    renderWithTheme(<ProgressBar label="Proteini" value={32} max={40} valueText="32 / 40 g" />);
    const bar = screen.getByRole('progressbar', { name: 'Proteini' });
    expect(bar.getAttribute('aria-valuenow')).toBe('32');
    expect(bar.getAttribute('aria-valuemax')).toBe('40');
    expect(bar.getAttribute('aria-valuetext')).toBe('32 / 40 g');
  });
});
