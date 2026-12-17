'use client';

import {
  type TCookieDefinitionAdmin,
  type TSaveCookieDefinition,
  unwrap,
} from '@fitpack/api-client';
import { COOKIE_TECHNOLOGY_LABELS, formatCookieDuration } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Input,
  Modal,
  Select,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import {
  APPLICATION_LABELS,
  CATEGORIES_KEY,
  DEFINITIONS_KEY,
  DRAFT_KEY,
  DURATION_LABELS,
  PARTY_LABELS,
  PUBLISH_STATE,
  UNPUBLISHED_NOTE,
} from './data';

const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');
type TEditing = TCookieDefinitionAdmin | 'new' | null;

const emptyForm = (categoryId = '') => ({
  categoryId,
  name: '',
  label: '',
  provider: 'FitPack',
  party: 'FIRST_PARTY',
  technology: 'HTTP_COOKIE',
  purpose: '',
  integrationKey: '',
  privacyPolicyUrl: '',
  domain: '',
  path: '/',
  durationUnit: 'MONTHS',
  durationValue: '12',
  applications: ['WEBSITE'] as string[],
});
type TForm = ReturnType<typeof emptyForm>;

const fromDefinition = (d: TCookieDefinitionAdmin): TForm => ({
  categoryId: d.categoryId,
  name: d.name,
  label: d.label,
  provider: d.provider,
  party: d.party,
  technology: d.technology,
  purpose: d.purpose,
  integrationKey: d.integrationKey ?? '',
  privacyPolicyUrl: d.privacyPolicyUrl ?? '',
  domain: d.domain ?? '',
  path: d.path ?? '',
  durationUnit: d.durationUnit,
  durationValue: d.durationValue ? String(d.durationValue) : '',
  applications: [...d.applications],
});

const timed = (unit: string) => unit !== 'SESSION' && unit !== 'PERSISTENT';

const toBody = (f: TForm): TSaveCookieDefinition => ({
  categoryId: f.categoryId,
  name: f.name.trim(),
  label: f.label.trim(),
  provider: f.provider.trim(),
  party: f.party as TSaveCookieDefinition['party'],
  technology: f.technology as TSaveCookieDefinition['technology'],
  purpose: f.purpose.trim(),
  integrationKey: f.integrationKey || null,
  privacyPolicyUrl: f.privacyPolicyUrl.trim() || null,
  domain: f.domain.trim() || null,
  path: f.path.trim() || null,
  durationUnit: f.durationUnit as TSaveCookieDefinition['durationUnit'],
  durationValue: timed(f.durationUnit) ? Number(f.durationValue) || null : null,
  applications: f.applications as TSaveCookieDefinition['applications'],
});

const DefinitionEditor = ({ editing, onClose }: { editing: TEditing; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const categories = useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/categories')),
  });
  const draft = useQuery({
    queryKey: DRAFT_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/draft')),
  });
  const [form, setForm] = useState<TForm>(emptyForm);
  const [prev, setPrev] = useState<TEditing>(null);
  if (editing !== prev) {
    setPrev(editing);
    if (editing) {
      const necessary = categories.data?.find((c) => c.required)?.id ?? '';
      setForm(editing === 'new' ? emptyForm(necessary) : fromDefinition(editing));
    }
  }
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        editing && editing !== 'new'
          ? api.PUT('/v1/admin/privacy/cookies/definitions/{id}', {
              params: { path: { id: editing.id } },
              body: toBody(form),
            })
          : api.POST('/v1/admin/privacy/cookies/definitions', { body: toBody(form) }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DEFINITIONS_KEY });
      void queryClient.invalidateQueries({ queryKey: DRAFT_KEY });
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      save.reset();
      onClose();
    },
  });
  const set = <K extends keyof TForm>(k: K, v: TForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const known = draft.data?.knownIntegrationKeys ?? [];
  const ready =
    !!form.categoryId &&
    form.name.trim() &&
    form.label.trim().length >= 2 &&
    form.provider.trim().length >= 2 &&
    form.purpose.trim().length >= 10 &&
    form.applications.length > 0 &&
    (!timed(form.durationUnit) || Number(form.durationValue) > 0);

  return (
    <Modal
      open={editing !== null}
      onClose={onClose}
      size="lg"
      title={editing === 'new' ? 'Novi unos u registru' : 'Izmena unosa'}
      description={`Registar je popis za posetioce, ne pokreće nijedan kod. ${UNPUBLISHED_NOTE}`}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!ready}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {save.error && <Alert tone="danger">{errorText(save.error)}</Alert>}
        <SGrid $min={220}>
          <Select
            label="Kategorija"
            value={form.categoryId}
            onChange={(e) => set('categoryId', e.target.value)}
            options={(categories.data ?? [])
              .filter((c) => c.status === 'ACTIVE')
              .map((c) => ({ value: c.id, label: c.label }))}
          />
          <Input
            label="Naziv ili šablon"
            hint="npr. fp_at ili _ga_* (* za više naziva)"
            value={form.name}
            maxLength={120}
            onChange={(e) => set('name', e.target.value)}
          />
          <Input
            label="Kratak opis"
            value={form.label}
            maxLength={120}
            onChange={(e) => set('label', e.target.value)}
          />
        </SGrid>
        <SGrid $min={220}>
          <Input
            label="Dobavljač"
            value={form.provider}
            maxLength={120}
            onChange={(e) => set('provider', e.target.value)}
          />
          <Select
            label="Ko postavlja"
            value={form.party}
            onChange={(e) => set('party', e.target.value)}
            options={Object.entries(PARTY_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Select
            label="Tehnologija"
            value={form.technology}
            onChange={(e) => set('technology', e.target.value)}
            options={Object.entries(COOKIE_TECHNOLOGY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </SGrid>
        <Textarea
          label="Svrha (prikazuje se posetiocima)"
          rows={3}
          maxLength={1000}
          value={form.purpose}
          onChange={(e) => set('purpose', e.target.value)}
        />
        <SGrid $min={180}>
          <Select
            label="Trajanje"
            value={form.durationUnit}
            onChange={(e) => set('durationUnit', e.target.value)}
            options={Object.entries(DURATION_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Input
            label="Koliko"
            type="number"
            min={1}
            value={timed(form.durationUnit) ? form.durationValue : ''}
            disabled={!timed(form.durationUnit)}
            onChange={(e) => set('durationValue', e.target.value)}
          />
          <Input
            label="Domen (opciono)"
            value={form.domain}
            onChange={(e) => set('domain', e.target.value)}
          />
          <Input
            label="Putanja (opciono)"
            value={form.path}
            onChange={(e) => set('path', e.target.value)}
          />
        </SGrid>
        <Input
          label="Politika privatnosti dobavljača (opciono, https://)"
          value={form.privacyPolicyUrl}
          onChange={(e) => set('privacyPolicyUrl', e.target.value)}
        />
        <Select
          label="Integracija u kodu"
          value={form.integrationKey}
          disabled={known.length === 0}
          hint={
            known.length === 0
              ? 'U kodu trenutno nema dodatnih integracija; unos je samo popis.'
              : 'Kod je učitava tek kada posetilac dozvoli ovu kategoriju.'
          }
          onChange={(e) => set('integrationKey', e.target.value)}
          options={[{ value: '', label: 'Nijedna' }, ...known.map((k) => ({ value: k, label: k }))]}
        />
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>
            <SMuted>Gde se koristi</SMuted>
          </legend>
          <SRow>
            {Object.entries(APPLICATION_LABELS).map(([app, label]) => (
              <Checkbox
                key={app}
                label={label}
                checked={form.applications.includes(app)}
                onChange={(e) =>
                  set(
                    'applications',
                    e.target.checked
                      ? [...form.applications, app]
                      : form.applications.filter((a) => a !== app),
                  )
                }
              />
            ))}
          </SRow>
        </fieldset>
      </SStack>
    </Modal>
  );
};

/** Admin › Pravno i privatnost › Registar kolačića (ADR 037). */
export const CookieRegistry = () => {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [application, setApplication] = useState('');
  const [state, setState] = useState<'active' | 'archived' | 'all'>('active');
  const search = useDebouncedValue(q.trim(), 300);
  const categories = useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/categories')),
  });
  const list = useQuery({
    queryKey: [...DEFINITIONS_KEY, search, categoryId, application, state],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/privacy/cookies/definitions', {
          params: {
            query: {
              ...(search ? { q: search } : {}),
              ...(categoryId ? { categoryId } : {}),
              ...(application ? { application: application as 'WEBSITE' } : {}),
              state,
            },
          },
        }),
      ),
  });
  const [editing, setEditing] = useState<TEditing>(null);
  const [archiving, setArchiving] = useState<TCookieDefinitionAdmin | null>(null);
  const archive = useMutation({
    mutationFn: (d: TCookieDefinitionAdmin) =>
      unwrap(
        d.archivedAt
          ? api.POST('/v1/admin/privacy/cookies/definitions/{id}/restore', {
              params: { path: { id: d.id } },
            })
          : api.POST('/v1/admin/privacy/cookies/definitions/{id}/archive', {
              params: { path: { id: d.id } },
            }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DEFINITIONS_KEY });
      void queryClient.invalidateQueries({ queryKey: DRAFT_KEY });
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      setArchiving(null);
    },
  });
  const categoryLabel = (id: string) => categories.data?.find((c) => c.id === id)?.label ?? '—';

  return (
    <SStack $gap={4}>
      <PageHeader
        title="Registar kolačića"
        description="Ručno proveren popis kolačića, lokalne memorije i SDK-ova, sa svrhom, dobavljačem i trajanjem. Ne čuvaju se vrednosti kolačića niti podaci posetilaca."
        actions={<Button onClick={() => setEditing('new')}>Novi unos</Button>}
      />
      <Alert tone="info">{UNPUBLISHED_NOTE}</Alert>
      <SRow>
        <Input label="Pretraga" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select
          label="Kategorija"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          options={[
            { value: '', label: 'Sve' },
            ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.label })),
          ]}
        />
        <Select
          label="Aplikacija"
          value={application}
          onChange={(e) => setApplication(e.target.value)}
          options={[
            { value: '', label: 'Sve' },
            ...Object.entries(APPLICATION_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
        <Select
          label="Prikaz"
          value={state}
          onChange={(e) => setState(e.target.value as typeof state)}
          options={[
            { value: 'active', label: 'Aktivni' },
            { value: 'archived', label: 'Arhivirani' },
            { value: 'all', label: 'Svi' },
          ]}
        />
      </SRow>
      {list.error && <Alert tone="danger">{errorText(list.error)}</Alert>}
      {list.isPending ? (
        <Skeleton height={240} />
      ) : list.data?.length === 0 ? (
        <SMuted>Nema unosa za ovaj izbor.</SMuted>
      ) : (
        <Table caption="Registar kolačića">
          <thead>
            <tr>
              <th scope="col">Naziv</th>
              <th scope="col">Kategorija</th>
              <th scope="col">Dobavljač</th>
              <th scope="col">Trajanje</th>
              <th scope="col">Gde</th>
              <th scope="col">Stanje</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.map((d) => {
              const publish = PUBLISH_STATE[d.publishState] ?? PUBLISH_STATE.PUBLISHED!;
              return (
                <tr key={d.id}>
                  <td>
                    <code>{d.name}</code>
                    <br />
                    <SMuted>
                      {d.label} ·{' '}
                      {COOKIE_TECHNOLOGY_LABELS[
                        d.technology as keyof typeof COOKIE_TECHNOLOGY_LABELS
                      ] ?? d.technology}
                    </SMuted>
                  </td>
                  <td>{categoryLabel(d.categoryId)}</td>
                  <td>
                    {d.provider}
                    <br />
                    <SMuted>{PARTY_LABELS[d.party]}</SMuted>
                  </td>
                  <td>{formatCookieDuration(d.durationUnit as 'DAYS', d.durationValue)}</td>
                  <td>{d.applications.map((a) => APPLICATION_LABELS[a] ?? a).join(', ')}</td>
                  <td>
                    <Badge tone={publish.tone}>{publish.label}</Badge>
                  </td>
                  <td>
                    <SRow>
                      {!d.archivedAt && (
                        <Button size="sm" variant="secondary" onClick={() => setEditing(d)}>
                          Izmeni
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          archive.reset();
                          setArchiving(d);
                        }}
                      >
                        {d.archivedAt ? 'Vrati' : 'Arhiviraj'}
                      </Button>
                    </SRow>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <DefinitionEditor editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={archiving !== null}
        onClose={() => setArchiving(null)}
        title={archiving?.archivedAt ? 'Vratiti unos?' : 'Arhivirati unos?'}
        description={archiving ? `${archiving.name} · ${archiving.label}` : undefined}
        confirmLabel={archiving?.archivedAt ? 'Vrati' : 'Arhiviraj'}
        confirmVariant={archiving?.archivedAt ? 'primary' : 'danger'}
        pending={archive.isPending}
        error={archive.error ? errorText(archive.error) : null}
        onConfirm={() => archive.mutate(archiving!)}
      >
        <SMuted>
          Unos se ne briše: objavljene revizije ga čuvaju. Posetioci ga više ne vide posle sledeće
          objave.
        </SMuted>
      </ConfirmDialog>
    </SStack>
  );
};
