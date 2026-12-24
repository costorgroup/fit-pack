import { CALORIE_TIER_NAMES } from '@fitpack/contracts';
import { FoodIllustration, Icon } from '@fitpack/ui-web';
import { defineText } from '@/lib/i18n/locale';
import { useText } from '../locale-provider';
import {
  SAllergen,
  SBox,
  SCheck,
  SDish,
  SDishes,
  SLabel,
  SLevel,
  SPanel,
  SPill,
  SPills,
  SPlate,
  SRoad,
  SScan,
  SVan,
  SWindow,
} from './visual-styles';

const TEXT = defineText({
  sr: {
    diets: ['Raznovrsno', 'Riblje', 'Keto', 'Vegansko'],
    allergens: ['Kikiriki', 'Mleko', 'Gluten', 'Riba'],
    blocked: 'Ne nudimo',
    fine: 'U redu',
    dishes: ['Piletina i kinoa', 'Losos i povrće'],
    label: ['Tvoj obrok', 'Alergeni', 'Upotrebiti do', 'Čuvati na 0–4 °C'],
    arrived: 'Kutija je stigla',
  },
  en: {
    diets: ['Balanced', 'Fish', 'Keto', 'Vegan'],
    allergens: ['Peanuts', 'Milk', 'Gluten', 'Fish'],
    blocked: 'Not offered',
    fine: 'Fine',
    dishes: ['Chicken and quinoa', 'Salmon and greens'],
    label: ['Your meal', 'Allergens', 'Use by', 'Keep at 0–4 °C'],
    arrived: 'Your box is here',
  },
});

const PackageVisual = () => (
  <SPanel>
    <SPills>
      {useText(TEXT).diets.map((name, i) => (
        <SPill key={name} $delay={i * 90} $picked={i === 0}>
          {name}
        </SPill>
      ))}
    </SPills>
    {[
      [CALORIE_TIER_NAMES.KCAL_1600, '1600 kcal', 55],
      [CALORIE_TIER_NAMES.KCAL_2000, '2000 kcal', 70],
      [CALORIE_TIER_NAMES.KCAL_2600, '2600 kcal', 90],
    ].map(([name, kcal, width], i) => (
      <SLevel key={name} $width={Number(width)} $delay={400 + i * 150} $picked={i === 1}>
        <strong>{name}</strong>
        <span>{kcal}</span>
        <i />
      </SLevel>
    ))}
  </SPanel>
);

/** Which of the listed allergens the example customer marked. */
const MARKED = [true, false, false, true];

const AllergenVisual = () => {
  const text = useText(TEXT);
  return (
    <SPanel>
      {text.allergens.map((name, i) => (
        <SAllergen key={name} $blocked={!!MARKED[i]} $delay={300 + i * 200}>
          <span>{name}</span>
          <b>
            <Icon name={MARKED[i] ? 'close' : 'check'} size={14} />
            {MARKED[i] ? text.blocked : text.fine}
          </b>
        </SAllergen>
      ))}
    </SPanel>
  );
};

const PICTURES = ['roast', 'fish'] as const;

const ChoiceVisual = () => (
  <SDishes>
    {useText(TEXT).dishes.map((name, i) => (
      <SDish key={name} $picked={i === 1}>
        <SPlate>
          <FoodIllustration name={PICTURES[i]!} size={88} />
        </SPlate>
        <strong>{name}</strong>
        {i === 1 && (
          <SCheck>
            <Icon name="check" size={18} />
          </SCheck>
        )}
      </SDish>
    ))}
  </SDishes>
);

const PackVisual = () => (
  <SBox>
    <SLabel>
      {useText(TEXT).label.map((line, i) =>
        i === 0 ? <strong key={line}>{line}</strong> : <span key={line}>{line}</span>,
      )}
      <svg viewBox="0 0 120 36" preserveAspectRatio="none">
        <path
          d="M2 0v36M8 0v36M13 0v36M22 0v36M27 0v36M36 0v36M40 0v36M49 0v36M58 0v36M62 0v36M71 0v36M76 0v36M85 0v36M94 0v36M98 0v36M107 0v36M116 0v36"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
      <SScan />
    </SLabel>
  </SBox>
);

const DeliveryVisual = () => (
  <SPanel>
    <SPills>
      {['8–10h', '18–20h', '20–22h'].map((name, i) => (
        <SPill key={name} $delay={i * 90} $picked={i === 1}>
          {name}
        </SPill>
      ))}
    </SPills>
    <SRoad>
      <SVan>
        <Icon name="deliveries" size={26} />
      </SVan>
      <Icon name="home" size={30} />
    </SRoad>
    <SWindow>
      <Icon name="check" size={16} /> {useText(TEXT).arrived}
    </SWindow>
  </SPanel>
);

/** Decorative pictures of the steps, in the order of the published text. */
export const STEP_VISUALS = [
  PackageVisual,
  AllergenVisual,
  ChoiceVisual,
  PackVisual,
  DeliveryVisual,
];
