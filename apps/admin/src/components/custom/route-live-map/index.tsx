'use client';

import { unwrap } from '@fitpack/api-client';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import { SMapFallback, SMapFigure } from './styles';
import type { TMapStop, TRouteLiveMapProps } from './types';

const RouteLeafletMap = dynamic(() => import('./map'), {
  ssr: false,
  loading: () => <SMapFallback>Učitavanje mape…</SMapFallback>,
});

export type { TMapStop };

/**
 * Map of a route (ADR 027): the line to drive (streets with OSRM, otherwise straight lines
 * between stops, labelled), the kitchen where boxes are picked up and numbered stops.
 */
export const RouteLiveMap = ({
  routeId,
  audience,
  kitchen,
  stops,
  me,
  focusMe = 0,
}: TRouteLiveMapProps) => {
  const order = stops.map((s) => `${s.id}:${s.sequence}`).join();
  const path = useQuery({
    queryKey: ['route-path', audience, routeId, order],
    queryFn: () =>
      unwrap(
        audience === 'driver'
          ? api.GET('/v1/driver/routes/{id}/path', { params: { path: { id: routeId! } } })
          : api.GET('/v1/admin/routes/{id}/path', { params: { path: { id: routeId! } } }),
      ),
    enabled: routeId !== null,
    staleTime: 5 * 60_000,
  });
  const line =
    routeId === null
      ? []
      : (path.data?.points ?? [kitchen, ...[...stops].sort((a, b) => a.sequence - b.sequence)]);
  return (
    <SMapFigure>
      <RouteLeafletMap
        kitchen={kitchen}
        stops={stops}
        line={line}
        me={me ?? null}
        focusMe={focusMe}
      />
      <figcaption>
        {routeId === null ? (
          <>K = kuhinja (preuzimanje){me ? '; plava tačka = vi.' : '.'}</>
        ) : (
          <>
            K = kuhinja (preuzimanje), brojevi = redosled dostave; narandžasto = sledeće stajalište
            {me ? '; plava tačka = vi' : ''}.{' '}
            {path.data?.roadNetwork
              ? 'Linija prati ulice (OSRM).'
              : 'Linija spaja stajališta pravo (procena); za putanju po ulicama povežite OSRM. Za vožnju koristite navigaciju.'}
          </>
        )}
      </figcaption>
    </SMapFigure>
  );
};
