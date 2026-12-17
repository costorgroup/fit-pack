'use client';

import { type TAnnouncement, type TSaveAnnouncement, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Input,
  Modal,
  RadioGroup,
  Select,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { formatDateTime, fromLocalInput, toLocalInput } from '@/lib/plans';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { PageHeader } from '../page-header';

const KEY = ['admin', 'announcements'] as const;
const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');

type TKind = TSaveAnnouncement['kind'];
type TAudience = TSaveAnnouncement['audience'];

export const KIND_LABELS: Record<TKind, string> = {
  MAINTENANCE: 'Održavanje',
  PRICE_CHANGE: 'Promena cena',
  INFO: 'Informacija',
};
const AUDIENCE_LABELS: Record<TAudience, string> = {
  ALL_CUSTOMERS: 'Svi kupci',
  CITY_CUSTOMERS: 'Kupci jednog grada',
  ACTIVE_PLAN_CUSTOMERS: 'Kupci sa aktivnim paketom',
  STAFF: 'Zaposleni',
};
const STATUS: Record<
  TAnnouncement['status'],
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  DRAFT: { label: 'Nacrt', tone: 'neutral' },
  SCHEDULED: { label: 'Zakazano', tone: 'warning' },
  SENT: { label: 'Poslato', tone: 'success' },
  CANCELLED: { label: 'Otkazano', tone: 'danger' },
};

const audienceText = (a: TAnnouncement) =>
  a.audience === 'CITY_CUSTOMERS'
    ? `Kupci: ${a.cityName ?? '—'}`
    : AUDIENCE_LABELS[a.audience as TAudience];

const channels = (a: TAnnouncement) =>
  [
    'centar obaveštenja',
    a.banner ? 'traka' : null,
    a.email ? 'e-pošta' : null,
    a.push ? 'telefon' : null,
  ]
    .filter(Boolean)
    .join(', ');

const emptyForm = () => ({
  kind: 'MAINTENANCE' as TKind,
  title: '',
  body: '',
  audience: 'ALL_CUSTOMERS' as TAudience,
  cityId: '',
  banner: true,
  bannerFrom: '',
  bannerUntil: toLocalInput(new Date(Date.now() + 2 * 86_400_000)),
  email: false,
  push: false,
});
type TForm = ReturnType<typeof emptyForm>;

const fromAnnouncement = (a: TAnnouncement): TForm => ({
  kind: a.kind as TKind,
  title: a.title,
  body: a.body,
  audience: a.audience as TAudience,
  cityId: a.cityId ?? '',
  banner: a.banner,
  bannerFrom: a.bannerFrom ? toLocalInput(new Date(a.bannerFrom)) : '',
  bannerUntil: a.bannerUntil ? toLocalInput(new Date(a.bannerUntil)) : '',
  email: a.email,
  push: a.push,
});

const toBody = (f: TForm): TSaveAnnouncement => ({
  kind: f.kind,
  title: f.title.trim(),
  body: f.body.trim(),
  audience: f.audience,
  cityId: f.audience === 'CITY_CUSTOMERS' ? f.cityId || null : null,
  banner: f.banner,
  bannerFrom: f.banner && f.bannerFrom ? fromLocalInput(f.bannerFrom) : null,
  bannerUntil: f.banner && f.bannerUntil ? fromLocalInput(f.bannerUntil) : null,
  email: f.email,
  push: f.push,
});

/** Create or edit a draft (or a scheduled one that has not gone out yet). */
const AnnouncementEditor = ({
  editing,
  onClose,
}: {
  editing: TAnnouncement | 'new' | null;
  onClose: (saved?: TAnnouncement) => void;
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TForm>(emptyForm);
  // Reset the form on every opening; keep the last item while the modal fades out, so its
  // title does not flip.
  const [prev, setPrev] = useState<typeof editing>(null);
  const [shown, setShown] = useState<typeof editing>(null);
  if (editing !== prev) {
    setPrev(editing);
    if (editing) {
      setShown(editing);
      setForm(editing === 'new' ? emptyForm() : fromAnnouncement(editing));
    }
  }
  const cities = useQuery({
    queryKey: ['public', 'cities'],
    queryFn: () => unwrap(api.GET('/v1/public/cities')),
  });
  const save = useMutation({
    mutationFn: () => {
      const body = toBody(form);
      return unwrap(
        editing && editing !== 'new'
          ? api.PUT('/v1/admin/announcements/{id}', {
              params: { path: { id: editing.id } },
              body,
            })
          : api.POST('/v1/admin/announcements', { body }),
      );
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      save.reset();
      onClose(saved);
    },
  });
  const set = <K extends keyof TForm>(k: K, v: TForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const ready =
    form.title.trim().length >= 3 &&
    form.body.trim().length >= 3 &&
    (form.audience !== 'CITY_CUSTOMERS' || !!form.cityId) &&
    (!form.banner || !!form.bannerUntil);
  const isNews = form.kind === 'INFO' && form.audience !== 'STAFF';

  return (
    <Modal
      open={editing !== null}
      onClose={() => onClose()}
      size="lg"
      title={shown === 'new' || shown === null ? 'Novo obaveštenje' : 'Izmena obaveštenja'}
      description="Čuva se kao nacrt. Slanje potvrđujete u sledećem koraku, gde vidite broj primalaca."
      actions={
        <>
          <Button variant="secondary" onClick={() => onClose()}>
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
            label="Vrsta"
            value={form.kind}
            onChange={(e) => set('kind', e.target.value as TKind)}
            options={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Select
            label="Kome"
            value={form.audience}
            onChange={(e) => set('audience', e.target.value as TAudience)}
            options={Object.entries(AUDIENCE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          {form.audience === 'CITY_CUSTOMERS' && (
            <Select
              label="Grad"
              placeholder="Izaberite grad"
              value={form.cityId}
              onChange={(e) => set('cityId', e.target.value)}
              options={(cities.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
          )}
        </SGrid>
        <Input
          label="Naslov"
          value={form.title}
          maxLength={120}
          onChange={(e) => set('title', e.target.value)}
        />
        <Textarea
          label="Tekst"
          hint="Prazan red deli pasuse u e-pošti."
          value={form.body}
          maxLength={1000}
          rows={5}
          onChange={(e) => set('body', e.target.value)}
        />
        <SStack $gap={3}>
          <Checkbox
            label="Traka na vrhu aplikacije"
            checked={form.banner}
            onChange={(e) => set('banner', e.target.checked)}
          />
          {form.banner && (
            <SGrid $min={220}>
              <Input
                label="Prikaz od (prazno: od slanja)"
                type="datetime-local"
                value={form.bannerFrom}
                onChange={(e) => set('bannerFrom', e.target.value)}
              />
              <Input
                label="Prikaz do"
                type="datetime-local"
                value={form.bannerUntil}
                onChange={(e) => set('bannerUntil', e.target.value)}
              />
            </SGrid>
          )}
          <Checkbox
            label="E-pošta"
            checked={form.email}
            onChange={(e) => set('email', e.target.checked)}
          />
          {form.email && isNews && (
            <Alert tone="info">
              Informacije stižu e-poštom samo kupcima koji su pristali na novosti. Održavanje i
              promena cena stižu svima.
            </Alert>
          )}
          <Checkbox
            label="Obaveštenje na telefonu"
            checked={form.push}
            onChange={(e) => set('push', e.target.checked)}
          />
          <SMuted>Centar obaveštenja dobija ga uvek.</SMuted>
        </SStack>
      </SStack>
    </Modal>
  );
};

/** Confirm with the number of recipients; now or at a chosen time. */
const SendDialog = ({ item, onClose }: { item: TAnnouncement | null; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [sendAt, setSendAt] = useState('');
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if ((item?.id ?? null) !== openedFor) {
    setOpenedFor(item?.id ?? null);
    setWhen(item?.sendAt && item.status === 'SCHEDULED' ? 'later' : 'now');
    setSendAt(item?.sendAt ? toLocalInput(new Date(item.sendAt)) : '');
  }
  const count = useQuery({
    queryKey: [...KEY, 'audience', item?.audience, item?.cityId],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/announcements/audience', {
          params: {
            query: {
              audience: item!.audience as TAudience,
              ...(item!.cityId ? { cityId: item!.cityId } : {}),
            },
          },
        }),
      ),
    enabled: !!item,
  });
  const publish = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/announcements/{id}/publish', {
          params: { path: { id: item!.id } },
          body: { sendAt: when === 'later' ? fromLocalInput(sendAt) : null },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      publish.reset();
      onClose();
    },
  });
  const n = count.data?.count;
  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      role="alertdialog"
      title={item ? `Pošalji: ${item.title}` : ''}
      description={item ? `${audienceText(item)} · ${channels(item)}` : undefined}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => publish.mutate()}
            loading={publish.isPending}
            disabled={count.isPending || (when === 'later' && !sendAt)}
          >
            {when === 'now' ? 'Pošalji sada' : 'Zakaži'}
          </Button>
        </>
      }
    >
      <SStack $gap={3}>
        {publish.error && <Alert tone="danger">{errorText(publish.error)}</Alert>}
        {count.isPending ? (
          <Skeleton height={48} />
        ) : (
          <Alert tone={n === 0 ? 'warning' : 'info'}>
            {n === 0
              ? 'Trenutno nema nikoga kome bi stiglo.'
              : `Stiže do ${n} ${n === 1 ? 'naloga' : 'naloga'} (broj u trenutku slanja može biti drugačiji).`}
          </Alert>
        )}
        <RadioGroup
          legend="Kada"
          name="announcement-when"
          value={when}
          onChange={(v) => setWhen(v as 'now' | 'later')}
          options={[
            { value: 'now', label: 'Odmah', description: 'Šalje se u narednom minutu.' },
            { value: 'later', label: 'Zakaži', description: 'Najviše 90 dana unapred.' },
          ]}
        />
        {when === 'later' && (
          <Input
            label="Vreme slanja"
            type="datetime-local"
            value={sendAt}
            onChange={(e) => setSendAt(e.target.value)}
          />
        )}
      </SStack>
    </Modal>
  );
};

/** Admin › Kupci › Obaveštenja (ADR 035). */
export const AnnouncementManager = () => {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/announcements')),
    refetchInterval: (q) => (q.state.data?.some((a) => a.status === 'SCHEDULED') ? 20_000 : false),
  });
  const [editing, setEditing] = useState<TAnnouncement | 'new' | null>(null);
  const [sending, setSending] = useState<TAnnouncement | null>(null);
  const [stopping, setStopping] = useState<TAnnouncement | null>(null);
  const stop = useMutation({
    mutationFn: (a: TAnnouncement) =>
      a.status === 'DRAFT'
        ? unwrap(api.DELETE('/v1/admin/announcements/{id}', { params: { path: { id: a.id } } }))
        : unwrap(
            api.POST('/v1/admin/announcements/{id}/cancel', { params: { path: { id: a.id } } }),
          ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      setStopping(null);
    },
  });
  // "Now" as of the last refresh keeps rendering pure.
  const now = list.dataUpdatedAt;
  const bannerOn = (a: TAnnouncement) =>
    a.status === 'SENT' && a.banner && (!a.bannerUntil || new Date(a.bannerUntil).getTime() > now);

  return (
    <SStack $gap={4}>
      <PageHeader
        title="Obaveštenja"
        description="Održavanje, promene cena i novosti za kupce ili zaposlene: traka u aplikaciji, centar obaveštenja, e-pošta i telefon. Svako ga dobija jednom."
        actions={<Button onClick={() => setEditing('new')}>Novo obaveštenje</Button>}
      />
      {list.error && <Alert tone="danger">{errorText(list.error)}</Alert>}
      {list.isPending ? (
        <Skeleton height={200} />
      ) : list.data?.length === 0 ? (
        <SMuted>Još nema obaveštenja.</SMuted>
      ) : (
        <Table caption="Obaveštenja">
          <thead>
            <tr>
              <th scope="col">Obaveštenje</th>
              <th scope="col">Kome</th>
              <th scope="col">Kanali</th>
              <th scope="col">Stanje</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.map((a) => {
              const status = STATUS[a.status as TAnnouncement['status']];
              return (
                <tr key={a.id}>
                  <td>
                    <Badge tone="neutral">{KIND_LABELS[a.kind as TKind]}</Badge> {a.title}
                    <br />
                    <SMuted>
                      {a.createdBy} · {formatDateTime(a.createdAt)}
                    </SMuted>
                  </td>
                  <td>{audienceText(a)}</td>
                  <td>
                    {channels(a)}
                    {a.banner && a.bannerUntil && (
                      <>
                        <br />
                        <SMuted>traka do {formatDateTime(a.bannerUntil)}</SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <br />
                    <SMuted>
                      {a.status === 'SENT'
                        ? `${formatDateTime(a.sentAt)} · ${a.recipientCount} primalaca`
                        : a.status === 'SCHEDULED'
                          ? formatDateTime(a.sendAt)
                          : ''}
                    </SMuted>
                  </td>
                  <td>
                    <SRow>
                      {(a.status === 'DRAFT' || a.status === 'SCHEDULED') && (
                        <Button size="sm" variant="secondary" onClick={() => setEditing(a)}>
                          Izmeni
                        </Button>
                      )}
                      {(a.status === 'DRAFT' || a.status === 'SCHEDULED') && (
                        <Button size="sm" onClick={() => setSending(a)}>
                          {a.status === 'DRAFT' ? 'Pošalji' : 'Promeni vreme'}
                        </Button>
                      )}
                      {(a.status === 'DRAFT' || a.status === 'SCHEDULED' || bannerOn(a)) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            stop.reset();
                            setStopping(a);
                          }}
                        >
                          {a.status === 'DRAFT'
                            ? 'Obriši'
                            : a.status === 'SCHEDULED'
                              ? 'Otkaži slanje'
                              : 'Skini traku'}
                        </Button>
                      )}
                    </SRow>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <AnnouncementEditor
        editing={editing}
        onClose={(saved) => {
          setEditing(null);
          if (saved?.status === 'DRAFT') setSending(saved);
        }}
      />
      <SendDialog item={sending} onClose={() => setSending(null)} />
      <Modal
        open={stopping !== null}
        onClose={() => setStopping(null)}
        role="alertdialog"
        size="sm"
        title={
          stopping?.status === 'DRAFT'
            ? 'Obrisati nacrt?'
            : stopping?.status === 'SCHEDULED'
              ? 'Otkazati slanje?'
              : 'Skinuti traku?'
        }
        description={stopping?.title}
        actions={
          <>
            <Button variant="secondary" onClick={() => setStopping(null)}>
              Nazad
            </Button>
            <Button
              variant="danger"
              onClick={() => stop.mutate(stopping!)}
              loading={stop.isPending}
            >
              {stopping?.status === 'DRAFT'
                ? 'Obriši'
                : stopping?.status === 'SCHEDULED'
                  ? 'Otkaži slanje'
                  : 'Skini traku'}
            </Button>
          </>
        }
      >
        {stop.error && <Alert tone="danger">{errorText(stop.error)}</Alert>}
        {stopping?.status === 'SENT' && (
          <SMuted>Obaveštenje ostaje u centru obaveštenja; samo traka nestaje.</SMuted>
        )}
      </Modal>
    </SStack>
  );
};
