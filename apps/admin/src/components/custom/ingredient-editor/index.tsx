'use client';

import type { Route } from 'next';
import { type TIngredientDetail, unwrap } from '@fitpack/api-client';
import {
  ALLERGEN_ILLUSTRATIONS,
  Alert,
  Badge,
  Button,
  Card,
  FoodGroupPicture,
  Input,
  Modal,
  Select,
  Switch,
  Table,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  BASIS_LABELS,
  CANONICAL_LABELS,
  CATALOG_KEYS,
  errorMessage,
  fieldError,
  formatDate,
  formatQty,
  formatRsd,
  formatUnitCost,
  formatYield,
  RELATION_LABELS,
  toDecimal,
} from '@/lib/catalog';
import { useCan } from '@/lib/session';
import {
  SDefinitionList,
  SGrid,
  SMuted,
  SNum,
  SRow,
  SRowLink,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { IngredientFormModal } from '../ingredient-form';
import { PageHeader } from '../page-header';
import { PictureThumb } from '../picture-field';
import { OfferFormModal } from '../supplier-forms';
import { SAllergenGrid, SAllergenTile, SHeaderPicture, SNutrientGrid } from './styles';
import type { TIngredientEditorProps } from './types';

type TRelation = keyof typeof RELATION_LABELS;
const RELATION_OPTIONS = Object.entries(RELATION_LABELS).map(([value, label]) => ({
  value,
  label,
}));

// ── Overview ──────────────────────────────────────────────────────────────────

const Overview = ({ ingredient }: { ingredient: TIngredientDetail }) => (
  <Card as="section" padding="lg" aria-labelledby="overview">
    <SSectionHeader>
      <SSectionTitle id="overview">Osnovni podaci</SSectionTitle>
      <SRow>
        {!ingredient.isActive && <Badge>Neaktivna</Badge>}
        {ingredient.showInOnboarding && <Badge tone="info">Pločica za kupce</Badge>}
      </SRow>
    </SSectionHeader>
    <SDefinitionList>
      <dt>Šifra</dt>
      <dd>{ingredient.sku}</dd>
      <dt>Kategorija</dt>
      <dd>{ingredient.categoryName}</dd>
      <dt>Osnovna jedinica</dt>
      <dd>{CANONICAL_LABELS[ingredient.canonicalUnit]}</dd>
      <dt>Podrazumevana iskoristivost</dt>
      <dd>{formatYield(ingredient.defaultEdibleYield)}</dd>
      <dt>Gustina</dt>
      <dd>{ingredient.densityGPerMl ? `${ingredient.densityGPerMl} g/ml` : '—'}</dd>
      <dt>Težina komada</dt>
      <dd>{ingredient.pieceWeightG ? `${ingredient.pieceWeightG} g` : '—'}</dd>
      <dt>Sinonimi</dt>
      <dd>{ingredient.aliases.join(', ') || '—'}</dd>
      <dt>Koriste je recepti</dt>
      <dd>{ingredient.recipeUsage}</dd>
      {ingredient.description && (
        <>
          <dt>Opis</dt>
          <dd>{ingredient.description}</dd>
        </>
      )}
    </SDefinitionList>
  </Card>
);

// ── Supplier offers ───────────────────────────────────────────────────────────

const Offers = ({ ingredient }: { ingredient: TIngredientDetail }) => {
  const can = useCan();
  const [adding, setAdding] = useState(false);
  return (
    <Card as="section" padding="lg" aria-labelledby="offers">
      <SSectionHeader>
        <div>
          <SSectionTitle id="offers">Dobavljači ({ingredient.offers.length})</SSectionTitle>
          <p>
            Ista namirnica kod više dobavljača, svaki sa svojom cenom i iskoristivošću. Trošak
            koristi željenu ponudu, a bez nje najjeftiniju po jestivom delu.
          </p>
        </div>
        {can('suppliers.write') && (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            Dodaj dobavljača
          </Button>
        )}
      </SSectionHeader>
      {ingredient.offers.length === 0 ? (
        <Alert tone="warning" title="Nema ponuda">
          Recepti sa ovom namirnicom neće imati potpun trošak dok se ne doda cena.
        </Alert>
      ) : (
        <Table caption="Ponude dobavljača">
          <thead>
            <tr>
              <th scope="col">Dobavljač</th>
              <th scope="col">Pakovanje</th>
              <th scope="col">Cena pakovanja</th>
              <th scope="col">Po jedinici</th>
              <th scope="col">Iskoristivost</th>
              <th scope="col">Po jestivom</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {ingredient.offers.map((o) => (
              <tr key={o.id}>
                <td>
                  <SRowLink href={`/suppliers/${o.supplierId}` as Route}>{o.supplierName}</SRowLink>
                  {o.supplierSku && (
                    <>
                      <br />
                      <SMuted>{o.supplierSku}</SMuted>
                    </>
                  )}
                </td>
                <td>
                  <SNum>{formatQty(o.packQuantity, o.packUnit)}</SNum>
                </td>
                <td>
                  <SNum>{formatRsd(o.currentPrice?.amount)}</SNum>
                </td>
                <td>
                  <SNum>{formatUnitCost(o.unitCost, ingredient.canonicalUnit)}</SNum>
                </td>
                <td>
                  <SNum>{formatYield(o.edibleYield ?? ingredient.defaultEdibleYield)}</SNum>
                </td>
                <td>
                  <SNum>{formatUnitCost(o.edibleUnitCost, ingredient.canonicalUnit)}</SNum>
                </td>
                <td>
                  <SRow>
                    {o.isUsedForCost && <Badge tone="success">U trošku</Badge>}
                    {o.isPreferred && <Badge tone="accent">Željena</Badge>}
                    {!o.isActive && <Badge>Neaktivna</Badge>}
                    {!o.currentPrice && <Badge tone="warning">Bez cene</Badge>}
                  </SRow>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <SMuted>Cene i pakovanja menjate na stranici dobavljača.</SMuted>
      <OfferFormModal
        open={adding}
        onClose={() => setAdding(false)}
        ingredient={{
          id: ingredient.id,
          name: ingredient.name,
          canonicalUnit: ingredient.canonicalUnit,
          defaultEdibleYield: ingredient.defaultEdibleYield,
        }}
      />
    </Card>
  );
};

// ── Allergens ─────────────────────────────────────────────────────────────────

const AllergenModal = ({
  ingredient,
  open,
  onClose,
}: {
  ingredient: TIngredientDetail;
  open: boolean;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const allergens = useQuery({
    queryKey: CATALOG_KEYS.allergens,
    queryFn: () => unwrap(api.GET('/v1/admin/allergens')),
    staleTime: Infinity,
  });
  const current = (): Record<string, string> =>
    Object.fromEntries(ingredient.allergens.map((a) => [a.code, a.relation as string]));
  const [values, setValues] = useState<Record<string, string>>(current);
  const [evidence, setEvidence] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(current());
    setEvidence('');
    setReason('');
  }, [open, ingredient]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = Object.entries(values).filter(([, relation]) => relation);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/ingredients/{id}/allergens', {
          params: { path: { id: ingredient.id } },
          body: {
            reason,
            confirmNone: chosen.length === 0,
            items: chosen.map(([allergenCode, relation]) => ({
              allergenCode,
              relation: relation as TRelation,
              evidence:
                evidence.trim() ||
                ingredient.allergens.find((a) => a.code === allergenCode)?.evidence ||
                null,
            })),
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(CATALOG_KEYS.ingredient(ingredient.id), data);
      void queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      onClose();
    },
  });
  const toggle = (code: string) => setValues((v) => ({ ...v, [code]: v[code] ? '' : 'CONTAINS' }));
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Alergeni: ${ingredient.name}`}
      description="Bezbednosni podatak: svaka izmena traži razlog i beleži se u revizioni trag."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={reason.trim().length < 3}
            variant={chosen.length === 0 ? 'secondary' : 'primary'}
          >
            {chosen.length === 0
              ? 'Potvrdi: namirnica nema alergena'
              : `Sačuvaj alergene (${chosen.length})`}
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
        <SMuted>
          Dodirnite sve alergene koje namirnica sadrži, pa izaberite da li ih sadrži, može sadržati
          ili postoji rizik unakrsnog kontakta. Alergeni se nikad ne pogađaju po nazivu.
        </SMuted>
        <SAllergenGrid role="group" aria-label="Alergeni namirnice">
          {allergens.data?.map((a) => {
            const relation = values[a.code] ?? '';
            return (
              <SAllergenTile key={a.code} $on={!!relation}>
                <button type="button" aria-pressed={!!relation} onClick={() => toggle(a.code)}>
                  <FoodGroupPicture illustration={ALLERGEN_ILLUSTRATIONS[a.code]} size={40} />
                  <span>{a.label}</span>
                </button>
                {relation && (
                  <Select
                    label="Kako"
                    aria-label={`${a.label}: kako je namirnica sadrži`}
                    options={RELATION_OPTIONS}
                    value={relation}
                    onChange={(e) => setValues((v) => ({ ...v, [a.code]: e.target.value }))}
                  />
                )}
              </SAllergenTile>
            );
          })}
        </SAllergenGrid>
        <SGrid $min={240}>
          <Input
            label="Dokaz (izvor podatka)"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            hint="npr. deklaracija dobavljača, fotografija etikete"
          />
          <Input
            label="Razlog izmene"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={fieldError(save.error, 'reason')}
          />
        </SGrid>
      </SStack>
    </Modal>
  );
};

const Allergens = ({ ingredient }: { ingredient: TIngredientDetail }) => {
  const can = useCan();
  const [open, setOpen] = useState(false);
  const reviewed = ingredient.allergensReviewedAt !== null;
  return (
    <Card as="section" padding="lg" aria-labelledby="allergens">
      <SSectionHeader>
        <div>
          <SSectionTitle id="allergens">Alergeni</SSectionTitle>
          <p>
            {reviewed
              ? `Provereno ${formatDate(ingredient.allergensReviewedAt!)}.`
              : 'Još niko nije proverio alergene ove namirnice.'}
          </p>
        </div>
        {can('ingredients.write') && can('allergens.review') && (
          <Button variant="secondary" onClick={() => setOpen(true)}>
            {reviewed ? 'Izmeni alergene' : 'Proveri alergene'}
          </Button>
        )}
      </SSectionHeader>
      {!reviewed ? (
        <Alert tone="warning" title="Alergeni nisu provereni">
          Recepti sa ovom namirnicom ne mogu biti odobreni dok neko ne označi alergene ili ne
          potvrdi da ih nema. Prazna lista se ne računa kao „bez alergena“.
        </Alert>
      ) : ingredient.allergens.length === 0 ? (
        <Badge tone="success">Bez alergena (potvrđeno)</Badge>
      ) : (
        <SRow>
          {ingredient.allergens.map((a) => (
            <Badge key={a.code} tone={a.relation === 'CONTAINS' ? 'danger' : 'warning'}>
              {a.label} · {RELATION_LABELS[a.relation].toLowerCase()}
            </Badge>
          ))}
        </SRow>
      )}
      <AllergenModal ingredient={ingredient} open={open} onClose={() => setOpen(false)} />
    </Card>
  );
};

// ── Nutrition ─────────────────────────────────────────────────────────────────

const NutritionModal = ({
  ingredient,
  open,
  onClose,
}: {
  ingredient: TIngredientDetail;
  open: boolean;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const nutrients = useQuery({
    queryKey: CATALOG_KEYS.nutrients,
    queryFn: () => unwrap(api.GET('/v1/admin/nutrients')),
    staleTime: Infinity,
  });
  const current = ingredient.nutrition;
  const initial = () => ({
    basis: current?.basis ?? (ingredient.canonicalUnit === 'ML' ? 'PER_100ML' : 'PER_100G'),
    source: current?.source ?? '',
    reference: current?.sourceReference ?? '',
    isEstimate: current?.isEstimate ?? true,
    values: Object.fromEntries((current?.values ?? []).map((v) => [v.code, v.amount])) as Record<
      string,
      string
    >,
  });
  const [form, setForm] = useState(initial);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initial());
  }, [open, ingredient]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/ingredients/{id}/nutrition', {
          params: { path: { id: ingredient.id } },
          body: {
            basis: form.basis as 'PER_100G' | 'PER_100ML' | 'PER_PIECE',
            source: form.source,
            sourceReference: form.reference || null,
            isEstimate: form.isEstimate,
            values: Object.entries(form.values)
              .map(([code, amount]) => ({ code, amount: toDecimal(amount) ?? '' }))
              .filter((v) => v.amount !== ''),
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(CATALOG_KEYS.ingredient(ingredient.id), data);
      onClose();
    },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Nutritivne vrednosti: ${ingredient.name}`}
      description="Čuva se kao nova verzija; prethodne ostaju u istoriji."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={form.source.trim().length < 2}
          >
            Sačuvaj kao novu verziju
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
        <SGrid $min={200}>
          <Select
            label="Osnova"
            options={Object.entries(BASIS_LABELS).map(([value, label]) => ({ value, label }))}
            value={form.basis}
            onChange={(e) => setForm((f) => ({ ...f, basis: e.target.value as typeof f.basis }))}
            error={fieldError(save.error, 'basis')}
          />
          <Input
            label="Izvor"
            value={form.source}
            onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
            error={fieldError(save.error, 'source')}
            data-autofocus
          />
          <Input
            label="Referenca izvora"
            value={form.reference}
            onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
          />
        </SGrid>
        <SNutrientGrid>
          {nutrients.data?.map((n) => (
            <Input
              key={n.code}
              label={n.label}
              endAdornment={n.unit}
              inputMode="decimal"
              value={form.values[n.code] ?? ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, values: { ...f.values, [n.code]: e.target.value } }))
              }
            />
          ))}
        </SNutrientGrid>
        <Switch
          label="Procena (nije laboratorijski rezultat)"
          description="Generičke baze podataka su procene; samo laboratorijske analize nisu."
          checked={form.isEstimate}
          onChange={(e) => setForm((f) => ({ ...f, isEstimate: e.target.checked }))}
        />
      </SStack>
    </Modal>
  );
};

const Nutrition = ({ ingredient }: { ingredient: TIngredientDetail }) => {
  const can = useCan();
  const [open, setOpen] = useState(false);
  const current = ingredient.nutrition;
  return (
    <Card as="section" padding="lg" aria-labelledby="nutrition">
      <SSectionHeader>
        <div>
          <SSectionTitle id="nutrition">Nutritivne vrednosti</SSectionTitle>
          <p>
            {current
              ? `Verzija ${current.version}, ${BASIS_LABELS[current.basis]} · ${current.source} · ${formatDate(current.createdAt)}`
              : 'Još nisu unete.'}
          </p>
        </div>
        <SRow>
          {current?.isEstimate && <Badge tone="warning">Procena</Badge>}
          {can('ingredients.write') && (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              {current ? 'Unesi nove vrednosti' : 'Unesi vrednosti'}
            </Button>
          )}
        </SRow>
      </SSectionHeader>
      {current && current.values.length > 0 && (
        <SDefinitionList>
          {current.values.map((v) => (
            <span key={v.code} style={{ display: 'contents' }}>
              <dt>{v.label}</dt>
              <dd>
                <SNum>{formatQty(v.amount)}</SNum> {v.unit}
              </dd>
            </span>
          ))}
        </SDefinitionList>
      )}
      <NutritionModal ingredient={ingredient} open={open} onClose={() => setOpen(false)} />
    </Card>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────────

export const IngredientEditor = ({ ingredientId }: TIngredientEditorProps) => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const query = useQuery({
    queryKey: CATALOG_KEYS.ingredient(ingredientId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/ingredients/{id}', { params: { path: { id: ingredientId } } })),
  });
  const remove = useMutation({
    mutationFn: () =>
      unwrap(api.DELETE('/v1/admin/ingredients/{id}', { params: { path: { id: ingredientId } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.ingredients });
      await queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.categories });
      router.push('/ingredients');
    },
  });
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  if (!query.data) return null;
  const ingredient = query.data;
  return (
    <SStack>
      <PageHeader
        title={
          <SHeaderPicture>
            <PictureThumb picture={ingredient} size={40} />
            {ingredient.name}
          </SHeaderPicture>
        }
        description={`${ingredient.categoryName} · ${ingredient.sku} · izmene se beleže u revizioni trag.`}
        actions={
          can('ingredients.write') && (
            <SRow>
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Izmeni
              </Button>
              <Button variant="danger-soft" onClick={() => setDeleting(true)}>
                Obriši
              </Button>
            </SRow>
          )
        }
      />
      <Overview ingredient={ingredient} />
      <Offers ingredient={ingredient} />
      <Allergens ingredient={ingredient} />
      <Nutrition ingredient={ingredient} />
      <IngredientFormModal
        ingredient={ingredient}
        open={editing}
        onClose={() => setEditing(false)}
      />
      <ConfirmDialog
        open={deleting}
        onClose={() => {
          remove.reset();
          setDeleting(false);
        }}
        title={`Obrisati namirnicu „${ingredient.name}“?`}
        description={
          ingredient.recipeUsage > 0
            ? 'Namirnicu koriste recepti; brisanje će biti odbijeno dok se ne ukloni iz njih ili se recepti ne povuku.'
            : 'Ako ima istoriju (cene, zalihe, porudžbine), biće arhivirana: nestaje iz kataloga, istorija ostaje.'
        }
        onConfirm={() => remove.mutate()}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
