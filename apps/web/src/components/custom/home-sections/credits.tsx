'use client';

import { dishName } from '@/lib/i18n/content';
import { useSiteLocale } from '../locale-provider';
import { PhotoCredits } from '../photo-credits';
import { pickDishes } from './pick';
import type { TDishesProps } from './types';

/** Authors of the photos this page can show. */
export const HomeCredits = ({ menu, programs }: TDishesProps) => {
  const locale = useSiteLocale();
  return (
    <PhotoCredits
      photos={programs
        .flatMap((p) => pickDishes(menu, p.id))
        .map((o) => ({ name: dishName(o, locale), photoCredit: o.photoCredit }))}
    />
  );
};
