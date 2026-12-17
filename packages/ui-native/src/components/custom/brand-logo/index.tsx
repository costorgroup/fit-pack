import { useTheme } from '@emotion/react';
import { LOGO_MARK_PARTS, LOGO_WORDMARK_PATHS, logoViewBox, logoWidth } from '@fitpack/theme';
import Svg, { G, Path } from 'react-native-svg';
import type { TBrandLogoProps } from './types';

/** FitPack logo (cube mark + wordmark, or the mark alone) drawn from the shared path data. */
export const BrandLogo = ({
  companyName,
  height = 32,
  markOnly = false,
  inkColor,
}: TBrandLogoProps) => {
  const theme = useTheme();
  const variant = markOnly ? 'mark' : 'lockup';
  const ink = inkColor ?? theme.colors.logo.ink;
  return (
    <Svg
      width={logoWidth(variant, height)}
      height={height}
      viewBox={logoViewBox(variant)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={companyName}
    >
      {LOGO_MARK_PARTS.map(({ role, d }) => (
        <Path key={d} d={d} fill={role === 'outline' ? theme.colors.logo.outline : ink} />
      ))}
      {!markOnly && (
        <G fill={ink}>
          {LOGO_WORDMARK_PATHS.map((d) => (
            <Path key={d} d={d} />
          ))}
        </G>
      )}
    </Svg>
  );
};
