import styled from '@emotion/styled';
import Link from 'next/link';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
  max-width: 720px;
`;

export const SBack = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};
  align-self: flex-start;
  color: ${({ theme }) => theme.colors.accent.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
`;

export const SHead = styled.header`
  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;
