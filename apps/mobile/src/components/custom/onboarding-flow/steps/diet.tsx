import styled from '@emotion/native';
import { type TExclusionTile, unwrap } from '@fitpack/api-client';
import {
  ALLERGEN_DECLARATION_HINTS,
  ALLERGEN_DECLARATION_LABELS,
  foodsWord,
  programIllustration,
  type TAllergenDeclaration,
} from '@fitpack/contracts';
import { ALLERGEN_ILLUSTRATIONS } from '@fitpack/theme';
import { Card, Checkbox, Chip, Input } from '@fitpack/ui-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ChoiceTiles } from '../../choice-tiles';
import { FoodGroups } from '../../food-groups';
import { OptionCards } from '../../option-cards';
import { WizardStep } from '../../wizard-step';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { TStepProps } from '../types';
import { useDraft, useScreens } from '../use-screens';

const SNote = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
  textAlign: 'center',
}));
const SChips = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacingNumber[2],
}));

/** Program style, then foods to leave out (pictured ingredients, plus search). */
export const PreferencesStep = (props: TStepProps) => {
  const profile = useQuery({
    queryKey: ['me', 'food-profile'],
    queryFn: () => unwrap(api.GET('/v1/me/food-profile')),
  });
  const tiles = useQuery({
    queryKey: ['catalog', 'exclusion-tiles'],
    queryFn: () => unwrap(api.GET('/v1/catalog/exclusion-tiles')),
  });
  if (!profile.data || tiles.isPending) return null;
  return (
    <PreferencesFlow
      {...props}
      tiles={tiles.data ?? []}
      initial={profile.data.excludedIngredients.map(
        (e) => [e.ingredientId, e.name] as [string, string],
      )}
    />
  );
};

const PreferencesFlow = ({
  tiles,
  initial,
  ...props
}: TStepProps & {
  tiles: TExclusionTile[];
  initial: [string, string][];
}) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['program', 'exclusions'] as const, props);
  const programs = useQuery({
    queryKey: ['public', 'programs'],
    queryFn: () => unwrap(api.GET('/v1/public/programs')),
  });
  const [picked, setPicked] = useDraft('PREFERENCES.program', onboarding.plan.programId);
  // The first program (varied) is the default, also when the saved one is no longer offered.
  const programId = (programs.data?.find((p) => p.id === picked) ?? programs.data?.[0])?.id ?? '';
  // Every exclusion is an ingredient id; tiles are just the pictured ones.
  const [excluded, setExcluded] = useDraft('PREFERENCES.excluded', () => new Map(initial));
  const tileIds = new Set(tiles.map((t) => t.id));
  const others = [...excluded].filter(([id]) => !tileIds.has(id));
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebounced(term.trim()), 250);
    return () => clearTimeout(id);
  }, [term]);
  const search = useQuery({
    queryKey: ['catalog', 'ingredients', debounced],
    queryFn: () =>
      unwrap(api.GET('/v1/catalog/ingredients', { params: { query: { search: debounced } } })),
    enabled: debounced.length >= 2,
  });
  const results = (search.data ?? []).filter((i) => !excluded.has(i.id));
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/preferences', {
          body: {
            programId: programId || null,
            excludedIngredients: [...excluded.keys()].map((ingredientId) => ({
              ingredientId,
              reason: 'DISLIKE' as const,
            })),
          },
        }),
      ),
    onSuccess: onDone,
  });

  if (screens.key === 'program')
    return (
      <WizardStep
        screenKey="program"
        eyebrow="Ishrana"
        title="Koju ishranu želite?"
        hint="Po ovome biramo obroke koje vam šaljemo; uvek možete izabrati bilo koji iz menija. Nije medicinska preporuka."
        submitDisabled={!programId}
        onBack={screens.back}
        onSubmit={screens.next}
      >
        <OptionCards
          legend="Program ishrane"
          value={programId}
          onChange={setPicked}
          options={(programs.data ?? []).map((p) => ({
            value: p.id,
            label: p.name,
            description: p.description ?? undefined,
            illustration: programIllustration(p.name),
          }))}
        />
      </WizardStep>
    );
  const count = excluded.size;
  return (
    <WizardStep
      screenKey="exclusions"
      title="Ima li nešto što ne jedete?"
      hint="Otvorite grupu i dodirnite namirnicu; sklonićemo je iz vaših obroka. Alergije su sledeći korak."
      error={save.isError ? errorMessage(save.error) : null}
      submitting={save.isPending}
      submitLabel={count === 0 ? 'Jedem sve' : 'Nastavi'}
      onBack={screens.back}
      onSubmit={() => save.mutate()}
    >
      {tiles.length ? (
        <FoodGroups
          tiles={tiles}
          excluded={new Set(excluded.keys())}
          onChange={(ids) =>
            setExcluded(
              new Map([
                ...others,
                ...tiles.filter((t) => ids.includes(t.id)).map((t) => [t.id, t.name] as const),
              ]),
            )
          }
        />
      ) : null}
      <SNote accessibilityLiveRegion="polite">
        {count === 0 ? 'Ništa nije isključeno.' : `Isključeno: ${count} ${foodsWord(count)}`}
      </SNote>
      <Card muted>
        <Input
          label="Ne vidite namirnicu? Potražite je"
          placeholder="npr. celer, susam"
          value={term}
          onChangeText={setTerm}
        />
        {results.length ? (
          <SChips>
            {results.map((i) => (
              <Chip
                key={i.id}
                label={`+ ${i.name}`}
                selected={false}
                onSelectedChange={() => setExcluded(new Map(excluded).set(i.id, i.name))}
              />
            ))}
          </SChips>
        ) : null}
        {others.length ? (
          <SChips>
            {others.map(([id, label]) => (
              <Chip
                key={id}
                label={`✕ ${label}`}
                selected
                onSelectedChange={() => {
                  const next = new Map(excluded);
                  next.delete(id);
                  setExcluded(next);
                }}
              />
            ))}
          </SChips>
        ) : null}
      </Card>
    </WizardStep>
  );
};

/** Explicit allergen answer, the allergens, then the cross-contact policy (safety rules). */
export const AllergenStep = (props: TStepProps) => {
  const profile = useQuery({
    queryKey: ['me', 'food-profile'],
    queryFn: () => unwrap(api.GET('/v1/me/food-profile')),
  });
  if (!profile.data) return null;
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
  const [codes, setCodes] = useDraft('ALLERGEN_SAFETY.codes', initial);
  // The policy was accepted for the saved allergens; a different list needs a new confirmation.
  const [accepted, setAccepted] = useDraft(
    'ALLERGEN_SAFETY.accepted',
    initial.length > 0 && onboarding.steps.some((s) => s.step === 'ALLERGEN_SAFETY' && s.completed),
  );
  const needsList = declaration === 'DECLARED' || declaration === 'NEEDS_FOLLOW_UP';
  const keys: ('declaration' | 'list' | 'policy')[] = [
    'declaration',
    ...(needsList ? (['list'] as const) : []),
    ...(needsList && codes.length ? (['policy'] as const) : []),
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
  const submit = () => (screens.isLast ? save.mutate() : screens.next());
  const error = screens.isLast && save.isError ? errorMessage(save.error) : null;

  if (screens.key === 'declaration')
    return (
      <WizardStep
        screenKey="declaration"
        eyebrow="Bezbednost na prvom mestu"
        title="Imate li alergiju na hranu?"
        hint="Alergeni su bezbednosno pravilo, ne ukus. Odgovorite izričito."
        error={error}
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
              description: ALLERGEN_DECLARATION_HINTS[k].hint,
              illustration: ALLERGEN_DECLARATION_HINTS[k].illustration,
            }),
          )}
        />
      </WizardStep>
    );
  if (screens.key === 'list') {
    const declared = declaration === 'DECLARED';
    return (
      <WizardStep
        screenKey="list"
        title={declared ? 'Na šta ste alergični?' : 'Na šta sumnjate?'}
        hint={
          declared
            ? 'Označite sve što se odnosi na vas.'
            : 'Opciono, da bi tim mogao da se pripremi.'
        }
        error={error}
        submitting={save.isPending}
        submitDisabled={declared && codes.length === 0}
        onBack={screens.back}
        onSubmit={submit}
      >
        <ChoiceTiles
          legend="Alergeni"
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
      <Card>
        <View style={{ gap: 8 }}>
          {[
            'Obroke pripremamo u zajedničkoj kuhinji i za svaki alergen vodimo evidenciju i mere protiv unakrsnog kontakta.',
            'Ne nudimo obroke koji sadrže vaš alergen, mogu ga sadržati ili nose rizik unakrsnog kontakta.',
            'Ako kuhinja ne može bezbedno da kontroliše vaš alergen, poručivanje nije moguće dok ne razgovarate sa timom.',
            'Potpuno odsustvo alergena ne možemo da garantujemo.',
          ].map((line) => (
            <SNote key={line} style={{ textAlign: 'left' }}>
              • {line}
            </SNote>
          ))}
        </View>
      </Card>
      <Checkbox
        label="Pročitao/la sam i razumem pravila o alergenima i unakrsnom kontaktu."
        checked={accepted}
        onChange={setAccepted}
      />
    </WizardStep>
  );
};
