import styled from '@emotion/styled';

export const SWrap = styled.div`
  max-width: 520px;
  margin: 0 auto;
`;

export const SStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

export const SAmount = styled.p`
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-size: ${({ theme }) => theme.typography.sizes['3xl']};
`;

export const SRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[3]};
`;
