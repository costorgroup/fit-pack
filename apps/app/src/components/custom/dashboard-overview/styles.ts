import styled from '@emotion/styled';

export const SStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

export const SGreeting = styled.h1`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
`;

export const SCardTitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.sizes.lg};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
`;

export const SMuted = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;
