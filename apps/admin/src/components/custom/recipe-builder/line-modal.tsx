'use client';

import { type TRecipeVersion, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Button,
  Checkbox,
  FoodGroupPicture,
  Input,
  Modal,
  SegmentedControl,
  Select,
} from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorLines,
  errorMessage,
  fractionToPercent,
  MEAL_LABELS,
  percentToFraction,
  plainDecimal,
  toDecimal,
  UNIT_LABELS,
  type TUnit,
} from '@/lib/catalog';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { type TLineInput, useDraftSave } from './data';
import { SChosen, SPicker, SPickerItem } from './styles';

type TOption = {
  ref: string;
  name: string;
  detail: string;
  illustration: string | null;
  svgMarkup: string | null;
  units: TUnit[];
  defaultUnit: TUnit;
};

const EMPTY = {
  ref: '',
  quantity: '',
  unit: 'G' as TUnit,
  yieldPercent: '',
  stage: '',
  optional: false,
};

/** Units an ingredient can be measured in without guessing (ADR 007 conversions). */
const unitsFor = (o: { canonicalUnit: string; hasDensity: boolean; hasPieceWeight: boolean }) => {
  const mass: TUnit[] = ['G', 'KG'];
  const volume: TUnit[] = ['ML', 'L'];
  const units: TUnit[] = [];
  if (o.canonicalUnit === 'G' || o.hasDensity || o.hasPieceWeight) units.push(...mass);
  if (o.canonicalUnit === 'ML' || o.hasDensity) units.push(...volume);
  if (o.canonicalUnit === 'PIECE' || o.hasPieceWeight) units.push('PIECE');
  return units;
};

/**
 * Add or edit one recipe line: pick an ingredient or an approved sub-recipe from a searchable
 * list with pictures, then the edible quantity for the whole batch. Saved immediately.
 */
export const LineModal = ({
  version,
  index,
  open,
  onClose,
}: {
  version: TRecipeVersion;
  /** Null adds a new line. */
  index: number | null;
  open: boolean;
  onClose: () => void;
}) => {
  const save = useDraftSave(version);
  const ingredients = useQuery({
    queryKey: CATALOG_KEYS.options,
    queryFn: () => unwrap(api.GET('/v1/admin/ingredient-options')),
    enabled: open,
  });
  const subRecipes = useQuery({
    queryKey: CATALOG_KEYS.subRecipes,
    queryFn: () => unwrap(api.GET('/v1/admin/sub-recipe-options')),
    enabled: open,
  });
  const [kind, setKind] = useState<'ingredient' | 'sub'>('ingredient');
  const [term, setTerm] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [picking, setPicking] = useState(true);

  const existing = index === null ? null : version.lines[index];
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      existing
        ? {
            ref: existing.ingredientId
              ? `i:${existing.ingredientId}`
              : `s:${existing.subRecipeVersionId}`,
            quantity: plainDecimal(existing.quantity).replace('.', ','),
            unit: existing.unit,
            yieldPercent: fractionToPercent(existing.edibleYield),
            stage: existing.stage ?? '',
            optional: existing.isOptional,
          }
        : EMPTY,
    );
    setKind(existing?.subRecipeVersionId ? 'sub' : 'ingredient');
    setPicking(!existing);
    setTerm('');
    save.reset();
  }, [open, existing]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = useMemo<TOption[]>(
    () => [
      ...(ingredients.data ?? []).map((o) => {
        const units = unitsFor(o);
        return {
          ref: `i:${o.id}`,
          name: o.name,
          detail: o.categoryName,
          illustration: o.illustration,
          svgMarkup: o.svgMarkup,
          units,
          defaultUnit:
            o.canonicalUnit === 'PIECE' ? 'PIECE' : o.canonicalUnit === 'ML' ? 'ML' : 'G',
        } satisfies TOption;
      }),
      ...(subRecipes.data ?? [])
        .filter((s) => s.recipeId !== version.recipeId)
        .map(
          (s): TOption => ({
            ref: `s:${s.versionId}`,
            name: s.name,
            detail: `${MEAL_LABELS[s.mealCategory]} · v${s.version}`,
            illustration: s.illustration,
            svgMarkup: s.svgMarkup,
            units: ['G', 'KG'],
            defaultUnit: 'G',
          }),
        ),
    ],
    [ingredients.data, subRecipes.data, version.recipeId],
  );
  const chosen = options.find((o) => o.ref === form.ref) ?? null;
  const needle = term.trim().toLowerCase();
  const visible = options
    .filter((o) => (kind === 'sub' ? o.ref.startsWith('s:') : o.ref.startsWith('i:')))
    .filter((o) => !needle || `${o.name} ${o.detail}`.toLowerCase().includes(needle))
    .slice(0, 60);
  const isSub = form.ref.startsWith('s:');

  const toLine = (): TLineInput => ({
    ingredientId: isSub ? null : form.ref.slice(2),
    subRecipeVersionId: isSub ? form.ref.slice(2) : null,
    quantity: toDecimal(form.quantity) ?? '',
    unit: form.unit,
    edibleYield: isSub ? null : percentToFraction(form.yieldPercent),
    stage: form.stage.trim() || null,
    isOptional: form.optional,
    notes: existing?.notes ?? null,
  });

  const submit = (another: boolean) =>
    save.mutate(
      (draft) => ({
        ...draft,
        lines:
          index === null
            ? [...draft.lines, toLine()]
            : draft.lines.map((l, i) => (i === index ? toLine() : l)),
      }),
      {
        onSuccess: () => {
          if (!another) {
            onClose();
            return;
          }
          setForm((f) => ({ ...EMPTY, stage: f.stage }));
          setPicking(true);
          setTerm('');
        },
      },
    );

  const ready = !!chosen && !!toDecimal(form.quantity);
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={existing ? 'Izmena stavke' : 'Dodaj namirnicu u recept'}
      description="Količina je jestivi deo za celu turu (posle čišćenja). Trošak dodaje otpad po iskoristivosti."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          {!existing && (
            <Button
              variant="outline"
              onClick={() => submit(true)}
              loading={save.isPending}
              disabled={!ready}
            >
              Dodaj i sledeću
            </Button>
          )}
          <Button onClick={() => submit(false)} loading={save.isPending} disabled={!ready}>
            {existing ? 'Sačuvaj' : 'Dodaj'}
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {save.isError && (
          <Alert tone="danger" title={errorMessage(save.error)}>
            {errorLines(save.error).join(' ')}
          </Alert>
        )}
        {picking || !chosen ? (
          <>
            <SRow>
              <SegmentedControl
                legend="Šta dodajete"
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'ingredient', label: 'Namirnice' },
                  { value: 'sub', label: 'Pod-recepti' },
                ]}
              />
            </SRow>
            <Input
              label={kind === 'sub' ? 'Pretraga pod-recepata' : 'Pretraga namirnica'}
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={kind === 'sub' ? 'npr. sos, preliv' : 'npr. piletina, krompir'}
              data-autofocus
            />
            <SPicker role="listbox" aria-label="Izbor stavke">
              {visible.map((o) => (
                <li key={o.ref}>
                  <SPickerItem
                    type="button"
                    role="option"
                    aria-selected={form.ref === o.ref}
                    onClick={() => {
                      setForm((f) => ({
                        ...f,
                        ref: o.ref,
                        unit: o.units.includes(f.unit) ? f.unit : o.defaultUnit,
                      }));
                      setPicking(false);
                    }}
                  >
                    <FoodGroupPicture
                      illustration={o.illustration}
                      svgMarkup={o.svgMarkup}
                      size={36}
                    />
                    <span>
                      <strong>{o.name}</strong>
                      <SMuted>{o.detail}</SMuted>
                    </span>
                  </SPickerItem>
                </li>
              ))}
              {visible.length === 0 && (
                <li>
                  <SMuted>
                    {kind === 'sub'
                      ? 'Nema odobrenih pod-recepata za ovaj upit.'
                      : 'Nema namirnica za ovaj upit. Novu namirnicu dodajete u Katalog → Namirnice.'}
                  </SMuted>
                </li>
              )}
            </SPicker>
          </>
        ) : (
          <SChosen>
            <FoodGroupPicture
              illustration={chosen.illustration}
              svgMarkup={chosen.svgMarkup}
              size={44}
            />
            <span>
              <strong>{chosen.name}</strong>
              <SMuted>{isSub ? `Pod-recept · ${chosen.detail}` : chosen.detail}</SMuted>
            </span>
            <Button size="sm" variant="ghost" onClick={() => setPicking(true)}>
              Promeni
            </Button>
          </SChosen>
        )}
        {chosen && !picking && (
          <>
            <SGrid $min={160}>
              <Input
                label="Količina"
                inputMode="decimal"
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                data-autofocus
              />
              <Select
                label="Jedinica"
                options={chosen.units.map((u) => ({ value: u, label: UNIT_LABELS[u] }))}
                value={form.unit}
                onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value as TUnit }))}
                hint={
                  isSub
                    ? 'Grami gotovog pod-recepta.'
                    : chosen.units.length < 5
                      ? 'Ostale jedinice traže izmerenu gustinu ili težinu komada.'
                      : undefined
                }
              />
              {!isSub && (
                <Input
                  label="Iskoristivost (opciono)"
                  endAdornment="%"
                  inputMode="decimal"
                  value={form.yieldPercent}
                  onChange={(e) => setForm((f) => ({ ...f, yieldPercent: e.target.value }))}
                  hint="Prazno = iz ponude dobavljača ili namirnice."
                />
              )}
              <Input
                label="Faza (opciono)"
                value={form.stage}
                onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value }))}
                placeholder="npr. sos, prilog, posip"
              />
            </SGrid>
            <Checkbox
              label="Opciona stavka (npr. posip); alergeni se i dalje računaju"
              checked={form.optional}
              onChange={(e) => setForm((f) => ({ ...f, optional: e.target.checked }))}
            />
          </>
        )}
      </SStack>
    </Modal>
  );
};
