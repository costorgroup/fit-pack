import styled from '@emotion/styled';

export const SScene = styled.div`
  position: relative;
  width: min(100%, 400px);
  aspect-ratio: 1;

  > svg {
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 30px 40px rgba(0, 0, 0, 0.45));
  }
`;

export const SChip = styled.span<{ $top: string; $left: string; $delay: number }>`
  position: absolute;
  top: ${({ $top }) => $top};
  left: ${({ $left }) => $left};
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(12px);
  color: #f2f1ea;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 16px 30px -16px rgba(0, 0, 0, 0.6);
  animation: fp-chip 6s ease-in-out ${({ $delay }) => $delay}s infinite;

  i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.accent.brand};
  }
  b {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-weight: 500;
  }

  @keyframes fp-chip {
    50% {
      transform: translateY(-8px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
