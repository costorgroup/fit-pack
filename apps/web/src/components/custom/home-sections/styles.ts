'use client';

import { css, keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import Link from 'next/link';
import { DEEP_GRADIENT } from '@fitpack/theme';

const motionOk = '@media (prefers-reduced-motion: no-preference)';
const GUTTER = 'max(16px, calc((100% - 1152px) / 2))';

const rise = keyframes`
  from { opacity: 0; transform: translateY(48px); }
  to { opacity: 1; transform: none; }
`;
const pop = keyframes`
  from { opacity: 0; transform: translateY(0.35em) scale(0.94); }
  to { opacity: 1; transform: none; }
`;

/**
 * Plays while the element scrolls into view. Tied to the scroll in CSS: without support, or with
 * reduced motion, everything simply stands in its place.
 */
const onScroll = (animation: ReturnType<typeof keyframes>, range: string) => css`
  ${motionOk} {
    @supports (animation-timeline: view()) {
      animation: ${animation} linear both;
      animation-timeline: view();
      animation-range: ${range};
    }
  }
`;

/** Sections run edge to edge; `SInner` keeps their text in the page column. */
export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: 88px;
  padding-top: ${({ theme }) => theme.spacing[8]};
  overflow-x: clip;
  ${({ theme }) => theme.media.lg} {
    gap: 136px;
  }
`;

export const SInner = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[8]};
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
  padding: 0 ${GUTTER};
`;

export const SSection = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  grid-template-columns: minmax(0, 1fr);
`;

export const SHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  ${onScroll(rise, 'entry 0% entry 90%')}
  h2 {
    max-width: 16ch;
    font-size: clamp(34px, 6.4vw, 64px);
    line-height: 1.04;
    letter-spacing: -0.035em;
  }
  p {
    margin-top: ${({ theme }) => theme.spacing[3]};
    max-width: 46ch;
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
`;

// ── Dishes ───────────────────────────────────────────────────────────────────

const noScrollbar = css`
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

export const STools = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
`;

export const SPills = styled.div`
  min-width: 0;
  ${noScrollbar}
  fieldset {
    width: max-content;
  }
`;

/** A finger swipes the row; the arrows are for a mouse. */
export const SArrows = styled.div`
  display: none;
  gap: ${({ theme }) => theme.spacing[2]};
  ${({ theme }) => theme.media.md} {
    display: flex;
  }
`;

const grow = keyframes`
  0%, 100% { transform: scale(0.9); }
  30%, 70% { transform: scale(1); }
`;

export const SDishes = styled.ul`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[2]} ${GUTTER};
  scroll-padding: 0 ${GUTTER};
  scroll-snap-type: x proximity;
  list-style: none;
  ${noScrollbar}
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -3px;
  }
`;

export const SDish = styled.li`
  position: relative;
  flex: 0 0 min(74vw, 340px);
  aspect-ratio: 4 / 5;
  overflow: hidden;
  scroll-snap-align: start;
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.surface.secondary};
  ${motionOk} {
    @supports (animation-timeline: view(inline)) {
      animation: ${grow} linear both;
      animation-timeline: view(inline);
    }
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 700ms ${({ theme }) => theme.motion.easing};
  }
  &:hover img {
    transform: scale(1.06);
  }
  div {
    position: absolute;
    inset: auto 0 0;
    padding: 72px ${({ theme }) => theme.spacing[5]} ${({ theme }) => theme.spacing[5]};
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.82));
    color: #ffffff;
  }
  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
    line-height: 1.2;
  }
  p {
    margin-top: ${({ theme }) => theme.spacing[1]};
    opacity: 0.9;
  }
`;

// ── At home or with us ────────────────────────────────────────────────────

/** The title stays in view next to the points on a wide screen. */
export const SCompare = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[8]};
  grid-template-columns: minmax(0, 1fr);
  h2 {
    font-size: clamp(32px, 4.4vw, 48px);
  }
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2.4fr);
    gap: ${({ theme }) => theme.spacing[12]};
    align-items: start;
    > div:first-of-type {
      position: sticky;
      top: 112px;
    }
  }
`;

/** Ours is the tinted last column. On a phone the topic is a line of its own above both texts. */
export const STable = styled.table`
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  text-align: left;
  line-height: 1.5;
  ${onScroll(rise, 'entry 0% entry 40%')}
  tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  th,
  td {
    padding: ${({ theme }) => theme.spacing[3]};
    vertical-align: top;
  }
  thead th {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    color: ${({ theme }) => theme.colors.text.secondary};
    &:first-of-type span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    &:first-of-type {
      position: absolute;
      padding: 0;
    }
    &:last-of-type {
      border-radius: 20px 20px 0 0;
      background: ${({ theme }) => theme.colors.accent.solid};
      color: ${({ theme }) => theme.colors.accent.onSolid};
    }
  }
  tbody th {
    grid-column: 1 / -1;
    padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[3]} 0;
    border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
    /* The tint of our column runs on behind the topic line. */
    background: linear-gradient(
      90deg,
      transparent 50%,
      ${({ theme }) => theme.colors.accent.soft} 50%
    );
  }
  tbody td {
    color: ${({ theme }) => theme.colors.text.secondary};
    &:last-of-type {
      background: ${({ theme }) => theme.colors.accent.soft};
      color: ${({ theme }) => theme.colors.text.primary};
    }
  }
  tbody tr:last-of-type td:last-of-type {
    border-radius: 0 0 20px 20px;
  }
  ${({ theme }) => theme.media.md} {
    tr {
      grid-template-columns: 130px minmax(0, 1fr) minmax(0, 1.2fr);
    }
    th,
    td {
      padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[5]};
    }
    thead th:first-of-type {
      position: static;
    }
    tbody th {
      grid-column: auto;
      padding: ${({ theme }) => theme.spacing[4]} 0;
      background: none;
    }
    tbody td {
      border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
    }
  }
`;

// ── Price per day ────────────────────────────────────────────────────────────

export const SPricing = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[10]};
  grid-template-columns: minmax(0, 1fr);
  > div:first-of-type {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: ${({ theme }) => theme.spacing[6]};
  }
  ${({ theme }) => theme.media.lg} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    align-items: end;
  }
`;

export const SPrice = styled.div`
  display: grid;
  justify-items: start;
  small {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: clamp(60px, 10.5vw, 124px);
    font-weight: 600;
    line-height: 1.05;
    letter-spacing: -0.05em;
    white-space: nowrap;
    ${motionOk} {
      animation: ${pop} 520ms ${({ theme }) => theme.motion.easing} both;
    }
  }
  p {
    min-height: 1.6em;
    color: ${({ theme }) => theme.colors.accent.text};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;

/** The price against the most expensive day, so a longer package visibly costs less. */
export const SMeter = styled.div<{ $share: number }>`
  width: 100%;
  height: 12px;
  margin: ${({ theme }) => theme.spacing[5]} 0 ${({ theme }) => theme.spacing[3]};
  border-radius: 6px;
  background: linear-gradient(
      ${({ theme }) => theme.colors.accent.strong},
      ${({ theme }) => theme.colors.accent.strong}
    )
    0 0 / ${({ $share }) => $share * 100}% 100% no-repeat
    ${({ theme }) => theme.colors.surface.secondary};
  transition: background-size 700ms ${({ theme }) => theme.motion.easing};
`;

export const SNote = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
`;

// ── Delivery ─────────────────────────────────────────────────────────────────

export const SZoneLink = styled(Link)`
  color: ${({ theme }) => theme.colors.accent.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;

// ── Mobile app ───────────────────────────────────────────────────────────────

export const SApp = styled.section`
  padding: 72px 0 0;
  overflow: clip;
  /* Deep enough for white text in both modes. */
  background: ${DEEP_GRADIENT};
  color: #ffffff;
  > div {
    align-items: center;
  }
  ${({ theme }) => theme.media.lg} {
    > div {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    }
  }
`;

export const SAppCopy = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  p {
    color: rgba(255, 255, 255, 0.86);
  }
  /* The dark store buttons would sink into the dark green. */
  [role='note'],
  a {
    opacity: 1;
    background: #ffffff;
    color: #0b1f1a;
  }
  ul {
    display: grid;
    gap: ${({ theme }) => theme.spacing[1]};
    padding: 0;
    list-style: none;
  }
  ${({ theme }) => theme.media.lg} {
    padding-bottom: 72px;
  }
`;

export const SFeature = styled.button`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};
  width: 100%;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[5]};
  border: 0;
  border-left: 4px solid rgba(255, 255, 255, 0.24);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color ${({ theme }) => theme.motion.normal} ease;
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.xl};
    font-weight: 600;
  }
  span {
    color: rgba(255, 255, 255, 0.8);
  }
  &[aria-pressed='true'] {
    border-color: #5eeac5;
  }
  &:focus-visible {
    outline: 3px solid #ffffff;
    outline-offset: 2px;
  }
`;

const lift = keyframes`
  from { transform: translateY(85%); }
  to { transform: none; }
`;

/** The whole phone, coming up from the bottom edge of the band. */
export const SAppStage = styled.div`
  position: relative;
  isolation: isolate;
  /* Light behind the phone. */
  &::before {
    content: '';
    position: absolute;
    inset: -20% -30%;
    z-index: -1;
    background: radial-gradient(
      closest-side,
      rgba(94, 234, 197, 0.6),
      rgba(1, 160, 126, 0.3) 52%,
      transparent
    );
  }
  display: grid;
  justify-items: center;
  padding-bottom: 72px;
  > div {
    ${onScroll(lift, 'entry 0% cover 42%')}
  }
`;

// ── Testimonials ─────────────────────────────────────────────────────────────

export const SQuote = styled.figure`
  margin: 0;
  blockquote {
    max-width: 30ch;
    margin: 0;
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: clamp(24px, 4vw, 44px);
    font-weight: 500;
    line-height: 1.25;
    letter-spacing: -0.02em;
    ${motionOk} {
      animation: ${pop} 520ms ${({ theme }) => theme.motion.easing} both;
    }
  }
  ${({ theme }) => theme.media.lg} {
    blockquote {
      min-height: 3.75em;
    }
  }
`;

export const SAuthors = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[6]};
  padding: 0;
  list-style: none;
  button {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[3]};
    min-height: 60px;
    padding: 0;
    border: 0;
    background: none;
    color: ${({ theme }) => theme.colors.text.secondary};
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button > span {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.surface.secondary};
    font-weight: ${({ theme }) => theme.typography.weights.bold};
  }
  button[aria-pressed='true'] {
    color: ${({ theme }) => theme.colors.text.primary};
  }
  button[aria-pressed='true'] > span {
    background: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }
  button:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 4px;
    border-radius: ${({ theme }) => theme.radii.md};
  }
  small {
    display: block;
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;
