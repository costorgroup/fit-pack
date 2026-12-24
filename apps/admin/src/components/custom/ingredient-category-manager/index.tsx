'use client';

import { type TIngredientCategory, unwrap } from '@fitpack/api-client';
import { Alert, Button, Input, Modal, Select, Skeleton, Table, Textarea } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage, fieldError, plural } from '@/lib/catalog';
import { useIngredientCategories } from '@/lib/ingredient-categories';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SStack } from '../catalog-layout';
import { PageAction } from '../page-action';
import { ConfirmDialog } from '../confirm-dialog';

const EMPTY = { name: '', description: '', sortOrder: '100' };

/** Create or rename a category. */
const CategoryModal = ({
  category,
  open,
  onClose,
}: {
  category: TIngredientCategory | null;
  open: boolean;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      category
        ? {
            name: category.name,
            description: category.description ?? '',
            sortOrder: String(category.sortOrder),
          }
        : EMPTY,
    );
  }, [open, category]);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name,
        description: form.description.trim() || null,
        sortOrder: Number(form.sortOrder) || 0,
      };
      return unwrap(
        category
          ? api.PATCH('/v1/admin/ingredient-categories/{id}', {
              params: { path: { id: category.id } },
              body,
            })
          : api.POST('/v1/admin/ingredient-categories', { body }),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.categories });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      onClose();
    },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? `Kategorija „${category.name}“` : 'Nova kategorija'}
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
            Sačuvaj
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <SStack $gap={4}>
          {save.isError && !fieldError(save.error, 'name') && (
            <Alert tone="danger">{errorMessage(save.error)}</Alert>
          )}
          <Input
            label="Naziv"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            error={fieldError(save.error, 'name')}
            data-autofocus
          />
          <Textarea
            label="Opis (opciono)"
            value={form.description}
            maxLength={300}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <Input
            label="Redosled"
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
            hint="Manji broj = ranije u listama."
          />
        </SStack>
      </form>
    </Modal>
  );
};

/** Delete; a non-empty category first moves its ingredients to another one. */
const DeleteCategory = ({
  category,
  all,
  onClose,
}: {
  category: TIngredientCategory | null;
  all: TIngredientCategory[];
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const [moveToId, setMoveToId] = useState('');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMoveToId('');
  }, [category]);
  const remove = useMutation({
    mutationFn: () =>
      unwrap(
        api.DELETE('/v1/admin/ingredient-categories/{id}', {
          params: {
            path: { id: category!.id },
            query: moveToId ? { moveToId } : {},
          },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.categories });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      onClose();
    },
  });
  const count = category?.ingredientCount ?? 0;
  return (
    <ConfirmDialog
      open={category !== null}
      onClose={onClose}
      title={`Obrisati kategoriju „${category?.name ?? ''}“?`}
      description={
        count === 0
          ? 'Kategorija je prazna i biće obrisana.'
          : `U njoj ${plural(count, 'je', 'su', 'je')} ${count} ${plural(count, 'namirnica', 'namirnice', 'namirnica')}. Izaberite kategoriju u koju prelaze.`
      }
      onConfirm={() => remove.mutate()}
      pending={remove.isPending}
      error={remove.isError ? errorMessage(remove.error) : null}
      confirmDisabled={count > 0 && !moveToId}
      confirmLabel={count > 0 ? 'Premesti i obriši' : 'Obriši'}
    >
      {count > 0 && (
        <Select
          label="Namirnice prelaze u"
          placeholder="Izaberite kategoriju"
          options={all
            .filter((c) => c.id !== category?.id)
            .map((c) => ({ value: c.id, label: c.name }))}
          value={moveToId}
          onChange={(e) => setMoveToId(e.target.value)}
        />
      )}
    </ConfirmDialog>
  );
};

/** Ingredient categories (ADR 023): add, rename, reorder and delete in modals. */
export const IngredientCategoryManager = () => {
  const can = useCan();
  const categories = useIngredientCategories();
  const [editing, setEditing] = useState<TIngredientCategory | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<TIngredientCategory | null>(null);
  const canEdit = can('ingredients.write');
  const openForm = (category: TIngredientCategory | null) => {
    setEditing(category);
    setFormOpen(true);
  };

  if (categories.isPending) return <Skeleton height={320} />;
  if (categories.isError) return <Alert tone="danger">{errorMessage(categories.error)}</Alert>;
  return (
    <SStack>
      {canEdit && (
        <PageAction>
          <Button onClick={() => openForm(null)}>Nova kategorija</Button>
        </PageAction>
      )}
      <Table caption="Kategorije namirnica">
        <thead>
          <tr>
            <th scope="col">Kategorija</th>
            <th scope="col">Namirnice</th>
            <th scope="col">Redosled</th>
            {canEdit && <th scope="col">Radnje</th>}
          </tr>
        </thead>
        <tbody>
          {categories.data.map((c) => (
            <tr key={c.id}>
              <td>
                <strong>{c.name}</strong>
                {c.description && (
                  <>
                    <br />
                    <SMuted>{c.description}</SMuted>
                  </>
                )}
              </td>
              <td>{c.ingredientCount}</td>
              <td>{c.sortOrder}</td>
              {canEdit && (
                <td>
                  <SRow>
                    <Button size="sm" variant="secondary" onClick={() => openForm(c)}>
                      Izmeni
                    </Button>
                    <Button size="sm" variant="danger-soft" onClick={() => setDeleting(c)}>
                      Obriši
                    </Button>
                  </SRow>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      <CategoryModal category={editing} open={formOpen} onClose={() => setFormOpen(false)} />
      <DeleteCategory category={deleting} all={categories.data} onClose={() => setDeleting(null)} />
    </SStack>
  );
};
