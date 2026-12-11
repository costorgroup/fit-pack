import { unwrap } from '@fitpack/api-client';
import { registerSchema, type TRegisterForm } from '@fitpack/contracts';
import { Alert, Button, Checkbox, Input } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { RegistrationClosed } from '@/components/custom/registration-closed';
import { Screen } from '@/components/custom/screen';
import { SLead, STitle } from '@/components/custom/form-layout';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { usePublicFeatures } from '@/lib/use-public-features';

const RegisterScreen = () => {
  const router = useRouter();
  const { registrationEnabled } = usePublicFeatures();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<TRegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      acceptTerms: false as unknown as true,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(api.POST('/v1/auth/register', { body: values }));
      router.replace({ pathname: '/verify', params: { email: values.email.trim().toLowerCase() } });
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  if (!registrationEnabled) {
    return (
      <Screen>
        <RegistrationClosed />
      </Screen>
    );
  }

  return (
    <Screen>
      <STitle accessibilityRole="header">Napravite nalog</STitle>
      <SLead>Poslaćemo vam šestocifreni kod za potvrdu e-pošte.</SLead>
      {formError ? <Alert tone="danger" message={formError} /> : null}
      <Controller
        control={control}
        name="displayName"
        render={({ field }) => (
          <Input
            label="Ime (opciono)"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            autoComplete="given-name"
          />
        )}
      />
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
            autoComplete="email"
            error={formState.errors.email?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Input
            label="Lozinka"
            hint="Najmanje 10 karaktera."
            value={field.value}
            onChangeText={field.onChange}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={formState.errors.password?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="acceptTerms"
        render={({ field }) => (
          <Checkbox
            label="Prihvatam uslove korišćenja i politiku privatnosti."
            checked={!!field.value}
            onChange={(checked) => field.onChange(checked)}
            error={formState.errors.acceptTerms?.message}
          />
        )}
      />
      <Button
        label="Napravi nalog"
        fullWidth
        loading={formState.isSubmitting}
        onPress={() => void onSubmit()}
      />
    </Screen>
  );
};

export default RegisterScreen;
