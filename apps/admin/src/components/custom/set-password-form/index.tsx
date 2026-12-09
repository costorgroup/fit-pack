'use client';

import { unwrap } from '@fitpack/api-client';
import { setPasswordSchema, type TSetPasswordForm } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';
import type { TSetPasswordFormProps } from './types';

export const SetPasswordForm = ({ mode }: TSetPasswordFormProps) => {
  const router = useRouter();
  const token = useSearchParams().get('token');
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<TSetPasswordForm>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null);
    try {
      const body = { token: token ?? '', password };
      await unwrap(
        mode === 'accept-invite'
          ? api.POST('/v1/auth/accept-invite', { body })
          : api.POST('/v1/auth/reset-password', { body }),
      );
      router.replace('/login?done=1');
    } catch (error) {
      setFormError(applyApiError(error, setError, ['password']));
    }
  });

  const title = mode === 'accept-invite' ? 'Dobro došli' : 'Nova lozinka';
  if (!token) {
    return (
      <SForm method="post" as="div">
        <STitle>{title}</STitle>
        <Alert tone="danger">Link nije potpun. Otvorite link iz poruke.</Alert>
      </SForm>
    );
  }
  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>{title}</STitle>
      <SLead>
        {mode === 'accept-invite'
          ? 'Postavite lozinku za pristup administraciji.'
          : 'Posle promene bićete odjavljeni sa svih uređaja.'}
      </SLead>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="Lozinka"
        type="password"
        autoComplete="new-password"
        hint="Najmanje 10 karaktera."
        {...register('password')}
        error={formState.errors.password?.message}
      />
      <Input
        label="Ponovite lozinku"
        type="password"
        autoComplete="new-password"
        {...register('confirm')}
        error={formState.errors.confirm?.message}
      />
      <Button type="submit" size="lg" fullWidth loading={formState.isSubmitting}>
        Sačuvaj lozinku
      </Button>
      <SLinks>
        <STextLink href="/login">Nazad na prijavu</STextLink>
      </SLinks>
    </SForm>
  );
};
