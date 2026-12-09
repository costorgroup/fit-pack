import { fireEvent, render, screen } from '@testing-library/react-native';
import { NativeThemeProvider } from '../../../providers/theme';
import { PasswordInput } from './index';

describe('PasswordInput (native)', () => {
  it('hides the value until the toggle is pressed', async () => {
    await render(
      <NativeThemeProvider>
        <PasswordInput label="Lozinka" />
      </NativeThemeProvider>,
    );
    expect(screen.getByLabelText('Lozinka').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Prikaži lozinku' }));
    expect(screen.getByLabelText('Lozinka').props.secureTextEntry).toBe(false);
  });
});
