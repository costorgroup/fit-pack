import styled from '@emotion/styled';

export const SContacts = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  list-style: none;
  padding: 0;
`;

/** One contact person as a small card. */
export const SContact = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  overflow-wrap: anywhere;

  > div:first-of-type {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
  }
  a {
    color: ${({ theme }) => theme.colors.accent.text};
  }
  > div:last-of-type {
    margin-top: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SIngredientCell = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[3]};
`;

/** Row actions stacked so the table fits next to the side navigation. */
export const SActions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: ${({ theme }) => theme.spacing[1]};
`;
