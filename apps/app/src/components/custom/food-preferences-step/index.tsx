'use client';

import { type TExclusionTile, unwrap } from '@fitpack/api-client';
import { Input, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import type { TStepProps } from '@/lib/plan';
import { useScreens } from '@/lib/wizard';
import { ChoiceChips } from '../choice-chips';
import { ChoiceTiles } from '../choice-tiles';
import { programIllustration } from '../onboarding-flow/illustration-map';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SSearch, SSummary } from './styles';

const NO_PROGRAM = 'NONE';
/** 1 namirnica · 2–4 namirnice · 5+ namirnica (21 namirnica, 22 namirnice). */
const foodsWord = (n: number) =>
  n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'namirnice' : 'namirnica';
const SCREENS = ['program', 'exclusions'] as const;

/** Program style, then foods to leave out (preferences, never safety constraints). */
export const FoodPreferencesStep = (props: TStepProps) => {
  const profile = useQuery({
    queryKey: ['me', 'food-profile'],
    queryFn: () => unwrap(api.GET('/v1/me/food-profile')),
  });
  // Picture tiles = ingredients staff marked "show in onboarding" (admin Namirnice, ADR 023).
  const tiles = useQuery({
    queryKey: ['catalog', 'exclusion-tiles'],
    queryFn: () => unwrap(api.GET('/v1/catalog/exclusion-tiles')),
    staleTime: 5 * 60_000,
  });
  if (!profile.data || tiles.isPending) return <Skeleton height={320} />;
  return (
    <PreferencesFlow
      {...props}
      tiles={tiles.data ?? []}
      initial={profile.data.excludedIngredients.map((e) => [e.ingredientId, e.name])}
    />
  );
};

const PreferencesFlow = ({
  initial,
  tiles,
  ...props
}: TStepProps & {
  initial: [string, string][];
  tiles: TExclusionTile[];
}) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(SCREENS, props);
  const programs = useQuery({
    queryKey: ['public', 'programs'],
    queryFn: () => unwrap(api.GET('/v1/public/programs')),
  });
  const [programId, setProgramId] = useState(onboarding.plan.programId ?? NO_PROGRAM);
  // Every exclusion is an ingredient id; tiles are just the pictured ones.
  const [excluded, setExcluded] = useState<Map<string, string>>(() => new Map(initial));
  const tileIds = new Set(tiles.map((t) => t.id));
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

  const others = [...excluded].filter(([id]) => !tileIds.has(id));
  const results = (search.data ?? []).filter((i) => !excluded.has(i.id));

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/preferences', {
          body: {
            programId: programId === NO_PROGRAM ? null : programId,
            excludedIngredients: [...excluded.keys()].map((ingredientId) => ({
              ingredientId,
              reason: 'DISLIKE' as const,
            })),
          },
        }),
      ),
    onSuccess: onDone,
  });

  if (screens.key === 'program') {
    return (
      <WizardStep
        screenKey="program"
        eyebrow="Ishrana"
        title="Kakav stil ishrane vam prija?"
        hint="Program bira obroke koji vam se podrazumevano šalju; uvek možete izabrati bilo koji obrok iz menija. Nije medicinska preporuka."
        illustration="salad"
        onBack={screens.back}
        onSubmit={(event) => {
          event.preventDefault();
          screens.next();
        }}
      >
        <OptionCards
          legend="Program ishrane"
          value={programId}
          onChange={setProgramId}
          options={[
            ...(programs.data ?? []).map((p) => ({
              value: p.id,
              label: p.name,
              description: p.description,
              illustration: programIllustration(p.name),
            })),
            {
              value: NO_PROGRAM,
              label: 'Bez posebnog programa',
              description: 'Birate iz celog menija.',
              illustration: 'bowl' as const,
            },
          ]}
        />
      </WizardStep>
    );
  }

  const count = excluded.size;
  return (
    <WizardStep
      screenKey="exclusions"
      title="Ima li nešto što ne jedete?"
      hint="Dodirnite namirnicu i sklonićemo je iz vaših obroka. Alergije prijavljujete u sledećem koraku."
      wide
      error={save.isError ? apiErrorText(save.error) : null}
      submitting={save.isPending}
      submitLabel={count === 0 ? 'Jedem sve' : 'Nastavi'}
      onBack={screens.back}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      {tiles.length > 0 && (
        <ChoiceTiles
          legend="Namirnice koje izbegavate"
          hideLegend
          tone="exclude"
          options={tiles.map((g) => ({
            value: g.id,
            label: g.name,
            illustration: g.illustration,
            svgMarkup: g.svgMarkup,
          }))}
          selected={[...excluded.keys()].filter((id) => tileIds.has(id))}
          onChange={(selected) =>
            setExcluded(
              new Map([
                ...others,
                ...tiles.filter((t) => selected.includes(t.id)).map((t) => [t.id, t.name] as const),
              ]),
            )
          }
        />
      )}
      <SSummary aria-live="polite">
        {count === 0 ? (
          'Ništa nije isključeno.'
        ) : (
          <>
            Isključeno: <strong>{count}</strong> {foodsWord(count)}
          </>
        )}
      </SSummary>
      <SSearch>
        <Input
          label="Ne vidite namirnicu? Potražite je"
          type="search"
          placeholder="npr. celer, susam"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          hint={
            debounced.length >= 2 && !search.isPending && results.length === 0
              ? 'Nema rezultata.'
              : undefined
          }
        />
        {results.length > 0 && (
          <ChoiceChips
            legend="Rezultati — dodirnite da isključite"
            options={results.map((i) => ({ value: i.id, label: `+ ${i.name}` }))}
            selected={[]}
            onChange={(added) => {
              const next = new Map(excluded);
              for (const id of added) {
                const item = results.find((r) => r.id === id);
                if (item) next.set(item.id, item.name);
              }
              setExcluded(next);
            }}
          />
        )}
        {others.length > 0 && (
          <ChoiceChips
            legend="Takođe isključeno"
            options={others.map(([value, label]) => ({ value, label }))}
            selected={others.map(([id]) => id)}
            onChange={(keep) =>
              setExcluded(
                new Map([...excluded].filter(([id]) => tileIds.has(id) || keep.includes(id))),
              )
            }
          />
        )}
      </SSearch>
    </WizardStep>
  );
};
