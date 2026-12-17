import styled from '@emotion/styled';

export const SSections = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

export const SSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};

  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.md};
  }
`;

export const SMeta = styled.p`
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SSummary = styled.div`
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  white-space: pre-line;

  strong {
    display: block;
    margin-bottom: ${({ theme }) => theme.spacing[1]};
  }
`;

export const SLinks = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  a,
  button {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    padding: 0;
    border: 0;
    background: transparent;
    color: ${({ theme }) => theme.colors.accent.text};
    font: inherit;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    text-decoration: underline;
    cursor: pointer;
  }
`;

export const SFullText = styled.div`
  max-height: min(50dvh, 420px);
  overflow-y: auto;
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.sm};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.background};

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SDecline = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  a {
    color: ${({ theme }) => theme.colors.accent.text};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;
