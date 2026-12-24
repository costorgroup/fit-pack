import styled from '@emotion/styled';
import type { TStepState } from './types';

/**
 * Works on the dark panel and inside the dialog on phones: everything derives from the text
 * color and `--tree-mark` (marker fill) / `--tree-on-mark` (its text).
 */
const faded = (percent: number) => `color-mix(in srgb, currentColor ${percent}%, transparent)`;

export const STree = styled.ol`
  padding: 0;
  list-style: none;
`;

export const SSection = styled.li<{ $isDone: boolean }>`
  position: relative;
  padding-bottom: 22px;

  &:not(:last-of-type)::before {
    content: '';
    position: absolute;
    top: 49px;
    bottom: 5px;
    left: 21px;
    width: 2px;
    border-radius: 2px;
    background: ${({ $isDone }) => ($isDone ? 'var(--tree-mark)' : faded(22))};
    transition: background 300ms ease;
  }
`;

export const SSectionButton = styled.button`
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.md};
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  strong {
    display: block;
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    font-weight: 600;
    line-height: 1.25;
  }
  &:disabled {
    cursor: default;
  }
  &:enabled:hover strong {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  &:focus-visible {
    outline: 3px solid var(--tree-mark);
    outline-offset: 3px;
  }
`;

export const SAnswer = styled.span`
  display: block;
  overflow: hidden;
  color: ${faded(78)};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const SMarker = styled.span<{ $state: TStepState }>`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 2px solid ${({ $state }) => ($state === 'upcoming' ? faded(32) : 'var(--tree-mark)')};
  border-radius: 50%;
  background: ${({ $state }) => ($state === 'done' ? 'var(--tree-mark)' : 'transparent')};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  transition: background 300ms ease;
  svg {
    color: var(--tree-on-mark);
  }
`;

export const SScreens = styled.ol`
  margin: ${({ theme }) => theme.spacing[2]} 0 0 56px;
  padding: 0;
  list-style: none;
`;

/** Makes room for itself, then slides in from the left; the same backwards when it goes. */
export const SScreenItem = styled.li`
  display: grid;
  grid-template-rows: 1fr;
  animation: fp-step-in 420ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
  &[data-leaving='true'] {
    animation: fp-step-in 300ms ease reverse forwards;
    pointer-events: none;
  }
  > div {
    min-height: 0;
    overflow: hidden;
  }
  @keyframes fp-step-in {
    from {
      grid-template-rows: 0fr;
      opacity: 0;
      transform: translateX(-28px);
    }
    45% {
      opacity: 0;
    }
  }
  /* Still ends (the list waits for it), only without the movement. */
  @media (prefers-reduced-motion: reduce) {
    &,
    &[data-leaving='true'] {
      animation-duration: 1ms;
    }
  }
`;

export const SScreenButton = styled.button<{ $state: TStepState }>`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ $state }) => ($state === 'current' ? faded(14) : 'transparent')};
  color: inherit;
  font: inherit;
  font-size: 15px;
  font-weight: ${({ theme, $state }) =>
    $state === 'current' ? theme.typography.weights.bold : theme.typography.weights.medium};
  text-align: left;
  opacity: ${({ $state }) => ($state === 'upcoming' ? 0.72 : 1)};
  cursor: pointer;

  &:disabled {
    cursor: default;
  }
  &:enabled:hover {
    background: ${faded(10)};
  }
  &:focus-visible {
    outline: 3px solid var(--tree-mark);
    outline-offset: -1px;
  }
`;

export const SDot = styled.span<{ $state: TStepState }>`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  border: 2px solid ${({ $state }) => ($state === 'upcoming' ? faded(50) : 'var(--tree-mark)')};
  border-radius: 50%;
  background: ${({ $state }) => ($state === 'done' ? 'var(--tree-mark)' : 'transparent')};
  box-shadow: ${({ $state }) =>
    $state === 'current' ? 'inset 0 0 0 3px var(--tree-mark)' : 'none'};
  svg {
    color: var(--tree-on-mark);
  }
`;
