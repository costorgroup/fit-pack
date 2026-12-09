'use client';

import { type TRecipeVersion, type TSaveDraft, unwrap } from '@fitpack/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CATALOG_KEYS } from '@/lib/catalog';

export type TLineInput = TSaveDraft['lines'][number];
export type TStepInput = TSaveDraft['steps'][number];
export type TPortionInput = TSaveDraft['portions'][number];

/** The saved draft as the PUT body: every modal edits a copy of it and saves the whole. */
export const toSaveDraft = (v: TRecipeVersion): TSaveDraft => ({
  plannedServingCount: v.plannedServingCount,
  yieldFactor: v.yieldFactor,
  prepMinutes: v.prepMinutes,
  equipment: v.equipment,
  storageInstructions: v.storageInstructions,
  reheatingInstructions: v.reheatingInstructions,
  validatedShelfLifeHours: v.validatedShelfLifeHours,
  productionNotes: v.productionNotes,
  lines: v.lines.map((l) => ({
    ingredientId: l.ingredientId,
    subRecipeVersionId: l.subRecipeVersionId,
    quantity: l.quantity,
    unit: l.unit,
    edibleYield: l.edibleYield,
    stage: l.stage,
    isOptional: l.isOptional,
    notes: l.notes,
  })),
  steps: v.steps.map((s) => ({
    instruction: s.instruction,
    durationMinutes: s.durationMinutes,
    temperatureC: s.temperatureC,
    qualityCheck: s.qualityCheck,
  })),
  portions: v.portions.map((p) => ({
    tier: p.tier,
    multiplier: p.multiplier,
    finishedWeightGrams: p.finishedWeightGrams,
    packaging: p.packaging.map((k) => ({ packagingSkuId: k.packagingSkuId, quantity: k.quantity })),
  })),
});

/**
 * Saves a change to the draft right away (no separate "save draft" step): the modal passes a
 * function from the current draft to the new one; the server validates the whole draft.
 */
export const useDraftSave = (version: TRecipeVersion) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: (draft: TSaveDraft) => TSaveDraft) =>
      unwrap(
        api.PUT('/v1/admin/recipe-versions/{id}', {
          params: { path: { id: version.id } },
          body: change(toSaveDraft(version)),
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(CATALOG_KEYS.version(version.id), data);
      void queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.analysis(version.id) });
      void queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipes });
    },
  });
};

/** Moves item `from` one place up (-1) or down (+1). */
export const move = <T>(items: T[], from: number, delta: -1 | 1): T[] => {
  const to = from + delta;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
};

export const CHECKLIST = [
  {
    key: 'allergensReviewed',
    label: 'Alergeni provereni (uključujući pod-recepte i opcione stavke)',
  },
  { key: 'nutritionReviewed', label: 'Nutritivne vrednosti pregledane (procene su označene)' },
  {
    key: 'packagingReviewed',
    label: 'Ambalaža odgovara porcijama i odobrena je za kontakt sa hranom',
  },
  { key: 'foodSafetyReviewed', label: 'Koraci, kontrolne tačke, čuvanje i podgrevanje provereni' },
] as const;
