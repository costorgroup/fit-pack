'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePresence } from '../../../hooks/use-presence';
import { Icon } from '../../ui/icon';
import { initials } from './data';
import { SAvatar, SAvatarButton, SMenu, SMenuAnchor, SMenuHeader, SMenuList } from './styles';
import type {
  TDashboardLink,
  TDashboardNavItem,
  TDashboardUser,
  TDashboardUserAction,
} from './types';

type TUserMenuProps = {
  user: TDashboardUser;
  links?: readonly (TDashboardNavItem & { icon?: string })[];
  actions?: readonly TDashboardUserAction[];
  linkComponent: TDashboardLink;
  onLogout?: () => void;
  placement: 'right' | 'below';
};

/** Avatar button with a small account menu (links + sign out). */
export const UserMenu = ({
  user,
  links = [],
  actions = [],
  linkComponent: Link,
  onLogout,
  placement,
}: TUserMenuProps) => {
  const [open, setOpen] = useState(false);
  const { present, visible } = usePresence(open);
  const anchorRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const frame = window.requestAnimationFrame(() =>
      anchorRef.current?.querySelector<HTMLElement>('ul a, ul button')?.focus(),
    );
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <SMenuAnchor ref={anchorRef}>
      <SAvatarButton
        ref={buttonRef}
        type="button"
        aria-label={`Nalog: ${user.name}`}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <SAvatar aria-hidden="true">{initials(user.name)}</SAvatar>
      </SAvatarButton>
      {present && (
        <SMenu id={menuId} data-open={visible} $placement={placement}>
          <SMenuHeader>
            <SAvatar $size={40} aria-hidden="true">
              {initials(user.name)}
            </SAvatar>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </SMenuHeader>
          <SMenuList aria-label="Nalog">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={() => setOpen(false)}>
                  <Icon path={link.icon} />
                  {link.label}
                </Link>
              </li>
            ))}
            {actions.map((action) => (
              <li key={action.key}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    action.onClick();
                  }}
                >
                  <Icon name={action.icon} />
                  {action.label}
                </button>
              </li>
            ))}
            {onLogout && (
              <li>
                <button
                  type="button"
                  data-danger="true"
                  onClick={() => {
                    setOpen(false);
                    onLogout();
                  }}
                >
                  <Icon name="logout" />
                  Odjavi se
                </button>
              </li>
            )}
          </SMenuList>
        </SMenu>
      )}
    </SMenuAnchor>
  );
};
