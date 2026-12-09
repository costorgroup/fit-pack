'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { loginSchema, type TLoginForm } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { safeNext } from '@/lib/routes';
import { useRedirectIfSignedIn, useSetSession } from '@/lib/session';
import { SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';

export const StaffLoginForm = () => {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useSetSession();
  const [formError, setFormError] = useState<string | null>(null);
  // Two-factor step: shown after the password when the account has it enabled.
  const [needsCode, setNeedsCode] = useState(false);
  const [otp, setOtp] = useState('');
  useRedirectIfSignedIn(() => router.replace(safeNext(params.get('next'), '/dashboard')));
  const { register, handleSubmit, setError, formState } = useForm<TLoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const body = needsCode ? { ...values, otp: otp.trim() } : values;
      const result = await unwrap(api.POST('/v1/auth/login', { body }));
      setSession(result.user);
      router.replace(
        result.user.mfaEnrollmentRequired
          ? '/account/two-step'
          : safeNext(params.get('next'), '/dashboard'),
      );
    } catch (error) {
      if (error instanceof ApiError && error.code === 'MFA_REQUIRED') {
        setFormError(needsCode ? error.message : null);
        setNeedsCode(true);
        return;
      }
      setFormError(applyApiError(error, setError, ['email', 'password']));
    }
  });

  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Administracija</STitle>
      <SLead>Prijava za zaposlene.</SLead>
      {params.get('done') === '1' && (
        <Alert tone="success">Lozinka je postavljena. Prijavite se.</Alert>
      )}
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="E-pošta"
        type="email"
        autoComplete="username"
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
      {needsCode && (
        <Input
          label="Kod iz aplikacije za potvrdu"
          hint="6 cifara iz aplikacije (npr. Google Authenticator) ili rezervni kod XXXX-XXXX."
          autoComplete="one-time-code"
          inputMode="text"
          autoFocus
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
        />
      )}
      <Button type="submit" size="lg" fullWidth loading={formState.isSubmitting}>
        Prijavi se
      </Button>
      <SLinks>
        <STextLink href="/forgot-password">Zaboravljena lozinka?</STextLink>
      </SLinks>
    </SForm>
  );
};
