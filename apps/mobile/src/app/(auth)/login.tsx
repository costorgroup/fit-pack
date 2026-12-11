import { unwrap } from '@fitpack/api-client';
import { loginSchema, type TLoginForm } from '@fitpack/contracts';
import { Alert, Button, Input } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Screen } from '@/components/custom/screen';
import { SLead, SLinkText, SRow, STitle } from '@/components/custom/form-layout';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { usePublicFeatures } from '@/lib/use-public-features';

const LoginScreen = () => {
  const auth = useAuth();
  const { registrationEnabled } = usePublicFeatures();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<TLoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await auth.signIn(await unwrap(api.POST('/v1/auth/login', { body: values })));
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  return (
    <Screen>
      <STitle accessibilityRole="header">Dobro došli</STitle>
      <SLead>Prijavite se da biste upravljali planom, obrocima i dostavama.</SLead>
      {formError ? <Alert tone="danger" message={formError} /> : null}
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            label="E-pošta"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="username"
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
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            error={formState.errors.password?.message}
          />
        )}
      />
      <Button
        label="Prijavi se"
        fullWidth
        loading={formState.isSubmitting}
        onPress={() => void onSubmit()}
      />
      <SRow>
        <Link href="/forgot-password">
          <SLinkText>Zaboravljena lozinka?</SLinkText>
        </Link>
        {registrationEnabled ? (
          <Link href="/register">
            <SLinkText>Napravi nalog</SLinkText>
          </Link>
        ) : null}
      </SRow>
    </Screen>
  );
};

export default LoginScreen;
