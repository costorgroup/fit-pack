import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

const rise = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
`;

export const SWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[12]};
`;

export const SHero = styled.header`
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[5]};
  padding: ${({ theme }) => theme.spacing[8]} 0;
  text-align: center;

  &::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: -20% 0;
    background:
      radial-gradient(
        32% 50% at 66% 50%,
        color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 26%, transparent),
        transparent
      ),
      radial-gradient(
        28% 44% at 30% 55%,
        color-mix(in srgb, ${({ theme }) => theme.colors.highlight.solid} 14%, transparent),
        transparent
      );
  }
  @media (prefers-reduced-motion: no-preference) {
    > * {
      animation: ${rise} 700ms ${({ theme }) => theme.motion.easing} both;
    }
    > *:nth-of-type(2) {
      animation-delay: 100ms;
    }
  }
`;

export const STitle = styled.h1`
  font-size: clamp(36px, 8vw, 60px);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.03em;
`;

export const SMark = styled.span`
  padding: 0 0.08em;
  background: linear-gradient(
    transparent 58%,
    color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 70%, transparent) 58%,
    color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 70%, transparent) 92%,
    transparent 92%
  );
`;

export const SLead = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.lg};
`;

export const SActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SSteps = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.spacing[12]};
  padding: 0;
  list-style: none;
`;

/** Text and picture side by side, swapping sides from step to step. */
export const SStep = styled.li`
  display: grid;
  gap: ${({ theme }) => theme.spacing[5]};
  grid-template-columns: minmax(0, 1fr);
  align-items: center;

  ${({ theme }) => theme.media.md} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${({ theme }) => theme.spacing[12]};
    &:nth-of-type(even) > :first-of-type {
      order: 1;
    }
  }
`;

export const SStepText = styled.div`
  h2 {
    margin-bottom: ${({ theme }) => theme.spacing[3]};
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
    line-height: 1.2;
  }
  ${({ theme }) => theme.media.md} {
    h2 {
      font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    }
  }
`;

export const SNumber = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.accent.solid};
  color: ${({ theme }) => theme.colors.accent.onSolid};
  font-size: ${({ theme }) => theme.typography.sizes.lg};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
`;

export const SStepBody = styled.p`
  max-width: 46ch;
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.lg};
  line-height: 1.6;
  strong {
    color: ${({ theme }) => theme.colors.text.primary};
  }
`;

/** Tinted stage; everything animated inside waits until the step has been seen. */
export const SStage = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  padding: ${({ theme }) => theme.spacing[5]};
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.accent.soft};

  &[data-seen='false'],
  &[data-seen='false'] * {
    animation-play-state: paused !important;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      animation: none !important;
    }
  }
`;
