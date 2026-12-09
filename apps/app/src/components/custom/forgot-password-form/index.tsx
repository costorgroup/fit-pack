'use client';

import { unwrap } from '@fitpack/api-client';
import { emailSchema, type TEmailForm } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { SForm, SLead, SLinks, STextLink, STitle } from '../form-layout';

export const ForgotPasswordForm = () => {
  const [sent, setSent] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<TEmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await unwrap(api.POST('/v1/auth/forgot-password', { body: values }));
      setSent(result.message);
    } catch (error) {
      setFormError(applyApiError(error, setError, ['email']));
    }
  });

  return (
    <SForm method="post" onSubmit={onSubmit} noValidate>
      <STitle>Zaboravljena lozinka</STitle>
      <SLead>Unesite e-poštu naloga. Poslaćemo link za postavljanje nove lozinke.</SLead>
      {sent && <Alert tone="success">{sent}</Alert>}
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Input
        label="E-pošta"
        type="email"
        autoComplete="email"
        {...register('email')}
        error={formState.errors.email?.message}
      />
      <Button type="submit" size="lg" fullWidth loading={formState.isSubmitting}>
        Pošalji link
      </Button>
      <SLinks>
        <STextLink href="/login">Nazad na prijavu</STextLink>
      </SLinks>
    </SForm>
  );
};
