import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Chip } from './index';

const Toggle = () => {
  const [on, setOn] = useState(false);
  return (
    <Chip selected={on} onSelectedChange={setOn}>
      Bez glutena
    </Chip>
  );
};

describe('Chip', () => {
  it('works as a toggle button with aria-pressed', () => {
    renderWithTheme(<Toggle />);
    const chip = screen.getByRole('button', { name: 'Bez glutena' });
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
  });

  it('is a plain button when not a toggle', () => {
    renderWithTheme(<Chip>Svi obroci</Chip>);
    expect(screen.getByRole('button', { name: 'Svi obroci' }).hasAttribute('aria-pressed')).toBe(
      false,
    );
  });
});
