import { mealPhotoUrl } from '@fitpack/contracts';
import { allergenName, dishName } from '@/lib/i18n/content';
import { publicEnv } from '@/lib/public-env';
import { useSiteLocale, useText } from '../locale-provider';
import { TEXT } from './data';
import { SAllergens, SBody, SMeal, SMuted } from './styles';
import type { TPublicMealCardProps } from './types';

/** Compact meal: picture, name, energy and allergens. */
export const PublicMealCard = ({ option: o }: TPublicMealCardProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const names = (list: { code: string; label: string }[]) =>
    list.map((a) => allergenName(a, locale)).join(', ');
  const amount = (code: string) =>
    o.nutrition.find((n) => n.code === code)?.amount.split('.')[0] ?? null;
  const kcal = amount('ENERGY_KCAL');
  const protein = amount('PROTEIN');
  const photo = mealPhotoUrl(publicEnv.apiUrl, o.photoPath);
  return (
    <SMeal>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- already sized, served by the API
        <img src={photo} alt="" loading="lazy" width={480} height={320} />
      )}
      <SBody>
        <h3>{dishName(o, locale)}</h3>
        {kcal && (
          <SMuted>
            ≈ {kcal} kcal{protein ? ` · ${text.protein(protein)}` : ''}
          </SMuted>
        )}
        <SAllergens>
          {o.allergenDataComplete
            ? o.contains.length > 0
              ? text.allergens(names(o.contains))
              : text.noAllergens
            : text.unknownAllergens}
          {o.mayContain.length > 0 && ` · ${text.mayContain(names(o.mayContain))}`}
          {o.crossContact.length > 0 && ` · ${text.crossContact(names(o.crossContact))}`}
        </SAllergens>
      </SBody>
    </SMeal>
  );
};
