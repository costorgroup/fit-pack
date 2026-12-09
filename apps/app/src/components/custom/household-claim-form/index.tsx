'use client';

import { unwrap } from '@fitpack/api-client';
import { setPasswordSchema, type TSetPasswordForm } from '@fitpack/contracts';
import { Alert, Button, Checkbox, Input, Spinner } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { publicEnv } from '@/lib/env';
import { apiErrorText, applyApiError } from '@/lib/form-errors';
import { useSession, useSetSession } from '@/lib/session';
import { SExternalLink, SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';

/**
 * A household member takes over their profile (ADR 020): the invited address becomes the
 * login, plan and history stay, and the person who invited them no longer manages it.
 */
export const HouseholdClaimForm = () => {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const session = useSession();
  const setSession = useSetSession();
  const [terms, setTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const info = useQuery({
    queryKey: ['household-claim', token],
    queryFn: () => unwrap(api.GET('/v1/auth/household-claim', { params: { query: { token } } })),
    enabled: token.length >= 20,
    retry: false,
  });
  const { register, handleSubmit, setError, formState } = useForm<TSetPasswordForm>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null);
    if (!terms) {
      setTermsError('Potrebna je saglasnost sa uslovima korišćenja i politikom privatnosti.');
      return;
    }
    try {
      await unwrap(
        api.POST('/v1/auth/household-claim', { body: { token, password, acceptTerms: true } }),
      );
      // Someone else may be signed in on this device (often the person who sent the invite).
      if (session.data) {
        await api.POST('/v1/auth/logout', { body: {} }).catch(() => undefined);
        setSession(null);
      }
      router.replace(
        `/login?claimed=1&email=${encodeURIComponent(info.data?.email ?? '')}` as Route,
      );
    } catch (error) {
      setFormError(applyApiError(error, setError, ['password']));
    }
  });

  if (token.length < 20 || info.isError) {
    return (
      <SForm method="post" as="div">
        <STitle>Preuzmite svoj profil</STitle>
        <Alert tone="danger">
          {info.isError
            ? `${apiErrorText(info.error)} Zamolite osobu koja vas je pozvala da pošalje novi poziv.`
            : 'Link nije potpun. Otvorite link iz poruke.'}
        </Alert>
        <STextLink href="/login">Prijava</STextLink>
      </SForm>
    );
  }
  if (!info.data) {
    return (
      <SForm method="post" as="div" aria-busy="true">
        <Spinner />
      </SForm>
    );
  }

  const { memberName, ownerName, email } = info.data;
  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Zdravo{memberName ? `, ${memberName}` : ''}!</STitle>
      <SLead>
        {ownerName} do sada vodi vaš profil. Postavite lozinku i profil postaje vaš nalog: adresa,
        alergeni, plan, kalendar i istorija ostaju, a {ownerName} ih više ne vidi i ne menja.
      </SLead>
      {session.data && (
        <Alert tone="info">
          Na ovom uređaju je prijavljen {session.data.email}. Posle preuzimanja ga odjavljujemo da
          biste se prijavili svojim nalogom.
        </Alert>
      )}
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input label="E-pošta za prijavu" value={email} readOnly autoComplete="username" />
      <Input
        label="Lozinka"
        type="password"
        autoComplete="new-password"
        hint="Najmanje 10 karaktera. Preporučujemo frazu od više reči."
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
        checked={terms}
        onChange={(e) => {
          setTerms(e.target.checked);
          setTermsError(null);
        }}
        error={termsError ?? undefined}
      />
      <Button type="submit" size="lg" fullWidth loading={formState.isSubmitting}>
        Preuzmi profil
      </Button>
      <SLinks>
        <STextLink href="/login">Već imate nalog? Prijava</STextLink>
      </SLinks>
    </SForm>
  );
};
