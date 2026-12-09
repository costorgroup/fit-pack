import type { PressableProps } from 'react-native';
import type { TGlyphName } from '../glyph/data';
import type { TButtonSize, TButtonVariant } from '../button/types';

export type TIconButtonProps = Omit<PressableProps, 'children'> & {
  /** Required accessible name (no visible text). */
  label: string;
  icon: TGlyphName;
  variant?: TButtonVariant;
  size?: TButtonSize;
};
