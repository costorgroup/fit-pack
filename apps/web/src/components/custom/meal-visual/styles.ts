import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

const motionOk = '@media (prefers-reduced-motion: no-preference)';

const rise = keyframes`
  from { opacity: 0; transform: translateY(18px) scale(0.96); }
  to { opacity: 1; transform: none; }
`;
const float = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
`;
const spin = keyframes`to { transform: rotate(360deg); }`;
const plateIn = keyframes`
  from { opacity: 0; transform: scale(0.88) rotate(-12deg); }
  to { opacity: 1; transform: none; }
`;
const grow = keyframes`from { transform: scaleX(0); }`;
const pulse = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(140, 223, 37, 0.5); }
  50% { box-shadow: 0 0 0 8px rgba(140, 223, 37, 0); }
`;

/** Square stage; cards stay inside it on phones (no horizontal scroll), overhang on desktop. */
export const SStage = styled.div`
  position: relative;
  width: min(100%, 540px);
  aspect-ratio: 1;
  margin: 0 auto;
  container-type: inline-size;
`;

export const SAura = styled.div`
  position: absolute;
  inset: 6%;
  border-radius: 50%;
  background:
    radial-gradient(
      circle at 50% 50%,
      color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 42%, transparent),
      transparent 62%
    ),
    radial-gradient(
      circle at 70% 80%,
      color-mix(in srgb, ${({ theme }) => theme.colors.highlight.solid} 18%, transparent),
      transparent 55%
    );
  filter: blur(24px);
`;

export const SPlateWrap = styled.div`
  position: absolute;
  inset: 11%;
  filter: drop-shadow(0 30px 40px rgba(37, 39, 30, 0.22));
  ${motionOk} {
    animation: ${plateIn} 900ms ${({ theme }) => theme.motion.easing} both;
  }
`;

export const SPlate = styled.svg`
  width: 100%;
  height: 100%;
  overflow: visible;

  .food {
    transform-origin: 200px 200px;
  }
  ${motionOk} {
    .food {
      animation: ${spin} 140s linear infinite;
    }
  }
`;

/** Positioned wrapper: handles placement + entrance; the inner card floats. */
export const SSlot = styled.div<{ $pos: string; $wide: string; $delay: number }>`
  position: absolute;
  ${({ $pos }) => $pos}
  z-index: 1;
  ${motionOk} {
    animation: ${rise} 700ms ${({ theme }) => theme.motion.easing} both;
    animation-delay: ${({ $delay }) => $delay}ms;
  }
  @container (min-width: 480px) {
    ${({ $wide }) => $wide}
  }
`;

export const SFloat = styled.div<{ $duration: number; $delay: number }>`
  ${motionOk} {
    animation: ${float} ${({ $duration }) => $duration}s ease-in-out infinite;
    animation-delay: ${({ $delay }) => $delay}ms;
  }
`;

export const SGlass = styled.div`
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid
    color-mix(in srgb, ${({ theme }) => theme.colors.border.subtle} 70%, transparent);
  background: color-mix(in srgb, ${({ theme }) => theme.colors.surface.primary} 86%, transparent);
  box-shadow: ${({ theme }) => theme.shadows.lg};
  backdrop-filter: blur(14px) saturate(1.4);

  /* Phones: smaller cards so the bowl stays visible. */
  @container (max-width: 440px) {
    zoom: 0.78;
  }
`;

export const SKcalCard = styled(SGlass)`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px 12px 12px;
`;

export const SRing = styled.svg`
  width: 64px;
  height: 64px;
  transform: rotate(-90deg);

  .track {
    stroke: ${({ theme }) => theme.colors.surface.secondary};
  }
  .value {
    stroke: ${({ theme }) => theme.colors.accent.strong};
  }
  ${motionOk} {
    .value {
      animation: ringDraw 1600ms ${({ theme }) => theme.motion.easing} 500ms both;
    }
  }
`;

export const SCardLabel = styled.span`
  display: block;
  font-size: 12px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

/**
 * Count-up done in CSS: a registered integer property animates from 0 to the target and is
 * printed with a counter. Without @property support it simply shows the final value.
 */
export const SCount = styled.span<{ $to: number; $delay: number }>`
  --fp-num: ${({ $to }) => $to};
  counter-reset: fp-n var(--fp-num);
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-weight: ${({ theme }) => theme.typography.weights.medium};
  font-variant-numeric: tabular-nums;

  &::before {
    content: counter(fp-n);
  }
  ${motionOk} {
    animation: fpCount 1600ms ${({ theme }) => theme.motion.easing} both;
    animation-delay: ${({ $delay }) => $delay}ms;
  }
`;

export const SKcalValue = styled.span`
  display: block;
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: 26px;
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.02em;

  small {
    margin-left: 4px;
    font-size: 13px;
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SMacroCard = styled(SGlass)`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 210px;
  padding: 16px;
`;

export const SMacroTitle = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: 14px;
  font-weight: 600;
`;

export const SMacroRow = styled.div`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 8px;
  font-size: 12px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.text.secondary};

  > span:nth-of-type(2) {
    color: ${({ theme }) => theme.colors.text.primary};
  }
`;

const MACRO_TONE = { protein: 'accent', carbs: 'highlight', fat: 'info' } as const;

export const SBar = styled.span<{
  $macro: keyof typeof MACRO_TONE;
  $share: number;
  $delay: number;
}>`
  grid-column: 1 / -1;
  display: block;
  height: 8px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.secondary};
  overflow: hidden;

  &::after {
    content: '';
    display: block;
    width: ${({ $share }) => Math.round($share * 100)}%;
    height: 100%;
    border-radius: inherit;
    background: ${({ theme, $macro }) =>
      MACRO_TONE[$macro] === 'accent'
        ? theme.colors.accent.strong
        : theme.colors[MACRO_TONE[$macro]].solid};
    transform-origin: left;
  }
  ${motionOk} {
    &::after {
      animation: ${grow} 1100ms ${({ theme }) => theme.motion.easing} both;
      animation-delay: ${({ $delay }) => $delay}ms;
    }
  }
`;

export const STags = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const STag = styled(SGlass)`
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 8px;
  padding: 8px 14px 8px 8px;
  border-radius: ${({ theme }) => theme.radii.full};
  font-size: 13px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  > span:first-of-type {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }
  svg {
    width: 12px;
    height: 12px;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

export const SSlotChip = styled(SGlass)`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: ${({ theme }) => theme.radii.full};
  font-size: 13px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  > span:first-of-type {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.accent.brand};
    ${motionOk} {
      animation: ${pulse} 2s ease-in-out infinite;
    }
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-weight: 500;
  }
`;

export const SCaption = styled.p`
  position: absolute;
  bottom: -28px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.text.muted};
`;
