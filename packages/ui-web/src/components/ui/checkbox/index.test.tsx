import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Checkbox } from './index';

describe('Checkbox', () => {
  it('keeps a real, labelled checkbox behind the custom box', () => {
    renderWithTheme(<Checkbox label="Kuvar" />);
    const box = screen.getByRole('checkbox', { name: 'Kuvar' });
    expect((box as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByText('Kuvar'));
    expect((box as HTMLInputElement).checked).toBe(true);
  });

  it('links the error message to the input', () => {
    renderWithTheme(<Checkbox label="Saglasnost" error="Obavezno" />);
    const box = screen.getByRole('checkbox', { name: 'Saglasnost' });
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(box.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  });
});
