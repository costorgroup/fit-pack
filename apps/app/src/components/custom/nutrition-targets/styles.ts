import styled from '@emotion/styled';

export const SCard = styled.section<{ $compact: boolean }>`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  padding: ${({ theme, $compact }) => ($compact ? theme.spacing[5] : theme.spacing[6])};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};

  ${({ theme }) => theme.media.md} {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
  }
`;

export const SRing = styled.div<{ $size: number }>`
  position: relative;
  display: grid;
  place-items: center;
  justify-self: center;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;

  svg {
    position: absolute;
    inset: 0;
    transform: rotate(-90deg);
  }
  > div {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.1;
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: ${({ $size }) => ($size > 150 ? 40 : 30)}px;
    font-weight: ${({ theme }) => theme.typography.weights.medium};
  }
  span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;

export const SMacros = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

export const SMacro = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};

  > div:first-of-type {
    display: flex;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[2]};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  b {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
  }
`;

export const SBar = styled.div<{ $value: number; $color: string }>`
  height: 10px;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.surface.secondary};
  overflow: hidden;

  &::after {
    content: '';
    display: block;
    width: ${({ $value }) => Math.round($value * 100)}%;
    height: 100%;
    border-radius: inherit;
    background: ${({ $color }) => $color};
    transition: width 600ms cubic-bezier(0.22, 1, 0.36, 1);
  }
`;

export const SNotes = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  padding-left: ${({ theme }) => theme.spacing[5]};
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SFine = styled.p`
  grid-column: 1 / -1;
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
`;
