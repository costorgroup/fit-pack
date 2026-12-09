import styled from '@emotion/native';
import type { TAlertTone } from './types';

export const SAlert = styled.View<{ $tone: TAlertTone }>(({ theme, $tone }) => ({
  gap: theme.spacingNumber[1],
  padding: theme.spacingNumber[4],
  borderRadius: theme.radii.mdNumber,
  backgroundColor: theme.colors[$tone].soft,
}));

export const STitle = styled.Text<{ $tone: TAlertTone }>(({ theme, $tone }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors[$tone].text,
}));

export const SMessage = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));
