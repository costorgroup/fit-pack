/** Browser-safe public configuration (inlined at build time). Never put secrets here. */
export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1',
  websiteUrl: process.env.NEXT_PUBLIC_WEBSITE_URL ?? 'http://localhost:3000',
  /** Same tile source as the customer app (OpenStreetMap's own tiles are for development). */
  mapTileUrl:
    process.env.NEXT_PUBLIC_MAP_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  mapAttribution: process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ?? '© OpenStreetMap contributors',
} as const;

/** Server-only configuration. */
export const serverEnv = {
  apiInternalUrl: process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1',
} as const;
