'use client';

import { LOGO_MARK_PARTS, LOGO_WORDMARK_PATHS, logoViewBox, logoWidth } from '@fitpack/theme';
import { LOGO_SIZES } from './data';
import { SLogo, SName, SOutline, SSuffix } from './styles';
import type { TBrandLogoProps } from './types';

/**
 * FitPack logo: the cube mark with the "fitpack" wordmark, or the mark alone. The artwork is
 * decorative; the company name stays real (visually hidden) text for screen readers and search.
 */
export const BrandLogo = ({
  companyName,
  suffix,
  size = 'md',
  markOnly = false,
}: TBrandLogoProps) => {
  const variant = markOnly ? 'mark' : 'lockup';
  const { height } = LOGO_SIZES[size];
  return (
    <SLogo $size={size} title={markOnly ? companyName : undefined}>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={logoViewBox(variant)}
        width={logoWidth(variant, height)}
        height={height}
      >
        {LOGO_MARK_PARTS.map(({ role, d }) =>
          role === 'outline' ? (
            <SOutline key={d} d={d} />
          ) : (
            <path key={d} d={d} fill="currentColor" />
          ),
        )}
        {!markOnly && (
          <g fill="currentColor">
            {LOGO_WORDMARK_PATHS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        )}
      </svg>
      <SName>{companyName}</SName>
      {suffix && !markOnly && <SSuffix data-suffix>{suffix}</SSuffix>}
    </SLogo>
  );
};

BrandLogo.displayName = 'BrandLogo';
