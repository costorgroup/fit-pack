import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/lib/auth';

/** The flow draws its own top bar (brand, step, X) and pinned footer. */
const OnboardingLayout = () => {
  const auth = useAuth();
  if (auth.status === 'signedOut') return <Redirect href="/login" />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
};

export default OnboardingLayout;
