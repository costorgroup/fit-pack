'use client';

import { unwrap } from '@fitpack/api-client';
import { registerSchema, type TRegisterForm } from '@fitpack/contracts';
import { Alert, Button, Checkbox, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { publicEnv } from '@/lib/env';
import { applyApiError } from '@/lib/form-errors';
import { homeFor } from '@/lib/routes';
import { useRedirectIfSignedIn } from '@/lib/session';
import { SExternalLink, SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';

export const RegisterForm = () => {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  useRedirectIfSignedIn((me) => router.replace(homeFor(me.onboardingState)));
  const { register, handleSubmit, setError, formState } = useForm<TRegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      acceptTerms: false as unknown as true,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(api.POST('/v1/auth/register', { body: values }));
      router.push(
        `/verify-email?email=${encodeURIComponent(values.email.trim().toLowerCase())}` as Route,
      );
    } catch (error) {
      setFormError(
        applyApiError(error, setError, ['email', 'password', 'displayName', 'acceptTerms']),
      );
    }
  });

  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Registracija</STitle>
      <SLead>Posle registracije potvrdite e-poštu kodom ili linkom koji vam šaljemo.</SLead>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="Ime (opciono)"
        autoComplete="given-name"
        {...register('displayName')}
        error={formState.errors.displayName?.message}
      />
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
        autoComplete="new-password"
        hint="Najmanje 10 karaktera. Preporučujemo frazu od više reči."
        {...register('password')}
        error={formState.errors.password?.message}
      />
      <Checkbox
        label={
          <>
            Prihvatam{' '}
            <SExternalLink href={`${publicEnv.websiteUrl}/terms`} target="_blank" rel="noopener">
              uslove korišćenja
            </SExternalLink>{' '}
            i{' '}
            <SExternalLink href={`${publicEnv.websiteUrl}/privacy`} target="_blank" rel="noopener">
              politiku privatnosti
            </SExternalLink>
            .
          </>
        }
        {...register('acceptTerms')}
        error={formState.errors.acceptTerms?.message}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={formState.isSubmitting}
        loadingLabel="Slanje…"
      >
        Napravi nalog
      </Button>
      <SLinks>
        <span>Već imate nalog?</span>
        <STextLink href="/login">Prijavite se</STextLink>
      </SLinks>
    </SForm>
  );
};
