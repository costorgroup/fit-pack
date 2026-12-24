import styled from '@emotion/styled';
import type { TAlertTone } from './types';

export const SAlert = styled.div<{ $tone: TAlertTone }>`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, $tone }) => theme.colors[$tone].soft};
  color: ${({ theme }) => theme.colors.text.primary};
`;

/** Tone dot: color is never the only signal (role + title carry meaning too). */
export const SDot = styled.span<{ $tone: TAlertTone }>`
  flex-shrink: 0;
  width: 10px;
  height: 10px;
  margin-top: 7px;
  border-radius: 50%;
  background: ${({ theme, $tone }) => theme.colors[$tone].solid};
  box-shadow: 0 0 0 4px
    color-mix(in srgb, ${({ theme, $tone }) => theme.colors[$tone].solid} 18%, transparent);
`;

export const SContent = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: ${({ theme }) => theme.spacing[2]};
  min-width: 0;
`;

export const STitle = styled.p<{ $tone: TAlertTone }>`
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  color: ${({ theme, $tone }) => theme.colors[$tone].text};
`;

export const SBody = styled.div`
  color: ${({ theme }) => theme.colors.text.primary};
`;

export const SClose = styled.button`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: ${({ theme }) => theme.minTouchTarget}px;
  height: ${({ theme }) => theme.minTouchTarget}px;
  margin: -10px -10px 0 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: ${({ theme }) => theme.colors.text.secondary};
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.text.primary};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -2px;
  }
`;
