import type { TGeographyOverview } from '@fitpack/api-client';

export type TCityForm = { name: string; slug: string; code: string; lat: string; lng: string };

/** Every geography mutation answers with the full overview, which replaces the cache. */
export type TOnGeographySaved = (overview: TGeographyOverview) => void;
