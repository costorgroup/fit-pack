import styled from '@emotion/styled';

export const SScroll = styled.div`
  width: 100%;
  overflow-x: auto;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
`;

export const STable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  th,
  td {
    padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[5]};
    text-align: left;
    vertical-align: middle;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border.subtle};
  }
  th {
    padding-top: ${({ theme }) => theme.spacing[3]};
    padding-bottom: ${({ theme }) => theme.spacing[3]};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
    font-weight: ${({ theme }) => theme.typography.weights.bold};
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.colors.text.muted};
    white-space: nowrap;
  }
  /* A row header is content, not a column label. */
  tbody th {
    color: ${({ theme }) => theme.colors.text.primary};
    font-size: inherit;
    letter-spacing: normal;
    text-transform: none;
    white-space: normal;
  }
  tbody tr {
    transition: background-color ${({ theme }) => theme.motion.fast} ease;
  }
  tbody tr:hover {
    background: color-mix(
      in srgb,
      ${({ theme }) => theme.colors.surface.secondary} 60%,
      transparent
    );
  }
  tbody tr:last-of-type > * {
    border-bottom: 0;
  }
`;

export const SCaption = styled.caption<{ $visible: boolean }>`
  ${({ $visible, theme }) =>
    $visible
      ? `text-align: left; padding: ${theme.spacing[4]} ${theme.spacing[5]}; font-weight: 700;`
      : 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;'}
`;
