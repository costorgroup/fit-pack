import styled from '@emotion/styled';

export const STiles = styled.dl`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
`;

export const STile = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: ${({ theme }) => theme.spacing[4]};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};

  dt {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
  dd {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
    font-weight: ${({ theme }) => theme.typography.weights.bold};
    font-variant-numeric: tabular-nums;
  }
`;

/** Change vs the previous period: neutral ink (a rise is not always good — costs, failures). */
export const SDelta = styled.span`
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SChart = styled.figure`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;

  svg {
    width: 100%;
    height: 220px;
  }
  .grid {
    stroke: ${({ theme }) => theme.colors.border.subtle};
    stroke-width: 1;
  }
  .axis {
    fill: ${({ theme }) => theme.colors.text.muted};
    font-size: 11px;
  }
  .bar {
    fill: ${({ theme }) => theme.colors.accent.strong};
  }
  .bar.active {
    fill: ${({ theme }) => theme.colors.accent.hover};
  }
  .hit {
    fill: transparent;
    cursor: crosshair;
  }
  figcaption {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    min-height: 1.4em;
  }
`;
