'use client';

import type { Route } from 'next';
import { type TRecipeVersion, unwrap } from '@fitpack/api-client';
import { CALORIE_TIERS, calorieMultiplier, type TPortionTier } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, FoodGroupPicture, IconButton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorMessage,
  formatQty,
  formatYield,
  MEAL_LABELS,
  plural,
  STATUS_LABELS,
  STATUS_TONES,
  TIER_LABELS,
} from '@/lib/catalog';
import { useCan } from '@/lib/session';
import {
  SDefinitionList,
  SMuted,
  SNum,
  SRow,
  SRowLink,
  SSectionHeader,
  SSectionTitle,
  SSplit,
  SStack,
  SSticky,
} from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import { RecipeAnalysisPanel } from '../recipe-analysis-panel';
import {
  BatchModal,
  LineModal,
  move,
  PortionModal,
  SQuantity,
  SRowActions,
  SRowItem,
  SRowMain,
  SRows,
  StepModal,
  SStepBadge,
  STitleLine,
  useDraftSave,
  Workflow,
} from '../recipe-builder';
import { RecipeFormModal } from '../recipe-form';
import type { TRecipeVersionEditorProps } from './types';

const ARROW_UP = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);
const ARROW_DOWN = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M19 12l-7 7-7-7" />
  </svg>
);

type TDialog =
  | { kind: 'recipe' }
  | { kind: 'line'; index: number | null }
  | { kind: 'step'; index: number | null }
  | { kind: 'batch' }
  | { kind: 'portion'; tier: TPortionTier };

type TDelete =
  | { kind: 'line'; index: number }
  | { kind: 'step'; index: number }
  | { kind: 'portion'; tier: TPortionTier }
  | { kind: 'discard' };

const lineName = (l: TRecipeVersion['lines'][number]) =>
  l.ingredientName ?? `${l.subRecipeName ?? 'Pod-recept'} (v${l.subRecipeVersion ?? '?'})`;

/**
 * Recipe builder (ADR 024): ingredients with quantities, ordered preparation steps, batch and
 * portions. Every add or edit opens its own dialog and is saved right away; removing asks first.
 */
export const RecipeVersionEditor = ({ recipeId, versionId }: TRecipeVersionEditorProps) => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: CATALOG_KEYS.version(versionId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/recipe-versions/{id}', { params: { path: { id: versionId } } })),
  });
  const [dialog, setDialog] = useState<TDialog | null>(null);
  const [deleting, setDeleting] = useState<TDelete | null>(null);

  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  if (!query.data) return null;
  return (
    <Builder
      version={query.data}
      recipeId={recipeId}
      dialog={dialog}
      setDialog={setDialog}
      deleting={deleting}
      setDeleting={setDeleting}
      editable={query.data.status === 'DRAFT' && can('recipes.write')}
      canEditRecipe={can('recipes.write')}
      onDiscarded={async () => {
        await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipes });
        router.push(`/recipes/${recipeId}`);
      }}
    />
  );
};

const Builder = ({
  version: v,
  recipeId,
  dialog,
  setDialog,
  deleting,
  setDeleting,
  editable,
  canEditRecipe,
  onDiscarded,
}: {
  version: TRecipeVersion;
  recipeId: string;
  dialog: TDialog | null;
  setDialog: (d: TDialog | null) => void;
  deleting: TDelete | null;
  setDeleting: (d: TDelete | null) => void;
  editable: boolean;
  canEditRecipe: boolean;
  onDiscarded: () => Promise<void>;
}) => {
  const save = useDraftSave(v);
  const discard = useMutation({
    mutationFn: () =>
      unwrap(api.DELETE('/v1/admin/recipe-versions/{id}', { params: { path: { id: v.id } } })),
    onSuccess: onDiscarded,
  });
  const close = () => setDialog(null);
  const closeDelete = () => {
    save.reset();
    discard.reset();
    setDeleting(null);
  };
  const confirmDelete = () => {
    if (!deleting) return;
    if (deleting.kind === 'discard') {
      discard.mutate();
      return;
    }
    save.mutate(
      (draft) => ({
        ...draft,
        lines:
          deleting.kind === 'line'
            ? draft.lines.filter((_, i) => i !== deleting.index)
            : draft.lines,
        steps:
          deleting.kind === 'step'
            ? draft.steps.filter((_, i) => i !== deleting.index)
            : draft.steps,
        portions:
          deleting.kind === 'portion'
            ? draft.portions.filter((p) => p.tier !== deleting.tier)
            : draft.portions,
      }),
      { onSuccess: () => setDeleting(null) },
    );
  };
  const reorder = (index: number, delta: -1 | 1) =>
    save.mutate((draft) => ({ ...draft, steps: move(draft.steps, index, delta) }));

  const deleteText = !deleting
    ? { title: '', confirm: 'Ukloni' }
    : deleting.kind === 'line'
      ? { title: `Ukloniti „${lineName(v.lines[deleting.index]!)}“ iz recepta?`, confirm: 'Ukloni' }
      : deleting.kind === 'step'
        ? { title: `Ukloniti korak ${deleting.index + 1}?`, confirm: 'Ukloni' }
        : deleting.kind === 'portion'
          ? { title: `Ukloniti porciju „${TIER_LABELS[deleting.tier]}“?`, confirm: 'Ukloni' }
          : { title: `Odbaciti nacrt v${v.version}?`, confirm: 'Odbaci nacrt' };

  // Calorie portions follow from the standard serving's energy (ADR 038).
  const analysis = useQuery({
    queryKey: CATALOG_KEYS.analysis(v.id),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/recipe-versions/{id}/analysis', { params: { path: { id: v.id } } }),
      ),
  });
  const standardId = v.portions.find((p) => p.tier === 'STANDARD')?.id;
  const standardKcal = Number(
    analysis.data?.portions
      .find((p) => p.portionId === standardId)
      ?.nutrition.find((n) => n.code === 'ENERGY_KCAL')?.amount ?? 0,
  );
  const canSize = calorieMultiplier('KCAL_2000', v.mealCategory, standardKcal) !== null;
  const addCaloriePortions = () =>
    save.mutate((draft) => {
      const standard = draft.portions.find((p) => p.tier === 'STANDARD')!;
      return {
        ...draft,
        portions: [
          ...draft.portions.filter((p) => !(CALORIE_TIERS as readonly string[]).includes(p.tier)),
          ...CALORIE_TIERS.map((tier) => {
            const multiplier = calorieMultiplier(tier, v.mealCategory, standardKcal)!;
            // Packaging of an already adjusted portion stays as it was.
            const own = draft.portions.find((p) => p.tier === tier);
            return {
              tier,
              multiplier: multiplier.toFixed(4),
              finishedWeightGrams: standard.finishedWeightGrams
                ? (Number(standard.finishedWeightGrams) * multiplier).toFixed(0)
                : null,
              packaging: (own ?? standard).packaging,
            };
          }),
        ],
      };
    });
  const servings = `${v.plannedServingCount} ${plural(v.plannedServingCount, 'porciju', 'porcije', 'porcija')}`;

  return (
    <SStack>
      <PageHeader
        title={
          <STitleLine>
            <FoodGroupPicture
              illustration={v.recipeIllustration}
              svgMarkup={v.recipeSvgMarkup}
              size={48}
            />
            <span>
              {v.recipeName} <SMuted>v{v.version}</SMuted>
            </span>
          </STitleLine>
        }
        description={`${MEAL_LABELS[v.mealCategory]} · ${v.lines.length} ${plural(v.lines.length, 'stavka', 'stavke', 'stavki')} · ${v.steps.length} ${plural(v.steps.length, 'korak', 'koraka', 'koraka')}`}
        actions={
          <SRow>
            <Badge tone={STATUS_TONES[v.status]}>{STATUS_LABELS[v.status]}</Badge>
            {canEditRecipe && (
              <Button variant="secondary" onClick={() => setDialog({ kind: 'recipe' })}>
                Izmeni recept
              </Button>
            )}
            {editable && v.canDiscard && (
              <Button variant="danger-soft" onClick={() => setDeleting({ kind: 'discard' })}>
                Odbaci nacrt
              </Button>
            )}
          </SRow>
        }
      />
      <SMuted>
        <SRowLink href={`/recipes/${recipeId}` as Route}>Sve verzije recepta</SRowLink>
        {v.recipeDescription && ` · ${v.recipeDescription}`}
      </SMuted>
      {save.isError && !deleting && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
      {v.status !== 'DRAFT' && (
        <Alert tone="info" title="Verzija je zaključana">
          Odobrene i poslate verzije se ne menjaju. Za izmene napravite novu verziju.
        </Alert>
      )}

      <SSplit>
        <SStack>
          <Card as="section" padding="lg" aria-labelledby="lines-title">
            <SSectionHeader>
              <div>
                <SSectionTitle id="lines-title">Namirnice ({v.lines.length})</SSectionTitle>
                <p>Jestive količine za celu turu ({servings}).</p>
              </div>
              {editable && (
                <Button onClick={() => setDialog({ kind: 'line', index: null })}>
                  Dodaj namirnicu
                </Button>
              )}
            </SSectionHeader>
            {v.lines.length === 0 ? (
              <SMuted>
                Još nema namirnica. Za voćnu užinu je dovoljna jedna (npr. banana, 1 kom).
              </SMuted>
            ) : (
              <SRows aria-label="Namirnice recepta">
                {v.lines.map((l, i) => (
                  <SRowItem key={l.id}>
                    <FoodGroupPicture
                      illustration={l.illustration}
                      svgMarkup={l.svgMarkup}
                      size={36}
                    />
                    <SRowMain>
                      <strong>{lineName(l)}</strong>
                      <SRow>
                        {l.subRecipeVersionId && <Badge tone="info">Pod-recept</Badge>}
                        {l.stage && <Badge>{l.stage}</Badge>}
                        {l.isOptional && <Badge>Opciono</Badge>}
                        {l.edibleYield && (
                          <SMuted>iskoristivost {formatYield(l.edibleYield)}</SMuted>
                        )}
                      </SRow>
                    </SRowMain>
                    <SQuantity>{formatQty(l.quantity, l.unit)}</SQuantity>
                    {editable && (
                      <SRowActions>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setDialog({ kind: 'line', index: i })}
                        >
                          Izmeni
                        </Button>
                        <Button
                          size="sm"
                          variant="danger-soft"
                          onClick={() => setDeleting({ kind: 'line', index: i })}
                        >
                          Ukloni
                        </Button>
                      </SRowActions>
                    )}
                  </SRowItem>
                ))}
              </SRows>
            )}
          </Card>

          <Card as="section" padding="lg" aria-labelledby="steps-title">
            <SSectionHeader>
              <div>
                <SSectionTitle id="steps-title">Koraci pripreme ({v.steps.length})</SSectionTitle>
                <p>Redom, kako kuvar radi. Kontrolne tačke (temperatura, hlađenje) idu uz korak.</p>
              </div>
              {editable && (
                <Button onClick={() => setDialog({ kind: 'step', index: null })}>
                  Dodaj korak
                </Button>
              )}
            </SSectionHeader>
            {v.steps.length === 0 ? (
              <SMuted>Još nema koraka. Za gotove namirnice (voće) koraci nisu obavezni.</SMuted>
            ) : (
              <SRows aria-label="Koraci pripreme">
                {v.steps.map((s, i) => (
                  <SRowItem key={s.sequence}>
                    <SStepBadge aria-hidden="true">{i + 1}</SStepBadge>
                    <SRowMain>
                      <p>{s.instruction}</p>
                      <SRow>
                        {s.durationMinutes !== null && <Badge>{s.durationMinutes} min</Badge>}
                        {s.temperatureC !== null && <Badge>{s.temperatureC} °C</Badge>}
                        {s.qualityCheck && <Badge tone="warning">Kontrola: {s.qualityCheck}</Badge>}
                      </SRow>
                    </SRowMain>
                    {editable && (
                      <SRowActions>
                        <IconButton
                          label={`Pomeri korak ${i + 1} gore`}
                          variant="ghost"
                          size="sm"
                          icon={ARROW_UP}
                          disabled={i === 0 || save.isPending}
                          onClick={() => reorder(i, -1)}
                        />
                        <IconButton
                          label={`Pomeri korak ${i + 1} dole`}
                          variant="ghost"
                          size="sm"
                          icon={ARROW_DOWN}
                          disabled={i === v.steps.length - 1 || save.isPending}
                          onClick={() => reorder(i, 1)}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setDialog({ kind: 'step', index: i })}
                        >
                          Izmeni
                        </Button>
                        <Button
                          size="sm"
                          variant="danger-soft"
                          onClick={() => setDeleting({ kind: 'step', index: i })}
                        >
                          Ukloni
                        </Button>
                      </SRowActions>
                    )}
                  </SRowItem>
                ))}
              </SRows>
            )}
          </Card>

          <Card as="section" padding="lg" aria-labelledby="batch-title">
            <SSectionHeader>
              <SSectionTitle id="batch-title">Tura, priprema i čuvanje</SSectionTitle>
              {editable && (
                <Button variant="secondary" onClick={() => setDialog({ kind: 'batch' })}>
                  Izmeni
                </Button>
              )}
            </SSectionHeader>
            <SDefinitionList>
              <dt>Tura daje</dt>
              <dd>{servings}</dd>
              <dt>Faktor prinosa</dt>
              <dd>
                <SNum>{formatQty(v.yieldFactor)}</SNum> (kuvano ÷ sirovo)
              </dd>
              <dt>Priprema</dt>
              <dd>{v.prepMinutes !== null ? `${v.prepMinutes} min` : '—'}</dd>
              <dt>Validiran rok</dt>
              <dd>
                {v.validatedShelfLifeHours !== null
                  ? `${v.validatedShelfLifeHours} h`
                  : 'nije validiran'}
              </dd>
              <dt>Oprema</dt>
              <dd>{v.equipment ?? '—'}</dd>
              <dt>Čuvanje</dt>
              <dd>{v.storageInstructions ?? '—'}</dd>
              <dt>Podgrevanje</dt>
              <dd>{v.reheatingInstructions ?? '—'}</dd>
              {v.productionNotes && (
                <>
                  <dt>Napomene</dt>
                  <dd>{v.productionNotes}</dd>
                </>
              )}
            </SDefinitionList>
          </Card>

          <Card as="section" padding="lg" aria-labelledby="portions-title">
            <SSectionHeader>
              <div>
                <SSectionTitle id="portions-title">Porcije i ambalaža</SSectionTitle>
                <p>
                  Množilac je u odnosu na jednu standardnu porciju. Kupci biraju porcije po
                  kalorijama; računamo ih iz energije standardne porcije.
                </p>
              </div>
              {editable && canSize && (
                <Button variant="secondary" onClick={addCaloriePortions} loading={save.isPending}>
                  {v.portions.some((p) => p.tier === 'KCAL_2000')
                    ? 'Preračunaj po kalorijama'
                    : 'Porcije po kalorijama'}
                </Button>
              )}
            </SSectionHeader>
            <SRows aria-label="Porcije">
              {v.portions.map((p) => (
                <SRowItem key={p.id}>
                  <SRowMain>
                    <strong>
                      {TIER_LABELS[p.tier]} · ×{formatQty(p.multiplier)}
                      {p.finishedWeightGrams && ` · ${formatQty(p.finishedWeightGrams)} g`}
                    </strong>
                    {p.packaging.length === 0 ? (
                      <SMuted>Nema ambalaže — potrebna je za odobrenje.</SMuted>
                    ) : (
                      <SMuted>
                        {p.packaging.map((k) => `${formatQty(k.quantity)} × ${k.name}`).join(', ')}
                      </SMuted>
                    )}
                  </SRowMain>
                  {editable && (
                    <SRowActions>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setDialog({ kind: 'portion', tier: p.tier })}
                      >
                        Izmeni
                      </Button>
                      {p.tier !== 'STANDARD' && (
                        <Button
                          size="sm"
                          variant="danger-soft"
                          onClick={() => setDeleting({ kind: 'portion', tier: p.tier })}
                        >
                          Ukloni
                        </Button>
                      )}
                    </SRowActions>
                  )}
                </SRowItem>
              ))}
            </SRows>
          </Card>
        </SStack>

        <SSticky>
          <SStack>
            <Workflow version={v} />
            <RecipeAnalysisPanel version={v} stale={false} />
          </SStack>
        </SSticky>
      </SSplit>

      <RecipeFormModal
        open={dialog?.kind === 'recipe'}
        onClose={close}
        recipe={{
          id: v.recipeId,
          name: v.recipeName,
          nameEn: v.recipeNameEn,
          mealCategory: v.mealCategory,
          description: v.recipeDescription,
          illustration: v.recipeIllustration,
          svgMarkup: v.recipeSvgMarkup,
        }}
      />
      <LineModal
        version={v}
        index={dialog?.kind === 'line' ? dialog.index : null}
        open={dialog?.kind === 'line'}
        onClose={close}
      />
      <StepModal
        version={v}
        index={dialog?.kind === 'step' ? dialog.index : null}
        open={dialog?.kind === 'step'}
        onClose={close}
      />
      <BatchModal version={v} open={dialog?.kind === 'batch'} onClose={close} />
      <PortionModal
        version={v}
        tier={dialog?.kind === 'portion' ? dialog.tier : 'STANDARD'}
        open={dialog?.kind === 'portion'}
        onClose={close}
      />
      <ConfirmDialog
        open={deleting !== null}
        onClose={closeDelete}
        title={deleteText.title}
        description={
          deleting?.kind === 'discard'
            ? 'Nacrt i sve njegove izmene se brišu; ostale verzije ostaju.'
            : undefined
        }
        confirmLabel={deleteText.confirm}
        onConfirm={confirmDelete}
        pending={save.isPending || discard.isPending}
        error={
          save.isError
            ? errorMessage(save.error)
            : discard.isError
              ? errorMessage(discard.error)
              : null
        }
      />
    </SStack>
  );
};
