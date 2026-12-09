import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { Tabs } from './index';

const Demo = () => {
  const [value, setValue] = useState<'a' | 'b' | 'c'>('a');
  return (
    <Tabs
      label="Grupa"
      value={value}
      onChange={setValue}
      tabs={[
        { value: 'a', label: 'Osnovno', panel: <p>Panel A</p> },
        { value: 'b', label: 'Izgled', panel: <p>Panel B</p> },
        { value: 'c', label: 'Alergeni', badge: 2, panel: <p>Panel C</p> },
      ]}
    />
  );
};

describe('Tabs', () => {
  it('selects with click and arrow keys and labels the panel', () => {
    renderWithTheme(<Demo />);
    const first = screen.getByRole('tab', { name: 'Osnovno' });
    expect(first.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Osnovno' }).textContent).toBe('Panel A');
    fireEvent.click(screen.getByRole('tab', { name: 'Izgled' }));
    expect(screen.getByRole('tabpanel').textContent).toBe('Panel B');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Izgled' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Alergeni/ }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /Alergeni/ }), { key: 'ArrowRight' });
    expect(first.getAttribute('aria-selected')).toBe('true');
    expect(first.tabIndex).toBe(0);
    expect(screen.getByRole('tab', { name: 'Izgled' }).tabIndex).toBe(-1);
  });
});
