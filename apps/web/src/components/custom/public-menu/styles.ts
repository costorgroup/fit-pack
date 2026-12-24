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

/** Diet on the left, day on the right; one above the other on a phone. */
export const SFilters = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: minmax(0, 1fr);
  /* The label is hidden, so its gap goes too: the select stands level with the pills. */
  [data-field] {
    gap: 0;
  }
  select {
    min-height: 48px;
  }
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1fr) 180px;
    align-items: center;
  }
`;

/** Pills that do not fit a phone scroll sideways, up to the edge of the screen. */
export const SPills = styled.div`
  margin: 0 -${({ theme }) => theme.spacing[4]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  fieldset {
    width: max-content;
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

export const SCredits = styled.details`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  summary {
    cursor: pointer;
  }
  ul {
    margin-top: ${({ theme }) => theme.spacing[2]};
    padding-left: ${({ theme }) => theme.spacing[4]};
  }
`;

/** Closing call to action on the brand color. */
export const SCta = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[6]};
  padding: ${({ theme }) => theme.spacing[6]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.accent.solid};
  color: ${({ theme }) => theme.colors.accent.onSolid};
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
    margin-bottom: ${({ theme }) => theme.spacing[2]};
  }
  p {
    max-width: 56ch;
  }
  ${({ theme }) => theme.media.md} {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: ${({ theme }) => theme.spacing[10]};
    a {
      flex-shrink: 0;
    }
  }
`;
