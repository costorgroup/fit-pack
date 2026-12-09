import { unwrap } from '@fitpack/api-client';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const NUTRITION_KEY = ['me', 'nutrition'] as const;
export const RECOMMENDATION_KEY = ['me', 'nutrition', 'recommendation'] as const;

export const useNutrition = () =>
  useQuery({ queryKey: NUTRITION_KEY, queryFn: () => unwrap(api.GET('/v1/me/nutrition')) });

export const useRecommendation = (enabled: boolean) =>
  useQuery({
    queryKey: RECOMMENDATION_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/nutrition/recommendation')),
    enabled,
  });

export { birthFromIso, birthToIso, kg, shortDate } from './parse';
