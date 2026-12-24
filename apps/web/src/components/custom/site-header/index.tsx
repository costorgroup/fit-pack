'use client';

import { BrandLogo, ButtonLink } from '@fitpack/ui-web';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { splitLocale } from '@/lib/i18n/locale';
import { routes } from '@/lib/routes';
import { telHref } from '@/lib/tel';
import { useHref, useText } from '../locale-provider';
import { StoreButtons } from '../store-buttons';
import { NAV_ITEMS, TEXT } from './data';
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
  phone,
  registerUrl,
  loginUrl,
  appStoreUrl,
  playStoreUrl,
}: TSiteHeaderProps) => {
  const text = useText(TEXT);
  const href = useHref();
  // The server sees the path without the language prefix, the browser sees it with one.
  const { path } = splitLocale(usePathname());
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
        href={href(item.href)}
        aria-current={path === item.href ? 'page' : undefined}
        onClick={() => setOpen(false)}
      >
        {text[item.key]}
      </SNavLink>
    </li>
  ));

  return (
    <SHeader $solid={scrolled || open}>
      <SInner>
        <SBrand href={href(routes.home)} onClick={() => setOpen(false)}>
          <BrandLogo companyName={companyName} size="sm" />
        </SBrand>
        <SNav aria-label={text.nav}>
          <SNavList>{navLinks}</SNavList>
        </SNav>
        <SActions>
          <SDesktopOnly>
            <ButtonLink href={loginUrl} variant="ghost" size="sm">
              {text.login}
            </ButtonLink>
            {hasStores ? (
              <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} size="compact" />
            ) : (
              registerUrl && (
                <ButtonLink href={registerUrl} size="sm">
                  {text.account}
                </ButtonLink>
              )
            )}
          </SDesktopOnly>
          <SMenuButton
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? text.close : text.open}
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
          <nav aria-label={text.mobileNav}>
            <SMobileList>{navLinks}</SMobileList>
          </nav>
          <SMobileActions>
            <ButtonLink href={loginUrl} variant="outline" fullWidth>
              {text.login}
            </ButtonLink>
            {registerUrl && (
              <ButtonLink href={registerUrl} fullWidth>
                {text.account}
              </ButtonLink>
            )}
          </SMobileActions>
          {phone && (
            <ButtonLink href={telHref(phone)} variant="ghost" fullWidth>
              {text.call} {phone}
            </ButtonLink>
          )}
          {hasStores && <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} />}
        </SMobilePanel>
      )}
    </SHeader>
  );
};
