import styled from '@emotion/styled';

export const SFieldset = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const SLegend = styled.legend<{ $hidden: boolean }>`
  margin-bottom: ${({ theme }) => theme.spacing[2]};
  padding: 0;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  ${({ $hidden }) =>
    $hidden
      ? 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);'
      : ''}
`;

export const SOptions = styled.div<{ $cards: boolean }>`
  display: grid;
  gap: ${({ theme, $cards }) => ($cards ? theme.spacing[3] : theme.spacing[1])};
  grid-template-columns: ${({ $cards }) =>
    $cards ? 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))' : 'minmax(0, 1fr)'};
`;

export const SOption = styled.label<{ $cards: boolean; $disabled: boolean }>`
  position: relative;
  display: flex;
  align-items: ${({ $cards }) => ($cards ? 'flex-start' : 'center')};
  gap: ${({ theme }) => theme.spacing[3]};
  min-height: ${({ theme }) => theme.minTouchTarget}px;
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
  opacity: ${({ $disabled }) => ($disabled ? 0.5 : 1)};
  ${({ theme, $cards }) =>
    $cards
      ? `
    padding: ${theme.spacing[4]};
    border-radius: ${theme.radii.md};
    border: 1.5px solid ${theme.colors.border.subtle};
    background: ${theme.colors.surface.primary};
    box-shadow: ${theme.shadows.sm};
    transition: border-color ${theme.motion.fast} ease, background-color ${theme.motion.fast} ease,
      transform ${theme.motion.fast} ${theme.motion.easing};
    &:hover { border-color: ${theme.colors.border.strong}; }
    &:has(input:checked) {
      border-color: ${theme.colors.accent.strong};
      background: color-mix(in srgb, ${theme.colors.accent.soft} 55%, ${theme.colors.surface.primary});
    }
    &:has(input:focus-visible) {
      outline: 3px solid ${theme.colors.accent.focusRing};
      outline-offset: 2px;
    }
    &:active { transform: scale(0.99); }
  `
      : ''}
`;

/** Real radio on top of the drawn dot, transparent, so pointer and keyboard hit the input. */
export const SInput = styled.input`
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
`;

export const SDot = styled.span<{ $cards: boolean }>`
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  margin-top: ${({ $cards }) => ($cards ? '1px' : '0')};
  border-radius: 50%;
  border: 1.5px solid ${({ theme }) => theme.colors.border.strong};
  background: ${({ theme }) => theme.colors.surface.primary};
  transition: border-color ${({ theme }) => theme.motion.fast} ease;

  &::after {
    content: '';
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.accent.strong};
    transform: scale(0);
    transition: transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};
  }
  input:checked + & {
    border-color: ${({ theme }) => theme.colors.accent.strong};
  }
  input:checked + &::after {
    transform: scale(1);
  }
  input:focus-visible + & {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SText = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-weight: ${({ theme }) => theme.typography.weights.medium};
`;

export const SCardLabel = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;

export const SDescription = styled.span`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.regular};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SMeta = styled.span`
  flex-shrink: 0;
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-weight: ${({ theme }) => theme.typography.weights.medium};
`;

export const SError = styled.p`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.danger.text};
`;

export const SHint = styled.p`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
`;
