'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { type TVerifyCodeForm, verifyCodeSchema } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, Button, ButtonLink, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { ME_QUERY_KEY } from '@/lib/session';
import { SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';

type TStatus = 'idle' | 'verifying' | 'verified' | 'failed';

/** Verifies by link token automatically, or by the 6-digit code typed by the user. */
export const VerifyEmailPanel = () => {
  const params = useSearchParams();
  const token = params.get('token');
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<TStatus>(token ? 'verifying' : 'idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const started = useRef(false);
  const { register, handleSubmit, setError, formState, getValues, trigger } =
    useForm<TVerifyCodeForm>({
      resolver: zodResolver(verifyCodeSchema),
      defaultValues: { email: params.get('email') ?? '', code: '' },
    });

  const onVerified = () => {
    setStatus('verified');
    void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
  };

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    unwrap(api.POST('/v1/auth/verify-email', { body: { token } }))
      .then(onVerified)
      .catch(() => setStatus('failed'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(api.POST('/v1/auth/verify-email', { body: values }));
      onVerified();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'TOKEN_INVALID'
          ? error.message
          : applyApiError(error, setError, ['email', 'code']),
      );
    }
  });

  const resend = async () => {
    if (!(await trigger('email'))) return;
    await unwrap(
      api.POST('/v1/auth/resend-verification', { body: { email: getValues('email') } }),
    ).catch(() => undefined);
    setResent(true);
  };

  if (status === 'verifying') return <SLead aria-busy="true">{t('common.loading')}</SLead>;
  if (status === 'verified') {
    return (
      <SForm method="post" as="div">
        <STitle>E-pošta je potvrđena</STitle>
        <Alert tone="success">Hvala! Nalog je potvrđen.</Alert>
        <ButtonLink href="/login" size="lg" fullWidth>
          Nastavi
        </ButtonLink>
      </SForm>
    );
  }

  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Potvrdite e-poštu</STitle>
      {status === 'failed' ? (
        <Alert tone="danger">
          Link nije ispravan ili je istekao. Unesite kod iz poruke ili zatražite novi.
        </Alert>
      ) : (
        <SLead>
          Poslali smo vam poruku sa linkom i šestocifrenim kodom. Kliknite link ili unesite kod
          ovde.
        </SLead>
      )}
      {formError && <Alert tone="danger">{formError}</Alert>}
      {resent && <Alert tone="success">Ako nalog čeka potvrdu, poslali smo novu poruku.</Alert>}
      <Input
        label="E-pošta"
        type="email"
        autoComplete="email"
        {...register('email')}
        error={formState.errors.email?.message}
      />
      <Input
        label="Kod iz poruke"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        {...register('code')}
        error={formState.errors.code?.message}
      />
      <Button type="submit" size="lg" fullWidth loading={formState.isSubmitting}>
        Potvrdi
      </Button>
      <SLinks>
        <Button variant="ghost" onClick={resend}>
          Pošalji ponovo
        </Button>
        <STextLink href="/login">Nazad na prijavu</STextLink>
      </SLinks>
    </SForm>
  );
};
