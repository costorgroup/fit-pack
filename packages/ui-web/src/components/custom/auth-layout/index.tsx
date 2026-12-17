'use client';

import { t } from '@fitpack/i18n';
import { useState } from 'react';
import { useThemeMode } from '../../../providers/theme-mode';
import { Icon } from '../../ui/icon';
import { BrandLogo } from '../brand-logo';
import { SCircleButton } from '../dashboard-shell/styles';
import { ThemeModal } from '../theme-modal';
import { ThemeModeIcon } from '../theme-mode-icon';
import {
  SCenter,
  SFootnote,
  SFormBox,
  SFormSide,
  SHighlights,
  SPage,
  SPanel,
  SPanelCopy,
  SPanelLogo,
  SShowcase,
  STop,
  SControls,
} from './styles';
import type { TAuthLayoutProps } from './types';

/**
 * Split sign-in layout: a brand panel that never changes and a form area that animates in on
 * each route. Phones show only the form side.
 */
export const AuthLayout = ({
  companyName,
  suffix,
  pathname,
  headline,
  description,
  highlights,
  showcase,
  footnote,
  onCookieSettings,
  children,
}: TAuthLayoutProps) => {
  const [themeOpen, setThemeOpen] = useState(false);
  const { mode } = useThemeMode();
  return (
    <SPage>
      <SPanel>
        <SPanelLogo>
          <BrandLogo companyName={companyName} suffix={suffix} size="md" />
        </SPanelLogo>
        <SPanelCopy>
          <h2>{headline}</h2>
          <p>{description}</p>
        </SPanelCopy>
        <SShowcase aria-hidden="true">{showcase}</SShowcase>
        <SHighlights>
          {highlights.map((item) => (
            <li key={item.title}>
              <span aria-hidden="true">
                <Icon path={item.icon} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <small>{item.text}</small>
              </div>
            </li>
          ))}
        </SHighlights>
      </SPanel>
      <SFormSide>
        <STop>
          <BrandLogo companyName={companyName} suffix={suffix} size="sm" />
          <SControls>
            <SCircleButton
              type="button"
              aria-label={`${t('theme.label')}: ${t(`theme.${mode}`)}`}
              title={t('theme.label')}
              aria-haspopup="dialog"
              onClick={() => setThemeOpen(true)}
            >
              <ThemeModeIcon size={22} />
            </SCircleButton>
            {onCookieSettings && (
              <SCircleButton
                type="button"
                aria-label={t('cookies.settings')}
                title={t('cookies.settings')}
                aria-haspopup="dialog"
                onClick={onCookieSettings}
              >
                <Icon name="cookie" size={22} />
              </SCircleButton>
            )}
          </SControls>
        </STop>
        <SCenter id="main">
          <SFormBox key={pathname}>{children}</SFormBox>
        </SCenter>
        {footnote && <SFootnote>{footnote}</SFootnote>}
      </SFormSide>
      <ThemeModal open={themeOpen} onClose={() => setThemeOpen(false)} />
    </SPage>
  );
};

AuthLayout.displayName = 'AuthLayout';
