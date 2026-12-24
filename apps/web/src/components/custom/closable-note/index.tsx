'use client';

import { useState } from 'react';
import { Alert } from '@fitpack/ui-web';
import { useText } from '../locale-provider';
import { NOTE_COOKIE_MAX_AGE_SECONDS, NOTE_COOKIES } from './data';
import type { TClosableNoteProps } from './types';

const CLOSE = { sr: 'Zatvori', en: 'Close' };

/** Information at the top of a page that stays away in this browser once it is closed. */
export const ClosableNote = ({ note, initiallyHidden, title, children }: TClosableNoteProps) => {
  const [hidden, setHidden] = useState(initiallyHidden);
  const closeLabel = useText(CLOSE);
  if (hidden) return null;
  const hide = () => {
    setHidden(true);
    const secure = window.location.protocol === 'https:' ? ';secure' : '';
    document.cookie = `${NOTE_COOKIES[note]}=hidden;path=/;max-age=${NOTE_COOKIE_MAX_AGE_SECONDS};samesite=lax${secure}`;
  };
  return (
    <Alert tone="info" title={title} onClose={hide} closeLabel={closeLabel}>
      {children}
    </Alert>
  );
};
