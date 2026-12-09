'use client';

import { unwrap } from '@fitpack/api-client';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const NUTRITION_KEY = ['me', 'nutrition'] as const;
export const RECOMMENDATION_KEY = ['me', 'nutrition', 'recommendation'] as const;

export const useNutrition = () =>
  useQuery({ queryKey: NUTRITION_KEY, queryFn: () => unwrap(api.GET('/v1/me/nutrition')) });

export {
  ACTIVITY_OPTIONS,
  ageFrom,
  GOAL_OPTIONS,
  NUTRITION_CONSENT_TEXT as CONSENT_TEXT,
  optionLabel as label,
  REMINDER_OPTIONS,
  SEX_OPTIONS,
  type TActivity,
  type TGoal,
  type TSex,
  type TTraining,
  TRAINING_LABEL,
  TRAINING_OPTIONS,
} from '@fitpack/contracts';
