import styled from '@emotion/styled';
import { OVERLAY_EASING } from '../../../hooks/use-presence';

/** The brand panel keeps its own deep-green palette (BRAND_COLORS.deep) in both themes. */
const PANEL = { bg: '#00382C', bg2: '#004B3B', ink: '#D1F2EB', muted: '#A9D3C8', line: '#0C5E4C' };

export const SPage = styled.div`
  min-height: 100vh;
  background: ${({ theme }) => theme.colors.background};

  ${({ theme }) => theme.media.lg} {
    display: grid;
    grid-template-columns: minmax(420px, 5fr) minmax(0, 6fr);
    padding: ${({ theme }) => theme.spacing[3]};
    gap: ${({ theme }) => theme.spacing[3]};
    height: 100vh;
  }
`;

export const SPanel = styled.aside`
  display: none;

  ${({ theme }) => theme.media.lg} {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => theme.spacing[8]};
    padding: ${({ theme }) => theme.spacing[10]};
    overflow: hidden;
    isolation: isolate;
    border-radius: ${({ theme }) => theme.radii.xl};
    background: linear-gradient(160deg, ${PANEL.bg2} 0%, ${PANEL.bg} 70%);
    color: ${PANEL.ink};

    &::before,
    &::after {
      content: '';
      position: absolute;
      z-index: -1;
      border-radius: 50%;
      filter: blur(70px);
      pointer-events: none;
    }
    &::before {
      right: -120px;
      bottom: -80px;
      width: 460px;
      height: 420px;
      background: color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 40%, transparent);
    }
    &::after {
      left: -100px;
      top: 30%;
      width: 280px;
      height: 260px;
      background: color-mix(
        in srgb,
        ${({ theme }) => theme.colors.highlight.solid} 22%,
        transparent
      );
    }
  }
`;

export const SPanelLogo = styled.div`
  /* Mint logo lines on the always-deep-green panel. */
  > span {
    color: ${PANEL.ink};
  }
  [data-suffix] {
    background: rgba(255, 255, 255, 0.12);
    color: ${PANEL.ink};
  }
`;

export const SPanelCopy = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  max-width: 460px;

  h2 {
    font-size: clamp(30px, 2.6vw, 42px);
    font-weight: ${({ theme }) => theme.typography.weights.bold};
    color: ${PANEL.ink};
  }
  p {
    color: ${PANEL.muted};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    line-height: ${({ theme }) => theme.typography.lineHeights.normal};
  }
`;

export const SShowcase = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
`;

export const SHighlights = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
  list-style: none;
  padding: ${({ theme }) => theme.spacing[5]} 0 0;
  border-top: 1px solid ${PANEL.line};

  li {
    display: flex;
    gap: ${({ theme }) => theme.spacing[3]};
  }
  li > span {
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 16%, transparent);
    color: ${({ theme }) => theme.colors.accent.brand};
  }
  strong {
    display: block;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    color: ${PANEL.ink};
  }
  small {
    display: block;
    color: ${PANEL.muted};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
    line-height: 1.45;
  }
`;

export const SFormSide = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: ${({ theme }) => theme.spacing[4]};

  ${({ theme }) => theme.media.lg} {
    min-height: 0;
    padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[8]};
    overflow-y: auto;
  }
`;

export const STop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};

  > :first-child {
    ${({ theme }) => theme.media.lg} {
      visibility: hidden;
    }
  }
`;

export const SControls = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SCenter = styled.main`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: ${({ theme }) => theme.spacing[8]} 0;
`;

/** Only this area changes between sign-in screens; it eases in on every navigation. */
export const SFormBox = styled.div`
  width: 100%;
  max-width: 440px;
  animation: fp-auth-in 420ms ${OVERLAY_EASING} both;

  @keyframes fp-auth-in {
    from {
      opacity: 0;
      transform: translate3d(0, 14px, 0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const SFootnote = styled.div`
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  text-align: center;
`;
