import styled from '@emotion/styled';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  max-width: 760px;
`;

export const SHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;

export const SList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SItem = styled.button<{ $unread: boolean; $security: boolean }>`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: ${({ theme }) => theme.spacing[3]};
  width: 100%;
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid
    ${({ theme, $security, $unread }) =>
      $security && $unread ? '#c2410c' : theme.colors.border.subtle};
  background: ${({ theme, $unread }) =>
    $unread ? theme.colors.accent.soft : theme.colors.surface.primary};
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  strong {
    display: block;
  }
  p {
    margin: 2px 0 0;
    color: ${({ theme }) => theme.colors.text.secondary};
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    margin-top: ${({ theme }) => theme.spacing[1]};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SDot = styled.span<{ $unread: boolean }>`
  width: 10px;
  height: 10px;
  margin-top: 6px;
  border-radius: 50%;
  background: ${({ $unread }) => ($unread ? '#c2410c' : 'transparent')};
`;
