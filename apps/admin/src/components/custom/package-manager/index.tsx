'use client';

import { type TDuration, type TPackage, type TProgram, unwrap } from '@fitpack/api-client';
import { PRICE_GROUP_LABELS, PRICE_GROUPS, type TPriceGroup } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  QuantityStepper,
  Select,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { PACKAGE_STATUS_LABELS, PACKAGE_STATUS_TONES, PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

const ErrorAlert = ({ error }: { error: unknown }) => (
  <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
);

const PackageForm = ({ initial, onDone }: { initial: TPackage | null; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const slots = useQuery({
    queryKey: PLAN_KEYS.mealSlots,
    queryFn: () => unwrap(api.GET('/v1/public/meal-slots')),
  });
  const [form, setForm] = useState({
    code: initial?.code ?? '',
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    status: (initial?.status ?? 'DRAFT') as string,
    kind: (initial?.kind ?? 'FULL_DAY') as string,
    displayRank: String(initial?.displayRank ?? 100),
  });
  const [quantities, setQuantities] = useState<Record<string, number>>(
    Object.fromEntries(initial?.slots.map((s) => [s.mealSlotId, s.quantity]) ?? []),
  );
  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...form,
        status: form.status as TPackage['status'],
        kind: form.kind as TPackage['kind'],
        displayRank: Number(form.displayRank) || 0,
        slots: Object.entries(quantities)
          .filter(([, q]) => q > 0)
          .map(([mealSlotId, quantity]) => ({ mealSlotId, quantity })),
      };
      return unwrap(
        initial
          ? api.PUT('/v1/admin/packages/{id}', { params: { path: { id: initial.id } }, body })
          : api.POST('/v1/admin/packages', { body }),
      );
    },
    onSuccess: (rows) => {
      queryClient.setQueryData(PLAN_KEYS.packages, rows);
      onDone();
    },
  });
  return (
    <Card as="section" padding="lg" aria-label="Paket">
      <SStack $gap={4}>
        {save.isError && <ErrorAlert error={save.error} />}
        <SGrid $min={200}>
          <Input
            label="Šifra"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            hint="Velika slova, npr. PART_BL"
          />
          <Input
            label="Naziv"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={Object.entries(PACKAGE_STATUS_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Select
            label="Vrsta"
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
            options={[
              { value: 'FULL_DAY', label: 'Celodnevni' },
              { value: 'PARTIAL', label: 'Parcijalni (dva obroka i užina)' },
            ]}
          />
          <Input
            label="Redosled prikaza"
            inputMode="numeric"
            value={form.displayRank}
            onChange={(e) => setForm({ ...form, displayRank: e.target.value.replace(/\D/g, '') })}
          />
        </SGrid>
        <Textarea
          label="Opis"
          maxLength={500}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <SGrid $min={200}>
          {(slots.data ?? []).map((s) => (
            <QuantityStepper
              key={s.id}
              label={s.label}
              value={quantities[s.id] ?? 0}
              min={0}
              max={3}
              unit="dnevno"
              onChange={(q) => setQuantities({ ...quantities, [s.id]: q })}
            />
          ))}
        </SGrid>
        <SRow>
          <Button onClick={() => save.mutate()} loading={save.isPending}>
            Sačuvaj paket
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Otkaži
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

const DurationForm = ({ initial, onDone }: { initial: TDuration | null; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    code: initial?.code ?? '',
    label: initial?.label ?? '',
    consumptionDays: String(initial?.consumptionDays ?? ''),
    weekly: initial ? initial.weeks !== null : true,
    weeks: String(initial?.weeks ?? 1),
    sortOrder: String(initial?.sortOrder ?? 100),
    isTrial: initial?.isTrial ?? false,
    isActive: initial?.isActive ?? true,
  });
  const save = useMutation({
    mutationFn: () => {
      const weeks = form.weekly ? Number(form.weeks) || 1 : null;
      const body = {
        code: form.code,
        label: form.label,
        isTrial: form.isTrial,
        isActive: form.isActive,
        weeks,
        // A weekly plan's calendar days are set by the server (weeks × 7), ADR 029.
        consumptionDays: weeks ? weeks * 7 : Number(form.consumptionDays),
        sortOrder: Number(form.sortOrder) || 0,
      };
      return unwrap(
        initial
          ? api.PUT('/v1/admin/durations/{id}', { params: { path: { id: initial.id } }, body })
          : api.POST('/v1/admin/durations', { body }),
      );
    },
    onSuccess: (rows) => {
      queryClient.setQueryData(PLAN_KEYS.durations, rows);
      onDone();
    },
  });
  return (
    <Card as="section" padding="md" muted aria-label="Trajanje">
      <SStack $gap={3}>
        {save.isError && <ErrorAlert error={save.error} />}
        <SGrid $min={160}>
          <Input
            label="Šifra"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <Input
            label="Naziv"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          />
          <Select
            label="Vrsta"
            value={form.weekly ? 'weeks' : 'days'}
            onChange={(e) => setForm({ ...form, weekly: e.target.value === 'weeks' })}
            options={[
              { value: 'weeks', label: 'U nedeljama (5 ili 7 dana nedeljno)' },
              { value: 'days', label: 'Fiksan broj dana (npr. test dan)' },
            ]}
          />
          {form.weekly ? (
            <Input
              label="Nedelja"
              inputMode="numeric"
              value={form.weeks}
              hint={`${Number(form.weeks) * 5 || 0} dana sa obrocima radnim danima, ${Number(form.weeks) * 7 || 0} svaki dan`}
              onChange={(e) => setForm({ ...form, weeks: e.target.value.replace(/\D/g, '') })}
            />
          ) : (
            <Input
              label="Dana sa obrocima"
              inputMode="numeric"
              value={form.consumptionDays}
              onChange={(e) =>
                setForm({ ...form, consumptionDays: e.target.value.replace(/\D/g, '') })
              }
            />
          )}
          <Input
            label="Redosled"
            inputMode="numeric"
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: e.target.value.replace(/\D/g, '') })}
          />
        </SGrid>
        <SRow>
          <Checkbox
            label="Test dan"
            checked={form.isTrial}
            onChange={(e) => setForm({ ...form, isTrial: e.target.checked })}
          />
          <Checkbox
            label="Aktivno"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
          <Button onClick={() => save.mutate()} loading={save.isPending}>
            Sačuvaj
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Otkaži
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

const ProgramForm = ({ initial, onDone }: { initial: TProgram | null; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    code: initial?.code ?? '',
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    protein: String(initial?.proteinPercent ?? 25),
    carbs: String(initial?.carbsPercent ?? 45),
    fat: String(initial?.fatPercent ?? 30),
    isStrict: initial?.isStrict ?? false,
    priceGroup: initial?.priceGroup ?? ('STANDARD' as TPriceGroup),
    isActive: initial?.isActive ?? true,
  });
  const macros = {
    proteinPercent: Number(form.protein) || 0,
    carbsPercent: Number(form.carbs) || 0,
    fatPercent: Number(form.fat) || 0,
  };
  const total = macros.proteinPercent + macros.carbsPercent + macros.fatPercent;
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        initial
          ? api.PATCH('/v1/admin/programs/{id}', {
              params: { path: { id: initial.id } },
              body: {
                name: form.name,
                description: form.description,
                isActive: form.isActive,
                isStrict: form.isStrict,
                priceGroup: form.priceGroup,
                ...macros,
              },
            })
          : api.POST('/v1/admin/programs', {
              body: {
                code: form.code,
                name: form.name,
                description: form.description,
                isStrict: form.isStrict,
                priceGroup: form.priceGroup,
                ...macros,
              },
            }),
      ),
    onSuccess: (rows) => {
      queryClient.setQueryData(PLAN_KEYS.programs, rows);
      onDone();
    },
  });
  return (
    <Card as="section" padding="md" muted aria-label="Program">
      <SStack $gap={3}>
        {save.isError && <ErrorAlert error={save.error} />}
        <SGrid $min={200}>
          <Input
            label="Šifra"
            value={form.code}
            disabled={!!initial}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <Input
            label="Naziv"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          {(
            [
              ['protein', 'Proteini'],
              ['carbs', 'Ugljeni hidrati'],
              ['fat', 'Masti'],
            ] as const
          ).map(([key, label]) => (
            <Input
              key={key}
              label={label}
              endAdornment="%"
              inputMode="numeric"
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value.replace(/\D/g, '') })}
            />
          ))}
        </SGrid>
        <SMuted>
          Udeo u dnevnim kalorijama, ukupno {total}%{total !== 100 && ' (mora biti 100%)'}.
        </SMuted>
        <Textarea
          label="Opis (stil ishrane, bez zdravstvenih tvrdnji)"
          maxLength={500}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <Select
          label="Grupa cena"
          value={form.priceGroup}
          onChange={(e) => setForm({ ...form, priceGroup: e.target.value as TPriceGroup })}
          options={PRICE_GROUPS.map((g) => ({ value: g, label: PRICE_GROUP_LABELS[g] }))}
        />
        <SRow>
          <Checkbox
            label="Strogo: podrazumevani obrok nikad van programa"
            checked={form.isStrict}
            onChange={(e) => setForm({ ...form, isStrict: e.target.checked })}
          />
          {initial && (
            <Checkbox
              label="Aktivan"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
          )}
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={total !== 100}>
            Sačuvaj
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Otkaži
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

/** Package templates, durations and diet programs — business data, no code changes (§8.1). */
export const PackageManager = () => {
  const can = useCan();
  const canPrice = can('pricing.write');
  const canMenu = can('menus.write');
  const packages = useQuery({
    queryKey: PLAN_KEYS.packages,
    queryFn: () => unwrap(api.GET('/v1/admin/packages')),
  });
  const durations = useQuery({
    queryKey: PLAN_KEYS.durations,
    queryFn: () => unwrap(api.GET('/v1/admin/durations')),
  });
  const programs = useQuery({
    queryKey: PLAN_KEYS.programs,
    queryFn: () => unwrap(api.GET('/v1/admin/programs')),
  });
  const [editPackage, setEditPackage] = useState<TPackage | 'new' | null>(null);
  const [editDuration, setEditDuration] = useState<TDuration | 'new' | null>(null);
  const [editProgram, setEditProgram] = useState<TProgram | 'new' | null>(null);

  return (
    <SStack>
      <section aria-labelledby="packages">
        <SSectionHeader>
          <div>
            <SSectionTitle id="packages">Paketi</SSectionTitle>
            <p>Sastav obroka po danu. Cene se zadaju u cenovniku.</p>
          </div>
          {canPrice && !editPackage && (
            <Button onClick={() => setEditPackage('new')}>Novi paket</Button>
          )}
        </SSectionHeader>
        <SStack $gap={4}>
          {editPackage && (
            <PackageForm
              initial={editPackage === 'new' ? null : editPackage}
              onDone={() => setEditPackage(null)}
            />
          )}
          {packages.isError && <Alert tone="danger">{errorMessage(packages.error)}</Alert>}
          <Table caption="Paketi">
            <thead>
              <tr>
                <th scope="col">Paket</th>
                <th scope="col">Obroci dnevno</th>
                <th scope="col">Status</th>
                <th scope="col">Radnje</th>
              </tr>
            </thead>
            <tbody>
              {(packages.data ?? []).map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {p.name} <SMuted>{p.code}</SMuted>
                  </th>
                  <td>
                    {p.slots
                      .map((s) => `${s.label}${s.quantity > 1 ? ` ×${s.quantity}` : ''}`)
                      .join(', ')}
                  </td>
                  <td>
                    <Badge
                      tone={PACKAGE_STATUS_TONES[p.status as keyof typeof PACKAGE_STATUS_TONES]}
                    >
                      {PACKAGE_STATUS_LABELS[p.status as keyof typeof PACKAGE_STATUS_LABELS]}
                    </Badge>
                  </td>
                  <td>
                    {canPrice && (
                      <Button variant="secondary" onClick={() => setEditPackage(p)}>
                        Izmeni
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </SStack>
      </section>

      <section aria-labelledby="durations">
        <SSectionHeader>
          <div>
            <SSectionTitle id="durations">Trajanja</SSectionTitle>
            <p>
              Paketi u nedeljama (7 i 21 dan) imaju 5 ili 7 dana sa obrocima nedeljno, prema izboru
              kupca; test dan ima fiksan broj dana.
            </p>
          </div>
          {canPrice && !editDuration && (
            <Button onClick={() => setEditDuration('new')}>Novo trajanje</Button>
          )}
        </SSectionHeader>
        <SStack $gap={4}>
          {editDuration && (
            <DurationForm
              initial={editDuration === 'new' ? null : editDuration}
              onDone={() => setEditDuration(null)}
            />
          )}
          <Table caption="Trajanja">
            <thead>
              <tr>
                <th scope="col">Trajanje</th>
                <th scope="col">Dani sa obrocima</th>
                <th scope="col">Status</th>
                <th scope="col">Radnje</th>
              </tr>
            </thead>
            <tbody>
              {(durations.data ?? []).map((d) => (
                <tr key={d.id}>
                  <th scope="row">
                    {d.label} <SMuted>{d.code}</SMuted>
                  </th>
                  <td>
                    {d.weeks
                      ? `${d.weeks * 5} radnim danima · ${d.weeks * 7} svaki dan`
                      : `${d.consumptionDays}`}{' '}
                    {d.isTrial && <Badge tone="info">proba</Badge>}
                  </td>
                  <td>
                    <Badge tone={d.isActive ? 'success' : 'neutral'}>
                      {d.isActive ? 'Aktivno' : 'Neaktivno'}
                    </Badge>
                  </td>
                  <td>
                    {canPrice && (
                      <Button variant="secondary" onClick={() => setEditDuration(d)}>
                        Izmeni
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </SStack>
      </section>

      <section aria-labelledby="programs">
        <SSectionHeader>
          <div>
            <SSectionTitle id="programs">Programi ishrane</SSectionTitle>
            <p>
              Stil ishrane: obroci označeni programom biraju se kao podrazumevani; kupci i dalje
              vide ceo meni. Nije medicinski program.
            </p>
          </div>
          {canMenu && !editProgram && (
            <Button onClick={() => setEditProgram('new')}>Novi program</Button>
          )}
        </SSectionHeader>
        <SStack $gap={4}>
          {editProgram && (
            <ProgramForm
              initial={editProgram === 'new' ? null : editProgram}
              onDone={() => setEditProgram(null)}
            />
          )}
          <Table caption="Programi">
            <thead>
              <tr>
                <th scope="col">Program</th>
                <th scope="col">Opis</th>
                <th scope="col">Proteini / UH / masti</th>
                <th scope="col">Status</th>
                <th scope="col">Radnje</th>
              </tr>
            </thead>
            <tbody>
              {(programs.data ?? []).map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {p.name} <SMuted>{p.code}</SMuted>
                  </th>
                  <td>{p.description}</td>
                  <td>
                    {p.proteinPercent} / {p.carbsPercent} / {p.fatPercent}%{' '}
                    {p.isStrict && <Badge tone="info">strogo</Badge>}
                  </td>
                  <td>
                    <Badge tone={p.isActive ? 'success' : 'neutral'}>
                      {p.isActive ? 'Aktivan' : 'Neaktivan'}
                    </Badge>
                  </td>
                  <td>
                    {canMenu && (
                      <Button variant="secondary" onClick={() => setEditProgram(p)}>
                        Izmeni
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </SStack>
      </section>
    </SStack>
  );
};
