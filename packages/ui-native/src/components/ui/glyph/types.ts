import type { ColorValue } from 'react-native';
import type { TGlyphName } from './data';

export type TGlyphProps = {
  name: TGlyphName;
  color: ColorValue;
  size?: number;
  strokeWidth?: number;
};
