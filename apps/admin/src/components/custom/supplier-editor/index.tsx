'use client';

import type { Route } from 'next';
import { type TSupplierContact, type TSupplierItem, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorMessage,
  formatQty,
  formatRsd,
  formatUnitCost,
  formatYield,
  plural,
} from '@/lib/catalog';
import { useCan } from '@/lib/session';
import {
  SDefinitionList,
  SMuted,
  SNum,
  SRow,
  SRowLink,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import { PictureThumb } from '../picture-field';
import { ContactFormModal, OfferFormModal, PriceModal, SupplierFormModal } from '../supplier-forms';
import { SActions, SContact, SContacts, SIngredientCell } from './styles';
import type { TSupplierEditorProps } from './types';

type TDelete =
  | { kind: 'supplier' }
  | { kind: 'contact'; contact: TSupplierContact }
  | { kind: 'offer'; offer: TSupplierItem };

/**
 * One supplier: company data, any number of contacts, and its offers (ingredient, pack,
 * price per pack, own edible yield). Every change opens its own dialog; deletes confirm.
 */
export const SupplierEditor = ({ supplierId }: TSupplierEditorProps) => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: CATALOG_KEYS.supplier(supplierId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/suppliers/{id}', { params: { path: { id: supplierId } } })),
  });
  const [editingData, setEditingData] = useState(false);
  const [contact, setContact] = useState<{ open: boolean; value: TSupplierContact | null }>({
    open: false,
    value: null,
  });
  const [offer, setOffer] = useState<{ open: boolean; value: TSupplierItem | null }>({
    open: false,
    value: null,
  });
  const [pricing, setPricing] = useState<TSupplierItem | null>(null);
  const [deleting, setDeleting] = useState<TDelete | null>(null);

  const remove = useMutation({
    mutationFn: async (target: TDelete) => {
      if (target.kind === 'supplier')
        return unwrap(
          api.DELETE('/v1/admin/suppliers/{id}', { params: { path: { id: supplierId } } }),
        );
      if (target.kind === 'contact')
        return unwrap(
          api.DELETE('/v1/admin/supplier-contacts/{id}', {
            params: { path: { id: target.contact.id } },
          }),
        );
      return unwrap(
        api.DELETE('/v1/admin/supplier-items/{id}', { params: { path: { id: target.offer.id } } }),
      );
    },
    onSuccess: async (result, target) => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.suppliers });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      if (target.kind === 'supplier') {
        router.push('/suppliers');
        return;
      }
      if ('items' in result) queryClient.setQueryData(CATALOG_KEYS.supplier(supplierId), result);
      if (target.kind === 'offer')
        await queryClient.invalidateQueries({
          queryKey: CATALOG_KEYS.ingredient(target.offer.ingredientId),
        });
      setDeleting(null);
    },
  });
  const closeDelete = () => {
    remove.reset();
    setDeleting(null);
  };

  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  if (!query.data) return null;
  const supplier = query.data;
  const canWrite = can('suppliers.write');

  const deleteText =
    deleting?.kind === 'supplier'
      ? {
          title: `Obrisati dobavljača „${supplier.name}“?`,
          description:
            'Ako dobavljač ima istoriju cena, porudžbina ili zaliha, biće arhiviran: nestaje iz lista i obračuna, a istorija ostaje.',
        }
      : deleting?.kind === 'contact'
        ? { title: `Obrisati kontakt „${deleting.contact.name}“?`, description: undefined }
        : deleting?.kind === 'offer'
          ? {
              title: `Ukloniti „${deleting.offer.ingredientName}“ iz ponude?`,
              description:
                'Recepti dalje koriste druge ponude te namirnice. Istorija cena ostaje sačuvana.',
            }
          : { title: '', description: undefined };

  return (
    <SStack>
      <PageHeader
        title={supplier.name}
        description="Podaci firme, kontakti i namirnice koje dobavljač nudi sa cenom po pakovanju."
        actions={
          canWrite && (
            <SRow>
              <Button variant="secondary" onClick={() => setEditingData(true)}>
                Izmeni podatke
              </Button>
              <Button variant="danger-soft" onClick={() => setDeleting({ kind: 'supplier' })}>
                Obriši
              </Button>
            </SRow>
          )
        }
      />

      <Card as="section" padding="lg" aria-labelledby="supplier-info">
        <SSectionHeader>
          <SSectionTitle id="supplier-info">Podaci firme</SSectionTitle>
          {supplier.status === 'ACTIVE' ? (
            <Badge tone="success">Aktivan</Badge>
          ) : (
            <Badge>Neaktivan</Badge>
          )}
        </SSectionHeader>
        <SDefinitionList>
          <dt>PIB</dt>
          <dd>{supplier.taxId ?? '—'}</dd>
          <dt>Matični broj</dt>
          <dd>{supplier.registrationNumber ?? '—'}</dd>
          <dt>Adresa</dt>
          <dd>{supplier.address ?? '—'}</dd>
          <dt>Tekući račun</dt>
          <dd>{supplier.bankAccount ?? '—'}</dd>
          <dt>Veb sajt</dt>
          <dd>{supplier.website ?? '—'}</dd>
          <dt>Rok isporuke</dt>
          <dd>
            {supplier.leadTimeDays !== null
              ? `${supplier.leadTimeDays} ${plural(supplier.leadTimeDays, 'dan', 'dana', 'dana')}`
              : '—'}
          </dd>
          <dt>Minimalna porudžbina</dt>
          <dd>
            <SNum>{formatRsd(supplier.minimumOrderRsd)}</SNum>
          </dd>
          {supplier.notes && (
            <>
              <dt>Napomena</dt>
              <dd>{supplier.notes}</dd>
            </>
          )}
        </SDefinitionList>
      </Card>

      <Card as="section" padding="lg" aria-labelledby="supplier-contacts">
        <SSectionHeader>
          <div>
            <SSectionTitle id="supplier-contacts">
              Kontakti ({supplier.contacts.length})
            </SSectionTitle>
            <p>Osobe za prodaju, porudžbine, reklamacije ili računovodstvo.</p>
          </div>
          {canWrite && (
            <Button variant="secondary" onClick={() => setContact({ open: true, value: null })}>
              Dodaj kontakt
            </Button>
          )}
        </SSectionHeader>
        {supplier.contacts.length === 0 ? (
          <SMuted>Još nema kontakata.</SMuted>
        ) : (
          <SContacts>
            {supplier.contacts.map((c) => (
              <SContact key={c.id}>
                <div>
                  <strong>{c.name}</strong>
                  {c.isPrimary && <Badge tone="accent">Glavni</Badge>}
                </div>
                {c.role && <SMuted>{c.role}</SMuted>}
                {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
                {c.phone && <a href={`tel:${c.phone}`}>{c.phone}</a>}
                {c.notes && <SMuted>{c.notes}</SMuted>}
                {canWrite && (
                  <SRow>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setContact({ open: true, value: c })}
                    >
                      Izmeni
                    </Button>
                    <Button
                      size="sm"
                      variant="danger-soft"
                      onClick={() => setDeleting({ kind: 'contact', contact: c })}
                    >
                      Obriši
                    </Button>
                  </SRow>
                )}
              </SContact>
            ))}
          </SContacts>
        )}
      </Card>

      <section aria-labelledby="supplier-offers">
        <SStack $gap={4}>
          <SSectionHeader>
            <div>
              <SSectionTitle id="supplier-offers">
                Namirnice i cene ({supplier.items.length})
              </SSectionTitle>
              <p>
                Cena je po pakovanju bez PDV-a. Iskoristivost je jestivi deo proizvoda baš ovog
                dobavljača; trošak recepata poredi cenu po jestivom delu.
              </p>
            </div>
            {canWrite && (
              <Button onClick={() => setOffer({ open: true, value: null })}>Dodaj namirnicu</Button>
            )}
          </SSectionHeader>
          {supplier.items.length === 0 ? (
            <Alert tone="info" title="Dobavljač još nema namirnica">
              Dodajte namirnicu, pakovanje i cenu da bi recepti mogli da je koriste u obračunu.
            </Alert>
          ) : (
            <Table caption="Namirnice dobavljača">
              <thead>
                <tr>
                  <th scope="col">Namirnica</th>
                  <th scope="col">Pakovanje i cena</th>
                  <th scope="col">Iskoristivost</th>
                  <th scope="col">Cena po jedinici</th>
                  <th scope="col">Radnje</th>
                </tr>
              </thead>
              <tbody>
                {supplier.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <SIngredientCell>
                        <PictureThumb
                          picture={{
                            illustration: item.ingredientIllustration,
                            svgMarkup: item.ingredientSvgMarkup,
                          }}
                          size={28}
                        />
                        <div>
                          <SRowLink href={`/ingredients/${item.ingredientId}` as Route}>
                            {item.ingredientName}
                          </SRowLink>
                          <br />
                          <SMuted>
                            {[item.supplierSku, item.description].filter(Boolean).join(' · ') ||
                              item.ingredientSku}
                          </SMuted>
                          <SRow>
                            {item.isPreferred && <Badge tone="accent">Željena</Badge>}
                            {!item.isActive && <Badge>Neaktivna</Badge>}
                          </SRow>
                        </div>
                      </SIngredientCell>
                    </td>
                    <td>
                      <SNum>{formatQty(item.packQuantity, item.packUnit)}</SNum>
                      {' · '}
                      {item.currentPrice ? (
                        <>
                          <SNum>{formatRsd(item.currentPrice.amount)}</SNum>
                          <br />
                          <SMuted>bez PDV-a ({item.currentPrice.vatRatePercent}%)</SMuted>
                        </>
                      ) : (
                        <Badge tone="warning">Bez cene</Badge>
                      )}
                    </td>
                    <td>
                      <SNum>{formatYield(item.edibleYield ?? item.ingredientDefaultYield)}</SNum>
                      {item.edibleYield === null && (
                        <>
                          <br />
                          <SMuted>podrazumevano</SMuted>
                        </>
                      )}
                    </td>
                    <td>
                      <SNum>{formatUnitCost(item.unitCost, item.canonicalUnit)}</SNum>
                      <br />
                      <SMuted>
                        jestivo: {formatUnitCost(item.edibleUnitCost, item.canonicalUnit)}
                      </SMuted>
                    </td>
                    <td>
                      <SActions>
                        <Button size="sm" variant="secondary" onClick={() => setPricing(item)}>
                          {canWrite ? 'Nova cena' : 'Cene'}
                        </Button>
                        {canWrite && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setOffer({ open: true, value: item })}
                            >
                              Izmeni
                            </Button>
                            <Button
                              size="sm"
                              variant="danger-soft"
                              onClick={() => setDeleting({ kind: 'offer', offer: item })}
                            >
                              Ukloni
                            </Button>
                          </>
                        )}
                      </SActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </SStack>
      </section>

      <SupplierFormModal
        supplier={supplier}
        open={editingData}
        onClose={() => setEditingData(false)}
      />
      <ContactFormModal
        supplierId={supplier.id}
        contact={contact.value}
        open={contact.open}
        onClose={() => setContact((c) => ({ ...c, open: false }))}
      />
      <OfferFormModal
        supplierId={supplier.id}
        offer={offer.value}
        open={offer.open}
        onClose={() => setOffer((o) => ({ ...o, open: false }))}
      />
      <PriceModal offer={pricing} onClose={() => setPricing(null)} canWrite={canWrite} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={closeDelete}
        title={deleteText.title}
        description={deleteText.description}
        confirmLabel={deleting?.kind === 'offer' ? 'Ukloni' : 'Obriši'}
        onConfirm={() => deleting && remove.mutate(deleting)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
