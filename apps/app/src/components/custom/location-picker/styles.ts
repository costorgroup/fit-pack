import styled from '@emotion/styled';

/** Zone with a surcharge: the same yellow as on the website, in both themes. */
const EXTRA_COLOR = '#EAB308';

export const SWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`;

export const SMapBox = styled.div`
  position: relative;
  height: clamp(260px, 38vh, 420px);
  border-radius: ${({ theme }) => theme.radii.lg};
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  /* Keep Leaflet panes under the sticky app header and bottom bar. */
  isolation: isolate;

  .leaflet-container {
    width: 100%;
    height: 100%;
    font: inherit;
  }
  .fp-zone {
    fill: ${({ theme }) => theme.colors.accent.brand};
    fill-opacity: 0.16;
    stroke: ${({ theme }) => theme.colors.accent.solid};
    stroke-width: 3;
  }
  .fp-zone-extra {
    fill: ${EXTRA_COLOR};
    fill-opacity: 0.22;
    stroke: ${EXTRA_COLOR};
  }
`;

/** Fixed pin at the map center: users drag the map under it. */
export const SPin = styled.div`
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 500;
  width: 28px;
  height: 28px;
  margin: -28px 0 0 -14px;
  pointer-events: none;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: ${({ theme }) => theme.colors.accent.solid};
  border: 3px solid #ffffff;
  box-shadow: ${({ theme }) => theme.shadows.md};
`;

export const SToolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

/** What the two colors of the map mean. */
export const SLegend = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[5]};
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
  width: 16px;
  height: 16px;
  border: 2px solid ${({ theme, $extra }) => ($extra ? EXTRA_COLOR : theme.colors.accent.solid)};
  border-radius: 50%;
  background: ${({ theme, $extra }) =>
    `color-mix(in srgb, ${$extra ? EXTRA_COLOR : theme.colors.accent.brand} 28%, transparent)`};
`;
