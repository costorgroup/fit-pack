'use client';

import { unwrap } from '@fitpack/api-client';
import { loginSchema, type TLoginForm } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { homeFor, safeNext } from '@/lib/routes';
import { useRedirectIfSignedIn, useSetSession } from '@/lib/session';
import { SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';
import type { TLoginFormProps } from './types';

export const LoginForm = ({ registrationEnabled }: TLoginFormProps) => {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useSetSession();
  const [formError, setFormError] = useState<string | null>(null);
  useRedirectIfSignedIn((me) =>
    router.replace(safeNext(params.get('next'), homeFor(me.onboardingState))),
  );
  const { register, handleSubmit, setError, formState } = useForm<TLoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params.get('email') ?? '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await unwrap(api.POST('/v1/auth/login', { body: values }));
      setSession(result.user);
      router.replace(safeNext(params.get('next'), homeFor(result.user.onboardingState)));
    } catch (error) {
      setFormError(applyApiError(error, setError, ['email', 'password']));
    }
  });

  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Prijava</STitle>
      <SLead>Prijavite se da biste upravljali planom, obrocima i dostavama.</SLead>
      {params.get('claimed') === '1' && (
        <Alert tone="success">
          Profil je vaš. Prijavite se lozinkom koju ste upravo postavili.
        </Alert>
      )}
      {params.get('reset') === '1' && (
        <Alert tone="success">Lozinka je promenjena. Prijavite se novom lozinkom.</Alert>
      )}
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="E-pošta"
        type="email"
        autoComplete="email"
        {...register('email')}
        error={formState.errors.email?.message}
      />
      <Input
        label="Lozinka"
        type="password"
        autoComplete="current-password"
        {...register('password')}
        error={formState.errors.password?.message}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={formState.isSubmitting}
        loadingLabel="Prijava…"
      >
        Prijavi se
      </Button>
      <SLinks>
        <STextLink href="/forgot-password">Zaboravljena lozinka?</STextLink>
        {registrationEnabled && <STextLink href="/register">Napravi nalog</STextLink>}
      </SLinks>
    </SForm>
  );
};
