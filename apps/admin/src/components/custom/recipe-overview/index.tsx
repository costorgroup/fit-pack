'use client';

import type { Route } from 'next';
import { mealPhotoUrl } from '@fitpack/contracts';
import { type TRecipeDetail, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, FoodGroupPicture, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { publicEnv } from '@/lib/env';
import {
  CATALOG_KEYS,
  errorMessage,
  formatDate,
  MEAL_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
} from '@/lib/catalog';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SRowLink, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import { STitleLine } from '../recipe-builder';
import { RecipeFormModal } from '../recipe-form';
import type { TRecipeOverviewProps } from './types';

type TVersion = TRecipeDetail['versions'][number];

/** A recipe and its versions: edit its data, start a new version, discard drafts, delete. */
export const RecipeOverview = ({ recipeId }: TRecipeOverviewProps) => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<'recipe' | TVersion | null>(null);
  const query = useQuery({
    queryKey: CATALOG_KEYS.recipe(recipeId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/recipes/{id}', { params: { path: { id: recipeId } } })),
  });
  const newVersion = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/recipes/{id}/versions', { params: { path: { id: recipeId } } })),
    onSuccess: (v) => router.push(`/recipes/${recipeId}/versions/${v.id}`),
  });
  const remove = useMutation({
    mutationFn: async (target: 'recipe' | TVersion) => {
      if (target === 'recipe') {
        await unwrap(api.DELETE('/v1/admin/recipes/{id}', { params: { path: { id: recipeId } } }));
        return null;
      }
      return unwrap(
        api.DELETE('/v1/admin/recipe-versions/{id}', { params: { path: { id: target.id } } }),
      );
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipes });
      if (result === null) {
        router.push('/recipes');
        return;
      }
      queryClient.setQueryData(CATALOG_KEYS.recipe(recipeId), result);
      setDeleting(null);
    },
  });
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  if (!query.data) return null;
  const recipe = query.data;
  const canWrite = can('recipes.write');
  const open = recipe.versions.some((v) => v.status === 'DRAFT' || v.status === 'IN_REVIEW');
  return (
    <SStack>
      <PageHeader
        title={
          <STitleLine>
            <FoodGroupPicture
              illustration={recipe.illustration}
              svgMarkup={recipe.svgMarkup}
              photoUrl={mealPhotoUrl(publicEnv.apiUrl, recipe.photoPath)}
              size={48}
            />
            {recipe.name}
          </STitleLine>
        }
        description={`${MEAL_LABELS[recipe.mealCategory]} · ${recipe.slug}`}
        actions={
          canWrite && (
            <SRow>
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Izmeni recept
              </Button>
              {recipe.canDelete && (
                <Button variant="danger-soft" onClick={() => setDeleting('recipe')}>
                  Obriši
                </Button>
              )}
            </SRow>
          )
        }
      />
      {recipe.description && (
        <Card padding="md">
          <p>{recipe.description}</p>
        </Card>
      )}
      {newVersion.isError && <Alert tone="danger">{errorMessage(newVersion.error)}</Alert>}
      {canWrite && !open && (
        <SRow>
          <Button onClick={() => newVersion.mutate()} loading={newVersion.isPending}>
            Nova verzija (kopija poslednje)
          </Button>
          <SMuted>Odobrene verzije se ne menjaju; izmene idu u novu verziju.</SMuted>
        </SRow>
      )}
      <Table caption="Verzije">
        <thead>
          <tr>
            <th scope="col">Verzija</th>
            <th scope="col">Status</th>
            <th scope="col">Napravljena</th>
            <th scope="col">Poslata na pregled</th>
            <th scope="col">Odobrena</th>
            {canWrite && <th scope="col">Radnje</th>}
          </tr>
        </thead>
        <tbody>
          {recipe.versions.map((v) => (
            <tr key={v.id}>
              <td>
                <SRowLink href={`/recipes/${recipe.id}/versions/${v.id}` as Route}>
                  v{v.version}
                </SRowLink>
              </td>
              <td>
                <Badge tone={STATUS_TONES[v.status]}>{STATUS_LABELS[v.status]}</Badge>
              </td>
              <td>{formatDate(v.createdAt)}</td>
              <td>{formatDate(v.submittedAt)}</td>
              <td>{formatDate(v.approvedAt)}</td>
              {canWrite && (
                <td>
                  {v.status === 'DRAFT' && recipe.versions.length > 1 && (
                    <Button size="sm" variant="danger-soft" onClick={() => setDeleting(v)}>
                      Odbaci nacrt
                    </Button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      <RecipeFormModal recipe={recipe} open={editing} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        title={
          deleting === 'recipe'
            ? `Obrisati recept „${recipe.name}“?`
            : `Odbaciti nacrt v${deleting?.version ?? ''}?`
        }
        description={
          deleting === 'recipe'
            ? 'Recept ima samo nacrt, pa se briše u potpunosti.'
            : 'Ostale verzije ostaju nepromenjene.'
        }
        confirmLabel={deleting === 'recipe' ? 'Obriši' : 'Odbaci nacrt'}
        onConfirm={() => deleting && remove.mutate(deleting)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
