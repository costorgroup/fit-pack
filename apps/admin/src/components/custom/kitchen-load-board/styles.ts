import styled from '@emotion/styled';

export const SCell = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};
  min-width: 88px;
  font-variant-numeric: tabular-nums;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SScroll = styled.div`
  overflow-x: auto;
`;

export const SKitchenCell = styled.td`
  min-width: 200px;
`;
