'use client';

import { type TGeographyOverview, unwrap } from '@fitpack/api-client';
import { Alert, Select, Skeleton } from '@fitpack/ui-web';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { GEOGRAPHY_QUERY_KEY, geographyError } from './data';

/** Cities, areas and kitchens, with the chosen city; shared by the location pages. */
export const useGeography = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const geo = useQuery({
    queryKey: GEOGRAPHY_QUERY_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/geography')),
  });
  const [cityId, setCityId] = useState<string | null>(null);
  const onSaved = (d: TGeographyOverview) => {
    queryClient.setQueryData(GEOGRAPHY_QUERY_KEY, d);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'city-launch'] });
    void queryClient.invalidateQueries({ queryKey: PLAN_KEYS.kitchens });
  };
  const cities = geo.data?.cities ?? [];
  const city =
    cities.find((c) => c.id === cityId) ?? cities.find((c) => c.isActive) ?? cities[0] ?? null;
  const status = geo.isPending ? (
    <Skeleton height={320} />
  ) : geo.error ? (
    <Alert tone="danger">{geographyError(geo.error)}</Alert>
  ) : null;
  // One city needs no choice.
  const cityPicker =
    city && cities.length > 1 ? (
      <Select
        label="Grad"
        value={city.id}
        onChange={(e) => setCityId(e.target.value)}
        options={cities.map((c) => ({ value: c.id, label: c.name }))}
      />
    ) : null;
  return {
    cities,
    kitchens: geo.data?.kitchens ?? [],
    city,
    setCityId,
    cityPicker,
    status,
    onSaved,
    canEdit: can('settings.geography'),
    canApprove: can('allergens.review'),
  };
};
