import styled from '@emotion/styled';

export const SStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
`;

export const STitle = styled.h1`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
`;

export const SDays = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  overflow-x: auto;
  padding-bottom: ${({ theme }) => theme.spacing[1]};
`;

export const SSlot = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SSlotTitle = styled.h2`
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: ${({ theme }) => theme.typography.sizes.lg};
`;

export const SGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: minmax(0, 1fr);
  ${({ theme }) => theme.media.md} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

export const SDetails = styled.details`
  summary {
    cursor: pointer;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    min-height: 44px;
    display: flex;
    align-items: center;
  }
  & > div {
    margin-top: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SMuted = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
`;
