import { useQuery } from '@tanstack/react-query';
import { api } from './api';

/** Brand accent from the API; the bundled default applies until (or unless) it loads. */
export const usePublicBrand = () =>
  useQuery({
    queryKey: ['public', 'brand'],
    queryFn: async () => {
      const { data, response } = await api.GET('/v1/public/brand');
      if (!data) throw new Error(`HTTP ${response.status}`);
      return data;
    },
    staleTime: 5 * 60_000,
  });
