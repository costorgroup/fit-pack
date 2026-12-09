'use client';

import type { TMenuRecipeOption } from '@fitpack/api-client';
import { Badge, Chip, FoodGroupPicture, Input } from '@fitpack/ui-web';
import { useState } from 'react';
import { MEAL_LABELS } from '@/lib/catalog';
import { SMuted } from '../catalog-layout';
import { startDrag } from './dnd';
import { SFilters, SPanel, SRecipeCard, SRecipeList } from './styles';

const CATEGORIES = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'] as const;

/**
 * Approved recipes to drag into meal groups. Clicking a recipe selects it instead, so the
 * builder also works without a mouse: the "Dodaj izabrani" buttons then place it.
 */
export const RecipePanel = ({
  recipes,
  editable,
  selected,
  onSelect,
}: {
  recipes: TMenuRecipeOption[];
  editable: boolean;
  selected: string | null;
  onSelect: (recipeVersionId: string | null) => void;
}) => {
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const needle = term.trim().toLowerCase();
  const visible = recipes.filter(
    (r) =>
      (!category || r.mealCategory === category) &&
      (!needle || r.recipeName.toLowerCase().includes(needle)),
  );
  return (
    <SPanel aria-label="Recepti">
      <strong>Recepti</strong>
      <Input
        label="Pretraga recepata"
        type="search"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="npr. piletina, banana"
      />
      <SFilters role="group" aria-label="Vrsta obroka">
        <Chip type="button" selected={category === null} onSelectedChange={() => setCategory(null)}>
          Sve
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip
            key={c}
            type="button"
            selected={category === c}
            onSelectedChange={(on) => setCategory(on ? c : null)}
          >
            {MEAL_LABELS[c]}
          </Chip>
        ))}
      </SFilters>
      <SMuted>
        {editable
          ? 'Prevucite recept u grupu obroka (nova alternativa) ili na postojeći obrok (služe se zajedno). Ili ga kliknite pa izaberite gde ide.'
          : 'Objavljen meni se ne menja.'}
      </SMuted>
      <SRecipeList>
        {visible.map((r) => (
          <SRecipeCard
            key={r.recipeVersionId}
            $selected={selected === r.recipeVersionId}
            $draggable={editable}
            draggable={editable}
            onDragStart={(e) =>
              startDrag(e, { type: 'recipe', recipeVersionId: r.recipeVersionId })
            }
            tabIndex={editable ? 0 : -1}
            role={editable ? 'button' : undefined}
            aria-pressed={editable ? selected === r.recipeVersionId : undefined}
            onClick={() =>
              editable && onSelect(selected === r.recipeVersionId ? null : r.recipeVersionId)
            }
            onKeyDown={(e) => {
              if (!editable || (e.key !== 'Enter' && e.key !== ' ')) return;
              e.preventDefault();
              onSelect(selected === r.recipeVersionId ? null : r.recipeVersionId);
            }}
          >
            <FoodGroupPicture illustration={r.illustration} svgMarkup={r.svgMarkup} size={32} />
            <span>
              <strong>{r.recipeName}</strong>
              <SMuted>
                {MEAL_LABELS[r.mealCategory as keyof typeof MEAL_LABELS] ?? r.mealCategory}
              </SMuted>
            </span>
            {r.holdingHours === null && <Badge tone="warning">Rok?</Badge>}
          </SRecipeCard>
        ))}
        {visible.length === 0 && <SMuted>Nema odobrenih recepata za ovaj upit.</SMuted>}
      </SRecipeList>
    </SPanel>
  );
};
