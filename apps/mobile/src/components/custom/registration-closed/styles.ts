import styled from '@emotion/native';

export const SClosed = styled.View(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacingNumber[4],
  paddingTop: theme.spacingNumber[6],
}));

export const SPicture = styled.View(({ theme }) => ({
  width: 112,
  height: 112,
  borderRadius: 56,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: theme.colors.accent.soft,
}));

export const SActions = styled.View(({ theme }) => ({
  alignSelf: 'stretch',
  gap: theme.spacingNumber[3],
  marginTop: theme.spacingNumber[2],
}));
