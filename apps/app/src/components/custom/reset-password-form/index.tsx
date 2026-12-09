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

export const ResetPasswordForm = () => {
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
      await unwrap(api.POST('/v1/auth/reset-password', { body: { token: token ?? '', password } }));
      router.replace('/login?reset=1');
    } catch (error) {
      setFormError(applyApiError(error, setError, ['password']));
    }
  });

  if (!token) {
    return (
      <SForm method="post" as="div">
        <STitle>Nova lozinka</STitle>
        <Alert tone="danger">Link nije potpun. Otvorite link iz poruke ili zatražite novi.</Alert>
        <STextLink href="/forgot-password">Zatraži novi link</STextLink>
      </SForm>
    );
  }

  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Nova lozinka</STitle>
      <SLead>Posle promene bićete odjavljeni sa svih uređaja.</SLead>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="Nova lozinka"
        type="password"
        autoComplete="new-password"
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
        <STextLink href="/forgot-password">Zatraži novi link</STextLink>
      </SLinks>
    </SForm>
  );
};
