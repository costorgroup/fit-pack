import { css, keyframes } from '@emotion/react';
import styled from '@emotion/styled';

const slideIn = keyframes`
  from { opacity: 0; transform: translateX(36px); }
  to { opacity: 1; transform: none; }
`;

const SIDE = css`
  content: '';
  position: absolute;
  width: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #a9adb1, #eceef0 45%, #8d9196);
`;

/**
 * iPhone 18 Pro Max in silver at its real size in points: 78 × 163.4 mm around a screen of
 * 1320 × 2868 px (440 × 956 pt at 460 ppi, https://www.apple.com/iphone-18-pro/specs/). The
 * screens so use the sizes of the app; `zoom` then makes all of it smaller. Apple gives no size for
 * the smaller Dynamic Island, that one is an estimate. Built like Devices.css by Yan Zhu, MIT
 * (https://github.com/picturepan2/devices.css).
 */
export const SDevice = styled.div`
  zoom: 0.65;
  position: relative;
  width: 471px;
  height: 986px;
  padding: 15px 15.5px;
  border-radius: 78px;
  background: #050505;
  box-shadow:
    inset 0 0 0 1.5px #8b8f94,
    inset 0 0 1px 4.5px #e6e8ea,
    inset 0 0 1px 6px #9da1a6,
    0 70px 100px -30px rgba(0, 0, 0, 0.6),
    0 24px 48px -20px rgba(0, 0, 0, 0.45);
  color: ${({ theme }) => theme.colors.text.primary};

  /* Volume buttons with the action button above them, and the side button. */
  &::before {
    ${SIDE}
    top: 262px;
    left: -3px;
    height: 66px;
    box-shadow:
      0 82px 0 #c3c6ca,
      0 -76px 0 -0.5px #c3c6ca;
  }
  &::after {
    ${SIDE}
    top: 286px;
    right: -3px;
    height: 108px;
  }
`;

export const SGlass = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border-radius: 63px;
  background: ${({ theme }) => theme.colors.background};
  /* Light on the glass. */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    background: linear-gradient(
      115deg,
      rgba(255, 255, 255, 0.16) 0%,
      rgba(255, 255, 255, 0.04) 26%,
      transparent 26.4%
    );
    pointer-events: none;
  }
`;

export const SStatusBar = styled.div`
  display: grid;
  flex-shrink: 0;
  grid-template-columns: 1fr 92px 1fr;
  align-items: center;
  justify-items: center;
  height: 62px;
  padding: 6px 10px 0;
  font-size: 17px;
  font-weight: 700;
  /* Dynamic Island with the camera. */
  i {
    width: 92px;
    height: 34px;
    border-radius: 17px;
    background:
      radial-gradient(circle at 75px 50%, #24304f 0 3px, #11131c 3.5px 6px, transparent 6.5px),
      #010101;
  }
  svg {
    width: 68px;
    height: 14px;
    fill: currentColor;
  }
`;

export const SHomeBar = styled.div`
  position: absolute;
  bottom: 8px;
  left: 50%;
  z-index: 2;
  width: 134px;
  height: 5px;
  margin-left: -67px;
  border-radius: 3px;
  background: ${({ theme }) => theme.colors.text.primary};
`;

export const SScreen = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 18px 20px 0;
  overflow: hidden;
  h4 {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: 32px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }
  h5 {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: 18px;
    font-weight: 600;
    line-height: 1.3;
  }
  > p {
    margin-top: -10px;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: 16px;
    line-height: 1.45;
  }
  @media (prefers-reduced-motion: no-preference) {
    > * {
      animation: ${slideIn} 520ms ${({ theme }) => theme.motion.easing} both;
    }
    > *:nth-child(2) {
      animation-delay: 60ms;
    }
    > *:nth-child(3) {
      animation-delay: 120ms;
    }
    > *:nth-child(n + 4) {
      animation-delay: 180ms;
    }
  }
`;

export const SChips = styled.div`
  display: flex;
  gap: 8px;
  span {
    flex: 1;
    padding: 10px 0;
    border-radius: 999px;
    border: 1.5px solid ${({ theme }) => theme.colors.border.subtle};
    background: ${({ theme }) => theme.colors.surface.primary};
    font-size: 15px;
    font-weight: 600;
    text-align: center;
  }
  span[data-on] {
    border-color: ${({ theme }) => theme.colors.accent.strong};
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
  }
`;

export const SDishRow = styled.div`
  position: relative;
  flex-shrink: 0;
  border-radius: 22px;
  overflow: hidden;
  img {
    display: block;
    width: 100%;
    height: 176px;
    object-fit: cover;
  }
  span {
    position: absolute;
    inset: auto 0 0;
    padding: 40px 16px 14px;
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.8));
    color: #ffffff;
    font-size: 17px;
    font-weight: 600;
  }
`;

export const SMini = styled.div`
  display: grid;
  flex-shrink: 0;
  gap: 10px;
  padding: 20px;
  border-radius: 24px;
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: 15px;
    line-height: 1.45;
  }
  em {
    justify-self: start;
    padding: 4px 12px;
    border-radius: 999px;
    background: ${({ theme }) => theme.colors.info.soft};
    color: ${({ theme }) => theme.colors.info.text};
    font-size: 13px;
    font-style: normal;
    font-weight: 700;
  }
  &[data-tint] {
    background: ${({ theme }) => theme.colors.info.soft};
  }
  &[data-tint] p {
    color: ${({ theme }) => theme.colors.text.primary};
  }
`;

export const SMiniButton = styled.span`
  display: grid;
  place-items: center;
  min-height: 48px;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-size: 16px;
  font-weight: 700;
  &[data-solid] {
    background: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }
`;

export const SProgress = styled.div`
  display: flex;
  gap: 5px;
  i {
    flex: 1;
    height: 7px;
    border-radius: 4px;
    background: ${({ theme }) => theme.colors.border.subtle};
  }
  i[data-done='true'] {
    background: ${({ theme }) => theme.colors.accent.strong};
  }
`;

/** Floating glass tab bar of the app. */
export const STabs = styled.div`
  position: absolute;
  inset: auto 20px 26px;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  padding: 9px;
  border-radius: 999px;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: color-mix(in srgb, ${({ theme }) => theme.colors.surface.primary} 84%, transparent);
  box-shadow: ${({ theme }) => theme.shadows.md};
  backdrop-filter: blur(14px) saturate(1.6);
  span {
    display: grid;
    place-items: center;
    width: 54px;
    height: 50px;
    border-radius: 999px;
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  span[data-on='true'] {
    background: color-mix(in srgb, ${({ theme }) => theme.colors.text.primary} 9%, transparent);
    color: ${({ theme }) => theme.colors.accent.text};
  }
`;
