'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { registerSchema, type TRegisterForm } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, Button, Checkbox, Input, Skeleton } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { publicEnv } from '@/lib/env';
import { applyApiError } from '@/lib/form-errors';
import { useActiveLegalDocuments } from '@/lib/legal';
import { savePlanIntent } from '@/lib/plan-intent';
import { homeFor } from '@/lib/routes';
import { useRedirectIfSignedIn } from '@/lib/session';
import { SExternalLink, SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';
import { LegalAgreement } from '../legal-agreement';

export const RegisterForm = () => {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  useRedirectIfSignedIn((me) => router.replace(homeFor(me.onboardingState)));
  // Also for a signed-in customer who has not finished the questions.
  useEffect(() => savePlanIntent(new URLSearchParams(window.location.search)), []);
  const legal = useActiveLegalDocuments();
  const required = (legal.data ?? []).filter((doc) => doc.requiredAction !== 'NONE');
  const [agreed, setAgreed] = useState<Record<string, boolean>>({});
  const { register, handleSubmit, setError, setValue, formState } = useForm<TRegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      acceptTerms: false as unknown as true,
    },
  });

  const agree = (id: string, value: boolean) => {
    const next = { ...agreed, [id]: value };
    setAgreed(next);
    // The documents in force replace the single box: all of them must be confirmed.
    setValue('acceptTerms', required.every((doc) => next[doc.id]) as true, {
      shouldValidate: formState.isSubmitted,
    });
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(
        api.POST('/v1/auth/register', {
          body: {
            ...values,
            // The exact versions shown, so a version published meanwhile is caught (ADR 037).
            legalAcceptances: required.map((doc) => ({
              documentVersionId: doc.id,
              action: doc.requiredAction as 'ACCEPTED' | 'ACKNOWLEDGED',
            })),
          },
        }),
      );
      router.push(
        `/verify-email?email=${encodeURIComponent(values.email.trim().toLowerCase())}` as Route,
      );
    } catch (error) {
      if (error instanceof ApiError && error.code === 'LEGAL_VERSION_STALE') {
        setAgreed({});
        setValue('acceptTerms', false as unknown as true);
        await legal.refetch();
        setFormError(t('legal.stale'));
        return;
      }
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
      {legal.isPending ? (
        <Skeleton height={96} />
      ) : required.length > 0 ? (
        <LegalAgreement
          documents={required}
          checked={agreed}
          onChange={agree}
          error={
            formState.errors.acceptTerms
              ? 'Potvrdite oba dokumenta da biste otvorili nalog.'
              : undefined
          }
        />
      ) : (
        // No documents in force (development only: production refuses sign-up without them).
        <Checkbox
          label={
            <>
              Prihvatam{' '}
              <SExternalLink href={`${publicEnv.websiteUrl}/terms`} target="_blank" rel="noopener">
                uslove korišćenja
              </SExternalLink>{' '}
              i{' '}
              <SExternalLink
                href={`${publicEnv.websiteUrl}/privacy`}
                target="_blank"
                rel="noopener"
              >
                politiku privatnosti
              </SExternalLink>
              .
            </>
          }
          {...register('acceptTerms')}
          error={formState.errors.acceptTerms?.message}
        />
      )}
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
