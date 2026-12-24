import styled from '@emotion/styled';

export const SWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[8]};
`;

export const SHeader = styled.header`
  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    ${({ theme }) => theme.media.md} {
      font-size: ${({ theme }) => theme.typography.sizes['4xl']};
    }
    margin-bottom: ${({ theme }) => theme.spacing[3]};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SGroup = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  ul {
    display: grid;
    gap: ${({ theme }) => theme.spacing[3]};
    padding: 0;
    list-style: none;
  }
`;

/** One row: picture, title and description, price, arrow. */
export const SItem = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  color: ${({ theme }) => theme.colors.text.primary};
  text-decoration: none;
  transition: border-color 150ms ease;

  a&:hover {
    border-color: ${({ theme }) => theme.colors.accent.solid};
  }
  a&:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent.solid};
    outline-offset: 2px;
  }
  > svg {
    color: ${({ theme }) => theme.colors.accent.text};
    transition: transform 150ms ease;
  }
  @media (prefers-reduced-motion: no-preference) {
    a&:hover > svg {
      transform: translateX(4px);
    }
  }
`;

export const SPicture = styled.span`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.accent.soft};
`;

/** Text and price share a line on a wide screen and stack on a phone. */
export const SContent = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  min-width: 0;
  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.md};
  }
  ${({ theme }) => theme.media.md} {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[4]};
    h3 {
      font-size: ${({ theme }) => theme.typography.sizes.lg};
    }
  }
`;

/** Price on the first line; discount, saving and price per day on the second. */
export const SPrice = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[2]};
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
    white-space: nowrap;
  }
  > b {
    color: ${({ theme }) => theme.colors.accent.text};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  > small {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
  ${({ theme }) => theme.media.md} {
    flex-shrink: 0;
    justify-content: flex-end;
    max-width: 360px;
    strong {
      font-size: ${({ theme }) => theme.typography.sizes.xl};
    }
  }
`;

/** Crossed-out price of separate days and the package price. */
export const SAmount = styled.div`
  display: flex;
  flex-basis: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px ${({ theme }) => theme.spacing[2]};
  s {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
  ${({ theme }) => theme.media.md} {
    justify-content: flex-end;
  }
`;

export const SPartial = styled.div`
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.accent.soft};
`;

export const SMuted = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
