import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Input } from './index';

describe('Input', () => {
  it('associates the label, hint and error with the input', () => {
    renderWithTheme(
      <Input label="E-pošta" hint="Koristimo je za potvrdu" error="Obavezno polje" />,
    );
    const input = screen.getByLabelText('E-pošta');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(describedBy.split(' ')).toHaveLength(2);
    expect(screen.getByRole('alert').textContent).toBe('Obavezno polje');
  });

  it('is valid without an error', () => {
    renderWithTheme(<Input label="Ime" />);
    expect(screen.getByLabelText('Ime').hasAttribute('aria-invalid')).toBe(false);
  });
});
