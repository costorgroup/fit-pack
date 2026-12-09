'use client';

import { type TMe, unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert, Button, Card, Input } from '@fitpack/ui-web';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { ME_QUERY_KEY, useSession } from '@/lib/session';
import { SForm, SRow } from '../form-layout';
import { SActions, SCardTitle } from './styles';

const ProfileCard = ({ me }: { me: TMe }) => {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<{
    displayName: string;
    phone: string;
  }>({
    defaultValues: { displayName: me.displayName ?? '', phone: me.phoneE164 ?? '' },
  });
  const onSubmit = handleSubmit(async (values) => {
    setSaved(false);
    setFormError(null);
    try {
      const next = await unwrap(api.PATCH('/v1/me', { body: values }));
      queryClient.setQueryData(ME_QUERY_KEY, next);
      setSaved(true);
    } catch (error) {
      setFormError(applyApiError(error, setError, ['displayName', 'phone']));
    }
  });
  return (
    <Card as="section">
      <SCardTitle>Lični podaci</SCardTitle>
      <SForm method="post" onSubmit={onSubmit} noValidate>
        {saved && <Alert tone="success">Sačuvano.</Alert>}
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Input
          label="E-pošta"
          value={me.email}
          readOnly
          hint={me.emailVerified ? 'Potvrđena' : 'Nije potvrđena'}
        />
        <SRow>
          <Input
            label="Ime"
            {...register('displayName')}
            error={formState.errors.displayName?.message}
          />
          <Input
            label="Telefon"
            type="tel"
            placeholder="064 123 4567"
            {...register('phone')}
            error={formState.errors.phone?.message}
          />
        </SRow>
        <SActions>
          <Button type="submit" loading={formState.isSubmitting}>
            {t('common.save')}
          </Button>
        </SActions>
      </SForm>
    </Card>
  );
};

/** Lični podaci for the signed-in customer. */
export const AccountDetails = () => {
  const { data: me } = useSession();
  return me ? <ProfileCard me={me} /> : null;
};
