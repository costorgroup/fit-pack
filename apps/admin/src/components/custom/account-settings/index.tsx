'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Modal, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { PASSWORD_MIN } from '@fitpack/contracts';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { useSession, useSetSession } from '@/lib/session';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { SDetails, SSession, SSessions } from './styles';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super administrator',
  OPERATIONS_MANAGER: 'Menadžer operacija',
  KITCHEN_MANAGER: 'Šef kuhinje',
  COOK: 'Kuvar',
  PACKER: 'Pakovanje',
  PROCUREMENT: 'Nabavka',
  DISPATCHER: 'Dispečer',
  DRIVER: 'Vozač',
  FINANCE: 'Finansije',
  SUPPORT: 'Podrška',
  CONTENT_EDITOR: 'Urednik sadržaja',
};

const CLIENT_LABELS: Record<string, string> = {
  WEB: 'Veb aplikacija',
  MOBILE: 'Mobilna aplikacija',
  ADMIN: 'Administracija',
  OTHER: 'Drugo',
};

const errorText = (error: unknown) => [errorMessage(error), ...errorLines(error)].join(' ');

const when = (iso: string) =>
  new Date(iso).toLocaleString('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

/** "+381641234567" → "064 123 4567" (display only). */
const localPhone = (e164: string | null) =>
  e164?.startsWith('+381')
    ? `0${e164.slice(4, 6)} ${e164.slice(6, 9)} ${e164.slice(9)}`.trim()
    : (e164 ?? '');

/** Moj nalog → Profil (every staff role, ADR 028). */
export const ProfileSettings = () => {
  const { data: me } = useSession();
  const setSession = useSetSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const save = useMutation({
    mutationFn: () =>
      unwrap(api.PATCH('/v1/me', { body: { displayName: name.trim(), phone: phone.trim() } })),
    onSuccess: (updated) => {
      setSession(updated);
      setOpen(false);
    },
  });
  if (!me) return <Skeleton height={160} />;
  const edit = () => {
    setName(me.displayName ?? '');
    setPhone(localPhone(me.phoneE164));
    save.reset();
    setOpen(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) save.mutate();
  };
  return (
    <Card as="section" padding="lg" aria-labelledby="profile">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="profile">Lični podaci</SSectionTitle>
            <p>Ime i telefon vide kolege, a vozaču ih vidi i dispečer.</p>
          </div>
          <Button variant="secondary" onClick={edit}>
            Izmeni
          </Button>
        </SSectionHeader>
        <SDetails>
          <dt>Ime</dt>
          <dd>{me.displayName || <SMuted>nije uneto</SMuted>}</dd>
          <dt>E-pošta</dt>
          <dd>{me.email}</dd>
          <dt>Telefon</dt>
          <dd>{me.phoneE164 ? localPhone(me.phoneE164) : <SMuted>nije unet</SMuted>}</dd>
          <dt>Uloge</dt>
          <dd>
            <SRow>
              {me.roles
                .filter((r) => r !== 'CUSTOMER')
                .map((r) => (
                  <Badge key={r} tone="neutral">
                    {ROLE_LABELS[r] ?? r}
                  </Badge>
                ))}
            </SRow>
          </dd>
        </SDetails>
        <SMuted>E-poštu i uloge menja administrator (Zaposleni).</SMuted>
      </SStack>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Izmena profila"
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Otkaži
            </Button>
            <Button
              type="submit"
              form="profile-form"
              loading={save.isPending}
              disabled={!name.trim()}
            >
              Sačuvaj
            </Button>
          </>
        }
      >
        <form id="profile-form" onSubmit={submit} noValidate>
          <SStack $gap={3}>
            {save.error && <Alert tone="danger">{errorText(save.error)}</Alert>}
            <Input
              label="Ime i prezime"
              value={name}
              maxLength={120}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
              data-autofocus
            />
            <Input
              label="Telefon"
              value={phone}
              inputMode="tel"
              autoComplete="tel"
              placeholder="064 123 4567"
              onChange={(e) => setPhone(e.target.value)}
            />
          </SStack>
        </form>
      </Modal>
    </Card>
  );
};

/** Moj nalog → Lozinka. */
export const PasswordSettings = () => {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [done, setDone] = useState(false);
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/auth/change-password', {
          body: { currentPassword: current, newPassword: next },
        }),
      ),
    onSuccess: () => {
      setOpen(false);
      setDone(true);
      void queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] });
    },
  });
  const mismatch = repeat.length > 0 && repeat !== next;
  const start = () => {
    setCurrent('');
    setNext('');
    setRepeat('');
    setDone(false);
    change.reset();
    setOpen(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (current && next && next === repeat) change.mutate();
  };
  return (
    <Card as="section" padding="lg" aria-labelledby="password">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="password">Promena lozinke</SSectionTitle>
            <p>Posle promene ostaje prijavljen samo ovaj uređaj; ostali se odjavljuju.</p>
          </div>
          <Button variant="secondary" onClick={start}>
            Promeni lozinku
          </Button>
        </SSectionHeader>
        {done && <Alert tone="success">Lozinka je promenjena. Ostali uređaji su odjavljeni.</Alert>}
      </SStack>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Promena lozinke"
        description={`Nova lozinka ima najmanje ${PASSWORD_MIN} znakova.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Otkaži
            </Button>
            <Button
              type="submit"
              form="password-form"
              loading={change.isPending}
              disabled={!current || !next || next !== repeat}
            >
              Promeni lozinku
            </Button>
          </>
        }
      >
        <form id="password-form" onSubmit={submit} noValidate>
          <SStack $gap={3}>
            {change.error && <Alert tone="danger">{errorText(change.error)}</Alert>}
            <Input
              label="Trenutna lozinka"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              data-autofocus
            />
            <Input
              label="Nova lozinka"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
            <Input
              label="Ponovite novu lozinku"
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              error={mismatch ? 'Lozinke se ne poklapaju.' : undefined}
            />
          </SStack>
        </form>
      </Modal>
    </Card>
  );
};

/** Moj nalog → Prijavljeni uređaji. */
export const DeviceSettings = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const setSession = useSetSession();
  const [confirmAll, setConfirmAll] = useState(false);
  const sessions = useQuery({
    queryKey: ['me', 'sessions'],
    queryFn: () => unwrap(api.GET('/v1/me/sessions')),
  });
  const revoke = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/me/sessions/{sessionId}', { params: { path: { sessionId: id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] }),
  });
  const logoutAll = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/logout-all')),
    onSettled: () => {
      setSession(null);
      router.replace('/login');
    },
  });
  return (
    <Card as="section" padding="lg" aria-labelledby="sessions">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="sessions">Aktivne prijave</SSectionTitle>
            <p>Odjavite uređaj koji ne prepoznajete ili ste izgubili.</p>
          </div>
          <Button variant="danger" onClick={() => setConfirmAll(true)}>
            Odjavi sve uređaje
          </Button>
        </SSectionHeader>
        {sessions.isPending && <Skeleton height={80} />}
        {sessions.error && <Alert tone="danger">{errorText(sessions.error)}</Alert>}
        {revoke.error && <Alert tone="danger">{errorText(revoke.error)}</Alert>}
        <SSessions>
          {sessions.data?.map((s) => (
            <SSession key={s.id}>
              <span>
                <strong>{s.deviceLabel}</strong>{' '}
                <SMuted>· {CLIENT_LABELS[s.clientType] ?? s.clientType}</SMuted>
                {s.current && (
                  <>
                    {' '}
                    <Badge tone="success">ovaj uređaj</Badge>
                  </>
                )}
                <br />
                <SMuted>poslednja aktivnost {when(s.lastUsedAt)}</SMuted>
              </span>
              {!s.current && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => revoke.mutate(s.id)}
                  loading={revoke.isPending && revoke.variables === s.id}
                >
                  Odjavi
                </Button>
              )}
            </SSession>
          ))}
        </SSessions>
      </SStack>
      <ConfirmDialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        title="Odjaviti sve uređaje?"
        description="Bićete odjavljeni i sa ovog uređaja, pa se ponovo prijavljujete lozinkom."
        confirmLabel="Odjavi sve"
        onConfirm={() => logoutAll.mutate()}
        pending={logoutAll.isPending}
      />
    </Card>
  );
};
