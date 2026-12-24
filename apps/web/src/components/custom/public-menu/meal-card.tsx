import { mealPhotoUrl } from '@fitpack/contracts';
import { publicEnv } from '@/lib/public-env';
import { SAllergens, SBody, SMeal, SMuted } from './styles';
import type { TPublicMealCardProps } from './types';

const names = (list: { label: string }[]) => list.map((a) => a.label.toLowerCase()).join(', ');

/** Compact meal: picture, name, energy and allergens. */
export const PublicMealCard = ({ option: o }: TPublicMealCardProps) => {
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
        <h3>{o.name}</h3>
        {kcal && (
          <SMuted>
            ≈ {kcal} kcal{protein ? ` · ${protein} g proteina` : ''}
          </SMuted>
        )}
        <SAllergens>
          {o.allergenDataComplete
            ? `Alergeni: ${names(o.contains) || 'nema u sastojcima'}`
            : 'Podaci o alergenima nisu potpuni'}
          {o.mayContain.length > 0 && ` · Može sadržati: ${names(o.mayContain)}`}
          {o.crossContact.length > 0 && ` · Unakrsni kontakt: ${names(o.crossContact)}`}
        </SAllergens>
      </SBody>
    </SMeal>
  );
};
