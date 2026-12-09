'use client';

import {
  type TSupplierContact,
  type TSupplierDetail,
  type TSupplierItem,
  unwrap,
} from '@fitpack/api-client';
import { Alert, Button, Checkbox, Input, Modal, Select, Switch, Textarea } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorLines,
  errorMessage,
  fieldError,
  formatDate,
  formatRsd,
  fractionToPercent,
  percentToFraction,
  plainDecimal,
  toDecimal,
  type TUnit,
  UNIT_LABELS,
  UNIT_OPTIONS,
} from '@/lib/catalog';
import { SGrid, SMuted, SNum, SStack } from '../catalog-layout';
import { SHistory, SPreview } from './styles';

const useRefreshCatalog = () => {
  const queryClient = useQueryClient();
  return async (supplier: TSupplierDetail, ingredientId?: string) => {
    queryClient.setQueryData(CATALOG_KEYS.supplier(supplier.id), supplier);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.suppliers }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients }),
      ingredientId
        ? queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredient(ingredientId) })
        : Promise.resolve(),
    ]);
  };
};

const FooterButtons = ({
  onClose,
  onSave,
  pending,
  disabled,
  label,
}: {
  onClose: () => void;
  onSave: () => void;
  pending: boolean;
  disabled?: boolean;
  label: string;
}) => (
  <>
    <Button variant="secondary" onClick={onClose}>
      Otkaži
    </Button>
    <Button onClick={onSave} loading={pending} disabled={disabled}>
      {label}
    </Button>
  </>
);

// ── Supplier company data ─────────────────────────────────────────────────────

const EMPTY_SUPPLIER = {
  name: '',
  taxId: '',
  registrationNumber: '',
  address: '',
  website: '',
  bankAccount: '',
  leadTimeDays: '',
  minimumOrderRsd: '',
  notes: '',
  active: true,
  contactName: '',
  contactEmail: '',
  contactPhone: '',
};

/** Create a supplier (with an optional first contact) or edit its company data. */
export const SupplierFormModal = ({
  supplier,
  open,
  onClose,
}: {
  supplier: TSupplierDetail | null;
  open: boolean;
  onClose: () => void;
}) => {
  const router = useRouter();
  const refresh = useRefreshCatalog();
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      supplier
        ? {
            ...EMPTY_SUPPLIER,
            name: supplier.name,
            taxId: supplier.taxId ?? '',
            registrationNumber: supplier.registrationNumber ?? '',
            address: supplier.address ?? '',
            website: supplier.website ?? '',
            bankAccount: supplier.bankAccount ?? '',
            leadTimeDays: supplier.leadTimeDays?.toString() ?? '',
            minimumOrderRsd: supplier.minimumOrderRsd ?? '',
            notes: supplier.notes ?? '',
            active: supplier.status === 'ACTIVE',
          }
        : EMPTY_SUPPLIER,
    );
  }, [open, supplier]);
  const set = (k: keyof typeof EMPTY_SUPPLIER) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () => {
      const company = {
        name: form.name,
        taxId: form.taxId.trim() || null,
        registrationNumber: form.registrationNumber.trim() || null,
        address: form.address.trim() || null,
        website: form.website.trim() || null,
        bankAccount: form.bankAccount.trim() || null,
        leadTimeDays: form.leadTimeDays ? Number(form.leadTimeDays) : null,
        minimumOrderRsd: toDecimal(form.minimumOrderRsd),
        notes: form.notes.trim() || null,
      };
      if (supplier) {
        return unwrap(
          api.PATCH('/v1/admin/suppliers/{id}', {
            params: { path: { id: supplier.id } },
            body: { ...company, status: form.active ? 'ACTIVE' : 'INACTIVE' },
          }),
        );
      }
      const contact = form.contactName.trim();
      return unwrap(
        api.POST('/v1/admin/suppliers', {
          body: {
            ...company,
            contacts: contact
              ? [
                  {
                    name: contact,
                    email: form.contactEmail.trim() || null,
                    phone: form.contactPhone.trim() || null,
                    isPrimary: true,
                  },
                ]
              : [],
          },
        }),
      );
    },
    onSuccess: async (saved) => {
      await refresh(saved);
      onClose();
      if (!supplier) router.push(`/suppliers/${saved.id}`);
    },
  });
  const err = (f: string) => fieldError(save.error, f);
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={supplier ? `Podaci: ${supplier.name}` : 'Novi dobavljač'}
      actions={
        <FooterButtons
          onClose={onClose}
          onSave={() => save.mutate()}
          pending={save.isPending}
          disabled={form.name.trim().length < 2}
          label={supplier ? 'Sačuvaj izmene' : 'Dodaj dobavljača'}
        />
      }
    >
      <SStack $gap={4}>
        {save.isError && (
          <Alert tone="danger" title={errorMessage(save.error)}>
            {errorLines(save.error).join(' ')}
          </Alert>
        )}
        <SGrid $min={200}>
          <Input
            label="Naziv firme"
            value={form.name}
            onChange={set('name')}
            error={err('name')}
            data-autofocus
          />
          <Input label="PIB" value={form.taxId} onChange={set('taxId')} inputMode="numeric" />
          <Input
            label="Matični broj"
            value={form.registrationNumber}
            onChange={set('registrationNumber')}
            inputMode="numeric"
          />
          <Input label="Tekući račun" value={form.bankAccount} onChange={set('bankAccount')} />
          <Input label="Adresa" value={form.address} onChange={set('address')} />
          <Input
            label="Veb sajt"
            value={form.website}
            onChange={set('website')}
            placeholder="https://"
          />
          <Input
            label="Rok isporuke"
            endAdornment="dana"
            inputMode="numeric"
            value={form.leadTimeDays}
            onChange={set('leadTimeDays')}
            error={err('leadTimeDays')}
          />
          <Input
            label="Minimalna porudžbina"
            endAdornment="RSD"
            inputMode="decimal"
            value={form.minimumOrderRsd}
            onChange={set('minimumOrderRsd')}
            error={err('minimumOrderRsd')}
          />
        </SGrid>
        <Textarea label="Napomena" value={form.notes} onChange={set('notes')} maxLength={1000} />
        {supplier ? (
          <Switch
            label="Aktivan"
            description="Ponude neaktivnog dobavljača se ne koriste za trošak ni nabavku."
            checked={form.active}
            onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
          />
        ) : (
          <>
            <SMuted>Prvi kontakt (opciono; ostale dodajete na stranici dobavljača)</SMuted>
            <SGrid $min={200}>
              <Input label="Ime i prezime" value={form.contactName} onChange={set('contactName')} />
              <Input
                label="E-pošta"
                type="email"
                value={form.contactEmail}
                onChange={set('contactEmail')}
                error={err('contacts.0.email')}
              />
              <Input label="Telefon" value={form.contactPhone} onChange={set('contactPhone')} />
            </SGrid>
          </>
        )}
      </SStack>
    </Modal>
  );
};

// ── Contacts ──────────────────────────────────────────────────────────────────

const EMPTY_CONTACT = { name: '', role: '', email: '', phone: '', notes: '', isPrimary: false };

/** Add or edit one contact person. */
export const ContactFormModal = ({
  supplierId,
  contact,
  open,
  onClose,
}: {
  supplierId: string;
  contact: TSupplierContact | null;
  open: boolean;
  onClose: () => void;
}) => {
  const refresh = useRefreshCatalog();
  const [form, setForm] = useState(EMPTY_CONTACT);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      contact
        ? {
            name: contact.name,
            role: contact.role ?? '',
            email: contact.email ?? '',
            phone: contact.phone ?? '',
            notes: contact.notes ?? '',
            isPrimary: contact.isPrimary,
          }
        : EMPTY_CONTACT,
    );
  }, [open, contact]);
  const set = (k: keyof typeof EMPTY_CONTACT) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name,
        role: form.role.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        notes: form.notes.trim() || null,
        isPrimary: form.isPrimary,
      };
      return unwrap(
        contact
          ? api.PATCH('/v1/admin/supplier-contacts/{id}', {
              params: { path: { id: contact.id } },
              body,
            })
          : api.POST('/v1/admin/suppliers/{id}/contacts', {
              params: { path: { id: supplierId } },
              body,
            }),
      );
    },
    onSuccess: async (saved) => {
      await refresh(saved);
      onClose();
    },
  });
  const err = (f: string) => fieldError(save.error, f);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={contact ? `Kontakt: ${contact.name}` : 'Novi kontakt'}
      actions={
        <FooterButtons
          onClose={onClose}
          onSave={() => save.mutate()}
          pending={save.isPending}
          disabled={form.name.trim().length < 2}
          label="Sačuvaj kontakt"
        />
      }
    >
      <SStack $gap={4}>
        {save.isError && !err('email') && !err('name') && (
          <Alert tone="danger">{errorMessage(save.error)}</Alert>
        )}
        <SGrid $min={200}>
          <Input
            label="Ime i prezime"
            value={form.name}
            onChange={set('name')}
            error={err('name')}
            data-autofocus
          />
          <Input
            label="Uloga"
            value={form.role}
            onChange={set('role')}
            placeholder="npr. prodaja, porudžbine, računovodstvo"
          />
          <Input
            label="E-pošta"
            type="email"
            value={form.email}
            onChange={set('email')}
            error={err('email')}
          />
          <Input label="Telefon" value={form.phone} onChange={set('phone')} error={err('phone')} />
        </SGrid>
        <Textarea label="Napomena" value={form.notes} onChange={set('notes')} maxLength={500} />
        <Checkbox
          label="Glavni kontakt"
          checked={form.isPrimary}
          disabled={contact?.isPrimary}
          onChange={(e) => setForm((f) => ({ ...f, isPrimary: e.target.checked }))}
        />
        {contact?.isPrimary && (
          <SMuted>Da biste promenili glavni kontakt, označite drugi kontakt kao glavni.</SMuted>
        )}
      </SStack>
    </Modal>
  );
};

// ── Offers ────────────────────────────────────────────────────────────────────

const EMPTY_OFFER = {
  ingredientId: '',
  supplierId: '',
  packQuantity: '1',
  packUnit: 'KG',
  yieldPercent: '',
  supplierSku: '',
  description: '',
  amount: '',
  vat: '10',
  isPreferred: false,
  isActive: true,
};

/** Price per canonical unit for the live preview (display only; the server computes costs). */
const previewCosts = (
  amount: string,
  packQuantity: string,
  packUnit: string,
  canonicalUnit: string,
  yieldFraction: number,
) => {
  const price = Number(toDecimal(amount));
  const qty = Number(toDecimal(packQuantity));
  if (!price || !qty) return null;
  const factor = packUnit === 'KG' || packUnit === 'L' ? 1000 : 1;
  const sameDimension =
    (canonicalUnit === 'G' && (packUnit === 'G' || packUnit === 'KG')) ||
    (canonicalUnit === 'ML' && (packUnit === 'ML' || packUnit === 'L')) ||
    (canonicalUnit === 'PIECE' && packUnit === 'PIECE');
  if (!sameDimension) return null;
  const perUnit = price / (qty * factor);
  const scale = canonicalUnit === 'PIECE' ? 1 : 1000;
  const unitLabel = canonicalUnit === 'G' ? 'kg' : canonicalUnit === 'ML' ? 'l' : 'kom';
  return {
    unitLabel,
    perUnit: perUnit * scale,
    perEdible: yieldFraction > 0 ? (perUnit * scale) / yieldFraction : null,
  };
};

const money = new Intl.NumberFormat('sr-RS', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * One supplier's offer for one ingredient: pack, price per pack (only when adding; later
 * prices go through "Nova cena"), the supplier's own edible yield. Opened from the supplier
 * page (choose the ingredient) or from the ingredient page (choose the supplier).
 */
export const OfferFormModal = ({
  open,
  onClose,
  supplierId,
  ingredient,
  offer,
}: {
  open: boolean;
  onClose: () => void;
  /** Fixed supplier (supplier page). */
  supplierId?: string;
  /** Fixed ingredient (ingredient page), with its unit and default yield. */
  ingredient?: { id: string; name: string; canonicalUnit: string; defaultEdibleYield: string };
  /** Editing an existing offer. */
  offer?: TSupplierItem | null;
}) => {
  const refresh = useRefreshCatalog();
  const ingredients = useQuery({
    queryKey: CATALOG_KEYS.options,
    queryFn: () => unwrap(api.GET('/v1/admin/ingredient-options')),
    enabled: open && !ingredient && !offer,
  });
  const suppliers = useQuery({
    queryKey: CATALOG_KEYS.suppliers,
    queryFn: () => unwrap(api.GET('/v1/admin/suppliers')),
    enabled: open && !supplierId && !offer,
  });
  const [form, setForm] = useState(EMPTY_OFFER);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      offer
        ? {
            ...EMPTY_OFFER,
            ingredientId: offer.ingredientId,
            packQuantity: offer.packQuantity,
            packUnit: offer.packUnit,
            yieldPercent: fractionToPercent(offer.edibleYield),
            supplierSku: offer.supplierSku ?? '',
            description: offer.description ?? '',
            isPreferred: offer.isPreferred,
            isActive: offer.isActive,
          }
        : { ...EMPTY_OFFER, ingredientId: ingredient?.id ?? '', supplierId: supplierId ?? '' },
    );
  }, [open, offer, ingredient, supplierId]);
  const set = (k: keyof typeof EMPTY_OFFER) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const chosenOption = ingredients.data?.find((o) => o.id === form.ingredientId);
  const canonicalUnit =
    offer?.canonicalUnit ?? ingredient?.canonicalUnit ?? chosenOption?.canonicalUnit;
  const defaultYield = offer?.ingredientDefaultYield ?? ingredient?.defaultEdibleYield ?? null;
  const yieldFraction = Number(percentToFraction(form.yieldPercent) ?? defaultYield ?? 1);
  const preview = canonicalUnit
    ? previewCosts(
        offer ? (offer.currentPrice?.amount ?? '') : form.amount,
        form.packQuantity,
        form.packUnit,
        canonicalUnit,
        yieldFraction,
      )
    : null;

  const save = useMutation({
    mutationFn: () => {
      const edibleYield = percentToFraction(form.yieldPercent);
      if (offer) {
        return unwrap(
          api.PATCH('/v1/admin/supplier-items/{id}', {
            params: { path: { id: offer.id } },
            body: {
              ...(offer.packEditable
                ? {
                    packQuantity: toDecimal(form.packQuantity) ?? '',
                    packUnit: form.packUnit as TUnit,
                  }
                : {}),
              edibleYield,
              supplierSku: form.supplierSku.trim() || null,
              description: form.description.trim() || null,
              isPreferred: form.isPreferred,
              isActive: form.isActive,
            },
          }),
        );
      }
      return unwrap(
        api.POST('/v1/admin/suppliers/{id}/items', {
          params: { path: { id: supplierId ?? form.supplierId } },
          body: {
            ingredientId: form.ingredientId,
            packQuantity: toDecimal(form.packQuantity) ?? '',
            packUnit: form.packUnit as TUnit,
            edibleYield,
            supplierSku: form.supplierSku.trim() || null,
            description: form.description.trim() || null,
            isPreferred: form.isPreferred,
            ...(form.amount
              ? {
                  initialPrice: {
                    amount: toDecimal(form.amount) ?? '',
                    vatRatePercent: toDecimal(form.vat) ?? '0',
                  },
                }
              : {}),
          },
        }),
      );
    },
    onSuccess: async (saved) => {
      await refresh(saved, offer?.ingredientId ?? form.ingredientId);
      onClose();
    },
  });
  const err = (f: string) => fieldError(save.error, f);
  const title = offer
    ? `Ponuda: ${offer.ingredientName}`
    : ingredient
      ? `Nova ponuda za „${ingredient.name}“`
      : 'Nova namirnica kod dobavljača';
  const ready =
    !!form.ingredientId && !!(supplierId ?? form.supplierId) && !!toDecimal(form.packQuantity);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={title}
      description="Cena je po pakovanju, bez PDV-a. Iskoristivost je jestivi deo proizvoda ovog dobavljača."
      actions={
        <FooterButtons
          onClose={onClose}
          onSave={() => save.mutate()}
          pending={save.isPending}
          disabled={!ready}
          label={offer ? 'Sačuvaj ponudu' : 'Dodaj ponudu'}
        />
      }
    >
      <SStack $gap={4}>
        {save.isError && (
          <Alert tone="danger" title={errorMessage(save.error)}>
            {errorLines(save.error).join(' ')}
          </Alert>
        )}
        <SGrid $min={200}>
          {!offer && !ingredient && (
            <Select
              label="Namirnica"
              placeholder="Izaberite namirnicu"
              options={(ingredients.data ?? []).map((o) => ({
                value: o.id,
                label: `${o.name} · ${o.categoryName}`,
              }))}
              value={form.ingredientId}
              onChange={set('ingredientId')}
              data-autofocus
            />
          )}
          {!offer && !supplierId && (
            <Select
              label="Dobavljač"
              placeholder="Izaberite dobavljača"
              options={(suppliers.data ?? [])
                .filter((s) => s.status === 'ACTIVE')
                .map((s) => ({ value: s.id, label: s.name }))}
              value={form.supplierId}
              onChange={set('supplierId')}
              data-autofocus
            />
          )}
          <Input
            label="Količina u pakovanju"
            inputMode="decimal"
            value={form.packQuantity}
            onChange={set('packQuantity')}
            error={err('packQuantity')}
            disabled={offer ? !offer.packEditable : false}
            hint={
              offer && !offer.packEditable
                ? 'Ponuda je naručivana: za drugo pakovanje dodajte novu ponudu.'
                : undefined
            }
          />
          <Select
            label="Jedinica pakovanja"
            options={UNIT_OPTIONS}
            value={form.packUnit}
            onChange={set('packUnit')}
            error={err('packUnit')}
            disabled={offer ? !offer.packEditable : false}
          />
          <Input
            label="Iskoristivost kod ovog dobavljača"
            endAdornment="%"
            inputMode="decimal"
            value={form.yieldPercent}
            onChange={set('yieldPercent')}
            error={err('edibleYield')}
            hint={
              defaultYield
                ? `Prazno = podrazumevano za namirnicu (${fractionToPercent(defaultYield)} %).`
                : 'Prazno = podrazumevano za namirnicu.'
            }
          />
          {!offer && (
            <>
              <Input
                label="Cena pakovanja"
                endAdornment="RSD"
                inputMode="decimal"
                value={form.amount}
                onChange={set('amount')}
                error={err('initialPrice.amount')}
                hint="bez PDV-a (opciono, može i kasnije)"
              />
              <Input
                label="PDV"
                endAdornment="%"
                inputMode="decimal"
                value={form.vat}
                onChange={set('vat')}
              />
            </>
          )}
          <Input
            label="Šifra kod dobavljača"
            value={form.supplierSku}
            onChange={set('supplierSku')}
          />
          <Input
            label="Opis proizvoda"
            value={form.description}
            onChange={set('description')}
            placeholder="npr. smrznuto, bez kože"
          />
        </SGrid>
        {preview && (
          <SPreview aria-live="polite">
            <span>
              Po {preview.unitLabel}: <SNum>{money.format(preview.perUnit)} RSD</SNum>
            </span>
            {preview.perEdible !== null && (
              <span>
                Po jestivom {preview.unitLabel}: <SNum>{money.format(preview.perEdible)} RSD</SNum>
              </span>
            )}
          </SPreview>
        )}
        <Checkbox
          label="Željena ponuda (trošak recepata koristi nju)"
          checked={form.isPreferred}
          onChange={(e) => setForm((f) => ({ ...f, isPreferred: e.target.checked }))}
        />
        {offer && (
          <Switch
            label="Aktivna"
            description="Neaktivna ponuda se ne koristi za trošak ni nabavku."
            checked={form.isActive}
            onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
          />
        )}
        {!form.isPreferred && (
          <SMuted>Bez željene ponude, trošak koristi najjeftiniju po jestivom delu.</SMuted>
        )}
      </SStack>
    </Modal>
  );
};

// ── Prices ────────────────────────────────────────────────────────────────────

/** New price for an offer (closes the current one) plus the price history. */
export const PriceModal = ({
  offer,
  onClose,
  canWrite,
}: {
  offer: TSupplierItem | null;
  onClose: () => void;
  canWrite: boolean;
}) => {
  const refresh = useRefreshCatalog();
  const [amount, setAmount] = useState('');
  const [vat, setVat] = useState('10');
  const [validFrom, setValidFrom] = useState('');
  useEffect(() => {
    if (!offer) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAmount('');
    setVat(offer.currentPrice?.vatRatePercent.replace(/\.00$/, '') ?? '10');
    setValidFrom('');
  }, [offer]);
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/supplier-items/{id}/prices', {
          params: { path: { id: offer!.id } },
          body: {
            amount: toDecimal(amount) ?? '',
            vatRatePercent: toDecimal(vat) ?? '0',
            ...(validFrom ? { validFrom: new Date(validFrom).toISOString() } : {}),
          },
        }),
      ),
    onSuccess: async (saved) => {
      await refresh(saved, offer?.ingredientId);
      onClose();
    },
  });
  const pack = offer
    ? `${plainDecimal(offer.packQuantity)} ${UNIT_LABELS[offer.packUnit as TUnit]}`
    : '';
  return (
    <Modal
      open={offer !== null}
      onClose={onClose}
      title={offer ? `Cena: ${offer.ingredientName} (${pack})` : ''}
      description="Nova cena zatvara trenutnu od izabranog datuma; istorija cena se nikad ne menja."
      actions={
        canWrite ? (
          <FooterButtons
            onClose={onClose}
            onSave={() => add.mutate()}
            pending={add.isPending}
            disabled={!toDecimal(amount)}
            label="Sačuvaj novu cenu"
          />
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Zatvori
          </Button>
        )
      }
    >
      <SStack $gap={4}>
        {add.isError && <Alert tone="danger">{errorMessage(add.error)}</Alert>}
        {canWrite && (
          <SGrid $min={160}>
            <Input
              label="Nova cena pakovanja"
              endAdornment="RSD"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              hint="bez PDV-a"
              error={fieldError(add.error, 'amount')}
              data-autofocus
            />
            <Input
              label="PDV"
              endAdornment="%"
              inputMode="decimal"
              value={vat}
              onChange={(e) => setVat(e.target.value)}
            />
            <Input
              label="Važi od"
              type="date"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              hint="Prazno = odmah"
            />
          </SGrid>
        )}
        <div>
          <SMuted>Istorija cena</SMuted>
          {offer && offer.priceHistory.length > 0 ? (
            <SHistory aria-label="Istorija cena">
              {offer.priceHistory.map((p) => (
                <li key={p.id}>
                  <SNum>{formatRsd(p.amount)}</SNum> · PDV {p.vatRatePercent}% ·{' '}
                  {formatDate(p.validFrom)} – {p.validTo ? formatDate(p.validTo) : 'danas'}
                </li>
              ))}
            </SHistory>
          ) : (
            <p>Još nema cena.</p>
          )}
        </div>
      </SStack>
    </Modal>
  );
};
