import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { NativeThemeProvider } from '../../../providers/theme';
import { Switch } from './index';

const Harness = () => {
  const [on, setOn] = useState(false);
  return <Switch label="Obaveštenja" value={on} onValueChange={setOn} />;
};

describe('Switch (native)', () => {
  it('toggles when the labelled row is pressed', async () => {
    await render(
      <NativeThemeProvider>
        <Harness />
      </NativeThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('switch', { name: 'Obaveštenja', checked: false }));
    expect(screen.getByRole('switch', { name: 'Obaveštenja', checked: true })).toBeTruthy();
  });
});
