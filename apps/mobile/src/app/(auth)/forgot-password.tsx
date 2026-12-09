import { unwrap } from '@fitpack/api-client';
import { emailSchema, type TEmailForm } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Screen } from '@/components/custom/screen';
import { SLead, STitle } from '@/components/custom/form-layout';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const ForgotPasswordScreen = () => {
  const [sent, setSent] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<TEmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      setSent((await unwrap(api.POST('/v1/auth/forgot-password', { body: values }))).message);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });
  return (
    <Screen>
      <STitle accessibilityRole="header">Zaboravljena lozinka</STitle>
      <SLead>Poslaćemo link za novu lozinku. Otvorite ga na telefonu ili računaru.</SLead>
      {sent ? <Alert tone="success" message={sent} /> : null}
      {formError ? <Alert tone="danger" message={formError} /> : null}
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            label="E-pošta"
            value={field.value}
            onChangeText={field.onChange}
            keyboardType="email-address"
            autoCapitalize="none"
            error={formState.errors.email?.message}
          />
        )}
      />
      <Button
        label="Pošalji link"
        fullWidth
        loading={formState.isSubmitting}
        onPress={() => void onSubmit()}
      />
    </Screen>
  );
};

export default ForgotPasswordScreen;
