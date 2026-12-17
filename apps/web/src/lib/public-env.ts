/** Browser-safe configuration (inlined at build time). Never put secrets here. */
export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1',
} as const;
