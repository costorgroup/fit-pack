'use client';

import { unwrap } from '@fitpack/api-client';
import { Select } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { PLAN_KEYS } from '@/lib/plans';
import type { TKitchenPickerProps } from './types';

/** Kitchen selector; picks the first active kitchen when nothing is chosen yet. */
export const KitchenPicker = ({ value, onChange, label = 'Kuhinja' }: TKitchenPickerProps) => {
  const kitchens = useQuery({
    queryKey: PLAN_KEYS.kitchens,
    queryFn: () => unwrap(api.GET('/v1/admin/kitchens')),
  });
  const first = kitchens.data?.find((k) => k.isActive) ?? kitchens.data?.[0];
  useEffect(() => {
    // Selecting a default is a parent-state sync with server data (no render loop).
    if (!value && first) onChange(first.id);
  }, [value, first, onChange]);
  // One kitchen needs no choice.
  if ((kitchens.data?.length ?? 0) <= 1) return null;
  return (
    <Select
      label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      options={(kitchens.data ?? []).map((k) => ({
        value: k.id,
        label: `${k.name} · ${k.cityName}${k.isActive ? '' : ' (neaktivna)'}`,
      }))}
    />
  );
};
