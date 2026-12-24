'use client';

import {
  type TPackagePrice,
  type TPackagePriceInput,
  type TPriceBookDetail,
  unwrap,
} from '@fitpack/api-client';
import {
  CALORIE_TIERS,
  DAYS_PER_WEEK_LABELS,
  OFFERED_DAYS_PER_WEEK,
  OFFERED_DELIVERY_MODES,
  PRICE_GROUP_LABELS,
  PRICE_GROUPS,
} from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Select,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd, TIER_LABELS, toDecimal } from '@/lib/catalog';
import {
  BOOK_STATUS_LABELS,
  DELIVERY_MODE_LABELS,
  formatDateTime,
  fromLocalInput,
  MARGIN_LABELS,
  MARGIN_TONES,
  modeShort,
  PLAN_KEYS,
  type TMarginStatus,
  toLocalInput,
} from '@/lib/plans';
import { useCan } from '@/lib/session';
import {
  SGrid,
  SMuted,
  SNum,
  SRow,
  SSectionHeader,
  SSectionTitle,
  SSplit,
  SStack,
} from '../catalog-layout';
import { MarginBreakdown } from '../margin-breakdown';
import { PageHeader } from '../page-header';
import type { TPriceBookEditorProps } from './types';

type TInput = Omit<TPackagePriceInput, 'grossAmount'> & { grossAmount: string };
const EMPTY: TInput = {
  packageTemplateId: '',
  durationId: '',
  portionTier: 'KCAL_2000',
  deliveryMode: 'DAILY',
  daysPerWeek: 5,
  priceGroup: 'STANDARD',
  grossAmount: '',
};

/** Debounced value for live previews. */
const useDebounced = <T,>(value: T, ms = 350) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
};

const PriceEditor = ({
  book,
  draft,
  setDraft,
  onSaved,
}: {
  book: TPriceBookDetail;
  draft: TInput;
  setDraft: (d: TInput) => void;
  onSaved: (b: TPriceBookDetail) => void;
}) => {
  const packages = useQuery({
    queryKey: PLAN_KEYS.packages,
    queryFn: () => unwrap(api.GET('/v1/admin/packages')),
  });
  const durations = useQuery({
    queryKey: PLAN_KEYS.durations,
    queryFn: () => unwrap(api.GET('/v1/admin/durations')),
  });
  const gross = toDecimal(draft.grossAmount);
  const input = useDebounced({ ...draft, grossAmount: gross ?? '' });
  const complete = !!(input.packageTemplateId && input.durationId && input.grossAmount);
  const preview = useQuery({
    queryKey: ['admin', 'price-preview', book.id, input],
    queryFn: () =>
      unwrap(
        api.POST('/v1/admin/price-books/{id}/preview', {
          params: { path: { id: book.id } },
          body: input,
        }),
      ),
    enabled: complete && /^\d+(\.\d{1,2})?$/.test(input.grossAmount),
    retry: false,
  });
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/price-books/{id}/prices', {
          params: { path: { id: book.id } },
          body: { ...draft, grossAmount: gross ?? '' },
        }),
      ),
    onSuccess: onSaved,
  });
  const set = <K extends keyof TInput>(k: K, v: TInput[K]) => setDraft({ ...draft, [k]: v });

  return (
    <Card as="section" padding="lg" aria-labelledby="price-editor">
      <SSectionHeader>
        <div>
          <SSectionTitle id="price-editor">Cena paketa</SSectionTitle>
          <p>Bruto iznos za ceo paket (PDV uključen). Marža se računa uživo.</p>
        </div>
      </SSectionHeader>
      <SSplit>
        <SStack $gap={4}>
          {save.isError && (
            <Alert tone="danger">
              {[errorMessage(save.error), ...errorLines(save.error)].join(' ')}
            </Alert>
          )}
          <SGrid $min={200}>
            <Select
              label="Paket"
              value={draft.packageTemplateId}
              placeholder="Izaberite"
              onChange={(e) => set('packageTemplateId', e.target.value)}
              options={(packages.data ?? [])
                .filter((p) => p.status !== 'ARCHIVED')
                .map((p) => ({ value: p.id, label: p.name }))}
            />
            <Select
              label="Trajanje"
              value={draft.durationId}
              placeholder="Izaberite"
              onChange={(e) => set('durationId', e.target.value)}
              options={(durations.data ?? []).map((d) => ({ value: d.id, label: d.label }))}
            />
            <Select
              label="Kalorije dnevno"
              value={draft.portionTier}
              onChange={(e) => set('portionTier', e.target.value as TInput['portionTier'])}
              options={CALORIE_TIERS.map((t) => ({
                value: t,
                label: TIER_LABELS[t],
              }))}
            />
            <Select
              label="Način dostave"
              value={draft.deliveryMode}
              onChange={(e) => set('deliveryMode', e.target.value as TInput['deliveryMode'])}
              options={OFFERED_DELIVERY_MODES.map((m) => ({
                value: m,
                label: DELIVERY_MODE_LABELS[m],
              }))}
            />
            <Select
              label="Dani sa obrocima"
              value={String(draft.daysPerWeek)}
              onChange={(e) => set('daysPerWeek', Number(e.target.value) as 5 | 7)}
              options={OFFERED_DAYS_PER_WEEK.map((d) => ({
                value: String(d),
                label: DAYS_PER_WEEK_LABELS[d],
              }))}
            />
            <Select
              label="Grupa ishrane"
              value={draft.priceGroup ?? 'STANDARD'}
              onChange={(e) => set('priceGroup', e.target.value as TInput['priceGroup'])}
              options={PRICE_GROUPS.map((g) => ({ value: g, label: PRICE_GROUP_LABELS[g] }))}
            />
            <Input
              label="Bruto cena"
              endAdornment="RSD"
              inputMode="decimal"
              value={draft.grossAmount}
              onChange={(e) => set('grossAmount', e.target.value)}
            />
          </SGrid>
          <SRow>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!complete}>
              Sačuvaj cenu
            </Button>
            <Button variant="ghost" onClick={() => setDraft(EMPTY)}>
              Očisti
            </Button>
          </SRow>
        </SStack>
        <div aria-live="polite">
          {preview.data ? (
            <MarginBreakdown margin={preview.data} gross={input.grossAmount} />
          ) : preview.isError ? (
            <Alert tone="danger">{errorMessage(preview.error)}</Alert>
          ) : (
            <SMuted>Izaberite kombinaciju i upišite cenu za pregled marže.</SMuted>
          )}
        </div>
      </SSplit>
    </Card>
  );
};

/** Prices for every combination at once: from meal costs and a target margin (ADR 038). */
const FillPrices = ({
  book,
  onSaved,
}: {
  book: TPriceBookDetail;
  onSaved: (b: TPriceBookDetail) => void;
}) => {
  const [margin, setMargin] = useState('30');
  const [discount, setDiscount] = useState('5');
  const [overwrite, setOverwrite] = useState(false);
  const fill = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/price-books/{id}/fill', {
          params: { path: { id: book.id } },
          body: {
            targetMarginPercent: toDecimal(margin) ?? '',
            longPlanDiscountPercent: toDecimal(discount) ?? '0',
            overwrite,
          },
        }),
      ),
    onSuccess: onSaved,
  });
  return (
    <Card as="section" padding="lg" aria-labelledby="fill-prices">
      <SSectionHeader>
        <div>
          <SSectionTitle id="fill-prices">Popuni cene</SSectionTitle>
          <p>
            Računa cene za sve pakete, kalorije, trajanja i načine dostave iz troškova obroka.
            Nijedna cena ne ide ispod minimalne marže; svaku posle možete izmeniti.
          </p>
        </div>
      </SSectionHeader>
      <SStack $gap={4}>
        {fill.isError && (
          <Alert tone="danger">
            {[errorMessage(fill.error), ...errorLines(fill.error)].join(' ')}
          </Alert>
        )}
        {fill.isSuccess && (
          <Alert tone="success">Cene su popunjene. Proverite ih pre objave.</Alert>
        )}
        <SGrid $min={200}>
          <Input
            label="Ciljna marža"
            endAdornment="%"
            inputMode="decimal"
            value={margin}
            onChange={(e) => setMargin(e.target.value)}
          />
          <Input
            label="Popust za tri nedelje i duže"
            endAdornment="%"
            inputMode="decimal"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />
        </SGrid>
        <SRow>
          <Checkbox
            label="Zameni i postojeće cene"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
          />
          <Button
            variant="secondary"
            onClick={() => fill.mutate()}
            loading={fill.isPending}
            disabled={!toDecimal(margin)}
          >
            Popuni cene
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

/** One price book: prices with margins, zone surcharges, cost basis and publication (§8.3). */
export const PriceBookEditor = ({ id }: TPriceBookEditorProps) => {
  const can = useCan();
  const queryClient = useQueryClient();
  const book = useQuery({
    queryKey: PLAN_KEYS.book(id),
    queryFn: () => unwrap(api.GET('/v1/admin/price-books/{id}', { params: { path: { id } } })),
  });
  const onSaved = (b: TPriceBookDetail) => {
    queryClient.setQueryData(PLAN_KEYS.book(id), b);
    void queryClient.invalidateQueries({ queryKey: PLAN_KEYS.books });
  };
  const [draft, setDraft] = useState<TInput>(EMPTY);
  const [selected, setSelected] = useState<TPackagePrice | null>(null);
  const [effectiveFrom, setEffectiveFrom] = useState(() => toLocalInput());
  const [overrideReason, setOverrideReason] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
  const [surcharges, setSurcharges] = useState<Record<string, string>>({});

  const remove = useMutation({
    mutationFn: (priceId: string) =>
      unwrap(api.DELETE('/v1/admin/package-prices/{id}', { params: { path: { id: priceId } } })),
    onSuccess: onSaved,
  });
  const surcharge = useMutation({
    mutationFn: (zoneId: string) =>
      unwrap(
        api.PUT('/v1/admin/price-books/{id}/surcharges/{zoneId}', {
          params: { path: { id, zoneId } },
          body: { amountPerDrop: toDecimal(surcharges[zoneId] ?? '') ?? '0' },
        }),
      ),
    onSuccess: onSaved,
  });
  const publish = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/price-books/{id}/publish', {
          params: { path: { id } },
          body: {
            effectiveFrom: fromLocalInput(effectiveFrom),
            overrideReason: overrideReason.trim() || undefined,
          },
        }),
      ),
    onSuccess: onSaved,
  });
  const archive = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/price-books/{id}/archive', {
          params: { path: { id } },
          body: { reason: archiveReason },
        }),
      ),
    onSuccess: onSaved,
  });

  if (book.isPending) return <Skeleton height={400} />;
  if (book.isError) return <Alert tone="danger">{errorMessage(book.error)}</Alert>;
  const data = book.data;
  const draftBook = data.status === 'DRAFT';
  const editable = draftBook && can('pricing.write');
  const flagged = data.prices.length - data.marginSummary.ok;
  const actionError = remove.error ?? surcharge.error ?? publish.error ?? archive.error;

  return (
    <SStack>
      <PageHeader
        title={data.name}
        description={`${data.cityName} · PDV ${data.defaultVatRatePercent.replace(/\.00$/, '')}% · ${
          data.effectiveFrom
            ? `važi od ${formatDateTime(data.effectiveFrom)}${data.effectiveTo ? ` do ${formatDateTime(data.effectiveTo)}` : ''}`
            : 'nije objavljen'
        }`}
        actions={
          <SRow>
            <Badge tone={data.status === 'PUBLISHED' ? 'success' : 'neutral'}>
              {BOOK_STATUS_LABELS[data.status as keyof typeof BOOK_STATUS_LABELS]}
            </Badge>
            {data.isCurrent && <Badge tone="accent">Važeći</Badge>}
          </SRow>
        }
      />
      {actionError && <Alert tone="danger">{errorMessage(actionError)}</Alert>}
      {data.publishOverrideReason && (
        <Alert tone="warning" title="Objavljeno uz obrazloženje">
          {data.publishOverrideReason}
        </Alert>
      )}

      <SGrid $min={160}>
        {(['OK', 'BELOW_MIN', 'LOSS', 'COST_UNKNOWN'] as const).map((s) => {
          const count = {
            OK: data.marginSummary.ok,
            BELOW_MIN: data.marginSummary.belowMin,
            LOSS: data.marginSummary.loss,
            COST_UNKNOWN: data.marginSummary.unknown,
          }[s];
          return (
            <Card key={s} padding="md" muted>
              <SMuted>{MARGIN_LABELS[s]}</SMuted>
              <SRow>
                <SNum>{count}</SNum>
                {count > 0 && s !== 'OK' && <Badge tone={MARGIN_TONES[s]}>pažnja</Badge>}
              </SRow>
            </Card>
          );
        })}
      </SGrid>

      <Card as="section" padding="lg" aria-labelledby="basis">
        <SSectionHeader>
          <div>
            <SSectionTitle id="basis">Osnova troškova</SSectionTitle>
            <p>
              Kuhinja: {data.costBasis.kitchenName ?? '—'} · pretpostavke od{' '}
              {formatDateTime(data.costBasis.assumptionsEffectiveFrom)} · cene namirnica na dan{' '}
              {formatDateTime(data.costBasis.asOf)}. Za obrok se uzima prosek jela sa menija za tu
              grupu ishrane.
            </p>
          </div>
        </SSectionHeader>
        {!data.costBasis.assumptionsEffectiveFrom && (
          <Alert tone="warning">
            Kuhinja nema pretpostavke troškova (rad, energija, dostava, opšti troškovi) — marže se
            ne mogu izračunati. Unesite ih na strani „Troškovi i marže”.
          </Alert>
        )}
        <Table caption="Referentni trošak obroka">
          <thead>
            <tr>
              <th scope="col">Obrok</th>
              <th scope="col">Grupa</th>
              <th scope="col">Porcija</th>
              <th scope="col">Prosečan trošak materijala</th>
              <th scope="col">Recepata</th>
            </tr>
          </thead>
          <tbody>
            {data.costBasis.referenceCosts.map((r) => (
              <tr key={`${r.slotCode}-${r.priceGroup}-${r.tier}`}>
                <th scope="row">{r.slotLabel}</th>
                <td>{PRICE_GROUP_LABELS[r.priceGroup]}</td>
                <td>{TIER_LABELS[r.tier as keyof typeof TIER_LABELS]}</td>
                <td>
                  <SNum>{formatRsd(r.cost)}</SNum>
                </td>
                <td>{r.recipeCount}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {editable && <FillPrices book={data} onSaved={onSaved} />}
      {editable && (
        <PriceEditor
          key={selected?.id ?? 'new'}
          book={data}
          draft={draft}
          setDraft={setDraft}
          onSaved={onSaved}
        />
      )}

      <section aria-labelledby="prices">
        <SSectionHeader>
          <SSectionTitle id="prices">Cene ({data.prices.length})</SSectionTitle>
        </SSectionHeader>
        <Table caption="Cene paketa">
          <thead>
            <tr>
              <th scope="col">Paket</th>
              <th scope="col">Grupa</th>
              <th scope="col">Trajanje</th>
              <th scope="col">Porcija</th>
              <th scope="col">Dostava</th>
              <th scope="col">Dana/ned.</th>
              <th scope="col">Bruto</th>
              <th scope="col">Doprinos</th>
              <th scope="col">Min. cena</th>
              <th scope="col">Marža</th>
              {editable && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {data.prices.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.packageName}</th>
                <td>{PRICE_GROUP_LABELS[p.priceGroup]}</td>
                <td>{p.durationLabel}</td>
                <td>{TIER_LABELS[p.portionTier as keyof typeof TIER_LABELS]}</td>
                <td>{modeShort(p.deliveryMode)}</td>
                <td>{p.daysPerWeek}</td>
                <td>
                  <SNum>{formatRsd(p.grossAmount)}</SNum>
                </td>
                <td>
                  <SNum>
                    {p.margin.contributionPercent ? `${p.margin.contributionPercent}%` : '—'}
                  </SNum>
                </td>
                <td>
                  <SNum>{formatRsd(p.margin.minGross)}</SNum>
                </td>
                <td>
                  <Badge tone={MARGIN_TONES[p.margin.status as TMarginStatus]}>
                    {MARGIN_LABELS[p.margin.status as TMarginStatus]}
                  </Badge>
                </td>
                {editable && (
                  <td>
                    <SRow>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSelected(p);
                          setDraft({
                            packageTemplateId: p.packageTemplateId,
                            durationId: p.durationId,
                            portionTier:
                              CALORIE_TIERS.find((t) => t === p.portionTier) ?? 'KCAL_2000',
                            // Rows from before ADR 026 open as the nearest offered choice.
                            deliveryMode:
                              p.deliveryMode === 'EVERY_TWO_DAYS' ? 'EVERY_TWO_DAYS' : 'DAILY',
                            daysPerWeek: p.daysPerWeek === 7 ? 7 : 5,
                            priceGroup: p.priceGroup,
                            grossAmount: p.grossAmount,
                          });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Uredi
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => remove.mutate(p.id)}
                        loading={remove.isPending && remove.variables === p.id}
                      >
                        Ukloni
                      </Button>
                    </SRow>
                  </td>
                )}
              </tr>
            ))}
            {data.prices.length === 0 && (
              <tr>
                <td colSpan={editable ? 10 : 9}>
                  <SMuted>Još nema cena.</SMuted>
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </section>

      <Card as="section" padding="lg" aria-labelledby="surcharges">
        <SSectionHeader>
          <div>
            <SSectionTitle id="surcharges">Dodatak po zoni dostave</SSectionTitle>
            <p>Bruto iznos po fizičkoj dostavi; prazno = bez dodatka.</p>
          </div>
        </SSectionHeader>
        <Table caption="Dodaci po zoni">
          <thead>
            <tr>
              <th scope="col">Zona</th>
              <th scope="col">Po dostavi</th>
              {editable && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {data.surcharges.map((s) => (
              <tr key={s.deliveryZoneId}>
                <th scope="row">{s.zoneName}</th>
                <td>
                  {editable ? (
                    <Input
                      label={`Dodatak — ${s.zoneName}`}
                      hideLabel
                      endAdornment="RSD"
                      inputMode="decimal"
                      value={surcharges[s.deliveryZoneId] ?? s.amountPerDrop ?? ''}
                      onChange={(e) =>
                        setSurcharges({ ...surcharges, [s.deliveryZoneId]: e.target.value })
                      }
                    />
                  ) : (
                    formatRsd(s.amountPerDrop)
                  )}
                </td>
                {editable && (
                  <td>
                    <Button
                      variant="secondary"
                      onClick={() => surcharge.mutate(s.deliveryZoneId)}
                      loading={surcharge.isPending && surcharge.variables === s.deliveryZoneId}
                    >
                      Sačuvaj
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {draftBook && (can('pricing.publish') || can('pricing.write')) && (
        <Card as="section" padding="lg" aria-labelledby="publish">
          <SSectionHeader>
            <div>
              <SSectionTitle id="publish">Objava</SSectionTitle>
              <p>
                Objavljen cenovnik se ne menja i zatvara prethodni u trenutku početka. Važi samo za
                nove porudžbine.
              </p>
            </div>
          </SSectionHeader>
          <SStack $gap={4}>
            {flagged > 0 && (
              <Alert tone="warning" title={`${flagged} cena nije u redu`}>
                {can('pricing.override_margin')
                  ? 'Objava je moguća samo uz obrazloženje (beleži se u revizionom tragu).'
                  : 'Ispravite cene ili zatražite objavu od osobe sa dozvolom za odstupanje od marže.'}
              </Alert>
            )}
            {can('pricing.publish') && (
              <>
                <SGrid $min={240}>
                  <Input
                    label="Važi od"
                    type="datetime-local"
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                  />
                </SGrid>
                {flagged > 0 && can('pricing.override_margin') && (
                  <Textarea
                    label="Obrazloženje objave ispod minimalne marže"
                    maxLength={500}
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                  />
                )}
                <SRow>
                  <Button
                    onClick={() => publish.mutate()}
                    loading={publish.isPending}
                    disabled={data.prices.length === 0}
                  >
                    Objavi cenovnik
                  </Button>
                </SRow>
              </>
            )}
            {can('pricing.write') && (
              <SRow>
                <Input
                  label="Razlog odbacivanja nacrta"
                  value={archiveReason}
                  onChange={(e) => setArchiveReason(e.target.value)}
                />
                <Button
                  variant="danger"
                  onClick={() => archive.mutate()}
                  loading={archive.isPending}
                  disabled={archiveReason.trim().length < 3}
                >
                  Odbaci nacrt
                </Button>
              </SRow>
            )}
          </SStack>
        </Card>
      )}
    </SStack>
  );
};
