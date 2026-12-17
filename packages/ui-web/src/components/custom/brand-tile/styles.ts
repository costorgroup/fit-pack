import styled from '@emotion/styled';

/**
 * An 80×80 card-like square: the surface, border and shadow follow the theme like a card
 * (white tile on light, dark tile on dark), so it reads as raised in both modes.
 */
export const STile = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 80px;
  height: 80px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.md};
`;
