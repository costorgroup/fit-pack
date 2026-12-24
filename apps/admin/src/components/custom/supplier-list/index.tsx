'use client';

import type { Route } from 'next';
import { type TSupplier, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage, formatRsd } from '@/lib/catalog';
import { useCan } from '@/lib/session';
import { SMuted, SNum, SRowLink, SStack } from '../catalog-layout';
import { PageAction } from '../page-action';
import { ConfirmDialog } from '../confirm-dialog';
import { SupplierFormModal } from '../supplier-forms';

export const SupplierList = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TSupplier | null>(null);
  const query = useQuery({
    queryKey: CATALOG_KEYS.suppliers,
    queryFn: () => unwrap(api.GET('/v1/admin/suppliers')),
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/admin/suppliers/{id}', { params: { path: { id } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.suppliers });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      setDeleting(null);
    },
  });
  const canWrite = can('suppliers.write');
  return (
    <SStack>
      {canWrite && (
        <PageAction>
          <Button onClick={() => setCreating(true)}>Novi dobavljač</Button>
        </PageAction>
      )}
      {query.isError ? (
        <Alert tone="danger">{errorMessage(query.error)}</Alert>
      ) : (
        <Table caption="Dobavljači" aria-busy={query.isFetching}>
          <thead>
            <tr>
              <th scope="col">Dobavljač</th>
              <th scope="col">Glavni kontakt</th>
              <th scope="col">Rok isporuke</th>
              <th scope="col">Min. porudžbina</th>
              <th scope="col">Namirnice</th>
              <th scope="col">Status</th>
              {canWrite && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {query.data?.map((s) => (
              <tr key={s.id}>
                <td>
                  <SRowLink href={`/suppliers/${s.id}` as Route}>{s.name}</SRowLink>
                  {(s.taxId || s.address) && (
                    <>
                      <br />
                      <SMuted>
                        {[s.taxId && `PIB ${s.taxId}`, s.address].filter(Boolean).join(' · ')}
                      </SMuted>
                    </>
                  )}
                </td>
                <td>
                  {s.primaryContact ? (
                    <>
                      {s.primaryContact.name}
                      <br />
                      <SMuted>
                        {[s.primaryContact.phone, s.primaryContact.email]
                          .filter(Boolean)
                          .join(' · ')}
                        {s.contactCount > 1 && ` · +${s.contactCount - 1}`}
                      </SMuted>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{s.leadTimeDays !== null ? `${s.leadTimeDays} d` : '—'}</td>
                <td>
                  <SNum>{formatRsd(s.minimumOrderRsd)}</SNum>
                </td>
                <td>{s.itemCount}</td>
                <td>
                  {s.status === 'ACTIVE' ? (
                    <Badge tone="success">Aktivan</Badge>
                  ) : (
                    <Badge>Neaktivan</Badge>
                  )}
                </td>
                {canWrite && (
                  <td>
                    <Button size="sm" variant="danger-soft" onClick={() => setDeleting(s)}>
                      Obriši
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <SupplierFormModal supplier={null} open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        title={`Obrisati dobavljača „${deleting?.name ?? ''}“?`}
        description="Ako dobavljač ima istoriju cena, porudžbina ili zaliha, biće arhiviran: nestaje iz lista i obračuna, a istorija ostaje."
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
