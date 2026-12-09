import styled from '@emotion/styled';

export const SBig = styled.div`
  max-width: 320px;
  width: 100%;
  margin: 0 auto;

  input {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: ${({ theme }) => theme.typography.sizes.xl};
    text-align: center;
  }
`;

export const SConsent = styled.div`
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SDays = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;
