'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '../../../hooks/use-presence';
import { Icon } from '../icon';
import {
  SActions,
  SBackdrop,
  SBody,
  SClose,
  SDescription,
  SHeader,
  SHeading,
  SMedia,
  SPanel,
  STitle,
} from './styles';
import type { TModalProps } from './types';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible dialog: portal to <body>, blurred backdrop, enter/exit transition, scroll lock,
 * focus moved in (to `[data-autofocus]` or the panel), trapped while open and restored after.
 */
export const Modal = ({
  open,
  onClose,
  title,
  description,
  media,
  children,
  actions,
  size = 'md',
  role = 'dialog',
  closeLabel = 'Zatvori',
  dismissible = true,
}: TModalProps) => {
  const { present, visible } = usePresence(open);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);
  const pressedOnBackdrop = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissibleRef.current = dismissible;
  }, [onClose, dismissible]);

  useEffect(() => {
    if (!present) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [present]);

  useEffect(() => {
    if (!open) return;
    const returnTo = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      (panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel)?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (dismissibleRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panelRef.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      returnTo?.focus?.();
    };
  }, [open]);

  // Dividers (and keyboard scrolling) only when the body really scrolls.
  useEffect(() => {
    const body = bodyRef.current;
    if (!present || !body) return;
    const check = () => setOverflow(body.scrollHeight > body.clientHeight + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(check);
    observer.observe(body);
    for (const child of Array.from(body.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [present, children]);

  if (!present || typeof document === 'undefined') return null;

  return createPortal(
    <SBackdrop
      data-open={visible}
      onMouseDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (
          open &&
          dismissible &&
          pressedOnBackdrop.current &&
          event.target === event.currentTarget
        )
          onClose();
        pressedOnBackdrop.current = false;
      }}
    >
      <SPanel
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        data-open={visible}
        data-overflow={overflow}
        $size={size}
      >
        <SHeader>
          <SHeading>
            {media && <SMedia>{media}</SMedia>}
            <STitle id={titleId}>{title}</STitle>
            {description && <SDescription id={descriptionId}>{description}</SDescription>}
          </SHeading>
          {dismissible && (
            <SClose type="button" aria-label={closeLabel} onClick={onClose}>
              <Icon name="close" />
            </SClose>
          )}
        </SHeader>
        {children && (
          <SBody
            ref={bodyRef}
            tabIndex={overflow ? 0 : undefined}
            aria-label={overflow ? 'Sadržaj (može se pomerati)' : undefined}
          >
            {children}
          </SBody>
        )}
        {actions && <SActions>{actions}</SActions>}
      </SPanel>
    </SBackdrop>,
    document.body,
  );
};

Modal.displayName = 'Modal';
