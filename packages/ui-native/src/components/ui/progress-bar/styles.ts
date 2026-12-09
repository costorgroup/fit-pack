import styled from '@emotion/native';
import type { TProgressTone } from './types';

export const SWrap = styled.View({ gap: 6 });

export const SRow = styled.View({ flexDirection: 'row', justifyContent: 'space-between' });

export const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));

export const SValue = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const STrack = styled.View(({ theme }) => ({
  height: 10,
  overflow: 'hidden',
  borderRadius: theme.radii.fullNumber,
  backgroundColor: theme.colors.surface.secondary,
}));

export const SFill = styled.View<{ $tone: TProgressTone; $percent: number }>(
  ({ theme, $tone, $percent }) => ({
    width: `${$percent}%`,
    height: '100%',
    borderRadius: theme.radii.fullNumber,
    backgroundColor: $tone === 'accent' ? theme.colors.accent.strong : theme.colors[$tone].solid,
  }),
);
