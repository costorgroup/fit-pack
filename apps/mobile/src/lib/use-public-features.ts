import { useQuery } from '@tanstack/react-query';
import { api } from './api';

/**
 * Public feature switches (ADR 033), fetched fresh each time a sign-in screen opens. Until (or
 * unless) they load, sign-up counts as open; the API refuses it anyway when it is closed.
 */
export const usePublicFeatures = () => {
  const query = useQuery({
    queryKey: ['public', 'features'],
    queryFn: async () => {
      const { data, response } = await api.GET('/v1/public/features');
      if (!data) throw new Error(`HTTP ${response.status}`);
      return data;
    },
    staleTime: 0,
  });
  return { registrationEnabled: query.data?.registrationEnabled ?? true };
};
