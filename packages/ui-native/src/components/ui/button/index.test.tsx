import { NativeThemeProvider } from '../../../providers/theme';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from './index';

const renderThemed = (ui: React.ReactElement) =>
  render(<NativeThemeProvider>{ui}</NativeThemeProvider>);

describe('Button (native)', () => {
  it('exposes an accessible button and handles presses', async () => {
    const onPress = jest.fn();
    await renderThemed(<Button label="Sačuvaj" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sačuvaj' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled and busy while loading', async () => {
    const onPress = jest.fn();
    await renderThemed(<Button label="Sačuvaj" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Sačuvaj' });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
