import styled from '@emotion/native';

export const STrack = styled.View<{ $fullWidth: boolean }>(({ theme, $fullWidth }) => ({
  flexDirection: 'row',
  alignSelf: $fullWidth ? 'stretch' : 'flex-start',
  gap: 2,
  padding: 4,
  borderRadius: theme.radii.fullNumber,
  backgroundColor: theme.colors.surface.secondary,
}));

export const SSegment = styled.View<{ $selected: boolean }>(({ theme, $selected }) => ({
  minHeight: 40,
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: theme.spacingNumber[4],
  borderRadius: theme.radii.fullNumber,
  backgroundColor: $selected ? theme.colors.surface.primary : 'transparent',
  ...($selected ? theme.nativeShadows.sm : {}),
}));

export const SLabel = styled.Text<{ $selected: boolean }>(({ theme, $selected }) => ({
  ...($selected ? theme.typography.fonts.bold : theme.typography.fonts.semibold),
  fontSize: theme.typography.sizesNumber.sm,
  color: $selected ? theme.colors.text.primary : theme.colors.text.secondary,
}));
