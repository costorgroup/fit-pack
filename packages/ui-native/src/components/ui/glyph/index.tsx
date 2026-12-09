import Svg, { Path } from 'react-native-svg';
import { GLYPH_PATHS } from './data';
import type { TGlyphProps } from './types';

/** Decorative stroke icon; the surrounding control provides the accessible name. */
export const Glyph = ({ name, color, size = 20, strokeWidth = 2 }: TGlyphProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <Path
      d={GLYPH_PATHS[name]}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
