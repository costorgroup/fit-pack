'use client';

import { unwrap } from '@fitpack/api-client';
import { ALLERGEN_DECLARATION_LABELS, type TAllergenDeclaration } from '@fitpack/contracts';
import { Checkbox, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import type { TStepProps } from '@/lib/plan';
import { useDraft, useScreens } from '@/lib/wizard';
import { ChoiceTiles } from '../choice-tiles';
import type { TIllustrationName } from '@fitpack/ui-web';
import { ALLERGEN_ILLUSTRATIONS } from '../onboarding-flow/illustration-map';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SChosen, SPolicy } from './styles';

const DECLARATIONS: Record<
  TAllergenDeclaration,
  { hint: string; illustration: TIllustrationName }
> = {
  NONE: { hint: 'Obroke biramo bez ograničenja zbog alergena.', illustration: 'shieldCheck' },
  DECLARED: {
    hint: 'Obroke sa vašim alergenima ne nudimo i nikad ih ne zamenjujemo automatski.',
    illustration: 'alert',
  },
  NEEDS_FOLLOW_UP: {
    hint: 'Javiće vam se naš tim pre poručivanja; do tada plaćanje nije moguće.',
    illustration: 'question',
  },
};

type TScreen = 'declaration' | 'list' | 'policy';

/** Explicit allergen answer + cross-contact policy (hard safety constraints, spec §6.3). */
export const AllergenStep = (props: TStepProps) => {
  const profile = useQuery({
    queryKey: ['me', 'food-profile'],
    queryFn: () => unwrap(api.GET('/v1/me/food-profile')),
  });
  if (!profile.data) return <Skeleton height={320} />;
  return <AllergenFlow {...props} initial={profile.data.allergens.map((a) => a.code)} />;
};

const AllergenFlow = ({ initial, ...props }: TStepProps & { initial: string[] }) => {
  const { onboarding, onDone } = props;
  const allergens = useQuery({
    queryKey: ['public', 'allergens'],
    queryFn: () => unwrap(api.GET('/v1/public/allergens')),
  });
  const [declaration, setDeclaration] = useDraft<TAllergenDeclaration | ''>(
    'ALLERGEN_SAFETY.declaration',
    onboarding.allergenDeclaration ?? '',
  );
  const [codes, setCodes] = useDraft<string[]>('ALLERGEN_SAFETY.codes', initial);
  // The policy was accepted for the saved allergens; a different list needs a new confirmation.
  const [accepted, setAccepted] = useDraft(
    'ALLERGEN_SAFETY.accepted',
    initial.length > 0 && onboarding.steps.some((s) => s.step === 'ALLERGEN_SAFETY' && s.completed),
  );
  const needsList = declaration === 'DECLARED' || declaration === 'NEEDS_FOLLOW_UP';
  const keys: TScreen[] = [
    'declaration',
    ...(needsList ? (['list'] as const) : []),
    ...(needsList && codes.length > 0 ? (['policy'] as const) : []),
  ];
  const screens = useScreens(keys, props);

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/allergens', {
          body: {
            declaration: declaration as TAllergenDeclaration,
            allergenCodes: needsList ? codes : [],
            acceptAllergenPolicy: accepted,
          },
        }),
      ),
    onSuccess: onDone,
  });
  const error = save.isError ? apiErrorText(save.error) : null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (screens.isLast) save.mutate();
    else screens.next();
  };

  if (screens.key === 'declaration') {
    return (
      <WizardStep
        screenKey="declaration"
        eyebrow="Bezbednost na prvom mestu"
        title="Imate li alergiju na hranu?"
        hint="Alergeni su bezbednosno pravilo, ne ukus. Odgovorite izričito, ništa ne podrazumevamo."
        error={screens.isLast ? error : null}
        submitting={save.isPending}
        submitDisabled={!declaration}
        onBack={screens.back}
        onSubmit={submit}
      >
        <OptionCards
          legend="Da li imate alergiju na hranu?"
          value={declaration}
          onChange={(v) => setDeclaration(v as TAllergenDeclaration)}
          options={(Object.keys(ALLERGEN_DECLARATION_LABELS) as TAllergenDeclaration[]).map(
            (k) => ({
              value: k,
              label: ALLERGEN_DECLARATION_LABELS[k],
              description: DECLARATIONS[k].hint,
              illustration: DECLARATIONS[k].illustration,
            }),
          )}
        />
      </WizardStep>
    );
  }

  if (screens.key === 'list') {
    const declared = declaration === 'DECLARED';
    return (
      <WizardStep
        screenKey="list"
        title={declared ? 'Na šta ste alergični?' : 'Na šta sumnjate?'}
        hint={
          declared
            ? 'Označite sve što se odnosi na vas. Obroke sa tim alergenima nećemo nuditi.'
            : 'Opciono: označite ono na šta sumnjate, da bi tim mogao da se pripremi za razgovor.'
        }
        wide
        error={screens.isLast ? error : null}
        submitting={save.isPending}
        submitDisabled={declared && codes.length === 0}
        onBack={screens.back}
        onSubmit={submit}
      >
        <ChoiceTiles
          legend="Alergeni"
          hideLegend
          tone="flag"
          options={(allergens.data ?? []).map((a) => ({
            value: a.code,
            label: a.label,
            illustration: ALLERGEN_ILLUSTRATIONS[a.code] ?? 'alert',
          }))}
          selected={codes}
          onChange={(next) => {
            setCodes(next);
            setAccepted(false);
          }}
        />
        <SChosen aria-live="polite">
          {codes.length === 0 ? (
            'Ništa nije označeno.'
          ) : (
            <>
              Označeno: <strong>{codes.length}</strong>
            </>
          )}
        </SChosen>
      </WizardStep>
    );
  }

  return (
    <WizardStep
      screenKey="policy"
      title="Kako postupamo sa alergenima"
      hint="Pročitajte pažljivo. Ovo je važno za vašu bezbednost."
      illustration="shieldCheck"
      error={error}
      submitting={save.isPending}
      submitDisabled={!accepted}
      onBack={screens.back}
      onSubmit={submit}
    >
      <SPolicy>
        <ul>
          <li>
            Obroke pripremamo u zajedničkoj kuhinji. Za svaki alergen vodimo evidenciju da li ga
            kuhinja koristi i da li ima potvrđene mere protiv unakrsnog kontakta.
          </li>
          <li>
            Ne nudimo obroke koji sadrže vaš alergen, mogu ga sadržati ili nose rizik unakrsnog
            kontakta.
          </li>
          <li>
            Ako kuhinja ne može bezbedno da kontroliše vaš alergen, poručivanje nije moguće dok ne
            razgovarate sa našim timom.
          </li>
          <li>Potpuno odsustvo alergena ne možemo da garantujemo.</li>
        </ul>
      </SPolicy>
      <Checkbox
        label="Pročitao/la sam i razumem pravila o alergenima i unakrsnom kontaktu."
        checked={accepted}
        onChange={(e) => setAccepted(e.target.checked)}
      />
    </WizardStep>
  );
};
