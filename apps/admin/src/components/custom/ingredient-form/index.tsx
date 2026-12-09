'use client';

import { type TIngredientDetail, unwrap } from '@fitpack/api-client';
import { Alert, Button, Input, Modal, Select, Switch, Tabs, Textarea } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  CANONICAL_OPTIONS,
  CATALOG_KEYS,
  errorMessage,
  fieldError,
  fractionToPercent,
  percentToFraction,
  toDecimal,
} from '@/lib/catalog';
import { useIngredientCategories } from '@/lib/ingredient-categories';
import { SGrid, SStack } from '../catalog-layout';
import { PictureField } from '../picture-field';
import type { TIngredientFormModalProps } from './types';

type TForm = {
  sku: string;
  name: string;
  categoryId: string;
  canonicalUnit: string;
  yieldPercent: string;
  densityGPerMl: string;
  pieceWeightG: string;
  aliases: string;
  description: string;
  isActive: boolean;
  illustration: string | null;
  svgMarkup: string | null;
  showInOnboarding: boolean;
  onboardingSortOrder: string;
};

const fromIngredient = (i: TIngredientDetail | null, firstCategory: string): TForm =>
  i
    ? {
        sku: i.sku,
        name: i.name,
        categoryId: i.categoryId,
        canonicalUnit: i.canonicalUnit,
        yieldPercent: fractionToPercent(i.defaultEdibleYield),
        densityGPerMl: i.densityGPerMl ?? '',
        pieceWeightG: i.pieceWeightG ?? '',
        aliases: i.aliases.join(', '),
        description: i.description ?? '',
        isActive: i.isActive,
        illustration: i.illustration,
        svgMarkup: i.svgMarkup,
        showInOnboarding: i.showInOnboarding,
        onboardingSortOrder: String(i.onboardingSortOrder),
      }
    : {
        sku: '',
        name: '',
        categoryId: firstCategory,
        canonicalUnit: 'G',
        yieldPercent: '100',
        densityGPerMl: '',
        pieceWeightG: '',
        aliases: '',
        description: '',
        isActive: true,
        illustration: 'plate',
        svgMarkup: null,
        showInOnboarding: false,
        onboardingSortOrder: '100',
      };

const BASIC_FIELDS = ['sku', 'name', 'categoryId', 'canonicalUnit', 'defaultEdibleYield'];

/** Create or edit an ingredient in one dialog: data, category, picture, onboarding tile. */
export const IngredientFormModal = ({ ingredient, open, onClose }: TIngredientFormModalProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const categories = useIngredientCategories();
  const firstCategory =
    categories.data?.find((c) => c.name === 'Ostalo')?.id ?? categories.data?.[0]?.id ?? '';
  const [form, setForm] = useState<TForm>(() => fromIngredient(ingredient, firstCategory));
  const [tab, setTab] = useState<'basics' | 'picture'>('basics');
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(fromIngredient(ingredient, firstCategory));
    setTab('basics');
  }, [open, ingredient]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: keyof TForm) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const unitLocked = !!ingredient && (ingredient.recipeUsage > 0 || ingredient.offers.length > 0);

  const save = useMutation({
    mutationFn: () => {
      const common = {
        name: form.name,
        categoryId: form.categoryId,
        canonicalUnit: form.canonicalUnit as 'G' | 'ML' | 'PIECE',
        densityGPerMl: toDecimal(form.densityGPerMl),
        pieceWeightG: toDecimal(form.pieceWeightG),
        defaultEdibleYield: percentToFraction(form.yieldPercent) ?? '1',
        description: form.description.trim() || null,
        aliases: form.aliases
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
        illustration: form.svgMarkup ? null : form.illustration,
        svgMarkup: form.svgMarkup,
        showInOnboarding: form.showInOnboarding,
        onboardingSortOrder: Number(form.onboardingSortOrder) || 0,
      };
      return unwrap(
        ingredient
          ? api.PATCH('/v1/admin/ingredients/{id}', {
              params: { path: { id: ingredient.id } },
              body: { ...common, isActive: form.isActive },
            })
          : api.POST('/v1/admin/ingredients', {
              body: { ...common, sku: form.sku.trim().toUpperCase() },
            }),
      );
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(CATALOG_KEYS.ingredient(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.categories });
      onClose();
      if (!ingredient) router.push(`/ingredients/${saved.id}`);
    },
    onError: (error) => {
      if (BASIC_FIELDS.some((f) => fieldError(error, f))) setTab('basics');
      else if (fieldError(error, 'svgMarkup')) setTab('picture');
    },
  });
  const err = (f: string) => fieldError(save.error, f);
  const generalError =
    save.isError && ![...BASIC_FIELDS, 'svgMarkup'].some((f) => fieldError(save.error, f));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={ingredient ? `Izmena: ${ingredient.name}` : 'Nova namirnica'}
      description="Cene i iskoristivost po dobavljaču unose se kod ponuda; ovde je podrazumevana iskoristivost."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={
              form.name.trim().length < 2 ||
              !form.categoryId ||
              (!ingredient && form.sku.trim().length < 2)
            }
          >
            {ingredient ? 'Sačuvaj izmene' : 'Dodaj namirnicu'}
          </Button>
        </>
      }
    >
      {generalError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
      <Tabs
        label="Podaci o namirnici"
        value={tab}
        onChange={setTab}
        minPanelHeight={380}
        tabs={[
          {
            value: 'basics',
            label: 'Osnovno',
            badge: BASIC_FIELDS.some((f) => err(f)) ? '!' : undefined,
            panel: (
              <SStack $gap={4}>
                <SGrid $min={200}>
                  <Input
                    label="Naziv"
                    value={form.name}
                    onChange={set('name')}
                    error={err('name')}
                    data-autofocus
                  />
                  <Input
                    label="Šifra (SKU)"
                    value={form.sku}
                    onChange={set('sku')}
                    error={err('sku')}
                    disabled={!!ingredient}
                    hint={ingredient ? 'Šifra se ne menja.' : 'npr. MESO-PILECI-FILE'}
                  />
                  <Select
                    label="Kategorija"
                    options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                    value={form.categoryId}
                    onChange={set('categoryId')}
                    error={err('categoryId')}
                  />
                  <Select
                    label="Osnovna jedinica"
                    options={CANONICAL_OPTIONS}
                    value={form.canonicalUnit}
                    onChange={set('canonicalUnit')}
                    disabled={unitLocked}
                    hint={
                      unitLocked
                        ? 'Zaključana: koriste je recepti ili ponude.'
                        : 'U njoj se vode cene, recepti i zalihe.'
                    }
                  />
                  <Input
                    label="Podrazumevana iskoristivost"
                    endAdornment="%"
                    inputMode="decimal"
                    value={form.yieldPercent}
                    onChange={set('yieldPercent')}
                    error={err('defaultEdibleYield')}
                    hint="Jestivi deo posle čišćenja; ponuda dobavljača može imati svoju."
                  />
                  <Input
                    label="Gustina"
                    endAdornment="g/ml"
                    inputMode="decimal"
                    value={form.densityGPerMl}
                    onChange={set('densityGPerMl')}
                    error={err('densityGPerMl')}
                    hint="Samo izmerena vrednost."
                  />
                  <Input
                    label="Težina komada"
                    endAdornment="g"
                    inputMode="decimal"
                    value={form.pieceWeightG}
                    onChange={set('pieceWeightG')}
                    error={err('pieceWeightG')}
                    hint="Samo izmerena vrednost."
                  />
                </SGrid>
                <Input
                  label="Sinonimi"
                  value={form.aliases}
                  onChange={set('aliases')}
                  hint="Odvojeni zarezom; koriste se u pretrazi."
                />
                <Textarea
                  label="Opis"
                  value={form.description}
                  onChange={set('description')}
                  maxLength={1000}
                />
                {ingredient && (
                  <Switch
                    label="Aktivna"
                    description="Neaktivne namirnice se ne mogu dodati u nove recepte."
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                )}
              </SStack>
            ),
          },
          {
            value: 'picture',
            label: 'Slika',
            badge: err('svgMarkup') ? '!' : undefined,
            panel: (
              <SStack $gap={4}>
                <PictureField
                  value={{ illustration: form.illustration, svgMarkup: form.svgMarkup }}
                  onChange={(p) => setForm((f) => ({ ...f, ...p }))}
                  previewLabel={form.name}
                  error={err('svgMarkup')}
                />
                <Switch
                  label="Prikaži kupcima kao pločicu „Ne jedem ovo“"
                  description="Kupci jednim dodirom sklanjaju ovu namirnicu iz svojih obroka."
                  checked={form.showInOnboarding}
                  onChange={(e) => setForm((f) => ({ ...f, showInOnboarding: e.target.checked }))}
                />
                {form.showInOnboarding && (
                  <Input
                    label="Redosled pločice"
                    type="number"
                    value={form.onboardingSortOrder}
                    onChange={set('onboardingSortOrder')}
                    hint="Manji broj = ranije u listi kod kupaca."
                  />
                )}
              </SStack>
            ),
          },
        ]}
      />
    </Modal>
  );
};
