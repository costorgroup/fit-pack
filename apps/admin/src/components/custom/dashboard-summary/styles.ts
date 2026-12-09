import styled from '@emotion/styled';

export const SGrid = styled.dl`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: repeat(2, minmax(0, 1fr));
  ${({ theme }) => theme.media.md} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

export const STile = styled.div`
  padding: ${({ theme }) => theme.spacing[5]};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};

  dt {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  dd {
    margin-top: ${({ theme }) => theme.spacing[2]};
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    font-weight: ${({ theme }) => theme.typography.weights.extrabold};
    letter-spacing: ${({ theme }) => theme.typography.letterSpacing.tight};
    font-variant-numeric: tabular-nums;
  }
`;
