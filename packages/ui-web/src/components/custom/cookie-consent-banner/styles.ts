import styled from '@emotion/styled';
import { OVERLAY_EASING, PRESENCE_MS } from '../../../hooks/use-presence';

/**
 * Non-blocking panel above the bottom edge (safe areas respected). `--fp-consent-offset` lets
 * an app lift it above its own bottom bar. It never covers the whole page.
 */
export const SBanner = styled.section`
  position: fixed;
  z-index: ${({ theme }) => theme.zIndex.overlay};
  left: 50%;
  bottom: calc(
    ${({ theme }) => theme.spacing[4]} + env(safe-area-inset-bottom, 0px) +
      var(--fp-consent-offset, 0px)
  );
  width: min(960px, calc(100% - 2 * ${({ theme }) => theme.spacing[4]}));
  max-height: calc(100dvh - 2 * ${({ theme }) => theme.spacing[4]});
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.elevated};
  color: ${({ theme }) => theme.colors.text.primary};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.lg};
  transform: translateX(-50%);
  animation: fp-consent-in ${PRESENCE_MS}ms ${OVERLAY_EASING};

  @keyframes fp-consent-in {
    from {
      opacity: 0;
      transform: translate(-50%, 12px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  ${({ theme }) => theme.media.md} {
    grid-template-columns: auto 1fr;
    align-items: center;
    padding: ${({ theme }) => theme.spacing[5]} ${({ theme }) => theme.spacing[6]};
  }
`;

export const SBadge = styled.span`
  display: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};

  ${({ theme }) => theme.media.md} {
    display: inline-flex;
    align-self: start;
  }
`;

export const SBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;

  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.md};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    line-height: ${({ theme }) => theme.typography.lineHeights.normal};
  }
  a {
    color: ${({ theme }) => theme.colors.accent.text};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;

export const SActions = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: ${({ theme }) => theme.spacing[2]};

  ${({ theme }) => theme.media.sm} {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
`;
