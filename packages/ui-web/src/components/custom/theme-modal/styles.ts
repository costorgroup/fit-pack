import styled from '@emotion/styled';

export const SChoices = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;

  @media (max-width: 420px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

/** A whole card is the radio's label; the real input sits on top, transparent. */
export const SChoice = styled.label`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 2px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  cursor: pointer;
  transition:
    border-color ${({ theme }) => theme.motion.fast} ease,
    transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing},
    box-shadow ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.border.strong};
  }
  &:active {
    transform: scale(0.98);
  }
  &:has(input:checked) {
    border-color: ${({ theme }) => theme.colors.accent.strong};
    box-shadow: 0 0 0 4px
      color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 18%, transparent);
  }
  &:has(input:focus-visible) {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SInput = styled.input`
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
`;

export const SCaption = styled.span`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0 ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[1]};
`;

export const SLabel = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  > strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  > span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
    line-height: 1.35;
  }
`;

export const SCheck = styled.span`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1.5px solid ${({ theme }) => theme.colors.border.strong};
  color: transparent;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    border-color ${({ theme }) => theme.motion.fast} ease;

  label:has(input:checked) & {
    background: ${({ theme }) => theme.colors.accent.solid};
    border-color: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }
`;
