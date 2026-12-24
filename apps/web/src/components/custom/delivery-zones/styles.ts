import styled from '@emotion/styled';

/** Zone with a surcharge: the same yellow on the light map in both themes. */
const EXTRA_COLOR = '#EAB308';

export const SWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[8]};
`;

export const SHeader = styled.header`
  h1 {
    margin-bottom: ${({ theme }) => theme.spacing[2]};
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    ${({ theme }) => theme.media.md} {
      font-size: ${({ theme }) => theme.typography.sizes['4xl']};
    }
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

/** Question and answer beside the map on a wide screen, above it on a phone. */
export const SCheck = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: 380px minmax(0, 1fr);
  }
`;

export const SPanel = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[6]};
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes['2xl']};
    line-height: 1.2;
  }
  > p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  ${({ theme }) => theme.media.lg} {
    padding: ${({ theme }) => theme.spacing[8]};
  }
`;

export const SResult = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 52px;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  &[data-result='yes'] {
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
  }
  &[data-result='extra'] {
    background: color-mix(in srgb, ${EXTRA_COLOR} 22%, transparent);
    color: ${({ theme }) => theme.colors.text.primary};
  }
  &[data-result='no'] {
    background: ${({ theme }) => theme.colors.highlight.soft};
    color: ${({ theme }) => theme.colors.highlight.text};
  }
`;

/** What the two colors of the map mean. */
export const SLegend = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0;
  list-style: none;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  li {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SSwatch = styled.span<{ $extra: boolean }>`
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  border: 2px solid ${({ theme, $extra }) => ($extra ? EXTRA_COLOR : theme.colors.accent.solid)};
  border-radius: 50%;
  background: ${({ theme, $extra }) =>
    `color-mix(in srgb, ${$extra ? EXTRA_COLOR : theme.colors.accent.brand} 28%, transparent)`};
`;

export const SMapBox = styled.div`
  position: relative;
  /* Keeps the map's own layers under the page header. */
  isolation: isolate;
  height: 340px;
  ${({ theme }) => theme.media.lg} {
    height: 480px;
  }
  .leaflet-container {
    width: 100%;
    height: 100%;
    font: inherit;
  }
  .leaflet-control-attribution {
    font-size: 11px;
  }
  .fp-zone {
    fill: ${({ theme }) => theme.colors.accent.brand};
    fill-opacity: 0.2;
    stroke: ${({ theme }) => theme.colors.accent.solid};
    stroke-width: 3;
  }
  .fp-zone-extra {
    fill: ${EXTRA_COLOR};
    stroke: ${EXTRA_COLOR};
    fill-opacity: 0.28;
  }
`;

/** Fixed pin at the center: the map moves under it. */
export const SPin = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 500;
  width: 30px;
  height: 30px;
  margin: -36px 0 0 -15px;
  border: 3px solid #ffffff;
  border-radius: 50% 50% 50% 0;
  background: ${({ theme }) => theme.colors.accent.solid};
  box-shadow: ${({ theme }) => theme.shadows.md};
  transform: rotate(-45deg);
  pointer-events: none;
`;

export const SFacts = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: minmax(0, 1fr);
  padding: 0;
  list-style: none;
  ${({ theme }) => theme.media.md} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

export const SFact = styled.li`
  padding: ${({ theme }) => theme.spacing[5]};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  h2 {
    margin: ${({ theme }) => theme.spacing[3]} 0 ${({ theme }) => theme.spacing[1]};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const STile = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
`;

export const SSearch = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: ${({ theme }) => theme.spacing[2]};
  > [role='status'] {
    grid-column: 1 / -1;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    &:empty {
      display: none;
    }
  }
`;

export const SResults = styled.ul`
  margin-top: ${({ theme }) => theme.spacing[2]};
  padding: 0;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.primary};
  list-style: none;
  li + li {
    border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
  }
  button {
    display: block;
    width: 100%;
    min-height: 48px;
    padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
    border: 0;
    background: transparent;
    color: ${({ theme }) => theme.colors.text.primary};
    font: inherit;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    text-align: left;
    cursor: pointer;
  }
  button:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  button:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -3px;
  }
  small {
    display: block;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-weight: ${({ theme }) => theme.typography.weights.regular};
  }
`;
