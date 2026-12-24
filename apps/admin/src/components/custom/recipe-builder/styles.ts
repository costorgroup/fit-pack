import styled from '@emotion/styled';

/** Searchable list of ingredients / sub-recipes with pictures (line dialog). */
export const SPicker = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
  max-height: 340px;
  overflow-y: auto;
  padding: ${({ theme }) => theme.spacing[1]};
  list-style: none;
`;

export const SPickerItem = styled.button`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  width: 100%;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  border: 2px solid transparent;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.secondary};
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  > span {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  strong {
    overflow: hidden;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &:hover {
    border-color: ${({ theme }) => theme.colors.border.subtle};
  }
  &[aria-selected='true'] {
    border-color: ${({ theme }) => theme.colors.accent.strong};
    background: ${({ theme }) => theme.colors.accent.soft};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SChosen = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.accent.soft};

  > span {
    display: flex;
    flex: 1;
    flex-direction: column;
  }
`;

/** Ordered rows of the builder (ingredients, steps, portions). */
export const SRows = styled.ol`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  list-style: none;
  padding: 0;
`;

export const SRowItem = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.secondary};
`;

export const SRowMain = styled.div`
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  > strong {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
  > p {
    white-space: pre-wrap;
  }
`;

export const SQuantity = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

export const SStepBadge = styled.span`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-weight: 600;
`;

export const SRowActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[1]};
`;

export const STitleLine = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
`;
