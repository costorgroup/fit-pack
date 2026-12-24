import styled from '@emotion/styled';

/** Pills on the left, select on the right; one above the other on a phone. */
export const SFilters = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: minmax(0, 1fr);
  /* The label is hidden, so its gap goes too: the select stands level with the pills. */
  [data-field] {
    gap: 0;
  }
  select {
    min-height: 48px;
  }
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }
`;

/** Pills that do not fit a phone scroll sideways, up to the edge of the screen. */
export const SPills = styled.div`
  margin: 0 -${({ theme }) => theme.spacing[4]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  fieldset {
    width: max-content;
  }
`;

/** Select, with a small switch before it where the page has one; they share a line where both fit. */
export const SAside = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  [data-field] {
    flex: 1 1 230px;
    min-width: 0;
  }
  ${({ theme }) => theme.media.lg} {
    flex-wrap: nowrap;
    [data-field] {
      flex: none;
      width: 240px;
    }
  }
`;
