import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { PasswordInput } from './index';

describe('PasswordInput', () => {
  it('starts hidden and toggles visibility with an aria-pressed button', () => {
    renderWithTheme(<PasswordInput label="Lozinka" />);
    const input = screen.getByLabelText('Lozinka');
    expect(input.getAttribute('type')).toBe('password');
    const toggle = screen.getByRole('button', { name: 'Prikaži lozinku' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(input.getAttribute('type')).toBe('text');
    expect(
      screen.getByRole('button', { name: 'Sakrij lozinku' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });
});
