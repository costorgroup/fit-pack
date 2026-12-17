'use client';

import { type TAdminLegalVersion, type TSaveLegalDraft, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  LegalMarkdown,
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
import { formatDateTime } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SRow, SSectionTitle, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import {
  ACTION_LABELS,
  emptyDraft,
  LEGAL_KEY,
  LEGAL_STATS_KEY,
  MARKDOWN_HINT,
  STATUS,
  type TDraftForm,
  TYPE_LABELS,
} from './data';

const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');
type TEditing = { version: TAdminLegalVersion | null; copyFrom: TAdminLegalVersion | null } | null;

const typeOptions = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

/** Create a draft (optionally from an earlier version) or edit one; publishing is separate. */
const DraftEditor = ({ editing, onClose }: { editing: TEditing; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TDraftForm>(emptyDraft);
  const [reviewer, setReviewer] = useState('');
  const [prev, setPrev] = useState<TEditing>(null);
  const [shown, setShown] = useState<TEditing>(null);
  if (editing !== prev) {
    setPrev(editing);
    if (editing) {
      setShown(editing);
      setReviewer('');
      const source = editing.version ?? editing.copyFrom;
      setForm(
        source
          ? {
              type: source.type,
              versionLabel: editing.version ? source.versionLabel : '',
              title: source.title,
              content: source.content,
              changeSummary: editing.version ? (source.changeSummary ?? '') : '',
              requiresReview: editing.version ? source.requiresReview : true,
            }
          : emptyDraft(),
      );
    }
  }
  const version = shown?.version ?? null;
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: LEGAL_KEY });
    save.reset();
    review.reset();
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...form,
        type: form.type as TSaveLegalDraft['type'],
        changeSummary: form.changeSummary.trim() || null,
      };
      return unwrap(
        version
          ? api.PUT('/v1/admin/legal/documents/{id}', {
              params: { path: { id: version.id } },
              body,
            })
          : api.POST('/v1/admin/legal/documents', {
              body: { ...body, ...(shown?.copyFrom ? { copyFromId: shown.copyFrom.id } : {}) },
            }),
      );
    },
    onSuccess: done,
  });
  const review = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/legal/documents/{id}/legal-review', {
          params: { path: { id: version!.id } },
          body: { reviewer },
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: LEGAL_KEY }),
  });
  const set = <K extends keyof TDraftForm>(k: K, v: TDraftForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const textChanged =
    !!version && (version.content !== form.content || version.title !== form.title);
  const ready =
    form.versionLabel.trim().length > 0 &&
    form.title.trim().length >= 3 &&
    form.content.trim().length >= 20;

  return (
    <Modal
      open={editing !== null}
      onClose={onClose}
      size="lg"
      title={
        version
          ? `Nacrt: ${TYPE_LABELS[version.type]} ${version.versionLabel}`
          : shown?.copyFrom
            ? `Nova verzija iz ${shown.copyFrom.versionLabel}`
            : 'Nova verzija dokumenta'
      }
      description="Nacrt ne menja ništa za kupce. Objava je poseban korak sa potvrdom."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!ready}>
            Sačuvaj nacrt
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {save.error && <Alert tone="danger">{errorText(save.error)}</Alert>}
        <SGrid $min={200}>
          <Select
            label="Vrsta"
            value={form.type}
            disabled={!!version || !!shown?.copyFrom}
            onChange={(e) => set('type', e.target.value)}
            options={typeOptions}
          />
          <Input
            label="Oznaka verzije"
            hint="npr. 2027-01 ili 1.2; jedinstvena za vrstu"
            value={form.versionLabel}
            maxLength={32}
            onChange={(e) => set('versionLabel', e.target.value)}
          />
        </SGrid>
        <Input
          label="Naslov"
          value={form.title}
          maxLength={160}
          onChange={(e) => set('title', e.target.value)}
        />
        <Textarea
          label="Šta je novo (prikazuje se kupcima u dijalogu za potvrdu)"
          rows={3}
          maxLength={1000}
          value={form.changeSummary}
          onChange={(e) => set('changeSummary', e.target.value)}
        />
        <Textarea
          label="Tekst"
          hint={MARKDOWN_HINT}
          rows={16}
          value={form.content}
          onChange={(e) => set('content', e.target.value)}
        />
        {form.type !== 'COOKIE_POLICY' ? (
          <SStack $gap={3}>
            <Checkbox
              label="Bitna izmena: svi kupci moraju ponovo da potvrde ovu verziju"
              checked={form.requiresReview}
              onChange={(e) => set('requiresReview', e.target.checked)}
            />
            <SMuted>
              Isključite samo za ispravke koje ne menjaju prava i obaveze (pravopis, kontakt). Tada
              važi i ranija potvrda.
            </SMuted>
          </SStack>
        ) : (
          <SMuted>
            Politika kolačića je informacija: ne traži potvrdu. Promene kolačića se objavljuju u
            „Objava i istorija saglasnosti”.
          </SMuted>
        )}
        {version && (
          <Card padding="md">
            <SStack $gap={3}>
              <SSectionTitle>Pravni pregled</SSectionTitle>
              {version.legalReviewer && !textChanged ? (
                <Alert tone="success">
                  Pregledao: {version.legalReviewer} · {formatDateTime(version.legalReviewedAt)}
                </Alert>
              ) : (
                <Alert tone="warning">
                  {textChanged
                    ? 'Tekst je izmenjen: posle čuvanja upišite pravni pregled ponovo.'
                    : 'Pravni pregled nije upisan. Bez njega dokument je na sajtu označen kao nacrt.'}
                </Alert>
              )}
              {review.error && <Alert tone="danger">{errorText(review.error)}</Alert>}
              <SRow>
                <Input
                  label="Pregledao (ime i kancelarija)"
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                />
                <Button
                  variant="secondary"
                  onClick={() => review.mutate()}
                  loading={review.isPending}
                  disabled={reviewer.trim().length < 3 || textChanged}
                >
                  Upiši pregled
                </Button>
              </SRow>
            </SStack>
          </Card>
        )}
      </SStack>
    </Modal>
  );
};

/** The public page and the customers' review dialog, as they will look. */
const Preview = ({
  version,
  onClose,
}: {
  version: TAdminLegalVersion | null;
  onClose: () => void;
}) => (
  <Modal
    open={version !== null}
    onClose={onClose}
    size="lg"
    title={version ? `${version.title} · ${version.versionLabel}` : ''}
    description={
      version ? `${TYPE_LABELS[version.type]} · ${STATUS[version.status]?.label}` : undefined
    }
    actions={<Button onClick={onClose}>Zatvori</Button>}
  >
    {version && (
      <SStack $gap={4}>
        {version.requiredAction !== 'NONE' && (
          <Card padding="md">
            <SStack $gap={3}>
              <SSectionTitle>U dijalogu za potvrdu</SSectionTitle>
              {version.changeSummary ? (
                <p>
                  <strong>Šta je novo: </strong>
                  {version.changeSummary}
                </p>
              ) : (
                <SMuted>Bez opisa izmena — dodajte ga pre objave.</SMuted>
              )}
              <Checkbox
                label={
                  version.requiredAction === 'ACCEPTED'
                    ? `Prihvatam uslove korišćenja (verzija ${version.versionLabel})`
                    : `Upoznat/a sam sa politikom privatnosti (verzija ${version.versionLabel})`
                }
                checked={false}
                readOnly
              />
              <SMuted>
                {version.requiresReview
                  ? 'Posle objave svi kupci moraju da potvrde ovu verziju pre nastavka.'
                  : 'Nebitna izmena: kupci sa ranijom potvrdom nastavljaju bez prekida; novi je potvrđuju pri registraciji.'}
              </SMuted>
            </SStack>
          </Card>
        )}
        <SSectionTitle>Javna stranica</SSectionTitle>
        <LegalMarkdown content={version.content} />
      </SStack>
    )}
  </Modal>
);

/** Admin › Pravno i privatnost › Pravni dokumenti (ADR 037). */
export const LegalDocumentManager = () => {
  const queryClient = useQueryClient();
  const can = useCan();
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<TEditing>(null);
  const [previewing, setPreviewing] = useState<TAdminLegalVersion | null>(null);
  const [publishing, setPublishing] = useState<TAdminLegalVersion | null>(null);
  const [discarding, setDiscarding] = useState<TAdminLegalVersion | null>(null);
  const list = useQuery({
    queryKey: [...LEGAL_KEY, type, status],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/legal/documents', {
          params: {
            query: {
              ...(type ? { type: type as 'TERMS_AND_CONDITIONS' } : {}),
              ...(status ? { status: status as 'DRAFT' } : {}),
            },
          },
        }),
      ),
  });
  const all = useQuery({
    queryKey: [...LEGAL_KEY, 'all'],
    queryFn: () => unwrap(api.GET('/v1/admin/legal/documents', { params: { query: {} } })),
  });
  const stats = useQuery({
    queryKey: LEGAL_STATS_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/legal/documents/stats')),
  });
  const activeOf = (t: string) =>
    all.data?.find((v) => v.type === t && v.status === 'ACTIVE') ?? null;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: LEGAL_KEY });
    void queryClient.invalidateQueries({ queryKey: LEGAL_STATS_KEY });
  };
  const publish = useMutation({
    mutationFn: (v: TAdminLegalVersion) =>
      unwrap(
        api.POST('/v1/admin/legal/documents/{id}/publish', {
          params: { path: { id: v.id } },
          body: { confirm: true, expectedActiveId: activeOf(v.type)?.id ?? null },
        }),
      ),
    onSuccess: () => {
      refresh();
      setPublishing(null);
    },
  });
  const discard = useMutation({
    mutationFn: (v: TAdminLegalVersion) =>
      unwrap(api.DELETE('/v1/admin/legal/documents/{id}', { params: { path: { id: v.id } } })),
    onSuccess: () => {
      refresh();
      setDiscarding(null);
    },
  });
  const canPublish = can('legal.publish');
  const current = publishing ? activeOf(publishing.type) : null;

  return (
    <SStack $gap={4}>
      <PageHeader
        title="Pravni dokumenti"
        description="Uslovi korišćenja, politika privatnosti i politika kolačića. Objavljena verzija se nikad ne menja: ispravka je nova verzija. Kupci prihvataju uslove i potvrđuju da su upoznati sa politikom privatnosti — to su dve odvojene radnje."
        actions={
          <Button onClick={() => setEditing({ version: null, copyFrom: null })}>
            Nova verzija
          </Button>
        }
      />
      {stats.data && stats.data.length > 0 && (
        <SGrid $min={240}>
          {stats.data.map((s) => (
            <Card key={s.versionId} padding="md">
              <SStack $gap={3}>
                <SMuted>
                  {TYPE_LABELS[s.type]} · {s.versionLabel}
                </SMuted>
                <strong>
                  {s.confirmed} od {s.customers} kupaca {ACTION_LABELS[s.action]}
                </strong>
              </SStack>
            </Card>
          ))}
        </SGrid>
      )}
      {all.data && !activeOf('TERMS_AND_CONDITIONS') && (
        <Alert tone="warning" title="Uslovi korišćenja nisu na snazi">
          U produkciji se nalog ne može otvoriti dok uslovi korišćenja i politika privatnosti nisu
          objavljeni. Objavljujte samo tekst koji je odobrio advokat.
        </Alert>
      )}
      <SRow>
        <Select
          label="Vrsta"
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={[{ value: '', label: 'Sve vrste' }, ...typeOptions]}
        />
        <Select
          label="Stanje"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: '', label: 'Sva stanja' },
            ...Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })),
          ]}
        />
      </SRow>
      {list.error && <Alert tone="danger">{errorText(list.error)}</Alert>}
      {list.isPending ? (
        <Skeleton height={240} />
      ) : list.data?.length === 0 ? (
        <SMuted>Nema dokumenata za ovaj izbor.</SMuted>
      ) : (
        <Table caption="Verzije pravnih dokumenata">
          <thead>
            <tr>
              <th scope="col">Dokument</th>
              <th scope="col">Verzija</th>
              <th scope="col">Stanje</th>
              <th scope="col">Napravljeno</th>
              <th scope="col">Na snazi od</th>
              <th scope="col">Ponovna potvrda</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.map((v) => (
              <tr key={v.id}>
                <td>
                  {v.title}
                  <br />
                  <SMuted>
                    {TYPE_LABELS[v.type]}
                    {v.provenance ? ` · ${v.provenance}` : ''}
                  </SMuted>
                </td>
                <td>{v.versionLabel}</td>
                <td>
                  <Badge tone={STATUS[v.status]?.tone ?? 'neutral'}>
                    {STATUS[v.status]?.label}
                  </Badge>
                  <br />
                  <SMuted>
                    {v.legalReviewer ? `pregledao: ${v.legalReviewer}` : 'bez pravnog pregleda'}
                  </SMuted>
                </td>
                <td>
                  {formatDateTime(v.createdAt)}
                  <br />
                  <SMuted>{v.createdBy ?? 'migracija'}</SMuted>
                </td>
                <td>
                  {v.effectiveAt ? formatDateTime(v.effectiveAt) : '—'}
                  {v.publishedBy && (
                    <>
                      <br />
                      <SMuted>{v.publishedBy}</SMuted>
                    </>
                  )}
                </td>
                <td>
                  {v.requiredAction === 'NONE' ? '—' : v.requiresReview ? 'Da' : 'Ne (ispravka)'}
                </td>
                <td>
                  <SRow>
                    <Button size="sm" variant="secondary" onClick={() => setPreviewing(v)}>
                      Pregled
                    </Button>
                    {v.status === 'DRAFT' ? (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditing({ version: v, copyFrom: null })}
                        >
                          Izmeni
                        </Button>
                        {canPublish && (
                          <Button
                            size="sm"
                            onClick={() => {
                              publish.reset();
                              setPublishing(v);
                            }}
                          >
                            Objavi
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            discard.reset();
                            setDiscarding(v);
                          }}
                        >
                          Odbaci
                        </Button>
                      </>
                    ) : (
                      v.status !== 'DISCARDED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditing({ version: null, copyFrom: v })}
                        >
                          Nova verzija iz ove
                        </Button>
                      )
                    )}
                  </SRow>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <DraftEditor editing={editing} onClose={() => setEditing(null)} />
      <Preview version={previewing} onClose={() => setPreviewing(null)} />
      <ConfirmDialog
        open={publishing !== null}
        onClose={() => setPublishing(null)}
        title={publishing ? `Objaviti ${publishing.title} ${publishing.versionLabel}?` : ''}
        description="Objava se ne može povući: verzija odmah stupa na snagu i ostaje sačuvana neizmenjena."
        confirmLabel="Objavi"
        confirmVariant="primary"
        pending={publish.isPending}
        error={publish.error ? errorText(publish.error) : null}
        onConfirm={() => publish.mutate(publishing!)}
      >
        <SStack $gap={3}>
          <SMuted>
            {current
              ? `Zamenjuje verziju ${current.versionLabel} (na snazi od ${formatDateTime(current.effectiveAt)}).`
              : 'Ovo je prva verzija ovog dokumenta.'}
          </SMuted>
          {publishing && publishing.requiredAction !== 'NONE' && (
            <Alert tone={publishing.requiresReview ? 'warning' : 'info'}>
              {publishing.requiresReview
                ? 'Svi prijavljeni kupci moraju da potvrde ovu verziju pre daljeg korišćenja aplikacije.'
                : 'Nebitna izmena: kupci sa ranijom potvrdom nastavljaju bez prekida.'}
            </Alert>
          )}
          {publishing && !publishing.legalReviewer && (
            <Alert tone="warning">Pravni pregled nije upisan za ovu verziju.</Alert>
          )}
        </SStack>
      </ConfirmDialog>
      <ConfirmDialog
        open={discarding !== null}
        onClose={() => setDiscarding(null)}
        title="Odbaciti nacrt?"
        description={discarding ? `${discarding.title} ${discarding.versionLabel}` : undefined}
        confirmLabel="Odbaci"
        pending={discard.isPending}
        error={discard.error ? errorText(discard.error) : null}
        onConfirm={() => discard.mutate(discarding!)}
      >
        <SMuted>Nacrt ostaje u istoriji kao odbačen i ne može se objaviti.</SMuted>
      </ConfirmDialog>
    </SStack>
  );
};
