import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useStackScreenOptions } from '@/lib/navigation-theme';

const CheckoutLayout = () => {
  const screenOptions = useStackScreenOptions();
  const auth = useAuth();
  if (auth.status === 'signedOut') return <Redirect href="/login" />;
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Plaćanje' }} />
      <Stack.Screen name="dev-pay" options={{ title: 'Razvojno plaćanje' }} />
      <Stack.Screen name="status" options={{ title: 'Status porudžbine' }} />
      <Stack.Screen name="household" options={{ title: 'Plati za sve' }} />
    </Stack>
  );
};

export default CheckoutLayout;
