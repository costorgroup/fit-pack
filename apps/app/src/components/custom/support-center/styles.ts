import styled from '@emotion/styled';
import Link from 'next/link';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[5]};
  max-width: 760px;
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
    max-width: 560px;
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SThreadLink = styled(Link)`
  display: flex;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  color: inherit;
  text-decoration: none;

  span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  small {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SBubble = styled.li<{ $fromUs: boolean }>`
  align-self: ${({ $fromUs }) => ($fromUs ? 'flex-start' : 'flex-end')};
  max-width: 88%;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme, $fromUs }) =>
    $fromUs ? theme.colors.surface.primary : theme.colors.accent.soft};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};

  p {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    margin-top: ${({ theme }) => theme.spacing[1]};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SConversation = styled.ol`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  margin: 0;
  padding: 0;
  list-style: none;
`;
