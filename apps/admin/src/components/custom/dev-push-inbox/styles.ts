import styled from '@emotion/styled';

export const SList = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
  list-style: none;
  padding: 0;
  margin: ${({ theme }) => theme.spacing[3]} 0;
`;

/** Looks like a phone notification banner. */
export const SNotice = styled.li`
  display: grid;
  grid-template-columns: 40px 1fr;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.elevated};
  box-shadow: ${({ theme }) => theme.shadows.sm};

  > i {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: ${({ theme }) => theme.colors.accent.solid};
  }
  strong {
    display: block;
  }
  p {
    margin: 2px 0 6px;
  }
  small {
    color: ${({ theme }) => theme.colors.text.muted};
  }
`;
