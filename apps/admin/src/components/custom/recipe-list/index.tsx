'use client';

import type { Route } from 'next';
import { mealPhotoUrl } from '@fitpack/contracts';
import { type TRecipeSummary, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  FoodGroupPicture,
  Icon,
  Input,
  Select,
  Table,
} from '@fitpack/ui-web';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { publicEnv } from '@/lib/env';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import {
  CATALOG_KEYS,
  errorMessage,
  formatDate,
  formatRsd,
  MEAL_LABELS,
  plural,
  STATUS_LABELS,
  STATUS_TONES,
} from '@/lib/catalog';
import { useCan } from '@/lib/session';
import { SMuted, SNum, SRow, SRowLink, SStack, SToolbar } from '../catalog-layout';
import { PageAction } from '../page-action';
import { ConfirmDialog } from '../confirm-dialog';
import { RecipeFormModal } from '../recipe-form';
import { SRecipeCell } from './styles';

type TMeal = keyof typeof MEAL_LABELS;
const MEAL_OPTIONS = Object.entries(MEAL_LABELS).map(([value, label]) => ({ value, label }));

/** Only a never-submitted first draft can be deleted; everything else is history. */
const deletable = (r: TRecipeSummary) =>
  r.latestVersion.version === 1 && r.latestVersion.status === 'DRAFT';

export const RecipeList = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TRecipeSummary | null>(null);
  const [draft, setDraft] = useState('');
  const search = useDebouncedValue(draft.trim());
  const [meal, setMeal] = useState('');
  const query = useQuery({
    queryKey: [...CATALOG_KEYS.recipes, search, meal],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/recipes', {
          params: {
            query: {
              page: 1,
              pageSize: 100,
              ...(search ? { search } : {}),
              ...(meal ? { mealCategory: meal as TMeal } : {}),
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/admin/recipes/{id}', { params: { path: { id } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipes });
      setDeleting(null);
    },
  });
  const canWrite = can('recipes.write');
  return (
    <SStack>
      {canWrite && (
        <PageAction>
          <Button onClick={() => setCreating(true)}>Novi recept</Button>
        </PageAction>
      )}
      <SToolbar role="search" onSubmit={(e) => e.preventDefault()}>
        <Input
          label="Pretraga recepata"
          type="search"
          startAdornment={<Icon name="search" />}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Select
          label="Vrsta"
          options={[{ value: '', label: 'Sve vrste' }, ...MEAL_OPTIONS]}
          value={meal}
          onChange={(e) => setMeal(e.target.value)}
        />
      </SToolbar>
      {query.isError ? (
        <Alert tone="danger">{errorMessage(query.error)}</Alert>
      ) : (
        <Table caption="Recepti" aria-busy={query.isFetching}>
          <thead>
            <tr>
              <th scope="col">Recept</th>
              <th scope="col">Vrsta</th>
              <th scope="col">Odobrena verzija</th>
              <th scope="col">Trošak (standardna)</th>
              <th scope="col">Najnovija verzija</th>
              {canWrite && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map((r) => (
              <tr key={r.id}>
                <td>
                  <SRecipeCell>
                    <FoodGroupPicture
                      illustration={r.illustration}
                      svgMarkup={r.svgMarkup}
                      photoUrl={mealPhotoUrl(publicEnv.apiUrl, r.photoPath)}
                      size={36}
                    />
                    <div>
                      <SRowLink href={`/recipes/${r.id}/versions/${r.latestVersion.id}` as Route}>
                        {r.name}
                      </SRowLink>
                      <br />
                      <SMuted>
                        {r.lineCount} {plural(r.lineCount, 'namirnica', 'namirnice', 'namirnica')} ·{' '}
                        {r.stepCount} {plural(r.stepCount, 'korak', 'koraka', 'koraka')}
                      </SMuted>
                    </div>
                  </SRecipeCell>
                </td>
                <td>{MEAL_LABELS[r.mealCategory]}</td>
                <td>
                  {r.approvedVersion ? (
                    `v${r.approvedVersion.version} · ${formatDate(r.approvedVersion.approvedAt)}`
                  ) : (
                    <SMuted>—</SMuted>
                  )}
                </td>
                <td>
                  <SNum>{formatRsd(r.approvedMaterialCost)}</SNum>
                </td>
                <td>
                  <SRow>
                    <SRowLink href={`/recipes/${r.id}` as Route}>
                      v{r.latestVersion.version}
                    </SRowLink>
                    <Badge tone={STATUS_TONES[r.latestVersion.status]}>
                      {STATUS_LABELS[r.latestVersion.status]}
                    </Badge>
                  </SRow>
                </td>
                {canWrite && (
                  <td>
                    {deletable(r) && (
                      <Button size="sm" variant="danger-soft" onClick={() => setDeleting(r)}>
                        Obriši
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <RecipeFormModal recipe={null} open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        title={`Obrisati recept „${deleting?.name ?? ''}“?`}
        description="Recept nikad nije poslat na pregled, pa se briše zajedno sa nacrtom."
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
