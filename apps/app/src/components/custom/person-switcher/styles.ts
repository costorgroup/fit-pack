import styled from '@emotion/styled';

export const SBar = styled.nav`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};

  > span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    margin-right: ${({ theme }) => theme.spacing[1]};
  }
`;

export const SPerson = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 40px;
  padding: 4px 14px 4px 4px;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.border.subtle};
  color: ${({ theme }) => theme.colors.text.secondary};
  font: inherit;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  cursor: pointer;
  transition: background-color ${({ theme }) => theme.motion.fast} ease;

  > i {
    display: inline-grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.surface.secondary};
    font-style: normal;
    font-size: 12px;
    font-weight: ${({ theme }) => theme.typography.weights.extrabold};
  }
  &[aria-pressed='true'] {
    background: ${({ theme }) => theme.colors.accent.solid};
    box-shadow: none;
    color: ${({ theme }) => theme.colors.accent.onSolid};
    > i {
      background: color-mix(in srgb, #ffffff 25%, transparent);
    }
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;
