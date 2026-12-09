import styled from '@emotion/styled';

export const FOOTER_HEIGHT = 88;

export const SForm = styled.form`
  display: flex;
  flex-direction: column;
  flex: 1;
  padding-bottom: calc(${FOOTER_HEIGHT}px + env(safe-area-inset-bottom));
`;

/** One screen of the flow; slides in from the right as the user moves forward. */
export const SScreen = styled.div<{ $wide: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
  width: 100%;
  max-width: ${({ $wide }) => ($wide ? 880 : 640)}px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[4]}
    ${({ theme }) => theme.spacing[10]};
  animation: fp-screen-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both;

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
  max-width: 880px;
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
