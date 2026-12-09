import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import { HEADER_HEIGHT } from '../site-header/data';

const motionOk = '@media (prefers-reduced-motion: no-preference)';
const rise = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
`;

/** Slides up under the transparent header so the auras run behind it. */
export const SSection = styled.section`
  position: relative;
  margin-top: -${HEADER_HEIGHT}px;
  padding-top: ${HEADER_HEIGHT}px;
  overflow: hidden;
  isolation: isolate;

  &::before {
    content: '';
    position: absolute;
    z-index: -1;
    top: -20%;
    right: -10%;
    width: 70%;
    height: 90%;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 34%, transparent),
      transparent
    );
    filter: blur(40px);
  }
  &::after {
    content: '';
    position: absolute;
    z-index: -1;
    bottom: -30%;
    left: -15%;
    width: 55%;
    height: 70%;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      color-mix(in srgb, ${({ theme }) => theme.colors.highlight.solid} 12%, transparent),
      transparent
    );
    filter: blur(40px);
  }
`;

export const SInner = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[12]};
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  max-width: 1200px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[8]} ${({ theme }) => theme.spacing[4]}
    ${({ theme }) => theme.spacing[16]};

  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[10]};
    padding: ${({ theme }) => theme.spacing[12]} ${({ theme }) => theme.spacing[6]} 96px;
  }
`;

export const SCopy = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[6]};

  > * {
    ${motionOk} {
      animation: ${rise} 700ms ${({ theme }) => theme.motion.easing} both;
    }
  }
  > *:nth-child(2) {
    animation-delay: 80ms;
  }
  > *:nth-child(3) {
    animation-delay: 160ms;
  }
  > *:nth-child(4) {
    animation-delay: 240ms;
  }
  > *:nth-child(5) {
    animation-delay: 320ms;
  }
  > *:nth-child(6) {
    animation-delay: 400ms;
  }
`;

export const SEyebrow = styled.p`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 6px 14px 6px 6px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  span {
    padding: 3px 10px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
    font-size: 12px;
    font-weight: ${({ theme }) => theme.typography.weights.bold};
  }
`;

export const STitle = styled.h1`
  max-width: 13ch;
  font-size: clamp(40px, 9vw, 68px);
  font-weight: 600;
  line-height: 1.04;
  letter-spacing: -0.035em;
`;

/** Marker-pen highlight behind a word, in the brand green. */
export const SMark = styled.span`
  padding: 0 0.08em;
  background: linear-gradient(
    transparent 58%,
    color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 70%, transparent) 58%,
    color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 70%, transparent) 92%,
    transparent 92%
  );
  border-radius: 0.1em;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
`;

export const SLead = styled.p`
  max-width: 52ch;
  font-size: ${({ theme }) => theme.typography.sizes.lg};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SPoints = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[5]};
  list-style: none;
  padding: 0;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.medium};
  color: ${({ theme }) => theme.colors.text.secondary};

  li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: ${({ theme }) => theme.colors.accent.text};
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

export const SVisual = styled.div`
  padding-bottom: ${({ theme }) => theme.spacing[6]};
`;

export const SArrow = styled.svg`
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
`;
