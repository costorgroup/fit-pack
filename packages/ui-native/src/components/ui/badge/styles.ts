import styled from '@emotion/native';
import type { Theme } from '@emotion/react';
import type { TBadgeTone } from './types';

const toneColors = (theme: Theme, tone: TBadgeTone) => {
  if (tone === 'neutral')
    return { bg: theme.colors.surface.secondary, fg: theme.colors.text.secondary };
  if (tone === 'accent') return { bg: theme.colors.accent.soft, fg: theme.colors.accent.onSoft };
  return { bg: theme.colors[tone].soft, fg: theme.colors[tone].text };
};

export const SBadge = styled.View<{ $tone: TBadgeTone }>(({ theme, $tone }) => ({
  alignSelf: 'flex-start',
  paddingHorizontal: 10,
  paddingVertical: 3,
  borderRadius: theme.radii.fullNumber,
  backgroundColor: toneColors(theme, $tone).bg,
}));

export const SText = styled.Text<{ $tone: TBadgeTone }>(({ theme, $tone }) => ({
  ...theme.typography.fonts.bold,
  fontSize: theme.typography.sizesNumber.xs,
  color: toneColors(theme, $tone).fg,
}));
