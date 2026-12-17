import { useTheme } from '@emotion/react';
import { t } from '@fitpack/i18n';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { NotificationBell } from '@/components/custom/notification-bell';
import { PersonSwitcher } from '@/components/custom/person-switcher';
import {
  FloatingTabBar,
  TabBarSpaceContext,
  useFloatingTabBarSpace,
} from '@/components/custom/floating-tab-bar';
import { useAuth } from '@/lib/auth';
import { useStackScreenOptions } from '@/lib/navigation-theme';
import { usePushNavigation } from '@/lib/push';

/**
 * Same primary sections and icons as the customer web app (spec §5.2), on a floating, frosted,
 * icon-only bar (pages scroll underneath it).
 */
const TabsLayout = () => {
  const theme = useTheme();
  const auth = useAuth();
  const { headerStyle, headerShadowVisible, headerTintColor, headerTitleStyle } =
    useStackScreenOptions();
  usePushNavigation(auth.status === 'signedIn');
  const tabBarSpace = useFloatingTabBarSpace();
  if (auth.status === 'loading') return null;
  if (auth.status === 'signedOut') return <Redirect href="/login" />;
  return (
    <TabBarSpaceContext.Provider value={tabBarSpace}>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerStyle,
          headerShadowVisible,
          headerTintColor,
          headerTitleStyle,
          sceneStyle: { backgroundColor: theme.colors.background },
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <PersonSwitcher />
              <NotificationBell />
            </View>
          ),
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('nav.home') }} />
        <Tabs.Screen name="menu" options={{ title: t('nav.menu') }} />
        <Tabs.Screen name="calendar" options={{ title: t('nav.calendar') }} />
        <Tabs.Screen name="deliveries" options={{ title: t('nav.deliveries') }} />
        <Tabs.Screen name="profile" options={{ title: t('nav.profile') }} />
      </Tabs>
    </TabBarSpaceContext.Provider>
  );
};

export default TabsLayout;
