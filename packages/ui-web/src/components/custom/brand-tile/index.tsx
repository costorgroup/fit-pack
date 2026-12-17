'use client';

import { BrandLogo } from '../brand-logo';
import { STile } from './styles';
import type { TBrandTileProps } from './types';

/** The logo mark in an 80×80 card tile (dialog headers). Decorative: the dialog has a title. */
export const BrandTile = ({ companyName, className }: TBrandTileProps) => (
  <STile className={className} aria-hidden="true">
    <BrandLogo companyName={companyName} size="md" markOnly />
  </STile>
);

BrandTile.displayName = 'BrandTile';
