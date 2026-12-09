import type { Theme } from '@emotion/react';
import styled from '@emotion/styled';
import type { TProgressTone } from './types';

const fill = (theme: Theme, tone: TProgressTone) =>
  tone === 'accent' ? theme.colors.accent.strong : theme.colors[tone].solid;

export const SWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const SRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  span:last-of-type {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const STrack = styled.div`
  height: 10px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.secondary};
`;

export const SFill = styled.div<{ $tone: TProgressTone; $percent: number }>`
  width: ${({ $percent }) => $percent}%;
  height: 100%;
  border-radius: inherit;
  background: ${({ theme, $tone }) => fill(theme, $tone)};
  transition: width 600ms ${({ theme }) => theme.motion.easing};
`;
