import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Select } from './index';

const options = [
  { value: 'morning', label: 'Jutro (07–09)' },
  { value: 'evening', label: 'Veče (18–20)' },
];

describe('Select', () => {
  it('is a native, labelled select that starts on the placeholder', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <Select
        label="Termin"
        options={options}
        placeholder="Izaberite termin"
        onChange={onChange}
      />,
    );
    const select = screen.getByRole('combobox', { name: 'Termin' }) as HTMLSelectElement;
    expect(select.value).toBe('');
    fireEvent.change(select, { target: { value: 'evening' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(select.value).toBe('evening');
  });
});
