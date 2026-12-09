import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useStackScreenOptions } from '@/lib/navigation-theme';

const AuthLayout = () => {
  const screenOptions = useStackScreenOptions();
  const auth = useAuth();
  if (auth.status === 'signedIn') return <Redirect href="/" />;
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="login" options={{ title: 'Prijava' }} />
      <Stack.Screen name="register" options={{ title: 'Registracija' }} />
      <Stack.Screen name="verify" options={{ title: 'Potvrda e-pošte' }} />
      <Stack.Screen name="forgot-password" options={{ title: 'Zaboravljena lozinka' }} />
    </Stack>
  );
};

export default AuthLayout;
