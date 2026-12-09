import { unwrap } from '@fitpack/api-client';
import { type TVerifyCodeForm, verifyCodeSchema } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Screen } from '@/components/custom/screen';
import { SLead, STitle } from '@/components/custom/form-layout';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const VerifyScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { control, handleSubmit, formState, getValues, trigger } = useForm<TVerifyCodeForm>({
    resolver: zodResolver(verifyCodeSchema),
    defaultValues: { email: params.email ?? '', code: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(api.POST('/v1/auth/verify-email', { body: values }));
      router.replace('/login');
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  const resend = async () => {
    if (!(await trigger('email'))) return;
    await api
      .POST('/v1/auth/resend-verification', { body: { email: getValues('email') } })
      .catch(() => undefined);
    setNotice('Ako nalog čeka potvrdu, poslali smo novu poruku.');
  };

  return (
    <Screen>
      <STitle accessibilityRole="header">Unesite kod</STitle>
      <SLead>Poslali smo vam poruku sa šestocifrenim kodom.</SLead>
      {formError ? <Alert tone="danger" message={formError} /> : null}
      {notice ? <Alert tone="success" message={notice} /> : null}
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
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <Input
            label="Kod"
            value={field.value}
            onChangeText={field.onChange}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            error={formState.errors.code?.message}
          />
        )}
      />
      <Button
        label="Potvrdi"
        fullWidth
        loading={formState.isSubmitting}
        onPress={() => void onSubmit()}
      />
      <Button label="Pošalji ponovo" variant="ghost" onPress={resend} />
    </Screen>
  );
};

export default VerifyScreen;
