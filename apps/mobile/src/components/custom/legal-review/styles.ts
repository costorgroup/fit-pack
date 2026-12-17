import styled from '@emotion/native';

export const SPage = styled.View(({ theme }) => ({
  flex: 1,
  backgroundColor: theme.colors.background,
}));

export const SContent = styled.ScrollView(() => ({ flex: 1 }));

export const SSection = styled.View(({ theme }) => ({
  gap: theme.spacingNumber[3],
  padding: theme.spacingNumber[4],
  borderRadius: theme.radii.mdNumber,
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
  backgroundColor: theme.colors.surface.primary,
}));

export const SSummary = styled.View(({ theme }) => ({
  gap: theme.spacingNumber[1],
  padding: theme.spacingNumber[3],
  borderRadius: theme.radii.smNumber,
  backgroundColor: theme.colors.surface.secondary,
}));

export const SFullText = styled.View(({ theme }) => ({
  padding: theme.spacingNumber[3],
  borderRadius: theme.radii.smNumber,
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
}));

export const SFooter = styled.View(({ theme }) => ({
  gap: theme.spacingNumber[2],
  padding: theme.spacingNumber[4],
  borderTopWidth: 1,
  borderTopColor: theme.colors.border.subtle,
  backgroundColor: theme.colors.surface.primary,
}));
