import styled from '@emotion/styled';

export const SAllergenGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr));
`;

/** One allergen: tap to mark it, then choose how the ingredient carries it. */
export const SAllergenTile = styled.div<{ $on: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 2px solid
    ${({ theme, $on }) => ($on ? theme.colors.danger.solid : theme.colors.border.subtle)};
  background: ${({ theme, $on }) =>
    $on
      ? `color-mix(in srgb, ${theme.colors.danger.soft} 70%, ${theme.colors.surface.primary})`
      : theme.colors.surface.primary};
  transition:
    border-color ${({ theme }) => theme.motion.fast} ease,
    background-color ${({ theme }) => theme.motion.fast} ease;

  > button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[1]};
    min-height: 92px;
    padding: ${({ theme }) => theme.spacing[2]};
    border: 0;
    border-radius: ${({ theme }) => theme.radii.sm};
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    text-align: center;
    cursor: pointer;
  }
  > button:disabled {
    cursor: default;
  }
  > button:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SNutrientGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(170px, 100%), 1fr));
`;

export const SHeaderPicture = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
`;
