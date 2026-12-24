'use client';

import type { TPortionTier } from '@fitpack/contracts';
import { type TRecipeVersion, unwrap } from '@fitpack/api-client';
import { Alert, Button, IconButton, Input, Modal, Select, Textarea } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorLines,
  errorMessage,
  fieldError,
  plainDecimal,
  TIER_LABELS,
  toDecimal,
} from '@/lib/catalog';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { type TPortionInput, type TStepInput, useDraftSave } from './data';

const int = (v: string) => (v.trim() ? Number(v) : null);
const text = (v: string) => v.trim() || null;
const plain = plainDecimal;

const REMOVE_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

const SaveError = ({ error }: { error: unknown }) =>
  error ? (
    <Alert tone="danger" title={errorMessage(error)}>
      {errorLines(error).join(' ')}
    </Alert>
  ) : null;

// ── Steps ─────────────────────────────────────────────────────────────────────

const EMPTY_STEP = { instruction: '', durationMinutes: '', temperatureC: '', qualityCheck: '' };

/** Add or edit one preparation step; "Dodaj i sledeći" keeps the dialog open for the next. */
export const StepModal = ({
  version,
  index,
  open,
  onClose,
}: {
  version: TRecipeVersion;
  index: number | null;
  open: boolean;
  onClose: () => void;
}) => {
  const save = useDraftSave(version);
  const [form, setForm] = useState(EMPTY_STEP);
  const existing = index === null ? null : version.steps[index];
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      existing
        ? {
            instruction: existing.instruction,
            durationMinutes: plain(existing.durationMinutes),
            temperatureC: plain(existing.temperatureC),
            qualityCheck: existing.qualityCheck ?? '',
          }
        : EMPTY_STEP,
    );
    save.reset();
  }, [open, existing]); // eslint-disable-line react-hooks/exhaustive-deps

  const toStep = (): TStepInput => ({
    instruction: form.instruction.trim(),
    durationMinutes: int(form.durationMinutes),
    temperatureC: int(form.temperatureC),
    qualityCheck: text(form.qualityCheck),
  });
  const submit = (another: boolean) =>
    save.mutate(
      (draft) => ({
        ...draft,
        steps:
          index === null
            ? [...draft.steps, toStep()]
            : draft.steps.map((s, i) => (i === index ? toStep() : s)),
      }),
      {
        onSuccess: () => {
          if (another) setForm(EMPTY_STEP);
          else onClose();
        },
      },
    );
  const number = index === null ? version.steps.length + 1 : index + 1;
  const ready = form.instruction.trim().length > 0;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Korak ${number}`}
      description="Kratko i jasno, kako bi ga kuvar pratio bez pitanja."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          {!existing && (
            <Button
              variant="outline"
              onClick={() => submit(true)}
              loading={save.isPending}
              disabled={!ready}
            >
              Dodaj i sledeći
            </Button>
          )}
          <Button onClick={() => submit(false)} loading={save.isPending} disabled={!ready}>
            {existing ? 'Sačuvaj' : 'Dodaj korak'}
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        <SaveError error={save.error} />
        <Textarea
          label="Šta se radi"
          maxLength={2000}
          value={form.instruction}
          onChange={(e) => setForm((f) => ({ ...f, instruction: e.target.value }))}
          placeholder="npr. Krompir oljuštiti, iseći na kocke i kuvati u slanoj vodi 20 minuta."
          data-autofocus
        />
        <SGrid $min={150}>
          <Input
            label="Trajanje (opciono)"
            endAdornment="min"
            inputMode="numeric"
            value={form.durationMinutes}
            onChange={(e) => setForm((f) => ({ ...f, durationMinutes: e.target.value }))}
          />
          <Input
            label="Temperatura (opciono)"
            endAdornment="°C"
            inputMode="numeric"
            value={form.temperatureC}
            onChange={(e) => setForm((f) => ({ ...f, temperatureC: e.target.value }))}
          />
        </SGrid>
        <Input
          label="Kontrolna tačka (opciono)"
          value={form.qualityCheck}
          onChange={(e) => setForm((f) => ({ ...f, qualityCheck: e.target.value }))}
          placeholder="npr. jezgro ≥ 75 °C, ohladiti ispod 5 °C za 90 min"
          hint="Bezbednosna provera koju kuvar beleži uz ovaj korak."
        />
      </SStack>
    </Modal>
  );
};

// ── Batch and storage ─────────────────────────────────────────────────────────

/** Batch size, cooking yield, times and storage — the "how much and how long" of a recipe. */
export const BatchModal = ({
  version,
  open,
  onClose,
}: {
  version: TRecipeVersion;
  open: boolean;
  onClose: () => void;
}) => {
  const save = useDraftSave(version);
  const initial = () => ({
    plannedServingCount: String(version.plannedServingCount),
    yieldFactor: plain(version.yieldFactor).replace('.', ','),
    prepMinutes: plain(version.prepMinutes),
    validatedShelfLifeHours: plain(version.validatedShelfLifeHours),
    equipment: version.equipment ?? '',
    storageInstructions: version.storageInstructions ?? '',
    reheatingInstructions: version.reheatingInstructions ?? '',
    productionNotes: version.productionNotes ?? '',
  });
  const [form, setForm] = useState(initial);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initial());
    save.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof ReturnType<typeof initial>) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = () =>
    save.mutate(
      (draft) => ({
        ...draft,
        plannedServingCount: Number(form.plannedServingCount) || 1,
        yieldFactor: toDecimal(form.yieldFactor) ?? '1',
        prepMinutes: int(form.prepMinutes),
        validatedShelfLifeHours: int(form.validatedShelfLifeHours),
        equipment: text(form.equipment),
        storageInstructions: text(form.storageInstructions),
        reheatingInstructions: text(form.reheatingInstructions),
        productionNotes: text(form.productionNotes),
      }),
      { onSuccess: onClose },
    );
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Tura, priprema i čuvanje"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        <SaveError error={save.error} />
        <SGrid $min={180}>
          <Input
            label="Broj standardnih porcija"
            inputMode="numeric"
            value={form.plannedServingCount}
            onChange={set('plannedServingCount')}
            error={fieldError(save.error, 'plannedServingCount')}
            hint="Koliko porcija daje jedna tura sa ovim količinama."
            data-autofocus
          />
          <Input
            label="Faktor prinosa"
            inputMode="decimal"
            value={form.yieldFactor}
            onChange={set('yieldFactor')}
            error={fieldError(save.error, 'yieldFactor')}
            hint="Kuvano ÷ sirovo (npr. 0,85). Za voće bez obrade: 1."
          />
          <Input
            label="Priprema"
            endAdornment="min"
            inputMode="numeric"
            value={form.prepMinutes}
            onChange={set('prepMinutes')}
          />
          <Input
            label="Validiran rok"
            endAdornment="h"
            inputMode="numeric"
            value={form.validatedShelfLifeHours}
            onChange={set('validatedShelfLifeHours')}
            hint="Samo nakon validacije procesa."
          />
        </SGrid>
        <Input label="Oprema" value={form.equipment} onChange={set('equipment')} />
        <SGrid $min={260}>
          <Textarea
            label="Čuvanje"
            maxLength={1000}
            value={form.storageInstructions}
            onChange={set('storageInstructions')}
          />
          <Textarea
            label="Podgrevanje"
            maxLength={1000}
            value={form.reheatingInstructions}
            onChange={set('reheatingInstructions')}
          />
        </SGrid>
        <Textarea
          label="Napomene za proizvodnju"
          maxLength={2000}
          value={form.productionNotes}
          onChange={set('productionNotes')}
        />
      </SStack>
    </Modal>
  );
};

// ── Portions ──────────────────────────────────────────────────────────────────

/** One portion size: multiple of a standard serving, finished weight and its packaging. */
export const PortionModal = ({
  version,
  tier,
  open,
  onClose,
}: {
  version: TRecipeVersion;
  tier: TPortionTier;
  open: boolean;
  onClose: () => void;
}) => {
  const save = useDraftSave(version);
  const packaging = useQuery({
    queryKey: CATALOG_KEYS.packaging,
    queryFn: () => unwrap(api.GET('/v1/admin/packaging')),
    enabled: open,
  });
  const existing = version.portions.find((p) => p.tier === tier) ?? null;
  const initial = () => ({
    multiplier: existing ? plain(existing.multiplier).replace('.', ',') : '1,4',
    finishedWeightGrams: plain(existing?.finishedWeightGrams),
    packaging: existing?.packaging.map((k) => ({
      packagingSkuId: k.packagingSkuId,
      quantity: plain(k.quantity),
    })) ?? [{ packagingSkuId: '', quantity: '1' }],
  });
  const [form, setForm] = useState(initial);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initial());
    save.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = (packaging.data ?? [])
    .filter((p) => p.isActive && p.foodContactApproved)
    .map((p) => ({ value: p.id, label: p.name }));
  const toPortion = (): TPortionInput => ({
    tier,
    multiplier: tier === 'STANDARD' ? '1' : (toDecimal(form.multiplier) ?? '1'),
    finishedWeightGrams: toDecimal(form.finishedWeightGrams),
    packaging: form.packaging
      .filter((k) => k.packagingSkuId)
      .map((k) => ({ packagingSkuId: k.packagingSkuId, quantity: toDecimal(k.quantity) ?? '1' })),
  });
  const submit = () =>
    save.mutate(
      (draft) => ({
        ...draft,
        portions: existing
          ? draft.portions.map((p) => (p.tier === tier ? toPortion() : p))
          : [...draft.portions, toPortion()],
      }),
      { onSuccess: onClose },
    );
  const setPack = (i: number, patch: Partial<(typeof form.packaging)[number]>) =>
    setForm((f) => ({
      ...f,
      packaging: f.packaging.map((k, j) => (j === i ? { ...k, ...patch } : k)),
    }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tier.startsWith('KCAL') ? `Porcija ${TIER_LABELS[tier]}` : TIER_LABELS[tier]}
      description="Svaka porcija mora imati ambalažu odobrenu za kontakt sa hranom."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            {existing ? 'Sačuvaj' : 'Dodaj porciju'}
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        <SaveError error={save.error} />
        <SGrid $min={160}>
          <Input
            label="Množilac"
            inputMode="decimal"
            value={tier === 'STANDARD' ? '1' : form.multiplier}
            onChange={(e) => setForm((f) => ({ ...f, multiplier: e.target.value }))}
            disabled={tier === 'STANDARD'}
            hint={tier === 'STANDARD' ? 'Standardna porcija je uvek 1.' : 'npr. 1,4 = 40 % više'}
          />
          <Input
            label="Gotova težina (opciono)"
            endAdornment="g"
            inputMode="decimal"
            value={form.finishedWeightGrams}
            onChange={(e) => setForm((f) => ({ ...f, finishedWeightGrams: e.target.value }))}
          />
        </SGrid>
        <SMuted>Ambalaža</SMuted>
        {form.packaging.map((pack, i) => (
          <SRow key={i}>
            <Select
              label="Ambalaža"
              placeholder="Izaberite ambalažu"
              options={options}
              value={pack.packagingSkuId}
              onChange={(e) => setPack(i, { packagingSkuId: e.target.value })}
            />
            <Input
              label="Kom"
              inputMode="decimal"
              value={pack.quantity}
              onChange={(e) => setPack(i, { quantity: e.target.value })}
            />
            <IconButton
              label="Ukloni ambalažu"
              variant="ghost"
              icon={REMOVE_ICON}
              onClick={() =>
                setForm((f) => ({ ...f, packaging: f.packaging.filter((_, j) => j !== i) }))
              }
            />
          </SRow>
        ))}
        <SRow>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              setForm((f) => ({
                ...f,
                packaging: [...f.packaging, { packagingSkuId: '', quantity: '1' }],
              }))
            }
          >
            Dodaj ambalažu
          </Button>
        </SRow>
      </SStack>
    </Modal>
  );
};
