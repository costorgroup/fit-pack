'use client';

import { css, Global, type Keyframes, keyframes } from '@emotion/react';
import styled from '@emotion/styled';

/** Scroll-driven scene: only with support, enough height for the text and motion allowed. */
const scene = (styles: ReturnType<typeof css>) => css`
  @media (prefers-reduced-motion: no-preference) and (min-height: 560px) {
    @supports (animation-timeline: view()) {
      ${styles}
    }
  }
`;
/** Plays between two points of the scene, 0 = it fills the screen, 100 = the page moves on. */
const during = (animation: Keyframes, from = 0, to = 100) => css`
  animation: ${animation} linear both;
  animation-timeline: --sky;
  animation-range: contain ${from}% contain ${to}%;
`;

/** The outer zone, from 5 to 10 km. */
const OUTER_COLOR = '#f2b91d';

const appear = keyframes`from { opacity: 0; } to { opacity: 1; }`;
const vanish = keyframes`from { opacity: 1; } to { opacity: 0; }`;
const setDown = keyframes`from { transform: none; } to { transform: translateY(90cqh); }`;
const riseUp = keyframes`from { transform: translateY(90cqh); } to { transform: none; }`;
const handOver = keyframes`from { opacity: 0; transform: translateX(-46px); } to { opacity: 1; transform: none; }`;
const twinkle = keyframes`0%, 100% { opacity: 0.55; } 50% { opacity: 1; }`;

/*
 * The round of the van. All four move together. The van waits at the door of the first house (3 km)
 * between STOP and GO and reaches the second one, on the edge of the zone (10 km), at END.
 */
const STOP = 20;
const GO = 36;
const END = 84;
/** The houses are 1004 units of the drawing apart; the van stops in front of the door, next to the box. */
const PER_KM = 1004 / 7;
const AT_DOOR = 155;
const round = (at: (km: number) => string) => keyframes`
  0% { ${at(0)} }
  ${STOP}%, ${GO}% { ${at(3)} }
  ${END}%, 100% { ${at(10)} }
`;
const drive = round(
  (km) => `transform: translateX(${(AT_DOOR + (km - 10) * PER_KM).toFixed(1)}px);`,
);
const spin = round((km) => `transform: rotate(${km * 547}deg);`);
const count = round((km) => `--fp-km: ${km};`);
const measure = round((km) => `left: ${km * 10}%;`);
const fill = round((km) => `clip-path: inset(0 ${100 - km * 10}% 0 0);`);
/** The point of the scene where the van passes 5 km and the outer zone begins. */
const BORDER = GO + ((END - GO) * (5 - 3)) / (10 - 3);
/** On a phone the street is wider than the screen and moves along with the van. */
const pan = keyframes`
  0%, ${GO}% { transform: none; }
  ${END}%, 100% { transform: translateX(calc(100cqw - var(--street))); }
`;

/** A registered whole number can be animated, so the distance counts up without scripts. */
export const KmCounter = () => (
  <Global
    styles={css`
      @property --fp-km {
        syntax: '<integer>';
        inherits: true;
        initial-value: 10;
      }
    `}
  />
);

/** Tall while the scene plays; its content stays in view under the header (76px). */
export const STrack = styled.div`
  > div {
    display: grid;
    gap: ${({ theme }) => theme.spacing[5]};
    grid-template-columns: minmax(0, 1fr);
  }
  h2 {
    max-width: none;
    font-size: clamp(32px, 4.4vw, 52px);
  }
  ${scene(css`
    height: 250svh;
    view-timeline: --sky block;
    > div {
      position: sticky;
      top: 76px;
      height: calc(100svh - 76px);
      grid-template-rows: auto minmax(0, 440px) auto;
      align-content: center;
    }
  `)}
`;

export const SScene = styled.div`
  height: 440px;
  ${scene(css`
    height: auto;
  `)}
`;

export const SStage = styled.div`
  container-type: size;
  position: relative;
  height: 100%;
  overflow: clip;
`;

const panel = css`
  position: absolute;
  inset: 0;
`;

export const SNight = styled.div`
  ${panel}
  background: linear-gradient(#050d1c, #0d2740 55%, #1d4a58);
  color: #ffffff;
  /* The evening text leaves before the sky gets light, the morning one comes after. */
  > div:last-of-type {
    ${scene(during(vanish, 42, 50))}
  }
`;

/** Standing still, the day takes the right half with the second house. */
export const SDay = styled.div`
  ${panel}
  background: linear-gradient(#7cc8ec, #c9ebf5 55%, #fdf1cf);
  color: #0b2b26;
  clip-path: inset(0 0 0 50%);
  > div:last-of-type {
    margin-left: 50%;
  }
  ${scene(css`
    clip-path: none;
    ${during(appear, 48, 62)}
    > div:last-of-type {
      margin-left: 0;
      ${during(appear, 54, 64)}
    }
  `)}
`;

/** The sunrise behind the dark street; the day then covers both. */
export const SDawn = styled.div`
  display: none;
  ${scene(css`
    position: absolute;
    inset: 0;
    display: block;
    background: linear-gradient(#22315e, #a8557a 45%, #ff9d5c 75%);
    ${during(appear, 34, 50)}
  `)}
`;

export const SStars = styled.div`
  position: absolute;
  inset: 0 0 45%;
  background:
    radial-gradient(circle, #ffffff 1.2px, transparent 1.8px) 0 0 / 137px 113px,
    radial-gradient(circle, #ffffff 0.8px, transparent 1.4px) 40px 60px / 89px 97px,
    radial-gradient(circle, #cfe8ff 1.6px, transparent 2.2px) 70px 20px / 311px 223px;
  mask-image: linear-gradient(#000000, transparent);
  @media (prefers-reduced-motion: no-preference) {
    animation: ${twinkle} 5s ease-in-out infinite;
  }
`;

export const SMoon = styled.div`
  position: absolute;
  top: 42%;
  right: 56%;
  color: #fdf3c8;
  filter: drop-shadow(0 0 28px rgba(253, 243, 200, 0.5));
  svg {
    width: clamp(40px, 8vw, 108px);
    height: auto;
    fill: currentColor;
  }
  ${scene(css`
    top: 9%;
    right: 8%;
    ${during(setDown, 26, 52)}
  `)}
`;

export const SSun = styled.div`
  position: absolute;
  top: 42%;
  right: 8%;
  width: clamp(44px, 8vw, 112px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: #ffd23f;
  box-shadow:
    0 0 0 14px rgba(255, 210, 63, 0.28),
    0 0 80px 24px rgba(255, 226, 130, 0.7);
  ${scene(css`
    top: 11%;
    ${during(riseUp, 46, 88)}
  `)}
`;

export const SPart = styled.div`
  position: relative;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  max-width: 50%;
  padding: ${({ theme }) => theme.spacing[6]} max(16px, calc((100cqw - 1152px) / 2)) 0;
  h3 {
    font-size: clamp(20px, 2.6vw, 32px);
    letter-spacing: -0.02em;
  }
  ul {
    display: flex;
    flex-direction: column;
    padding: 0;
    list-style: none;
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: clamp(22px, 3vw, 40px);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.04em;
    white-space: nowrap;
  }
  p {
    max-width: 44ch;
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
  }
  ${scene(css`
    max-width: none;
    ul {
      flex-flow: row wrap;
      gap: 0 0.7em;
      max-width: 72cqw;
      font-size: clamp(34px, 4.6vw, 60px);
    }
    p {
      max-width: min(44ch, 72cqw);
    }
  `)}
`;

/** The drawing stands on the bottom edge and never gets bigger than its own 320px. */
export const SGround = styled.svg`
  --street: 100cqw;
  position: absolute;
  bottom: 0;
  left: 0;
  width: var(--street);
  height: min(calc(var(--street) / 4.5), 320px);
  max-width: none;
  overflow: visible;
  pointer-events: none;
  text {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  }
  ${scene(css`
    --street: max(100cqw, 940px);
    ${during(pan)}
  `)}
`;

export const SVan = styled.g`
  transform: translateX(${AT_DOOR}px);
  ${scene(during(drive))}
`;

export const SWheel = styled.g`
  transform-box: fill-box;
  transform-origin: center;
  ${scene(during(spin))}
`;

/** Kilometres from the centre, above the van. */
export const SKm = styled.div`
  display: grid;
  place-items: center;
  width: 118px;
  height: 46px;
  margin: 0 auto;
  border-radius: 23px;
  background: #00483a;
  color: #ffffff;
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: 27px;
  font-weight: 700;
  &::after {
    content: counter(fp-km) ' km';
    counter-reset: fp-km var(--fp-km);
  }
  ${scene(during(count))}
`;

export const SBox = styled.g<{ $delivery: 'evening' | 'morning' }>`
  ${({ $delivery }) =>
    scene(
      $delivery === 'evening'
        ? during(handOver, STOP + 2, STOP + 9)
        : during(handOver, END + 1, END + 8),
    )}
`;

/**
 * The road as a scale from 0 to 10 km. It fills up behind the van, green and then yellow like the
 * map with the zones, and only the zone the van is in is named below. Standing still: both zones.
 */
export const SDistance = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[4]};
  padding-top: ${({ theme }) => theme.spacing[6]};
  &::before {
    content: '';
    position: absolute;
    top: 6px;
    right: 0;
    left: 0;
    height: 8px;
    border-radius: 4px;
    background: ${({ theme }) => theme.colors.border.subtle};
  }
  a {
    grid-column: 1 / -1;
    justify-self: start;
    align-self: center;
    padding: 6px 0;
  }
  ${({ theme }) => theme.media.md} {
    a {
      position: absolute;
      top: 24px;
      right: 0;
    }
  }
`;

export const SFill = styled.i<{ $hasOuterZone: boolean }>`
  position: absolute;
  top: 6px;
  right: 0;
  left: 0;
  height: 8px;
  border-radius: 4px;
  background: ${({ theme, $hasOuterZone }) =>
    $hasOuterZone
      ? `linear-gradient(90deg, ${theme.colors.accent.strong} 50%, ${OUTER_COLOR} 50%)`
      : theme.colors.accent.strong};
  ${scene(during(fill))}
`;

export const SZone = styled.p<{ $zone: 'only' | 'inner' | 'outer' }>`
  color: ${({ theme }) => theme.colors.text.secondary};
  strong {
    display: block;
    width: fit-content;
    margin-bottom: 4px;
    padding: 2px 12px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme, $zone }) =>
      $zone === 'outer' ? OUTER_COLOR : theme.colors.accent.solid};
    color: ${({ theme, $zone }) => ($zone === 'outer' ? '#2b2000' : theme.colors.accent.onSolid)};
  }
  ${({ $zone }) =>
    scene(css`
      grid-area: 1 / 1 / 2 / -1;
      ${$zone === 'inner' && during(vanish, BORDER - 0.5, BORDER)}
      ${$zone === 'outer' && during(appear, BORDER, BORDER + 0.5)}
    `)}
`;

export const SMarker = styled.i`
  position: absolute;
  top: 0;
  left: 100%;
  width: 20px;
  height: 20px;
  margin-left: -10px;
  border: 5px solid ${({ theme }) => theme.colors.text.primary};
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.background};
  ${scene(during(measure))}
`;
