'use client';

import { type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const subscribe = () => () => undefined;
const slot = () => document.querySelector('[data-page-actions]');

/** Puts the action of a list ("Novi …") next to the page title, whoever rendered the title. */
export const PageAction = ({ children }: { children: ReactNode }) => {
  const target = useSyncExternalStore(subscribe, slot, () => null);
  return target ? createPortal(children, target) : null;
};
