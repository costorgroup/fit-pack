import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ThemeModeProvider } from '../providers/theme-mode';

export const renderWithTheme = (ui: ReactElement, options?: RenderOptions) =>
  render(<ThemeModeProvider>{ui}</ThemeModeProvider>, options);
