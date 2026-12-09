import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { IconButton } from './index';

describe('IconButton', () => {
  it('uses its label as the accessible name', () => {
    renderWithTheme(<IconButton label="Omiljeno" icon={<svg aria-hidden="true" />} />);
    expect(screen.getByRole('button', { name: 'Omiljeno' })).toBeTruthy();
  });
});
