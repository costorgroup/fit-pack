import styled from '@emotion/styled';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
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
  p {
    max-width: 620px;
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SGrid = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  list-style: none;
  padding: 0;
`;

export const SCard = styled.li<{ $active: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  border: 2px solid
    ${({ theme, $active }) => ($active ? theme.colors.accent.strong : theme.colors.border.subtle)};
`;

export const SWho = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  > i {
    display: inline-grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
    font-style: normal;
    font-weight: ${({ theme }) => theme.typography.weights.extrabold};
  }
  strong {
    display: block;
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;

export const SStatus = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-top: auto;
`;

export const SPayAll = styled.section`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: color-mix(
    in srgb,
    ${({ theme }) => theme.colors.accent.soft} 60%,
    ${({ theme }) => theme.colors.surface.primary}
  );

  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SChoices = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  border: 0;
  padding: 0;
  margin: 0;

  legend {
    margin-bottom: ${({ theme }) => theme.spacing[2]};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;

export const SOptionHint = styled.span`
  display: block;
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
