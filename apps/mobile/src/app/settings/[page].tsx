import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/components/custom/screen';
import { SETTINGS_PAGE_COMPONENTS } from '@/components/custom/settings-pages';
import { isSettingsPage, SETTINGS_PAGES } from '@/components/custom/settings-list/data';
import { useAuth } from '@/lib/auth';

/** One settings page opened from Profil. */
const SettingsPageScreen = () => {
  const { page } = useLocalSearchParams<{ page: string }>();
  const auth = useAuth();
  if (auth.status === 'signedOut') return <Redirect href="/login" />;
  if (!isSettingsPage(page)) return <Redirect href="/profile" />;
  const Page = SETTINGS_PAGE_COMPONENTS[page];
  return (
    <>
      <Stack.Screen options={{ title: SETTINGS_PAGES[page] }} />
      <Screen>
        <Page />
      </Screen>
    </>
  );
};

export default SettingsPageScreen;
