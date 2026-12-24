import type { ReactNode } from 'react';
import type { NOTE_COOKIES } from './data';

export type TClosableNoteProps = {
  note: keyof typeof NOTE_COOKIES;
  /** The visitor closed it before (read from the cookie on the server). */
  initiallyHidden: boolean;
  title: string;
  children: ReactNode;
};
