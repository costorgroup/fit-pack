'use client';

import { unwrap } from '@fitpack/api-client';
import { changePasswordSchema, type TChangePasswordForm } from '@fitpack/contracts';
import { Alert, Button, Card, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { useSetSession } from '@/lib/session';
import { SForm, SRow } from '../form-layout';
import { SActions, SCardTitle, SHint, SSession, SSessionList } from './styles';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const CLIENT_LABELS: Record<string, string> = {
  WEB: 'Veb aplikacija',
  MOBILE: 'Mobilna aplikacija',
  ADMIN: 'Administracija',
  OTHER: 'Drugo',
};

export const PasswordCard = () => {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState, reset } = useForm<TChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(api.POST('/v1/auth/change-password', { body: values }));
      setDone(true);
      reset();
    } catch (error) {
      setFormError(applyApiError(error, setError, ['currentPassword', 'newPassword']));
    }
  });
  return (
    <Card as="section">
      <SCardTitle>Lozinka</SCardTitle>
      <SForm method="post" onSubmit={onSubmit} noValidate>
        {done && <Alert tone="success">Lozinka je promenjena. Ostali uređaji su odjavljeni.</Alert>}
        {formError && <Alert tone="danger">{formError}</Alert>}
        <SRow>
          <Input
            label="Trenutna lozinka"
            type="password"
            autoComplete="current-password"
            {...register('currentPassword')}
            error={formState.errors.currentPassword?.message}
          />
          <Input
            label="Nova lozinka"
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
            error={formState.errors.newPassword?.message}
          />
        </SRow>
        <SActions>
          <Button type="submit" variant="secondary" loading={formState.isSubmitting}>
            Promeni lozinku
          </Button>
        </SActions>
      </SForm>
    </Card>
  );
};

export const SessionsCard = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const setSession = useSetSession();
  const sessions = useQuery({
    queryKey: ['me', 'sessions'],
    queryFn: () => unwrap(api.GET('/v1/me/sessions')),
  });
  const revoke = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/me/sessions/{sessionId}', { params: { path: { sessionId: id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] }),
  });
  const logout = useMutation({
    mutationFn: (all: boolean) =>
      unwrap(all ? api.POST('/v1/auth/logout-all') : api.POST('/v1/auth/logout', { body: {} })),
    onSettled: () => {
      setSession(null);
      router.replace('/login');
    },
  });
  return (
    <Card as="section">
      <SCardTitle>Prijavljeni uređaji</SCardTitle>
      <SHint>Odjavite uređaje koje ne prepoznajete.</SHint>
      <SSessionList>
        {sessions.data?.map((s) => (
          <SSession key={s.id}>
            <span>
              <strong>{s.deviceLabel}</strong>
              {' · '}
              {CLIENT_LABELS[s.clientType] ?? s.clientType}
              {s.current ? ' · ovaj uređaj' : ''} · poslednja aktivnost {formatDate(s.lastUsedAt)}
            </span>
            {!s.current && (
              <Button
                variant="ghost"
                onClick={() => revoke.mutate(s.id)}
                loading={revoke.isPending && revoke.variables === s.id}
              >
                Odjavi
              </Button>
            )}
          </SSession>
        ))}
      </SSessionList>
      <SActions style={{ marginTop: 16 }}>
        <Button
          variant="secondary"
          onClick={() => logout.mutate(false)}
          loading={logout.isPending && logout.variables === false}
        >
          Odjavi se
        </Button>
        <Button
          variant="danger"
          onClick={() => logout.mutate(true)}
          loading={logout.isPending && logout.variables === true}
        >
          Odjavi sve uređaje
        </Button>
      </SActions>
    </Card>
  );
};
