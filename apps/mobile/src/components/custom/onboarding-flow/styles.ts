import styled from '@emotion/native';

export const SPage = styled.View(({ theme }) => ({
  flex: 1,
  backgroundColor: theme.colors.background,
}));

export const STop = styled.View(({ theme }) => ({
  paddingHorizontal: theme.spacingNumber[4],
  paddingBottom: theme.spacingNumber[3],
  gap: theme.spacingNumber[3],
  backgroundColor: theme.colors.surface.primary,
  borderBottomWidth: 1,
  borderBottomColor: theme.colors.border.subtle,
}));

export const SRow = styled.View({ flexDirection: 'row', alignItems: 'center', gap: 12 });

export const SLogo = styled.View(({ theme }) => ({
  width: 36,
  height: 36,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: theme.colors.accent.solid,
}));

export const SLogoText = styled.Text(({ theme }) => ({
  ...theme.typography.display.bold,
  fontSize: 16,
  color: theme.colors.accent.onSolid,
}));

export const SHeading = styled.View({ flex: 1, gap: 2 });

export const SStepText = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.medium,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const SSection = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));

export const SExit = styled.Pressable(({ theme }) => ({
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: theme.colors.surface.secondary,
}));

export const SProgress = styled.View({ flexDirection: 'row', gap: 4 });

export const STrack = styled.View(({ theme }) => ({
  flex: 1,
  height: 6,
  borderRadius: 3,
  overflow: 'hidden',
  backgroundColor: theme.colors.border.subtle,
}));

export const SFill = styled.View(({ theme }) => ({
  height: '100%',
  borderRadius: 3,
  backgroundColor: theme.colors.accent.solid,
}));

export const SFor = styled.Text(({ theme }) => ({
  alignSelf: 'flex-start',
  paddingHorizontal: 10,
  paddingVertical: 4,
  borderRadius: 999,
  overflow: 'hidden',
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.accent.text,
  backgroundColor: theme.colors.accent.soft,
}));

export const SCenter = styled.View({
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  padding: 24,
});
