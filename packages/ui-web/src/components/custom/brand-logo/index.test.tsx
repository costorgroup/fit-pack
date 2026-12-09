import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { BrandLogo } from './index';

describe('BrandLogo', () => {
  it('shows the company name as text and hides the decorative mark', () => {
    const { container } = renderWithTheme(<BrandLogo companyName="FitPack" suffix="Admin" />);
    expect(screen.getByText('FitPack')).toBeTruthy();
    expect(screen.getByText('Admin')).toBeTruthy();
    expect(container.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  });
});
