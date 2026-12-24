import styled from '@emotion/styled';

export const SWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[8]};
`;

export const SHeader = styled.header`
  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    margin-bottom: ${({ theme }) => theme.spacing[2]};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  ${({ theme }) => theme.media.md} {
    h1 {
      font-size: ${({ theme }) => theme.typography.sizes['4xl']};
    }
  }
`;

/** Meal name beside its choices on a wide screen, above them on a phone. */
export const SSlot = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: minmax(0, 1fr);
  padding-top: ${({ theme }) => theme.spacing[5]};
  border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: 132px minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[6]};
  }
`;

export const SSlotTitle = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  p::first-letter {
    text-transform: uppercase;
  }
  p {
    color: ${({ theme }) => theme.colors.accent.text};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  ${({ theme }) => theme.media.lg} {
    flex-direction: column;
    justify-content: flex-start;
    gap: ${({ theme }) => theme.spacing[1]};
  }
`;

export const SMeal = styled.li`
  position: relative;
  display: flex;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  img {
    flex-shrink: 0;
    width: 112px;
    height: auto;
    object-fit: cover;
    border-radius: ${({ theme }) => theme.radii.lg} 0 0 ${({ theme }) => theme.radii.lg};
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    line-height: 1.35;
  }
  ${({ theme }) => theme.media.md} {
    flex-direction: column;
    img {
      width: 100%;
      aspect-ratio: 16 / 10;
      border-radius: ${({ theme }) => theme.radii.lg} ${({ theme }) => theme.radii.lg} 0 0;
    }
  }
`;

export const SMeals = styled.ul`
  list-style: none;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: minmax(0, 1fr);
  ${({ theme }) => theme.media.md} {
    gap: ${({ theme }) => theme.spacing[4]};
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`;

export const SBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  min-width: 0;
  padding: ${({ theme }) => theme.spacing[3]};
`;

export const SMuted = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SAllergens = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
`;
