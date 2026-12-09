import styled from '@emotion/styled';

const INK = '#F2F1EA';
const MUTED = '#B9BCAD';

/** Decorative operations "cards" floating in the brand panel. */
export const SStack = styled.div`
  position: relative;
  width: min(100%, 420px);
  height: 300px;
`;

export const SFloat = styled.div<{ $top: number; $left: number; $delay: number }>`
  position: absolute;
  top: ${({ $top }) => $top}px;
  left: ${({ $left }) => $left}%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 220px;
  padding: 16px 18px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(12px);
  box-shadow: 0 24px 48px -20px rgba(0, 0, 0, 0.6);
  color: ${INK};
  animation: fp-float 6s ease-in-out ${({ $delay }) => $delay}s infinite;

  @keyframes fp-float {
    50% {
      transform: translateY(-8px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  small {
    color: ${MUTED};
    font-size: 12px;
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: 15px;
  }
`;

export const SRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

export const SProgress = styled.div<{ $value: number }>`
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;

  &::after {
    content: '';
    display: block;
    width: ${({ $value }) => $value}%;
    height: 100%;
    border-radius: inherit;
    background: ${({ theme }) => theme.colors.accent.brand};
  }
`;

export const SDots = styled.div`
  display: flex;
  gap: 6px;

  i {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.14);
  }
  i[data-done='true'] {
    background: ${({ theme }) => theme.colors.accent.brand};
  }
`;

export const SNumber = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-size: 30px;
  line-height: 1;
`;
