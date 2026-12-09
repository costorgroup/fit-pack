'use client';

import { type TCopyPart, type THouseholdPerson, unwrap } from '@fitpack/api-client';
import { HOUSEHOLD_COPY_OPTIONS, HOUSEHOLD_INVITE_TEXT } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  Input,
  Modal,
  Select,
  Skeleton,
} from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { HOUSEHOLD_KEY, useHousehold } from '@/lib/household';
import { personName } from '../person-switcher';
import {
  SActions,
  SCard,
  SChoices,
  SGrid,
  SHeader,
  SOptionHint,
  SPage,
  SPayAll,
  SStatus,
  SWho,
} from './styles';

const STEP_TEXT: Record<string, string> = {
  NOT_STARTED: 'Plan još nije podešen.',
  PROFILE: 'Plan još nije podešen.',
  COMPLETE: 'Plan je podešen.',
};

const until = (iso: string) => new Date(iso).toLocaleDateString('sr-Latn-RS');

const statusOf = (p: THouseholdPerson) =>
  p.hasActivePlan
    ? 'Aktivan plan.'
    : p.readyQuote
      ? `Spremno za plaćanje: ${formatRsd(p.readyQuote.totalAmount)} (${p.readyQuote.consumptionDays} dana).`
      : (STEP_TEXT[p.onboardingState] ?? 'Podešavanje plana je u toku.');

/** People this customer orders for: own address, allergens, plan and calendar each (ADR 019). */
export const HouseholdManager = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const household = useHousehold();
  const [editing, setEditing] = useState<THouseholdPerson | 'new' | null>(null);
  const [removing, setRemoving] = useState<THouseholdPerson | null>(null);
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [copyNew, setCopyNew] = useState<TCopyPart[]>([]);
  const [copying, setCopying] = useState<THouseholdPerson | null>(null);
  const [copyFrom, setCopyFrom] = useState('');
  const [copyParts, setCopyParts] = useState<TCopyPart[]>([]);
  const [inviting, setInviting] = useState<THouseholdPerson | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const ownerHasAddress = !!household.data?.people.find((p) => p.isOwner)?.address;
  useEffect(() => {
    if (!editing) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(editing === 'new' ? '' : (editing.displayName ?? ''));
    setLabel(editing === 'new' ? '' : (editing.label ?? ''));
    setCopyNew(editing === 'new' && ownerHasAddress ? ['ADDRESS'] : []);
  }, [editing, ownerHasAddress]);
  const toggle = (list: TCopyPart[], part: TCopyPart, on: boolean) =>
    on ? [...new Set([...list, part])] : list.filter((p) => p !== part);
  const save = useMutation({
    mutationFn: () => {
      const body = { displayName: name.trim(), label: label.trim() || null };
      return unwrap(
        editing === 'new'
          ? api.POST('/v1/me/household/members', { body: { ...body, copy: copyNew } })
          : api.PATCH('/v1/me/household/members/{id}', {
              params: { path: { id: (editing as THouseholdPerson).id } },
              body,
            }),
      );
    },
    onSuccess: (data) => {
      queryClient.setQueryData(HOUSEHOLD_KEY, data);
      setEditing(null);
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/me/household/members/{id}', { params: { path: { id } } })),
    onSuccess: (data) => {
      queryClient.setQueryData(HOUSEHOLD_KEY, data);
      setRemoving(null);
    },
  });

  const copy = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/household/copy', {
          body: {
            fromPersonId: copyFrom === 'owner' ? null : copyFrom,
            toPersonId: copying!.isOwner ? null : copying!.id,
            parts: copyParts,
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(HOUSEHOLD_KEY, data);
      // The person's onboarding, address list and food profile changed.
      void queryClient.invalidateQueries({ queryKey: ['me'] });
      setCopying(null);
    },
  });
  const invite = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/household/members/{id}/invite', {
          params: { path: { id: inviting!.id } },
          body: { email: inviteEmail.trim() },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(HOUSEHOLD_KEY, data);
      setInviting(null);
    },
  });
  const cancelInvite = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/me/household/members/{id}/invite', { params: { path: { id } } })),
    onSuccess: (data) => queryClient.setQueryData(HOUSEHOLD_KEY, data),
  });
  const openCopy = (p: THouseholdPerson) => {
    const source = household.data?.people.find((o) => o.id !== p.id);
    setCopyFrom(source ? (source.isOwner ? 'owner' : source.id) : '');
    setCopyParts(['ADDRESS']);
    copy.reset();
    setCopying(p);
  };
  const openInvite = (p: THouseholdPerson) => {
    setInviteEmail(p.invite?.email ?? '');
    invite.reset();
    setInviting(p);
  };

  if (household.isPending) return <Skeleton height={320} />;
  if (household.isError) return <Alert tone="danger">{apiErrorText(household.error)}</Alert>;
  const { people, maxMembers } = household.data;
  const members = people.filter((p) => !p.isOwner).length;
  const ready = people.filter((p) => p.readyQuote);
  const total = ready.reduce((sum, p) => sum + Number(p.readyQuote!.totalAmount), 0);
  const actFor = (p: THouseholdPerson, href: '/onboarding' | '/calendar' | '/progress') => {
    household.setPerson(p.isOwner ? null : p.id);
    router.push(href);
  };

  return (
    <SPage>
      <SHeader>
        <div>
          <h1>Domaćinstvo</h1>
          <p>
            Poručujte i za osobe sa kojima živite. Svako ima svoju adresu, alergene, plan, kalendar
            i ciljeve; obaveštenja stižu vama. Platiti možete za svakog posebno ili za sve odjednom.
          </p>
        </div>
        <Button onClick={() => setEditing('new')} disabled={members >= maxMembers}>
          Dodaj osobu
        </Button>
      </SHeader>

      {ready.length > 1 && (
        <SPayAll aria-labelledby="pay-all">
          <div>
            <h2 id="pay-all">Plati za sve odjednom</h2>
            <p>
              {ready.map((p) => personName(p)).join(', ')} · ukupno {formatRsd(total.toFixed(2))}
            </p>
          </div>
          <ButtonLink href="/checkout/household">Plati za sve</ButtonLink>
        </SPayAll>
      )}

      <SGrid>
        {people.map((p) => {
          const active = p.isOwner ? !household.personId : household.personId === p.id;
          return (
            <SCard key={p.id} $active={active}>
              <SWho>
                <i aria-hidden="true">{personName(p).slice(0, 1).toUpperCase()}</i>
                <div>
                  <strong>
                    {personName(p)} {p.isOwner && <Badge tone="neutral">Vi</Badge>}
                  </strong>
                  <span>{p.label ?? (p.isOwner ? 'Vlasnik naloga' : 'Član domaćinstva')}</span>
                </div>
              </SWho>
              <SStatus>{statusOf(p)}</SStatus>
              <SStatus>{p.address ?? 'Adresa nije uneta.'}</SStatus>
              {p.invite && (
                <SStatus>
                  Poziv da preuzme profil poslat na {p.invite.email} · važi do{' '}
                  {until(p.invite.expiresAt)}.
                </SStatus>
              )}
              <SActions>
                {p.hasActivePlan ? (
                  <Button size="sm" onClick={() => actFor(p, '/calendar')}>
                    Kalendar
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => actFor(p, '/onboarding')}>
                    {p.onboardingState === 'COMPLETE' ? 'Izmeni plan' : 'Podesi plan'}
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => actFor(p, '/progress')}>
                  Ciljevi
                </Button>
                {p.readyQuote && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      household.setPerson(p.isOwner ? null : p.id);
                      router.push(`/checkout?quote=${p.readyQuote!.quoteId}`);
                    }}
                  >
                    Plati samo za {p.isOwner ? 'sebe' : personName(p)}
                  </Button>
                )}
                {people.length > 1 && (
                  <Button size="sm" variant="ghost" onClick={() => openCopy(p)}>
                    Preuzmi od…
                  </Button>
                )}
                {!p.isOwner && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                      Izmeni
                    </Button>
                    {p.invite ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancelInvite.mutate(p.id)}
                        loading={cancelInvite.isPending && cancelInvite.variables === p.id}
                      >
                        Otkaži poziv
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => openInvite(p)}>
                        Pozovi da preuzme profil
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setRemoving(p)}>
                      Ukloni
                    </Button>
                  </>
                )}
              </SActions>
            </SCard>
          );
        })}
      </SGrid>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Nova osoba u domaćinstvu' : 'Izmeni osobu'}
        description="Ova osoba nema svoju prijavu: vi podešavate njen plan i dobijate njena obaveštenja."
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Otkaži
            </Button>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!name.trim()}>
              Sačuvaj
            </Button>
          </>
        }
      >
        {save.isError && <Alert tone="danger">{apiErrorText(save.error)}</Alert>}
        <Input
          label="Ime"
          value={name}
          onChange={(e) => setName(e.target.value)}
          data-autofocus
          hint="Piše se na etiketi njenih/njegovih obroka."
        />
        <Input
          label="Ko je to? (opciono)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="npr. Partnerka, Sin, Mama"
        />
        {editing === 'new' && (
          <SChoices>
            <legend>Preuzmi od mene</legend>
            {HOUSEHOLD_COPY_OPTIONS.map((o) => (
              <Checkbox
                key={o.value}
                label={
                  <>
                    {o.label}
                    <SOptionHint>
                      {o.value === 'ADDRESS' && !ownerHasAddress
                        ? 'Još nemate sačuvanu adresu.'
                        : o.hint}
                    </SOptionHint>
                  </>
                }
                disabled={o.value === 'ADDRESS' && !ownerHasAddress}
                checked={copyNew.includes(o.value)}
                onChange={(e) => setCopyNew(toggle(copyNew, o.value, e.target.checked))}
              />
            ))}
          </SChoices>
        )}
      </Modal>
      <Modal
        open={!!copying}
        onClose={() => setCopying(null)}
        title={`Preuzmi za: ${copying ? personName(copying) : ''}`}
        description="Kopiramo jednom; posle se podaci svake osobe menjaju odvojeno."
        actions={
          <>
            <Button variant="secondary" onClick={() => setCopying(null)}>
              Otkaži
            </Button>
            <Button
              onClick={() => copy.mutate()}
              loading={copy.isPending}
              disabled={!copyFrom || copyParts.length === 0}
            >
              Preuzmi
            </Button>
          </>
        }
      >
        {copy.isError && <Alert tone="danger">{apiErrorText(copy.error)}</Alert>}
        <Select
          label="Od koga"
          options={people
            .filter((o) => o.id !== copying?.id)
            .map((o) => ({ value: o.isOwner ? 'owner' : o.id, label: personName(o) }))}
          value={copyFrom}
          onChange={(e) => setCopyFrom(e.target.value)}
        />
        <SChoices>
          <legend>Šta preuzimate</legend>
          {HOUSEHOLD_COPY_OPTIONS.map((o) => {
            const locked = o.value === 'ALLERGENS' && !!copying?.allergensDeclared;
            return (
              <Checkbox
                key={o.value}
                label={
                  <>
                    {o.label}
                    <SOptionHint>
                      {locked ? 'Ova osoba je već odgovorila na pitanje o alergenima.' : o.hint}
                    </SOptionHint>
                  </>
                }
                disabled={locked}
                checked={!locked && copyParts.includes(o.value)}
                onChange={(e) => setCopyParts(toggle(copyParts, o.value, e.target.checked))}
              />
            );
          })}
        </SChoices>
      </Modal>
      <Modal
        open={!!inviting}
        onClose={() => setInviting(null)}
        title={`Pozovi ${inviting ? personName(inviting) : ''} da preuzme profil`}
        description={HOUSEHOLD_INVITE_TEXT}
        actions={
          <>
            <Button variant="secondary" onClick={() => setInviting(null)}>
              Otkaži
            </Button>
            <Button
              onClick={() => invite.mutate()}
              loading={invite.isPending}
              disabled={!/^\S+@\S+\.\S+$/.test(inviteEmail.trim())}
            >
              Pošalji poziv
            </Button>
          </>
        }
      >
        {invite.isError && <Alert tone="danger">{apiErrorText(invite.error)}</Alert>}
        <Input
          label="E-pošta te osobe"
          type="email"
          autoComplete="off"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          data-autofocus
          hint="Postaje adresa za prijavu. Link važi 7 dana."
        />
      </Modal>
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        role="alertdialog"
        size="sm"
        title={`Ukloniti ${removing ? personName(removing) : ''}?`}
        description="Podaci o telu, alergeni i namirnice te osobe se brišu; porudžbine ostaju u istoriji. Osoba sa aktivnim planom ne može da se ukloni."
        actions={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)} data-autofocus>
              Otkaži
            </Button>
            <Button
              variant="danger"
              onClick={() => removing && remove.mutate(removing.id)}
              loading={remove.isPending}
            >
              Ukloni
            </Button>
          </>
        }
      >
        {remove.isError && <Alert tone="danger">{apiErrorText(remove.error)}</Alert>}
      </Modal>
    </SPage>
  );
};
