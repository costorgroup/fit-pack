import type { Theme } from '@emotion/react';
import styled from '@emotion/styled';
import type { TBadgeTone } from './types';

const toneColors = (theme: Theme, tone: TBadgeTone) => {
  switch (tone) {
    case 'neutral':
      return { bg: theme.colors.surface.secondary, fg: theme.colors.text.secondary };
    case 'accent':
      return { bg: theme.colors.accent.soft, fg: theme.colors.accent.onSoft };
    default:
      return { bg: theme.colors[tone].soft, fg: theme.colors[tone].text };
  }
};

export const SBadge = styled.span<{ $tone: TBadgeTone }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: 3px 10px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme, $tone }) => toneColors(theme, $tone).bg};
  color: ${({ theme, $tone }) => toneColors(theme, $tone).fg};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  line-height: 1.4;
  white-space: nowrap;
`;
