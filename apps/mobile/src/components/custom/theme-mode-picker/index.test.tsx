import { NativeThemeProvider } from '@fitpack/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeModePicker } from './index';

describe('ThemeModePicker', () => {
  it('defaults to system and persists an explicit choice', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    await render(
      <NativeThemeProvider storage={{ load: async () => null, save }}>
        <ThemeModePicker />
      </NativeThemeProvider>,
    );
    expect(await screen.findByRole('radio', { name: 'Sistemska', checked: true })).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Tamna' }));
    expect(screen.getByRole('radio', { name: 'Tamna', checked: true })).toBeTruthy();
    expect(save).toHaveBeenCalledWith('dark');
  });

  it('restores a stored preference', async () => {
    await render(
      <NativeThemeProvider storage={{ load: async () => 'light', save: async () => undefined }}>
        <ThemeModePicker />
      </NativeThemeProvider>,
    );
    expect(await screen.findByRole('radio', { name: 'Svetla', checked: true })).toBeTruthy();
  });
});
