import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { SessionSplash } from './index';

describe('SessionSplash', () => {
  it('shows the brand and an announced loading state', () => {
    const { container } = renderWithTheme(<SessionSplash companyName="FitPack" suffix="Admin" />);
    expect(screen.getAllByText('FitPack').length).toBeGreaterThan(0);
    expect(screen.getByText('Učitavanje…')).toBeTruthy();
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('true');
  });

  it('shows its content instead of the spinner (e.g. an error with a retry)', () => {
    const { container } = renderWithTheme(
      <SessionSplash companyName="FitPack">
        <p>Greška</p>
      </SessionSplash>,
    );
    expect(screen.getByText('Greška')).toBeTruthy();
    expect(screen.queryByText('Učitavanje…')).toBeNull();
    expect(container.firstElementChild?.hasAttribute('aria-busy')).toBe(false);
  });
});
