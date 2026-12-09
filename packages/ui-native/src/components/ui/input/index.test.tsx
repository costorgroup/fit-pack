import { NativeThemeProvider } from '../../../providers/theme';
import { render, screen } from '@testing-library/react-native';
import { Input } from './index';

describe('Input (native)', () => {
  it('labels the field and announces errors', async () => {
    await render(
      <NativeThemeProvider>
        <Input label="E-pošta" error="Obavezno polje" />
      </NativeThemeProvider>,
    );
    expect(screen.getByLabelText('E-pošta')).toBeTruthy();
    expect(screen.getByText('Obavezno polje')).toBeTruthy();
  });
});
