'use client';

import { useEffect, useState } from 'react';

/** Overlay enter/exit timing (ms). Matches `OVERLAY_TRANSITION`. */
export const PRESENCE_MS = 240;
/** Spring-like ease-out: quick start, soft landing. */
export const OVERLAY_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Keeps an overlay mounted while it animates out. `present` controls mounting, `visible`
 * flips one frame after mount so the CSS transition runs from the hidden state.
 */
export const usePresence = (open: boolean, durationMs = PRESENCE_MS) => {
  const [present, setPresent] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPresent(true);
      let inner = 0;
      const outer = window.requestAnimationFrame(() => {
        inner = window.requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        window.cancelAnimationFrame(outer);
        window.cancelAnimationFrame(inner);
      };
    }
    setVisible(false);
    const timeout = window.setTimeout(() => setPresent(false), reducedMotion() ? 0 : durationMs);
    return () => window.clearTimeout(timeout);
  }, [open, durationMs]);

  return { present, visible };
};
