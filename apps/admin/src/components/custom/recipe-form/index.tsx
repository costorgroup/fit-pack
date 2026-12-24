'use client';

import { type TRecipeDetail, unwrap } from '@fitpack/api-client';
import { Alert, Button, Input, Modal, Select, Tabs, Textarea } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage, fieldError, MEAL_LABELS } from '@/lib/catalog';
import { SStack } from '../catalog-layout';
import { PictureField } from '../picture-field';

type TMeal = keyof typeof MEAL_LABELS;
const MEAL_OPTIONS = Object.entries(MEAL_LABELS).map(([value, label]) => ({ value, label }));

const EMPTY = {
  name: '',
  nameEn: '',
  mealCategory: 'LUNCH' as TMeal,
  description: '',
  illustration: 'plate' as string | null,
  svgMarkup: null as string | null,
};

/**
 * Create a recipe (then open its first draft) or edit its name, meal type, description and
 * picture. These fields are not versioned and do not change costs (ADR 024).
 */
export const RecipeFormModal = ({
  recipe,
  open,
  onClose,
}: {
  recipe: Pick<
    TRecipeDetail,
    'id' | 'name' | 'nameEn' | 'mealCategory' | 'description' | 'illustration' | 'svgMarkup'
  > | null;
  open: boolean;
  onClose: () => void;
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [tab, setTab] = useState<'basics' | 'picture'>('basics');
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      recipe
        ? {
            name: recipe.name,
            nameEn: recipe.nameEn ?? '',
            mealCategory: recipe.mealCategory,
            description: recipe.description ?? '',
            illustration: recipe.illustration,
            svgMarkup: recipe.svgMarkup,
          }
        : EMPTY,
    );
    setTab('basics');
  }, [open, recipe]);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name,
        mealCategory: form.mealCategory,
        description: form.description.trim() || null,
        illustration: form.svgMarkup ? null : form.illustration,
        svgMarkup: form.svgMarkup,
      };
      return unwrap(
        recipe
          ? api.PATCH('/v1/admin/recipes/{id}', { params: { path: { id: recipe.id } }, body })
          : api.POST('/v1/admin/recipes', { body }),
      );
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(CATALOG_KEYS.recipe(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipes });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'recipe-version'] });
      onClose();
      if (!recipe) router.push(`/recipes/${saved.id}/versions/${saved.versions[0]!.id}`);
    },
    onError: (error) => {
      if (fieldError(error, 'svgMarkup')) setTab('picture');
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={recipe ? `Recept: ${recipe.name}` : 'Novi recept'}
      description={
        recipe
          ? 'Naziv, vrsta i slika važe za sve verzije recepta.'
          : 'Posle ovoga dodajete namirnice i korake pripreme.'
      }
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={form.name.trim().length < 2}
          >
            {recipe ? 'Sačuvaj' : 'Napravi recept'}
          </Button>
        </>
      }
    >
      {save.isError && !fieldError(save.error, 'svgMarkup') && (
        <Alert tone="danger">{errorMessage(save.error)}</Alert>
      )}
      <Tabs
        label="Podaci o receptu"
        value={tab}
        onChange={setTab}
        minPanelHeight={320}
        tabs={[
          {
            value: 'basics',
            label: 'Osnovno',
            panel: (
              <SStack $gap={4}>
                <Input
                  label="Naziv"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  error={fieldError(save.error, 'name')}
                  placeholder="npr. Pire sa piletinom"
                  data-autofocus
                />
                <Input
                  label="Naziv na engleskom (opciono)"
                  value={form.nameEn}
                  onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))}
                  error={fieldError(save.error, 'nameEn')}
                  hint="Za englesku verziju sajta. Prazno: prikazuje se naziv na srpskom."
                />
                <Select
                  label="Vrsta"
                  options={MEAL_OPTIONS}
                  value={form.mealCategory}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, mealCategory: e.target.value as TMeal }))
                  }
                  hint="Pod-recept = sos, preliv ili prilog koji ulazi u druge recepte."
                />
                <Textarea
                  label="Opis za kupce (opciono)"
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </SStack>
            ),
          },
          {
            value: 'picture',
            label: 'Slika',
            badge: fieldError(save.error, 'svgMarkup') ? '!' : undefined,
            panel: (
              <PictureField
                value={{ illustration: form.illustration, svgMarkup: form.svgMarkup }}
                onChange={(p) => setForm((f) => ({ ...f, ...p }))}
                previewLabel={form.name}
                error={fieldError(save.error, 'svgMarkup')}
              />
            ),
          },
        ]}
      />
    </Modal>
  );
};
