import styled from '@emotion/styled';

export const SList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
`;

/** Dark pill styled after store badges; the same in light and dark mode (like the badges). */
export const SStore = styled.a<{ $compact: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $compact }) => ($compact ? 8 : 10)}px;
  min-height: ${({ $compact }) => ($compact ? 44 : 52)}px;
  padding: 0 ${({ $compact }) => ($compact ? 16 : 20)}px 0
    ${({ $compact }) => ($compact ? 12 : 16)}px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: #1c2113;
  color: #ffffff;
  text-decoration: none;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08) inset;
  transition: transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};

  &:hover {
    transform: translateY(-2px);
  }
  &:active {
    transform: scale(0.97);
  }
  &[aria-disabled='true'] {
    cursor: default;
    opacity: 0.85;
    &:hover {
      transform: none;
    }
  }
  svg {
    width: ${({ $compact }) => ($compact ? 20 : 24)}px;
    height: ${({ $compact }) => ($compact ? 20 : 24)}px;
    fill: currentColor;
  }
`;

export const SText = styled.span`
  display: flex;
  flex-direction: column;
  line-height: 1.1;

  small {
    font-size: 11px;
    opacity: 0.75;
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
`;
