import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { NativeThemeProvider } from '../../../providers/theme';
import { QuantityStepper } from './index';

const Harness = () => {
  const [value, setValue] = useState(1);
  return <QuantityStepper label="Porcije" value={value} onChange={setValue} min={1} max={2} />;
};

describe('QuantityStepper (native)', () => {
  it('stays within min and max', async () => {
    await render(
      <NativeThemeProvider>
        <Harness />
      </NativeThemeProvider>,
    );
    expect(screen.getByRole('button', { name: 'Smanji: Porcije' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Povećaj: Porcije' }));
    expect(screen.getByRole('button', { name: 'Povećaj: Porcije' })).toBeDisabled();
    expect(screen.getByText('2')).toBeTruthy();
  });
});
