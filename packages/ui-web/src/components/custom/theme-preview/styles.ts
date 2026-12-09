import styled from '@emotion/styled';
import type { TThemePreviewColors } from './types';

const mix = (percent: number) => `color-mix(in oklab, var(--tp-ink) ${percent}%, var(--tp-canvas))`;

export const SFrame = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 8 / 5;
  border-radius: ${({ theme }) => theme.radii.sm};
  overflow: hidden;
  isolation: isolate;
`;

/** One miniature app window: chrome dots, icon rail, sub-navigation and content. */
export const SWindow = styled.div<{ $colors: TThemePreviewColors; $split?: boolean }>`
  --tp-canvas: ${({ $colors }) => $colors.canvas};
  --tp-surface: ${({ $colors }) => $colors.surface};
  --tp-ink: ${({ $colors }) => $colors.ink};
  --tp-accent: ${({ $colors }) => $colors.accent};

  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--tp-canvas);
  border: 1px solid ${mix(16)};
  border-radius: inherit;
  ${({ $split }) => ($split ? 'clip-path: polygon(100% 0, 100% 100%, 0 100%);' : '')}
`;

export const SChrome = styled.div`
  display: flex;
  align-items: center;
  gap: 3px;
  height: 14%;
  padding: 0 6%;
  border-bottom: 1px solid ${mix(10)};
  background: ${mix(5)};

  > span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
  }
  > span:nth-of-type(1) {
    background: #ff5f57;
  }
  > span:nth-of-type(2) {
    background: #febc2e;
  }
  > span:nth-of-type(3) {
    background: #28c840;
  }
`;

export const SBody = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
`;

export const SRail = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8%;
  width: 14%;
  padding-top: 6%;
  background: var(--tp-surface);
  border-right: 1px solid ${mix(10)};

  > i {
    width: 52%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: ${mix(18)};
  }
  > i:first-of-type {
    background: var(--tp-accent);
  }
`;

export const SSubNav = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6%;
  width: 24%;
  padding: 6% 4%;
  border-right: 1px solid ${mix(10)};
`;

export const SContent = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6%;
  min-width: 0;
  padding: 6%;
`;

export const SBar = styled.i<{ $width: number; $accent?: boolean }>`
  display: block;
  width: ${({ $width }) => $width}%;
  height: 5px;
  border-radius: 999px;
  background: ${({ $accent }) => ($accent ? 'var(--tp-accent)' : mix(20))};
`;

export const SCard = styled.i`
  display: block;
  flex: 1;
  border-radius: 5px;
  background: var(--tp-surface);
  box-shadow: 0 0 0 1px ${mix(10)};
`;
