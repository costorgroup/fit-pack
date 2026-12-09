import styled from '@emotion/native';

export const AVATAR_PX = { sm: 32, md: 40, lg: 56 } as const;

export const SAvatar = styled.View<{ $px: number }>(({ theme, $px }) => ({
  width: $px,
  height: $px,
  borderRadius: $px / 2,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: theme.colors.accent.soft,
}));

export const SInitials = styled.Text<{ $px: number }>(({ theme, $px }) => ({
  ...theme.typography.display.semibold,
  fontSize: Math.round($px * 0.36),
  color: theme.colors.accent.onSoft,
}));
