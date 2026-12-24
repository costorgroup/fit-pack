import {
  mealPhotoUrl,
  OPTION_STATUS_LABELS,
  OPTION_STATUS_TONES,
  type TOptionStatus,
} from '@fitpack/contracts';
import { Badge, Card } from '@fitpack/ui-native';
import { Image } from 'react-native';
import { mobileEnv } from '@/lib/env';
import { SBadges, SHead, SName, SPhoto, SStack, SText } from './styles';
import type { TMealCardProps } from './types';

/** Menu option with eligibility, allergens and a nutrition estimate. */
export const MealCard = ({ option }: TMealCardProps) => {
  const status = option.eligibility?.status as TOptionStatus | undefined;
  const kcal = option.nutrition.find((n) => n.code === 'ENERGY_KCAL');
  const protein = option.nutrition.find((n) => n.code === 'PROTEIN');
  const photo = mealPhotoUrl(mobileEnv.apiUrl, option.photoPath);
  return (
    <Card muted={!!status && status !== 'ELIGIBLE'}>
      <SStack>
        {photo ? (
          <SPhoto>
            <Image source={{ uri: photo }} style={{ flex: 1 }} />
          </SPhoto>
        ) : null}
        <SHead>
          <SName>{option.name}</SName>
          {status ? (
            <Badge tone={OPTION_STATUS_TONES[status]} label={OPTION_STATUS_LABELS[status]} />
          ) : null}
        </SHead>
        {option.eligibility?.reasons.map((r) => (
          <SText key={`${r.code}-${r.message}`}>• {r.message}</SText>
        ))}
        {kcal ? (
          <SText>
            ≈ {kcal.amount.split('.')[0]} kcal{protein ? ` · ${protein.amount} g proteina` : ''}
            {option.finishedWeightGrams ? ` · ${option.finishedWeightGrams} g` : ''}
          </SText>
        ) : null}
        <SBadges>
          {!option.allergenDataComplete ? (
            <Badge tone="danger" label="alergeni nisu potvrđeni" />
          ) : null}
          {option.contains.map((a) => (
            <Badge key={a.code} tone="warning" label={a.label} />
          ))}
          {option.mayContain.map((a) => (
            <Badge
              key={`m-${a.code}`}
              tone="neutral"
              label={`može sadržati: ${a.label.toLowerCase()}`}
            />
          ))}
          {option.crossContact.map((a) => (
            <Badge
              key={`x-${a.code}`}
              tone="neutral"
              label={`unakrsni kontakt: ${a.label.toLowerCase()}`}
            />
          ))}
        </SBadges>
      </SStack>
    </Card>
  );
};
