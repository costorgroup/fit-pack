import styled from '@emotion/native';

export const SContainer = styled.View(({ theme }) => ({
  height: 300,
  borderRadius: theme.radii.lgNumber,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
}));

/** Fixed center pin; the user moves the map under it. */
export const SPin = styled.View(({ theme }) => ({
  position: 'absolute',
  left: '50%',
  top: '50%',
  width: 26,
  height: 26,
  marginLeft: -13,
  marginTop: -26,
  borderRadius: 13,
  borderBottomLeftRadius: 0,
  transform: [{ rotate: '-45deg' }],
  backgroundColor: theme.colors.accent.solid,
  borderWidth: 3,
  borderColor: '#FFFFFF',
}));

export const SHint = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));
