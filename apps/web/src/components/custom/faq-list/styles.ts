import styled from '@emotion/styled';
import { SCta } from '../cta-card/styles';

export const SFaq = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[8]};
`;

export const SHeader = styled.header`
  display: grid;
  justify-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[10]} ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background:
    radial-gradient(
      60% 90% at 85% 0%,
      color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 30%, transparent),
      transparent
    ),
    ${({ theme }) => theme.colors.accent.soft};
  text-align: center;
  h1 {
    font-size: clamp(32px, 7vw, 48px);
    line-height: 1.1;
  }
  > p {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  [data-field] {
    width: 100%;
    max-width: 480px;
    text-align: left;
  }
`;

/** Announces an empty result; takes no room while there is nothing to say. */
export const SEmpty = styled.p`
  text-align: center;
  color: ${({ theme }) => theme.colors.text.secondary};
  &:empty {
    position: absolute;
  }
`;

/** Category beside its questions on a wide screen, above them on a phone. */
export const SCategory = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  h2 {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[3]};
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  ${({ theme }) => theme.media.md} {
    grid-template-columns: 220px minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[6]};
  }
`;

export const STile = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
`;

export const SItems = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SItem = styled.details`
  interpolate-size: allow-keywords;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  &:hover,
  &[open] {
    border-color: ${({ theme }) => theme.colors.accent.solid};
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[4]};
    padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[5]};
    border-radius: ${({ theme }) => theme.radii.lg};
    cursor: pointer;
    list-style: none;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  summary::-webkit-details-marker {
    display: none;
  }
  svg {
    color: ${({ theme }) => theme.colors.accent.text};
  }
  &[open] svg {
    transform: rotate(90deg);
  }
  p {
    max-width: 65ch;
    padding: 0 ${({ theme }) => theme.spacing[5]} ${({ theme }) => theme.spacing[5]};
    color: ${({ theme }) => theme.colors.text.secondary};
    line-height: 1.6;
  }
  /* Smooth opening where the browser supports it; elsewhere the answer simply appears. */
  @media (prefers-reduced-motion: no-preference) {
    svg {
      transition: transform 200ms ease;
    }
    &::details-content {
      height: 0;
      overflow: clip;
      transition:
        height 250ms ease,
        content-visibility 250ms allow-discrete;
    }
    &[open]::details-content {
      height: auto;
    }
  }
`;

export const SHelp = SCta;
