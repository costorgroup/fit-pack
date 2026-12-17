'use client';

import { useState } from 'react';
import { Alert } from '../../ui/alert';
import { Button } from '../../ui/button';
import type { TAnnouncementBannersProps } from './types';

const read = (key: string): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

/**
 * Announcement banners at the top of the app (ADR 035). Maintenance is a warning, the rest
 * information. "Sakrij" hides one in this browser; it stays in the notification center.
 */
export const AnnouncementBanners = ({
  items,
  storageKey = 'fitpack:hidden-announcements',
}: TAnnouncementBannersProps) => {
  // Banners arrive from a client-side query, so the server never renders one: reading the
  // browser's list on first render cannot cause a hydration mismatch.
  const [hidden, setHidden] = useState<string[]>(() => read(storageKey));
  const visible = items.filter((a) => !hidden.includes(a.id));
  if (visible.length === 0) return null;
  const hide = (id: string) => {
    // Keep only ids that are still shown, so the list does not grow forever.
    const next = [...hidden.filter((h) => items.some((a) => a.id === h)), id];
    setHidden(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Private mode: hidden until the page reloads.
    }
  };
  return (
    <>
      {visible.map((a) => (
        <Alert
          key={a.id}
          tone={a.kind === 'MAINTENANCE' ? 'warning' : 'info'}
          title={a.title}
          action={
            <Button size="sm" variant="secondary" onClick={() => hide(a.id)}>
              Sakrij
            </Button>
          }
        >
          {a.body.split(/\n{2,}/).map((p, i) => (
            <span key={i} style={{ display: 'block', whiteSpace: 'pre-line' }}>
              {p}
            </span>
          ))}
        </Alert>
      ))}
    </>
  );
};
