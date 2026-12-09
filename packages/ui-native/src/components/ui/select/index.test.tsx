import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { NativeThemeProvider } from '../../../providers/theme';
import { Select } from './index';

const Harness = () => {
  const [value, setValue] = useState<string | null>(null);
  return (
    <Select
      label="Termin"
      value={value}
      onChange={setValue}
      options={[
        { value: 'morning', label: 'Jutro' },
        { value: 'evening', label: 'Veče' },
      ]}
    />
  );
};

describe('Select (native)', () => {
  it('opens a sheet of radio options and shows the chosen value', async () => {
    await render(
      <NativeThemeProvider>
        <Harness />
      </NativeThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Termin: Izaberite…' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Veče' }));
    expect(screen.getByRole('button', { name: 'Termin: Veče' })).toBeTruthy();
  });
});
