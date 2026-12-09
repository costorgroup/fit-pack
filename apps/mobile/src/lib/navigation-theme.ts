import { useTheme } from '@emotion/react';
import { useMemo } from 'react';

/**
 * Shared header/screen styling for every Stack: flat header on the page background (no
 * divider), bold Manrope title. Keeps the native chrome consistent with the web shells.
 */
export const useStackScreenOptions = () => {
  const theme = useTheme();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: theme.colors.background },
      headerShadowVisible: false,
      headerTintColor: theme.colors.text.primary,
      headerTitleStyle: {
        ...theme.typography.display.semibold,
        fontSize: theme.typography.sizesNumber.lg,
      },
      headerBackTitleStyle: theme.typography.fonts.semibold,
      contentStyle: { backgroundColor: theme.colors.background },
    }),
    [theme],
  );
};
