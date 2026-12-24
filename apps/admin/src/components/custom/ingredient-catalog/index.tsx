'use client';

import type { Route } from 'next';
import { type TIngredientSummary, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Icon, Input, Select, Table } from '@fitpack/ui-web';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { CATALOG_KEYS, errorMessage, formatUnitCost } from '@/lib/catalog';
import { useIngredientCategories } from '@/lib/ingredient-categories';
import { useCan } from '@/lib/session';
import { SMuted, SNum, SPager, SRow, SRowLink, SStack, SToolbar } from '../catalog-layout';
import { PageAction } from '../page-action';
import { ConfirmDialog } from '../confirm-dialog';
import { IngredientFormModal } from '../ingredient-form';
import { PictureThumb } from '../picture-field';
import { SNameCell } from './styles';

const PAGE_SIZE = 25;

export const IngredientCatalog = () => {
  const can = useCan();
  const canWrite = can('ingredients.write');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState('');
  const search = useDebouncedValue(draft.trim());
  // A new search starts on the first page (adjusted while rendering, as React recommends).
  const [searched, setSearched] = useState(search);
  if (search !== searched) {
    setSearched(search);
    setPage(1);
  }
  const [category, setCategory] = useState('');
  const [unreviewed, setUnreviewed] = useState(false);
  const allergenList = useQuery({
    queryKey: CATALOG_KEYS.allergens,
    queryFn: () => unwrap(api.GET('/v1/admin/allergens')),
    staleTime: Infinity,
  });
  const allergenLabel = (code: string) =>
    allergenList.data?.find((a) => a.code === code)?.label ?? code;
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TIngredientSummary | null>(null);
  const categories = useIngredientCategories();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/admin/ingredients/{id}', { params: { path: { id } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.categories });
      setDeleting(null);
    },
  });
  const query = useQuery({
    queryKey: [...CATALOG_KEYS.ingredients, page, search, category, unreviewed],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/ingredients', {
          params: {
            query: {
              page,
              pageSize: PAGE_SIZE,
              ...(search ? { search } : {}),
              ...(category ? { categoryId: category } : {}),
              ...(unreviewed ? { allergensUnreviewed: 'true' as const } : {}),
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / PAGE_SIZE)) : 1;

  return (
    <SStack>
      {canWrite && (
        <PageAction>
          <Button onClick={() => setCreating(true)}>Nova namirnica</Button>
        </PageAction>
      )}
      <SToolbar role="search" onSubmit={(e) => e.preventDefault()}>
        <Input
          label="Pretraga (naziv, šifra, sinonim)"
          type="search"
          startAdornment={<Icon name="search" />}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Select
          label="Kategorija"
          options={[
            { value: '', label: 'Sve kategorije' },
            ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.name })),
          ]}
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
        />
        <Select
          label="Alergeni"
          options={[
            { value: '', label: 'Sve namirnice' },
            { value: 'unreviewed', label: 'Samo neproverene' },
          ]}
          value={unreviewed ? 'unreviewed' : ''}
          onChange={(e) => {
            setPage(1);
            setUnreviewed(e.target.value === 'unreviewed');
          }}
        />
      </SToolbar>
      {query.isError ? (
        <Alert tone="danger">{errorMessage(query.error)}</Alert>
      ) : (
        <div>
          <Table caption="Namirnice" aria-busy={query.isFetching}>
            <thead>
              <tr>
                <th scope="col">Namirnica</th>
                <th scope="col">Kategorija</th>
                <th scope="col">Trenutna cena</th>
                <th scope="col">Alergeni</th>
                <th scope="col">Nutritivni podaci</th>
                {canWrite && <th scope="col">Radnje</th>}
              </tr>
            </thead>
            <tbody>
              {query.data?.items.map((item: TIngredientSummary) => (
                <tr key={item.id}>
                  <td>
                    <SNameCell>
                      <PictureThumb picture={item} size={28} />
                      <div>
                        <SRowLink href={`/ingredients/${item.id}` as Route}>{item.name}</SRowLink>
                        <br />
                        <SMuted>
                          {item.sku}
                          {item.offerCount > 0 &&
                            ` · ${item.offerCount} ${item.offerCount === 1 ? 'dobavljač' : 'dobavljača'}`}
                          {!item.isActive && ' · neaktivna'}
                        </SMuted>
                        {item.showInOnboarding && (
                          <SRow>
                            <Badge tone="info">Pločica za kupce</Badge>
                          </SRow>
                        )}
                      </div>
                    </SNameCell>
                  </td>
                  <td>{item.categoryName}</td>
                  <td>
                    <SNum>{formatUnitCost(item.unitCost, item.canonicalUnit)}</SNum>
                    {item.costSupplier && (
                      <>
                        <br />
                        <SMuted>{item.costSupplier}</SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    <SRow>
                      {item.allergensReviewedAt === null ? (
                        <Badge tone="warning">Nije provereno</Badge>
                      ) : item.allergenCodes.length === 0 ? (
                        <Badge tone="success">Bez alergena</Badge>
                      ) : (
                        item.allergenCodes.map((code) => (
                          <Badge key={code} tone="danger">
                            {allergenLabel(code)}
                          </Badge>
                        ))
                      )}
                    </SRow>
                  </td>
                  <td>
                    {item.hasNutrition ? (
                      <Badge tone="success">Uneti</Badge>
                    ) : (
                      <Badge tone="warning">Nedostaju</Badge>
                    )}
                  </td>
                  {canWrite && (
                    <td>
                      <Button size="sm" variant="danger-soft" onClick={() => setDeleting(item)}>
                        Obriši
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
          <SPager>
            <SMuted>
              Strana {page} od {totalPages} · ukupno {query.data?.total ?? 0}
            </SMuted>
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Prethodna
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Sledeća
            </Button>
          </SPager>
        </div>
      )}
      <IngredientFormModal ingredient={null} open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        title={`Obrisati namirnicu „${deleting?.name ?? ''}“?`}
        description="Ne može se obrisati dok je koristi recept. Ako ima istoriju (cene, zalihe, porudžbine), biće arhivirana: nestaje iz kataloga, istorija ostaje."
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
