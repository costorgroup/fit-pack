import styled from '@emotion/native';
import { type TCopyPart, type THouseholdPerson, unwrap } from '@fitpack/api-client';
import { HOUSEHOLD_COPY_OPTIONS, HOUSEHOLD_INVITE_TEXT } from '@fitpack/contracts';
import { Alert, Avatar, Badge, Button, Card, Checkbox, Input, Select } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { ConfirmDialog } from '@/components/custom/confirm-dialog';
import { SCardTitle, SHint, SLead, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { HOUSEHOLD_KEY, personName, useHousehold } from '@/lib/household';

const SWho = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[3],
}));
const SName = styled.View({ flex: 1, gap: 2 });
const SActions = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacingNumber[2],
}));

const SOption = styled.View({ gap: 2 });
const until = (iso: string) => new Date(iso).toLocaleDateString('sr-Latn-RS');
const toggle = (list: TCopyPart[], part: TCopyPart, on: boolean) =>
  on ? [...new Set([...list, part])] : list.filter((p) => p !== part);

/** Checkboxes for what to take over from another person (ADR 020). */
const CopyChoices = ({
  value,
  onChange,
  disabled,
}: {
  value: TCopyPart[];
  onChange: (next: TCopyPart[]) => void;
  disabled: (part: TCopyPart) => string | null;
}) => (
  <>
    {HOUSEHOLD_COPY_OPTIONS.map((o) => {
      const reason = disabled(o.value);
      return (
        <SOption key={o.value}>
          <Checkbox
            label={o.label}
            checked={!reason && value.includes(o.value)}
            onChange={(on) => !reason && onChange(toggle(value, o.value, on))}
          />
          <SHint>{reason ?? o.hint}</SHint>
        </SOption>
      );
    })}
  </>
);

const STEP_TEXT: Record<string, string> = {
  NOT_STARTED: 'Plan još nije podešen.',
  PROFILE: 'Plan još nije podešen.',
  COMPLETE: 'Plan je podešen.',
};
const statusOf = (p: THouseholdPerson) =>
  p.hasActivePlan
    ? 'Aktivan plan.'
    : p.readyQuote
      ? `Spremno za plaćanje: ${formatRsd(p.readyQuote.totalAmount)} (${p.readyQuote.consumptionDays} dana).`
      : (STEP_TEXT[p.onboardingState] ?? 'Podešavanje plana je u toku.');

/** People this customer orders for (ADR 019): own address, allergens, plan and calendar each. */
const HouseholdScreen = () => {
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
  const openEditor = (target: THouseholdPerson | 'new') => {
    setName(target === 'new' ? '' : (target.displayName ?? ''));
    setLabel(target === 'new' ? '' : (target.label ?? ''));
    setCopyNew(target === 'new' && ownerHasAddress ? ['ADDRESS'] : []);
    save.reset();
    setEditing(target);
  };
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

  if (household.isPending)
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  if (household.isError)
    return (
      <Screen>
        <Alert tone="danger" message={errorMessage(household.error)} />
      </Screen>
    );
  const { people, maxMembers } = household.data;
  const members = people.filter((p) => !p.isOwner).length;
  const ready = people.filter((p) => p.readyQuote);
  const total = ready.reduce((sum, p) => sum + Number(p.readyQuote!.totalAmount), 0);
  const actFor = (p: THouseholdPerson, href: Href) => {
    household.setPerson(p.isOwner ? null : p.id);
    router.push(href);
  };

  return (
    <Screen onRefresh={() => void household.refetch()} refreshing={household.isRefetching}>
      <STitle accessibilityRole="header">Domaćinstvo</STitle>
      <SLead>
        Poručujte i za osobe sa kojima živite. Svako ima svoju adresu, alergene, plan, kalendar i
        ciljeve; obaveštenja stižu vama.
      </SLead>
      <Button
        label="Dodaj osobu"
        fullWidth
        disabled={members >= maxMembers}
        onPress={() => openEditor('new')}
      />
      {members >= maxMembers ? <SHint>Najviše {maxMembers} osoba u domaćinstvu.</SHint> : null}

      {ready.length > 1 ? (
        <Card elevated>
          <SCardTitle accessibilityRole="header">Plati za sve odjednom</SCardTitle>
          <SHint>
            {ready.map((p) => personName(p)).join(', ')} · ukupno {formatRsd(total.toFixed(2))}
          </SHint>
          <Button
            label="Plati za sve"
            fullWidth
            onPress={() => router.push('/checkout/household')}
          />
        </Card>
      ) : null}

      {people.map((p) => {
        const active = p.isOwner ? !household.personId : household.personId === p.id;
        return (
          <Card key={p.id} elevated={active}>
            <SWho>
              <Avatar name={personName(p)} />
              <SName>
                <SCardTitle>{personName(p)}</SCardTitle>
                <SHint>{p.label ?? (p.isOwner ? 'Vlasnik naloga' : 'Član domaćinstva')}</SHint>
              </SName>
              {p.isOwner ? (
                <Badge label="Vi" tone="neutral" />
              ) : active ? (
                <Badge label="Aktivno" tone="success" />
              ) : null}
            </SWho>
            <SHint>{statusOf(p)}</SHint>
            <SHint>{p.address ?? 'Adresa nije uneta.'}</SHint>
            {p.invite ? (
              <SHint>
                Poziv da preuzme profil poslat na {p.invite.email} · važi do{' '}
                {until(p.invite.expiresAt)}.
              </SHint>
            ) : null}
            <SActions>
              {p.hasActivePlan ? (
                <Button label="Kalendar" size="sm" onPress={() => actFor(p, '/calendar')} />
              ) : (
                <Button
                  label={p.onboardingState === 'COMPLETE' ? 'Izmeni plan' : 'Podesi plan'}
                  size="sm"
                  onPress={() => actFor(p, '/onboarding')}
                />
              )}
              <Button
                label="Ciljevi"
                size="sm"
                variant="secondary"
                onPress={() => actFor(p, '/progress')}
              />
              {p.readyQuote ? (
                <Button
                  label={`Plati samo za ${p.isOwner ? 'sebe' : personName(p)}`}
                  size="sm"
                  variant="secondary"
                  onPress={() =>
                    actFor(p, { pathname: '/checkout', params: { quote: p.readyQuote!.quoteId } })
                  }
                />
              ) : null}
              {people.length > 1 ? (
                <Button label="Preuzmi od…" size="sm" variant="ghost" onPress={() => openCopy(p)} />
              ) : null}
              {!p.isOwner ? (
                <>
                  <Button label="Izmeni" size="sm" variant="ghost" onPress={() => openEditor(p)} />
                  {p.invite ? (
                    <Button
                      label="Otkaži poziv"
                      size="sm"
                      variant="ghost"
                      loading={cancelInvite.isPending && cancelInvite.variables === p.id}
                      onPress={() => cancelInvite.mutate(p.id)}
                    />
                  ) : (
                    <Button
                      label="Pozovi da preuzme profil"
                      size="sm"
                      variant="ghost"
                      onPress={() => openInvite(p)}
                    />
                  )}
                  <Button label="Ukloni" size="sm" variant="ghost" onPress={() => setRemoving(p)} />
                </>
              ) : null}
            </SActions>
          </Card>
        );
      })}

      <ConfirmDialog
        open={!!editing}
        title={editing === 'new' ? 'Nova osoba u domaćinstvu' : 'Izmeni osobu'}
        description="Ova osoba nema svoju prijavu: vi podešavate njen plan i dobijate njena obaveštenja."
        confirmLabel="Sačuvaj"
        loading={save.isPending}
        confirmDisabled={!name.trim()}
        onConfirm={() => save.mutate()}
        onClose={() => setEditing(null)}
      >
        {save.isError ? <Alert tone="danger" message={errorMessage(save.error)} /> : null}
        <Input
          label="Ime"
          value={name}
          onChangeText={setName}
          autoFocus
          hint="Piše se na etiketi njenih/njegovih obroka."
        />
        <Input
          label="Ko je to? (opciono)"
          value={label}
          onChangeText={setLabel}
          placeholder="npr. Partnerka, Sin, Mama"
        />
        {editing === 'new' ? (
          <CopyChoices
            value={copyNew}
            onChange={setCopyNew}
            disabled={(part) =>
              part === 'ADDRESS' && !ownerHasAddress ? 'Još nemate sačuvanu adresu.' : null
            }
          />
        ) : null}
      </ConfirmDialog>
      <ConfirmDialog
        open={!!copying}
        title={`Preuzmi za: ${copying ? personName(copying) : ''}`}
        description="Kopiramo jednom; posle se podaci svake osobe menjaju odvojeno."
        confirmLabel="Preuzmi"
        loading={copy.isPending}
        confirmDisabled={!copyFrom || copyParts.length === 0}
        onConfirm={() => copy.mutate()}
        onClose={() => setCopying(null)}
      >
        {copy.isError ? <Alert tone="danger" message={errorMessage(copy.error)} /> : null}
        <Select
          label="Od koga"
          options={people
            .filter((o) => o.id !== copying?.id)
            .map((o) => ({ value: o.isOwner ? 'owner' : o.id, label: personName(o) }))}
          value={copyFrom}
          onChange={setCopyFrom}
        />
        <CopyChoices
          value={copyParts}
          onChange={setCopyParts}
          disabled={(part) =>
            part === 'ALLERGENS' && copying?.allergensDeclared
              ? 'Ova osoba je već odgovorila na pitanje o alergenima.'
              : null
          }
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={!!inviting}
        title={`Pozovi ${inviting ? personName(inviting) : ''} da preuzme profil`}
        description={HOUSEHOLD_INVITE_TEXT}
        confirmLabel="Pošalji poziv"
        loading={invite.isPending}
        confirmDisabled={!/^\S+@\S+\.\S+$/.test(inviteEmail.trim())}
        onConfirm={() => invite.mutate()}
        onClose={() => setInviting(null)}
      >
        {invite.isError ? <Alert tone="danger" message={errorMessage(invite.error)} /> : null}
        <Input
          label="E-pošta te osobe"
          value={inviteEmail}
          onChangeText={setInviteEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          hint="Postaje adresa za prijavu. Link važi 7 dana."
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={!!removing}
        title={`Ukloniti ${removing ? personName(removing) : ''}?`}
        description="Podaci o telu, alergeni i namirnice te osobe se brišu; porudžbine ostaju u istoriji. Osoba sa aktivnim planom ne može da se ukloni."
        confirmLabel="Ukloni"
        danger
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
        onClose={() => {
          remove.reset();
          setRemoving(null);
        }}
      >
        {remove.isError ? <Alert tone="danger" message={errorMessage(remove.error)} /> : null}
      </ConfirmDialog>
    </Screen>
  );
};

export default HouseholdScreen;
