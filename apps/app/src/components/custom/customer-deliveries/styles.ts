import styled from '@emotion/styled';

/** Progress steps; reached steps use the accent, the rest stay muted. */
export const STimeline = styled.ol`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[1]};
  padding: 0;
  list-style: none;
`;

export const SStep = styled.li<{ $reached: boolean }>`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  color: ${({ theme, $reached }) =>
    $reached ? theme.colors.text.primary : theme.colors.text.muted};
  font-weight: ${({ theme, $reached }) =>
    $reached ? theme.typography.weights.semibold : theme.typography.weights.regular};

  /* On phones only the bars show; the badge names the current step, labels stay for readers. */
  @media (max-width: 559px) {
    span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  }

  &::before {
    content: '';
    height: 6px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme, $reached }) =>
      $reached ? theme.colors.accent.strong : theme.colors.border.subtle};
  }
`;
