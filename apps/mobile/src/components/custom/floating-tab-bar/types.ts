import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

/** What the tab navigator hands its `tabBar` (derived, so no direct React Navigation import). */
export type TFloatingTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];
