import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { NativeThemeProvider } from '../../../providers/theme';
import { Chip } from './index';

const Harness = () => {
  const [on, setOn] = useState(false);
  return <Chip label="Bez glutena" selected={on} onSelectedChange={setOn} />;
};

describe('Chip (native)', () => {
  it('toggles a checked state', async () => {
    await render(
      <NativeThemeProvider>
        <Harness />
      </NativeThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Bez glutena', checked: false }));
    expect(screen.getByRole('checkbox', { name: 'Bez glutena', checked: true })).toBeTruthy();
  });
});
