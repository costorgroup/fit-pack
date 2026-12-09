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
