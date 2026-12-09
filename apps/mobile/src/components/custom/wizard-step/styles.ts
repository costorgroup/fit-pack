import styled from '@emotion/native';

export const SRoot = styled.KeyboardAvoidingView(({ theme }) => ({
  flex: 1,
  backgroundColor: theme.colors.background,
}));

export const SHeader = styled.View(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacingNumber[2],
}));

export const SBubble = styled.View(({ theme }) => ({
  width: 88,
  height: 88,
  borderRadius: 44,
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: theme.spacingNumber[2],
  backgroundColor: theme.colors.accent.soft,
}));

export const SEyebrow = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.bold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.accent.text,
}));

export const STitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.bold,
  fontSize: theme.typography.sizesNumber['2xl'],
  letterSpacing: theme.typography.letterSpacing.tightNumber,
  color: theme.colors.text.primary,
  textAlign: 'center',
}));

export const SHint = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.secondary,
  textAlign: 'center',
}));

/** Always visible at the bottom: back and the main action. */
export const SFooter = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[2],
  paddingHorizontal: theme.spacingNumber[4],
  paddingTop: theme.spacingNumber[3],
  borderTopWidth: 1,
  borderTopColor: theme.colors.border.subtle,
  backgroundColor: theme.colors.surface.primary,
}));

export const SGrow = styled.View({ flex: 1 });
