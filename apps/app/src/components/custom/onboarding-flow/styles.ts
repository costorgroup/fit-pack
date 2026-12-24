import styled from '@emotion/styled';
import { DEEP_GRADIENT } from '@fitpack/theme';

export const PANEL_WIDTH = 400;

/** Steps on the left, the open question on the right; one column with a top bar on phones. */
export const SPage = styled.div`
  min-height: 100vh;
  background: ${({ theme }) => theme.colors.background};
  ${({ theme }) => theme.media.lg} {
    padding-left: ${PANEL_WIDTH}px;
  }
`;

export const SPanel = styled.aside`
  display: none;
  ${({ theme }) => theme.media.lg} {
    --tree-mark: #ffffff;
    --tree-on-mark: #00483a;
    /* Fixed like the bottom bar, so it also stays put when a Mac bounces past the edge. */
    position: fixed;
    inset: 0 auto 0 0;
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => theme.spacing[5]};
    width: ${PANEL_WIDTH}px;
    padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[8]}
      ${({ theme }) => theme.spacing[5]};
    background: ${DEEP_GRADIENT};
    color: #ffffff;
    /* The logo as on any dark surface: all white. */
    > span:first-of-type,
    > span:first-of-type svg,
    > span:first-of-type path {
      color: #ffffff;
      fill: #ffffff;
    }
  }
`;

export const SPanelNav = styled.nav`
  flex: 1;
  min-height: 0;
  margin: 0 -8px;
  padding: 4px 8px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
`;

export const SPanelFoot = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  > button {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    gap: 8px;
    min-height: 44px;
    margin-left: -10px;
    padding: 0 12px 0 10px;
    border: 0;
    border-radius: ${({ theme }) => theme.radii.full};
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    cursor: pointer;
  }
  > button:hover {
    background: rgba(255, 255, 255, 0.12);
  }
  > button:focus-visible {
    outline: 3px solid #ffffff;
  }
`;

export const STotal = styled.div<{ $percent: number }>`
  display: grid;
  gap: 8px;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  i {
    height: 6px;
    border-radius: 6px;
    background: linear-gradient(#ffffff, #ffffff) no-repeat left / ${({ $percent }) => $percent}%
      100% rgba(255, 255, 255, 0.22);
    transition: background-size 480ms ${({ theme }) => theme.motion.easing};
  }
`;

export const SMobileBar = styled.header`
  position: sticky;
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.header};
  background: ${({ theme }) => theme.colors.background};
  > div:first-of-type {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  }
  ${({ theme }) => theme.media.lg} {
    display: none;
  }
`;

/** Opens the list of steps. */
export const SMobileStep = styled.button`
  flex: 1;
  min-width: 0;
  min-height: 48px;
  padding: 0;
  border: 0;
  background: transparent;
  color: ${({ theme }) => theme.colors.text.primary};
  font: inherit;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  span {
    display: block;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
  }
  strong {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.md};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const STreeCard = styled.nav`
  --tree-mark: ${({ theme }) => theme.colors.accent.solid};
  --tree-on-mark: ${({ theme }) => theme.colors.accent.onSolid};
`;

/** One segment per section; finished ones stay full. */
export const SProgress = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  padding: 0 ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[2]};
`;

export const SSegment = styled.span<{ $fill: number }>`
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.border.subtle};

  &::after {
    content: '';
    display: block;
    width: ${({ $fill }) => Math.round($fill * 100)}%;
    height: 100%;
    border-radius: inherit;
    background: ${({ theme }) => theme.colors.accent.strong};
    transition: width 480ms cubic-bezier(0.22, 1, 0.36, 1);
  }
`;

export const SExit = styled.button`
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
  cursor: pointer;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    transform ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
    color: ${({ theme }) => theme.colors.text.primary};
  }
  &:active {
    transform: scale(0.94);
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SBody = styled.main`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: calc(100vh - 80px);
  ${({ theme }) => theme.media.lg} {
    min-height: 100vh;
  }
`;

export const SCenter = styled.div`
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: ${({ theme }) => theme.spacing[8]};
`;

/** Whose plan this is when setting one up for a household member. */
export const SFor = styled.span`
  align-self: flex-start;
  padding: 2px 10px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
`;
