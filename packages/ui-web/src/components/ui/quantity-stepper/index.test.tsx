import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { QuantityStepper } from './index';

const Harness = () => {
  const [value, setValue] = useState(1);
  return <QuantityStepper label="Broj porcija" value={value} onChange={setValue} min={1} max={2} />;
};

describe('QuantityStepper', () => {
  it('respects min and max and names both buttons', () => {
    renderWithTheme(<Harness />);
    const less = screen.getByRole('button', { name: 'Smanji: Broj porcija' }) as HTMLButtonElement;
    const more = screen.getByRole('button', { name: 'Povećaj: Broj porcija' }) as HTMLButtonElement;
    expect(less.disabled).toBe(true);
    fireEvent.click(more);
    expect(screen.getByRole('group', { name: 'Broj porcija' }).textContent).toContain('2');
    expect(more.disabled).toBe(true);
    expect(less.disabled).toBe(false);
  });
});
