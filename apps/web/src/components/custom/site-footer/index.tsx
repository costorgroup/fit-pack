'use client';

import { CookieSettingsButton, ThemeButton } from '@fitpack/ui-web';
import { FOOTER_GROUPS } from './data';
import {
  SBottom,
  SControls,
  SFooter,
  SGroupTitle,
  SInner,
  SLink,
  SList,
  SStoreNote,
} from './styles';
import type { TSiteFooterProps } from './types';

export const SiteFooter = ({ companyName, appStoreUrl, playStoreUrl }: TSiteFooterProps) => (
  <SFooter>
    <SInner>
      {FOOTER_GROUPS.map((group) => (
        <nav key={group.title} aria-labelledby={`footer-${group.title}`}>
          <SGroupTitle id={`footer-${group.title}`}>{group.title}</SGroupTitle>
          <SList>
            {group.links.map((link) => (
              <li key={link.href}>
                <SLink href={link.href}>{link.label}</SLink>
              </li>
            ))}
          </SList>
        </nav>
      ))}
      <div>
        <SGroupTitle>Mobilna aplikacija</SGroupTitle>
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
          <SStoreNote>Uskoro na App Store i Google Play prodavnicama.</SStoreNote>
        )}
      </div>
    </SInner>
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
