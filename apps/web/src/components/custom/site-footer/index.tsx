'use client';

import { CookieSettingsButton, ThemeButton } from '@fitpack/ui-web';
import { ContactLinks } from '../contact-links';
import { useHref, useSiteLocale, useText } from '../locale-provider';
import { FOOTER_GROUPS, TEXT } from './data';
import {
  SBottom,
  SChannels,
  SControls,
  SFooter,
  SGroupTitle,
  SInner,
  SLink,
  SList,
  SStoreNote,
} from './styles';
import type { TSiteFooterProps } from './types';

export const SiteFooter = ({
  companyName,
  channels,
  appStoreUrl,
  playStoreUrl,
}: TSiteFooterProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const href = useHref();
  return (
    <SFooter>
      <SInner>
        {FOOTER_GROUPS.map((group) => (
          <nav key={group.title.sr} aria-labelledby={`footer-${group.title.sr}`}>
            <SGroupTitle id={`footer-${group.title.sr}`}>{group.title[locale]}</SGroupTitle>
            <SList>
              {group.links.map((link) => (
                <li key={link.href}>
                  <SLink href={href(link.href)}>{link.label[locale]}</SLink>
                </li>
              ))}
            </SList>
          </nav>
        ))}
        <div>
          <SGroupTitle>{text.app}</SGroupTitle>
          {appStoreUrl || playStoreUrl ? (
            <SList>
              {appStoreUrl && (
                <li>
                  <a href={appStoreUrl}>App Store</a>
                </li>
              )}
              {playStoreUrl && (
                <li>
                  <a href={playStoreUrl}>Google Play</a>
                </li>
              )}
            </SList>
          ) : (
            <SStoreNote>{text.soon}</SStoreNote>
          )}
        </div>
      </SInner>
      <SChannels>
        <ContactLinks channels={channels} look="icons" />
      </SChannels>
      <SBottom>
        <span>
          © {new Date().getFullYear()} {companyName}
        </span>
        <SControls>
          <ThemeButton />
          <CookieSettingsButton />
        </SControls>
      </SBottom>
    </SFooter>
  );
};
