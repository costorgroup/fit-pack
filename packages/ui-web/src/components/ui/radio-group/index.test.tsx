import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { RadioGroup } from './index';

describe('RadioGroup', () => {
  it('groups native radios under a legend and reports the chosen value', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <RadioGroup
        legend="Način dostave"
        variant="cards"
        onChange={onChange}
        options={[
          { value: 'daily', label: 'Jednom dnevno', meta: '0 RSD' },
          { value: 'two-day', label: 'Na dva dana', disabled: true },
        ]}
      />,
    );
    expect(screen.getByRole('group', { name: 'Način dostave' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Jednom dnevno/ }));
    expect(onChange).toHaveBeenCalledWith('daily');
    expect((screen.getByRole('radio', { name: /Na dva dana/ }) as HTMLInputElement).disabled).toBe(
      true,
    );
  });
});
