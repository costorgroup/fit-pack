'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { loginSchema, type TLoginForm } from '@fitpack/contracts';
import { Alert, Button, Input, PinInput } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { safeNext } from '@/lib/routes';
import { useRedirectIfSignedIn, useSetSession } from '@/lib/session';
import { SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';

const CODE_LENGTH = 6;
const RECOVERY_CODE = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/;
/** Recovery codes are stored as XXXX-XXXX; accept them typed without the dash too. */
const recoveryValue = (raw: string) =>
  raw
    .trim()
    .toUpperCase()
    .replace(/^([A-Z0-9]{4})-?([A-Z0-9]{4})$/, '$1-$2');

/**
 * Staff sign-in in two steps: e-mail and password, then (for accounts with two-step sign-in)
 * only the 6-digit code, or a recovery code. The API checks both together on the second call.
 */
export const StaffLoginForm = () => {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useSetSession();
  const [formError, setFormError] = useState<string | null>(null);
  /** Credentials kept in memory for the code step; cleared when going back. */
  const [pending, setPending] = useState<TLoginForm | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [recovery, setRecovery] = useState('');
  const [verifying, setVerifying] = useState(false);
  /** Bumped after a wrong code: the boxes start over with the cursor in the first one. */
  const [attempt, setAttempt] = useState(0);
  useRedirectIfSignedIn(() => router.replace(safeNext(params.get('next'), '/dashboard')));
  const { register, handleSubmit, setError, formState } = useForm<TLoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const signIn = async (body: TLoginForm & { otp?: string }) => {
    const result = await unwrap(api.POST('/v1/auth/login', { body }));
    setSession(result.user);
    router.replace(
      result.user.mfaEnrollmentRequired
        ? '/account/two-step'
        : safeNext(params.get('next'), '/dashboard'),
    );
  };

  const onCredentials = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signIn(values);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'MFA_REQUIRED') {
        setPending(values);
        return;
      }
      setFormError(applyApiError(error, setError, ['email', 'password']));
    }
  });

  const verify = async (otp: string) => {
    if (!pending || verifying) return;
    setFormError(null);
    setVerifying(true);
    try {
      await signIn({ ...pending, otp });
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Prijava nije uspela.');
      setCode('');
      setRecovery('');
      setVerifying(false);
      setAttempt((n) => n + 1);
    }
  };

  const back = () => {
    setPending(null);
    setCode('');
    setRecovery('');
    setUseRecovery(false);
    setFormError(null);
  };

  if (pending) {
    const canSubmit = useRecovery
      ? RECOVERY_CODE.test(recovery.trim())
      : code.length === CODE_LENGTH;
    return (
      <SForm
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) void verify(useRecovery ? recoveryValue(recovery) : code);
        }}
      >
        <STitle>Potvrda u dva koraka</STitle>
        <SLead>
          {useRecovery
            ? 'Upišite jedan od rezervnih kodova koje ste sačuvali (oblik XXXX-XXXX).'
            : 'Upišite 6-cifreni kod iz aplikacije za potvrdu (npr. Google Authenticator).'}{' '}
          Prijava kao <strong>{pending.email}</strong>.
        </SLead>
        {formError && <Alert tone="danger">{formError}</Alert>}
        {useRecovery ? (
          <Input
            key={`recovery-${attempt}`}
            label="Rezervni kod"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            autoFocus
            value={recovery}
            onChange={(e) => setRecovery(e.target.value.toUpperCase())}
          />
        ) : (
          <PinInput
            key={`code-${attempt}`}
            label="Kod iz aplikacije"
            hideLabel
            autoFocus
            value={code}
            onChange={setCode}
            onComplete={(value) => void verify(value)}
            disabled={verifying}
          />
        )}
        <Button type="submit" size="lg" fullWidth loading={verifying} disabled={!canSubmit}>
          Potvrdi
        </Button>
        <SLinks>
          <Button type="button" variant="ghost" size="sm" onClick={back}>
            Nazad
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setUseRecovery((v) => !v);
              setFormError(null);
            }}
          >
            {useRecovery ? 'Koristi kod iz aplikacije' : 'Koristi rezervni kod'}
          </Button>
        </SLinks>
      </SForm>
    );
  }

  return (
    <SForm method="post" onSubmit={onCredentials} noValidate>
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
      <Button type="submit" size="lg" fullWidth loading={formState.isSubmitting}>
        Prijavi se
      </Button>
      <SLinks>
        <STextLink href="/forgot-password">Zaboravljena lozinka?</STextLink>
      </SLinks>
    </SForm>
  );
};
