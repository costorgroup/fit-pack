import styled from '@emotion/styled';

export const SLayout = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: 360px 1fr;
    align-items: start;
  }
`;

export const SList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  list-style: none;
  padding: 0;
`;

export const SItem = styled.button<{ $active: boolean }>`
  width: 100%;
  text-align: left;
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 1px solid
    ${({ theme, $active }) => ($active ? theme.colors.accent.solid : theme.colors.border.subtle)};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.accent.soft : theme.colors.surface.primary};
  cursor: pointer;
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  strong {
    display: block;
  }
`;

export const SFrame = styled.iframe`
  width: 100%;
  min-height: 520px;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: #ffffff;
`;
