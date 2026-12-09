'use client';

import { unwrap } from '@fitpack/api-client';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { CATALOG_KEYS } from './catalog';

/** Staff-managed ingredient categories (ADR 023), for pickers, filters and the manager. */
export const useIngredientCategories = () =>
  useQuery({
    queryKey: CATALOG_KEYS.categories,
    queryFn: () => unwrap(api.GET('/v1/admin/ingredient-categories')),
    staleTime: 60_000,
  });
