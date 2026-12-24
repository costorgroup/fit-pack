import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import { DEEP_GRADIENT } from '@fitpack/theme';

const pop = keyframes`
  from { opacity: 0; transform: translateY(0.2em) scale(0.92); }
  to { opacity: 1; transform: none; }
`;

export const SCheck = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[8]};
  grid-template-columns: minmax(0, 1fr);
  h2 {
    font-size: clamp(28px, 4vw, 40px);
    line-height: 1.1;
  }
  > div:first-of-type > p {
    margin-top: ${({ theme }) => theme.spacing[3]};
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[8]} ${({ theme }) => theme.spacing[12]};
  }
`;

export const SPicks = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: ${({ theme }) => theme.spacing[6]} 0 ${({ theme }) => theme.spacing[3]};
  padding: 0;
  list-style: none;
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 48px;
    padding: 0 18px;
    border: 1.5px solid ${({ theme }) => theme.colors.border.strong};
    border-radius: 999px;
    background: ${({ theme }) => theme.colors.surface.primary};
    color: ${({ theme }) => theme.colors.text.primary};
    font: inherit;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    cursor: pointer;
  }
  button span {
    display: inline-block;
  }
  button span::first-letter {
    text-transform: uppercase;
  }
  button:hover {
    border-color: ${({ theme }) => theme.colors.accent.solid};
  }
  button[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.text.primary};
    background: ${({ theme }) => theme.colors.text.primary};
    color: ${({ theme }) => theme.colors.background};
  }
  button:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SResult = styled.div`
  display: grid;
  align-content: space-between;
  gap: ${({ theme }) => theme.spacing[6]};
  min-height: 340px;
  padding: ${({ theme }) => theme.spacing[8]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${DEEP_GRADIENT};
  color: #ffffff;
  p {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
`;

export const SCount = styled.strong`
  display: block;
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: clamp(88px, 12vw, 136px);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.05em;
  @media (prefers-reduced-motion: no-preference) {
    animation: ${pop} 380ms ${({ theme }) => theme.motion.easing} both;
  }
`;

export const SNames = styled.p`
  margin-top: ${({ theme }) => theme.spacing[2]};
  color: rgba(255, 255, 255, 0.86);
  &::first-letter {
    text-transform: uppercase;
  }
`;

/** Overlapping plates. */
export const SPhotos = styled.div`
  display: flex;
  min-height: 72px;
  img {
    width: 72px;
    height: 72px;
    border: 3px solid #ffffff;
    border-radius: 50%;
    object-fit: cover;
  }
  img + img {
    margin-left: -16px;
  }
`;

export const SNote = styled.p`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  max-width: 82ch;
  color: ${({ theme }) => theme.colors.text.primary};
  line-height: 1.6;
  svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: ${({ theme }) => theme.colors.accent.text};
  }
  ${({ theme }) => theme.media.lg} {
    grid-column: 1 / -1;
  }
`;

export const SPolicy = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  grid-template-columns: minmax(0, 1fr);
  h2 {
    font-size: clamp(24px, 3vw, 32px);
    line-height: 1.15;
  }
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
`;
