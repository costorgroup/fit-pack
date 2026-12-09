'use client';

import { SLogo, SMark, SName, SSuffix, SVein } from './styles';
import type { TBrandLogoProps } from './types';

/**
 * Placeholder brand mark (leaf in a rounded tile) + company name until brand admins upload
 * real logos (`PublicBrandSetting.logoLightUrl/logoDarkUrl`). The name stays real text.
 */
export const BrandLogo = ({
  companyName,
  suffix,
  size = 'md',
  markOnly = false,
}: TBrandLogoProps) => (
  <SLogo $size={size} title={markOnly ? companyName : undefined}>
    <SMark $size={size} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z" fill="currentColor" />
        <SVein d="M6.5 17.5 14 10" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </SMark>
    <SName $hidden={markOnly}>{companyName}</SName>
    {suffix && !markOnly && <SSuffix data-suffix>{suffix}</SSuffix>}
  </SLogo>
);

BrandLogo.displayName = 'BrandLogo';
