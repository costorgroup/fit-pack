import styled from '@emotion/styled';
import { PANEL_WIDTH } from '../onboarding-flow/styles';

export const FOOTER_HEIGHT = 88;

export const SForm = styled.form`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  /* The slide-in starts 24px to the right; it must not widen the page on a phone. */
  overflow-x: clip;
  padding-bottom: calc(${FOOTER_HEIGHT}px + env(safe-area-inset-bottom));
`;

/** One screen of the flow; slides in from the right as the user moves forward. */
export const SScreen = styled.div<{ $wide: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
  width: 100%;
  max-width: ${({ $wide }) => ($wide ? 944 : 720)}px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[4]}
    ${({ theme }) => theme.spacing[10]};
  /* No fill forwards: a finished transform would pin the "more" hint to this box. */
  animation: fp-screen-in 380ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
  ${({ theme }) => theme.media.lg} {
    /* A short question sits in the middle of the free space, not under the top edge. */
    margin-block: auto;
    padding-right: ${({ theme }) => theme.spacing[8]};
    padding-left: ${({ theme }) => theme.spacing[8]};
  }

  @keyframes fp-screen-in {
    from {
      opacity: 0;
      transform: translate3d(24px, 0, 0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  ${({ theme }) => theme.media.md} {
    padding-top: ${({ theme }) => theme.spacing[12]};
  }
`;

export const SHeader = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  text-align: center;
`;

export const SBubble = styled.div`
  display: grid;
  place-items: center;
  width: 88px;
  height: 88px;
  margin-bottom: ${({ theme }) => theme.spacing[2]};
  border-radius: 50%;
  background: radial-gradient(
    circle at 30% 30%,
    ${({ theme }) => theme.colors.surface.primary},
    ${({ theme }) => theme.colors.accent.soft}
  );
  box-shadow: ${({ theme }) => theme.shadows.sm};
  animation: fp-bubble-in 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;

  @keyframes fp-bubble-in {
    from {
      opacity: 0;
      transform: scale(0.6) rotate(-8deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const SEyebrow = styled.span`
  color: ${({ theme }) => theme.colors.accent.text};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
`;

export const STitle = styled.h1`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  line-height: ${({ theme }) => theme.typography.lineHeights.tight};

  ${({ theme }) => theme.media.md} {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;

export const SHint = styled.p`
  max-width: 520px;
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[5]};
`;

/** Always visible at the bottom: back on the left, the main action on the right. */
export const SFooter = styled.div`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  ${({ theme }) => theme.media.lg} {
    left: ${PANEL_WIDTH}px;
  }
  z-index: ${({ theme }) => theme.zIndex.header};
  padding-bottom: env(safe-area-inset-bottom);
  background: color-mix(in srgb, ${({ theme }) => theme.colors.surface.primary} 88%, transparent);
  backdrop-filter: saturate(1.4) blur(14px);
  border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
`;

export const SFooterInner = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  max-width: 944px;
  min-height: ${FOOTER_HEIGHT}px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};

  > button:last-of-type {
    flex: 1;
    ${({ theme }) => theme.media.sm} {
      flex: 0 0 auto;
      min-width: 200px;
    }
  }
`;

export const SSpacer = styled.span`
  display: none;
  flex: 1;
  ${({ theme }) => theme.media.sm} {
    display: block;
  }
`;

/** End of the content (without the bottom padding). */
export const SMoreEnd = styled.span`
  position: absolute;
  bottom: ${({ theme }) => theme.spacing[12]};
  width: 1px;
  height: 1px;
`;

/** Soft edge above the bottom bar with a hint that the list goes on. */
export const SMore = styled.div`
  position: fixed;
  right: 0;
  bottom: calc(${FOOTER_HEIGHT}px + env(safe-area-inset-bottom));
  left: 0;
  z-index: 2;
  display: grid;
  place-items: end center;
  height: 132px;
  padding-bottom: ${({ theme }) => theme.spacing[3]};
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 240ms ease,
    visibility 240ms;
  ${({ theme }) => theme.media.lg} {
    left: ${PANEL_WIDTH}px;
  }
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to bottom,
      transparent,
      color-mix(in srgb, ${({ theme }) => theme.colors.background} 88%, transparent)
    );
    backdrop-filter: blur(5px);
    mask-image: linear-gradient(to bottom, transparent, #000000 65%);
  }
  &[data-visible='true'] {
    opacity: 1;
    visibility: visible;
  }

  button {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 16px;
    border: 1px solid ${({ theme }) => theme.colors.border.subtle};
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.surface.primary};
    box-shadow: ${({ theme }) => theme.shadows.md};
    color: ${({ theme }) => theme.colors.text.primary};
    font: inherit;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    pointer-events: auto;
    cursor: pointer;
  }
  @media (prefers-reduced-motion: no-preference) {
    button svg {
      animation: fp-more-down 1.4s ease-in-out infinite;
    }
  }
  @keyframes fp-more-down {
    50% {
      transform: translateY(3px);
    }
  }
`;
