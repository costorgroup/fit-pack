'use client';

import { BrandLogo, ButtonLink } from '@fitpack/ui-web';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { routes } from '@/lib/routes';
import { StoreButtons } from '../store-buttons';
import { NAV_ITEMS } from './data';
import {
  SActions,
  SBrand,
  SDesktopOnly,
  SHeader,
  SInner,
  SMenuButton,
  SMobileActions,
  SMobileList,
  SMobilePanel,
  SNav,
  SNavLink,
  SNavList,
} from './styles';
import type { TSiteHeaderProps } from './types';

export const SiteHeader = ({
  companyName,
  registerUrl,
  loginUrl,
  appStoreUrl,
  playStoreUrl,
}: TSiteHeaderProps) => {
  const pathname = usePathname();
  const panelId = useId();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const hasStores = !!(appStoreUrl || playStoreUrl);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const navLinks = NAV_ITEMS.map((item) => (
    <li key={item.href}>
      <SNavLink
        href={item.href}
        aria-current={pathname === item.href ? 'page' : undefined}
        onClick={() => setOpen(false)}
      >
        {item.label}
      </SNavLink>
    </li>
  ));

  return (
    <SHeader $solid={scrolled || open}>
      <SInner>
        <SBrand href={routes.home} onClick={() => setOpen(false)}>
          <BrandLogo companyName={companyName} size="sm" />
        </SBrand>
        <SNav aria-label="Glavna navigacija">
          <SNavList>{navLinks}</SNavList>
        </SNav>
        <SActions>
          <SDesktopOnly>
            <ButtonLink href={loginUrl} variant="ghost" size="sm">
              Prijava
            </ButtonLink>
            {hasStores ? (
              <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} size="compact" />
            ) : (
              registerUrl && (
                <ButtonLink href={registerUrl} size="sm">
                  Započni
                </ButtonLink>
              )
            )}
          </SDesktopOnly>
          <SMenuButton
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? 'Zatvori meni' : 'Otvori meni'}
            onClick={() => setOpen((value) => !value)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
            </svg>
          </SMenuButton>
        </SActions>
      </SInner>
      {open && (
        <SMobilePanel id={panelId}>
          <nav aria-label="Glavna navigacija (mobilna)">
            <SMobileList>{navLinks}</SMobileList>
          </nav>
          <SMobileActions>
            <ButtonLink href={loginUrl} variant="outline" fullWidth>
              Prijava
            </ButtonLink>
            {registerUrl && (
              <ButtonLink href={registerUrl} fullWidth>
                Započni
              </ButtonLink>
            )}
          </SMobileActions>
          {hasStores && <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} />}
        </SMobilePanel>
      )}
    </SHeader>
  );
};
