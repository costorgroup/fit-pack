'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SLead, SLinks, STextLink, STitle } from '../form-layout';

/**
 * "Nisam bio ja" (ADR 033), from the new-device e-mail. Opening the link changes nothing; the
 * button signs every device out and sends a new-password link.
 */
export const NotMeConfirm = () => {
  const token = useSearchParams().get('token') ?? '';
  const notMe = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/not-me', { body: { token } })),
  });
  return (
    <>
      <STitle>Nisam bio ja</STitle>
      {notMe.isSuccess ? (
        <Alert tone="success" title="Svi uređaji su odjavljeni">
          Poslali smo vam e-poruku sa linkom za novu lozinku. Izaberite lozinku koju ne koristite
          nigde drugde.
        </Alert>
      ) : (
        <>
          <SLead>
            Ako se niste vi prijavili, odjavićemo vaš nalog sa svih uređaja i poslati vam link za
            novu lozinku. Neko možda zna vašu lozinku.
          </SLead>
          {notMe.isError && <Alert tone="danger">{apiErrorText(notMe.error)}</Alert>}
          <Button
            variant="danger"
            fullWidth
            onClick={() => notMe.mutate()}
            loading={notMe.isPending}
            disabled={token.length < 60}
          >
            Odjavi sve uređaje i promeni lozinku
          </Button>
        </>
      )}
      <SLinks>
        <STextLink href="/login">Nazad na prijavu</STextLink>
      </SLinks>
    </>
  );
};
