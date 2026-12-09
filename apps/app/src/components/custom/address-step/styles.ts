import styled from '@emotion/styled';

export const SCoverage = styled.p<{ $ok: boolean | null }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  background: ${({ theme, $ok }) =>
    $ok === null
      ? theme.colors.surface.secondary
      : $ok
        ? theme.colors.success.soft
        : theme.colors.danger.soft};
  color: ${({ theme, $ok }) =>
    $ok === null
      ? theme.colors.text.secondary
      : $ok
        ? theme.colors.success.text
        : theme.colors.danger.text};

  &::before {
    content: '';
    flex-shrink: 0;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: currentColor;
  }
`;

export const SRow = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: minmax(0, 1fr);

  ${({ theme }) => theme.media.sm} {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  }
`;

export const SGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(2, minmax(0, 1fr));
`;
