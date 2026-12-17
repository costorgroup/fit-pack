import type { ReactNode } from 'react';

/** sm 400px (confirmations) · md 520px · lg 720px. */
export type TModalSize = 'sm' | 'md' | 'lg';

export type TModalProps = {
  open: boolean;
  /** Escape, the close button and a click on the backdrop call this. */
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Shown above the title, e.g. a logo tile. */
  media?: ReactNode;
  children?: ReactNode;
  /** Footer buttons, right-aligned (stacked on phones). */
  actions?: ReactNode;
  size?: TModalSize;
  /** `alertdialog` for confirmations that interrupt a flow. */
  role?: 'dialog' | 'alertdialog';
  closeLabel?: string;
  /**
   * `false` for a required step (e.g. reviewing updated terms): no close button, Escape and the
   * backdrop do nothing. The dialog must then offer its own way out (e.g. sign out).
   */
  dismissible?: boolean;
};
