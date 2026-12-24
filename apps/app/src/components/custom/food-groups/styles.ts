import styled from '@emotion/styled';

export const SGroups = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SChevron = styled.span`
  display: grid;
  flex-shrink: 0;
  color: ${({ theme }) => theme.colors.text.secondary};
  transition: transform 280ms ${({ theme }) => theme.motion.easing};
`;

export const SGroup = styled.section`
  border: 2px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  &[data-open='true'] [data-chevron] {
    transform: rotate(180deg);
  }
`;

export const SHead = styled.button`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  width: 100%;
  min-height: 76px;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  > span:nth-of-type(2) {
    flex: 1;
    min-width: 0;
  }
  strong {
    display: block;
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  small {
    display: block;
    overflow: hidden;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small[data-out='true'] {
    color: ${({ theme }) => theme.colors.danger.text};
    text-decoration: line-through;
  }
  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SPicture = styled.span`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface.secondary};
`;

export const SCount = styled.span`
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.danger.soft};
  color: ${({ theme }) => theme.colors.danger.text};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
`;

/** Opens to the height of its content. */
export const SPanel = styled.div<{ $open: boolean }>`
  display: grid;
  grid-template-rows: ${({ $open }) => ($open ? '1fr' : '0fr')};
  transition: grid-template-rows 320ms ${({ theme }) => theme.motion.easing};
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const SInner = styled.div`
  min-height: 0;
  overflow: hidden;
  > div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]}
      ${({ theme }) => theme.spacing[4]};
  }
  fieldset {
    width: 100%;
  }
`;
