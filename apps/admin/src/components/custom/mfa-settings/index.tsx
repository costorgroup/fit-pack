'use client';

import { type TMfaSetup, unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { ME_QUERY_KEY } from '@/lib/session';
import { SMuted, SNum, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { QrCode } from './qr-code';
import { SCodes, SSecret } from './styles';

const KEY = ['me', 'mfa'] as const;
const groups = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

/** Staff two-factor sign-in (TOTP) enrollment (spec Phase 7: admin MFA, ADR 013). */
export const MfaSettings = () => {
  const queryClient = useQueryClient();
  const [setup, setSetup] = useState<TMfaSetup | null>(null);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const status = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET('/v1/me/mfa')) });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: KEY });
    void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
  };
  const begin = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/mfa/setup')),
    onSuccess: setSetup,
  });
  const confirm = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/mfa/confirm', { body: { code: code.trim() } })),
    onSuccess: (r) => {
      setRecovery(r.recoveryCodes);
      setSetup(null);
      setCode('');
      refresh();
    },
  });
  const disable = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/mfa/disable', { body: { code: code.trim() } })),
    onSuccess: () => {
      setCode('');
      refresh();
    },
  });
  const error = begin.error ?? confirm.error ?? disable.error;
  if (status.isPending) return <Skeleton height={200} />;
  if (status.error) return <Alert tone="danger">{errorMessage(status.error)}</Alert>;
  const s = status.data;

  return (
    <SStack>
      {error && (
        <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
      )}
      {recovery && (
        <Alert tone="success" title="Potvrda u dva koraka je uključena">
          Sačuvajte rezervne kodove na sigurnom mestu (svaki važi jednom, ako izgubite telefon).
          Više ih nećemo prikazati.
          <SCodes>
            {recovery.map((c) => (
              <li key={c}>
                <SNum>{c}</SNum>
              </li>
            ))}
          </SCodes>
        </Alert>
      )}
      <Card as="section" padding="lg" aria-labelledby="mfa">
        <SStack $gap={4}>
          <SSectionHeader>
            <div>
              <SSectionTitle id="mfa">Potvrda u dva koraka</SSectionTitle>
              <p>
                Posle lozinke unosite 6-cifreni kod iz aplikacije za potvrdu (Google Authenticator,
                Microsoft Authenticator, 1Password…).
                {s.required && ' Za zaposlene je obavezna.'}
              </p>
            </div>
            <Badge tone={s.enabled ? 'success' : s.required ? 'danger' : 'neutral'}>
              {s.enabled ? 'Uključena' : 'Isključena'}
            </Badge>
          </SSectionHeader>
          {s.enabled ? (
            <>
              <SMuted>
                Uključena {s.enabledAt ? formatInstant(s.enabledAt) : ''} · rezervnih kodova:{' '}
                {s.recoveryCodesLeft}
              </SMuted>
              {!s.required && (
                <SRow>
                  <Input
                    label="Kod za isključivanje"
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                  <Button
                    variant="danger-soft"
                    onClick={() => disable.mutate()}
                    loading={disable.isPending}
                    disabled={code.length !== 6}
                  >
                    Isključi
                  </Button>
                </SRow>
              )}
            </>
          ) : setup ? (
            <SStack $gap={3}>
              <p>
                1. U aplikaciji (npr. Google Authenticator: „+” → „Skeniraj QR kôd”) skenirajte kôd:
              </p>
              <QrCode
                value={setup.otpauthUrl}
                label="QR kôd za aplikaciju za potvrdu u dva koraka"
              />
              <SMuted>
                Ne možete da skenirate? Izaberite „Unesi ključ za podešavanje” i upišite:
              </SMuted>
              <SSecret aria-label="Tajni ključ">{groups(setup.secret)}</SSecret>
              <SMuted>
                Na telefonu na kome je aplikacija instalirana možete otvoriti i{' '}
                <a href={setup.otpauthUrl}>vezu za aplikaciju</a>.
              </SMuted>
              <p>2. Upišite kod koji aplikacija prikazuje:</p>
              <SRow>
                <Input
                  label="Kod iz aplikacije"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
                <Button
                  onClick={() => confirm.mutate()}
                  loading={confirm.isPending}
                  disabled={code.length !== 6}
                >
                  Potvrdi i uključi
                </Button>
              </SRow>
            </SStack>
          ) : (
            <SRow>
              <Button onClick={() => begin.mutate()} loading={begin.isPending}>
                Podesi aplikaciju za potvrdu
              </Button>
            </SRow>
          )}
        </SStack>
      </Card>
    </SStack>
  );
};
