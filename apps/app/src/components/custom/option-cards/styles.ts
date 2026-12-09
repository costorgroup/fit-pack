import styled from '@emotion/styled';

export const SFieldset = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const SLegend = styled.legend<{ $hidden: boolean }>`
  margin-bottom: ${({ theme }) => theme.spacing[3]};
  padding: 0;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  ${({ $hidden }) =>
    $hidden
      ? 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);'
      : ''}
`;

export const SCard = styled.label<{ $disabled: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  min-height: 96px;
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 2px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
  opacity: ${({ $disabled }) => ($disabled ? 0.5 : 1)};
  transition:
    border-color ${({ theme }) => theme.motion.fast} ease,
    background-color ${({ theme }) => theme.motion.fast} ease,
    transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    ${({ $disabled, theme }) =>
      $disabled ? '' : `transform: translateY(-2px); box-shadow: ${theme.shadows.md};`}
  }
  &:active {
    transform: scale(0.99);
  }
  &:has(input:focus-visible) {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  &:has(input:checked) {
    border-color: ${({ theme }) => theme.colors.accent.strong};
    background: color-mix(
      in srgb,
      ${({ theme }) => theme.colors.accent.soft} 55%,
      ${({ theme }) => theme.colors.surface.primary}
    );
  }

  ${({ theme }) => theme.media.sm} {
    padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[5]};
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
  cursor: inherit;
`;

export const SVisual = styled.span`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface.secondary};

  label:has(input:checked) > & {
    background: ${({ theme }) => theme.colors.surface.primary};
  }
`;

export const SText = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  > strong {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  > span {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    line-height: 1.45;
  }
`;

export const SBadge = styled.em`
  padding: 2px 8px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.highlight.soft};
  color: ${({ theme }) => theme.colors.highlight.text};
  font-family: ${({ theme }) => theme.typography.fontFamily};
  font-size: 11px;
  font-style: normal;
  font-weight: ${({ theme }) => theme.typography.weights.bold};
`;

export const SSide = styled.span`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
  flex-shrink: 0;
  text-align: right;

  > small {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
    color: ${({ theme }) => theme.colors.text.primary};
    white-space: nowrap;
  }
`;

export const SRadio = styled.span`
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid ${({ theme }) => theme.colors.border.strong};
  color: transparent;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    border-color ${({ theme }) => theme.motion.fast} ease;

  label:has(input:checked) & {
    border-color: ${({ theme }) => theme.colors.accent.solid};
    background: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }
`;
