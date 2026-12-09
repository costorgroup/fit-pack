import styled from '@emotion/styled';

export const SBody = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[4]};

  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
    margin: ${({ theme }) => theme.spacing[1]} 0 ${({ theme }) => theme.spacing[3]};
  }
`;

export const SRow = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};

  > div {
    flex: 0 1 160px;
  }
`;
