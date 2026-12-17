import { useTheme } from '@emotion/react';
import { NativeThemeProvider, useNativeThemeMode } from '@fitpack/ui-native';
// Per-weight subpaths bundle only the weights the theme uses (see NATIVE_*_FONT_FAMILIES).
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { MPLUSU_400Regular } from '@expo-google-fonts/m-plus-u/400Regular';
import { MPLUSU_500Medium } from '@expo-google-fonts/m-plus-u/500Medium';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { type ReactNode, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LegalGateHost } from '@/components/custom/legal-review/host';
import { AuthProvider } from '@/lib/auth';
import { configurePush } from '@/lib/push';
import { themeStorage } from '@/lib/theme-storage';
import { useStackScreenOptions } from '@/lib/navigation-theme';
import { usePublicBrand } from '@/lib/use-public-brand';

// Foreground display and the Android channel, before any notification can arrive.
configurePush();

const ThemedStack = () => {
  const theme = useTheme();
  const { resolvedMode, isReady } = useNativeThemeMode();
  const screenOptions = useStackScreenOptions();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => undefined);
  }, [theme.colors.background]);

  // Render nothing until the stored preference and fonts are known, to avoid flashing the
  // wrong theme or the system font (Expo keeps the splash screen up meanwhile).
  if (!isReady) return null;

  return (
    <>
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ ...screenOptions, headerBackTitle: 'Nazad' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="checkout" options={{ headerShown: false }} />
        <Stack.Screen name="day/[id]" options={{ title: 'Obroci za dan' }} />
        <Stack.Screen name="household" options={{ title: 'Domaćinstvo' }} />
        <Stack.Screen name="progress" options={{ title: 'Moji ciljevi' }} />
        <Stack.Screen name="renew" options={{ title: 'Obnova paketa' }} />
        <Stack.Screen name="notifications" options={{ title: 'Obaveštenja' }} />
        <Stack.Screen name="support/index" options={{ title: 'Podrška' }} />
        <Stack.Screen name="support/[id]" options={{ title: 'Prepiska' }} />
        <Stack.Screen name="settings/[page]" options={{ title: 'Podešavanja' }} />
        <Stack.Screen
          name="nutrition"
          options={{ title: 'Podaci o sebi', presentation: 'modal' }}
        />
        <Stack.Screen name="ui-kit" options={{ title: 'UI komponente' }} />
        <Stack.Screen name="legal/[type]" options={{ title: 'Dokument', presentation: 'modal' }} />
      </Stack>
      <LegalGateHost />
    </>
  );
};

const BrandedThemeProvider = ({ children }: { children: ReactNode }) => {
  const brand = usePublicBrand();
  return (
    <NativeThemeProvider accentHex={brand.data?.accentHex} storage={themeStorage}>
      {children}
    </NativeThemeProvider>
  );
};

const RootLayout = () => {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }),
  );
  // Keys must match NATIVE_*_FONT_FAMILIES in @fitpack/theme. On failure we still render:
  // React Native falls back to the system font rather than showing nothing.
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    MPLUSU_400Regular,
    MPLUSU_500Medium,
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrandedThemeProvider>
            <ThemedStack />
          </BrandedThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
};

export default RootLayout;
