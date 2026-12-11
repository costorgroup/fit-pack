import styled from '@emotion/styled';

export const SClosed = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  text-align: center;
`;

export const SPicture = styled.div`
  display: grid;
  place-items: center;
  width: 112px;
  height: 112px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.accent.soft};
`;

export const SActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  width: 100%;
  margin-top: ${({ theme }) => theme.spacing[2]};
`;
