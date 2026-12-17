import { ApiError, unwrap } from '@fitpack/api-client';
import { registerSchema, type TRegisterForm } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, Button, Checkbox, Input } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { RegistrationClosed } from '@/components/custom/registration-closed';
import { Screen } from '@/components/custom/screen';
import { SLead, SLinkText, STitle } from '@/components/custom/form-layout';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useActiveLegalDocuments } from '@/lib/legal';
import { usePublicFeatures } from '@/lib/use-public-features';

const RegisterScreen = () => {
  const router = useRouter();
  const { registrationEnabled } = usePublicFeatures();
  const [formError, setFormError] = useState<string | null>(null);
  const legal = useActiveLegalDocuments();
  const required = (legal.data ?? []).filter((doc) => doc.requiredAction !== 'NONE');
  const [agreed, setAgreed] = useState<Record<string, boolean>>({});
  const { control, handleSubmit, formState, setValue } = useForm<TRegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      acceptTerms: false as unknown as true,
    },
  });

  const agree = (id: string, value: boolean) => {
    const next = { ...agreed, [id]: value };
    setAgreed(next);
    // The documents in force replace the single box: all of them must be confirmed (ADR 037).
    setValue('acceptTerms', required.every((doc) => next[doc.id]) as true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await unwrap(
        api.POST('/v1/auth/register', {
          body: {
            ...values,
            legalAcceptances: required.map((doc) => ({
              documentVersionId: doc.id,
              action: doc.requiredAction as 'ACCEPTED' | 'ACKNOWLEDGED',
            })),
          },
        }),
      );
      router.replace({ pathname: '/verify', params: { email: values.email.trim().toLowerCase() } });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'LEGAL_VERSION_STALE') {
        setAgreed({});
        setValue('acceptTerms', false as unknown as true);
        await legal.refetch();
        setFormError(t('legal.stale'));
        return;
      }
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
      {required.length > 0 ? (
        <>
          {required.map((doc) => (
            <View key={doc.id}>
              <Checkbox
                label={t(
                  doc.requiredAction === 'ACCEPTED'
                    ? 'legal.acceptTerms'
                    : 'legal.acknowledgePrivacy',
                  { version: doc.versionLabel },
                )}
                checked={agreed[doc.id] === true}
                onChange={(value) => agree(doc.id, value)}
              />
              <SLinkText
                accessibilityRole="link"
                onPress={() =>
                  router.push({ pathname: '/legal/[type]', params: { type: doc.type } })
                }
              >
                Pročitaj: {doc.title}
              </SLinkText>
            </View>
          ))}
          {formState.errors.acceptTerms ? (
            <Alert tone="danger" message="Potvrdite oba dokumenta da biste otvorili nalog." />
          ) : null}
        </>
      ) : (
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
      )}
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
