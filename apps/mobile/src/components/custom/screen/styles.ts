import styled from '@emotion/native';

export const SScroll = styled.ScrollView(({ theme }) => ({
  flex: 1,
  backgroundColor: theme.colors.background,
}));

export const contentStyle = (gap: number, padding: number, bottomSpace = 0) => ({
  gap,
  padding,
  paddingBottom: padding * 2 + bottomSpace,
});
