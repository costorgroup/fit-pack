import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { BrandLogo } from './index';

describe('BrandLogo', () => {
  it('keeps the company name as text and hides the decorative artwork', () => {
    const { container } = renderWithTheme(<BrandLogo companyName="FitPack" suffix="Admin" />);
    expect(screen.getByText('FitPack')).toBeTruthy();
    expect(screen.getByText('Admin')).toBeTruthy();
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('draws the wordmark only in the full lockup', () => {
    const full = renderWithTheme(<BrandLogo companyName="FitPack" />).container;
    const mark = renderWithTheme(<BrandLogo companyName="FitPack" markOnly />).container;
    expect(full.querySelectorAll('path').length).toBeGreaterThan(
      mark.querySelectorAll('path').length,
    );
    expect(mark.querySelector('[title="FitPack"]')).not.toBeNull();
  });
});
