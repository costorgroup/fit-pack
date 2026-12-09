import styled from '@emotion/styled';

export const SWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SMapBox = styled.div`
  position: relative;
  height: 320px;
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
