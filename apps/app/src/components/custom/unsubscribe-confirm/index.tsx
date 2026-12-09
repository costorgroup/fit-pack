'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Spinner } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SLead, SLinks, STextLink, STitle } from '../form-layout';

/**
 * Unsubscribe from one kind of optional e-mail (ADR 031). Opened from the e-mail's
 * "Unsubscribe" link: the visit itself changes nothing, the button does.
 */
export const UnsubscribeConfirm = () => {
  const token = useSearchParams().get('token') ?? '';
  const query = { params: { query: { token } } };
  const info = useQuery({
    queryKey: ['unsubscribe', token],
    queryFn: () => unwrap(api.GET('/v1/email/unsubscribe/info', query)),
    enabled: token.length > 40,
    retry: false,
  });
  const off = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/email/unsubscribe', query)),
  });
  const done = off.data?.off ?? info.data?.off;

  return (
    <>
      <STitle>Odjava sa e-pošte</STitle>
      {token.length <= 40 || info.isError ? (
        <Alert tone="danger">
          {info.isError ? apiErrorText(info.error) : 'Link za odjavu nije ispravan.'}
        </Alert>
      ) : !info.data ? (
        <Spinner label="Učitavanje" />
      ) : done ? (
        <Alert tone="success" title="Odjavljeni ste">
          Više vam ne šaljemo: {info.data.label.toLowerCase()}. Potvrde porudžbina i plaćanja i
          dalje stižu.
        </Alert>
      ) : (
        <>
          <SLead>
            Ne želite više da dobijate: <strong>{info.data.label.toLowerCase()}</strong>? Ostala
            obaveštenja i potvrde porudžbina stižu kao i do sada.
          </SLead>
          {off.isError && <Alert tone="danger">{apiErrorText(off.error)}</Alert>}
          <Button onClick={() => off.mutate()} loading={off.isPending} fullWidth>
            Odjavi me
          </Button>
        </>
      )}
      <SLinks>
        <STextLink href="/profile/notifications">Sva podešavanja obaveštenja</STextLink>
      </SLinks>
    </>
  );
};
