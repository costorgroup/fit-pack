import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

const appear = keyframes`
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
`;

/** Full screen on the theme background; nothing of the app shows behind it. */
export const SSplash = styled.div`
  display: grid;
  place-items: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: ${({ theme }) => theme.spacing[6]};
  background: ${({ theme }) => theme.colors.background};
`;

/** Fades in after a short delay, so a fast session check shows no flash at all. */
export const SContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[6]};
  width: min(100%, 420px);
  text-align: center;
  opacity: 0;
  animation: ${appear} ${({ theme }) => theme.motion.normal} ease-out 150ms forwards;

  @media (prefers-reduced-motion: reduce) {
    animation-duration: 1ms;
  }
`;
