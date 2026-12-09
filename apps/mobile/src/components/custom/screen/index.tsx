import { useTheme } from '@emotion/react';
import { RefreshControl } from 'react-native';
import { useTabBarSpace } from '../floating-tab-bar';
import { contentStyle, SScroll } from './styles';
import type { TScreenProps } from './types';

/** Scrollable themed screen body. Safe areas are handled by the navigator headers/tabs. */
export const Screen = ({ children, onRefresh, refreshing = false }: TScreenProps) => {
  const theme = useTheme();
  // Inside the tabs, content keeps clear of the floating bar (it scrolls under the glass).
  const tabBarSpace = useTabBarSpace();
  return (
    <SScroll
      contentContainerStyle={contentStyle(
        theme.spacingNumber[4],
        theme.spacingNumber[4],
        tabBarSpace,
      )}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.accent.solid}
          />
        ) : undefined
      }
    >
      {children}
    </SScroll>
  );
};
