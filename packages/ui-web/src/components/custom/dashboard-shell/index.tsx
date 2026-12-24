'use client';

import { t, type TMessageKey } from '@fitpack/i18n';
import type { TThemeMode } from '@fitpack/theme';
import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { usePresence } from '../../../hooks/use-presence';
import { useThemeMode } from '../../../providers/theme-mode';
import { Icon } from '../../ui/icon';
import { BrandLogo } from '../brand-logo';
import { ThemeModal } from '../theme-modal';
import { ThemeModeIcon } from '../theme-mode-icon';
import { findActive } from './data';
import {
  SBanner,
  SBellBadge,
  SBellWrap,
  SCircleButton,
  SContent,
  SDrawer,
  SDrawerBackdrop,
  SLayout,
  SMain,
  SPills,
  SRail,
  SRailBottom,
  SRailItem,
  SRailList,
  SRailLogo,
  SSkipLink,
  SSubList,
  SSubNav,
  SSubNavHeader,
  STabBar,
  STooltip,
  STopBar,
} from './styles';
import type { TDashboardCategory, TDashboardShellProps } from './types';
import { UserMenu } from './user-menu';

const THEME_LABEL: Record<TThemeMode, TMessageKey> = {
  light: 'theme.light',
  dark: 'theme.dark',
  system: 'theme.system',
};

/**
 * Two-level dashboard navigation: a rail of round category icons (logo on top, theme and
 * account at the bottom) and a sub-navigation panel for the active category. Phones get a
 * top bar plus a drawer (`mobileNav="drawer"`) or a bottom tab bar (`"tabs"`).
 */
export const DashboardShell = ({
  companyName,
  suffix,
  categories,
  pathname,
  linkComponent: Link,
  homeHref,
  user,
  userLinks,
  userActions,
  onLogout,
  mobileNav = 'drawer',
  navLabel = 'Glavna navigacija',
  contentMaxWidth = 1280,
  subnavMinItems = 1,
  banner,
  notifications,
  children,
}: TDashboardShellProps) => {
  const { mode } = useThemeMode();
  const [themeOpen, setThemeOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tooltip, setTooltip] = useState<{ label: string; top: number } | null>(null);
  const active = findActive(categories, pathname);
  const railCategories = categories.filter((c) => !c.hideInRail);
  const subnav =
    active.category && active.category.items.length >= subnavMinItems ? active.category : null;

  const showTooltip = (label: string) => (event: { currentTarget: HTMLElement }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({ label, top: rect.top + rect.height / 2 });
  };
  const hideTooltip = () => setTooltip(null);

  const themeButton = (
    <SCircleButton
      type="button"
      aria-label={`${t('theme.label')}: ${t(THEME_LABEL[mode])}`}
      aria-haspopup="dialog"
      onClick={() => setThemeOpen(true)}
      onMouseEnter={showTooltip(t('theme.label'))}
      onMouseLeave={hideTooltip}
    >
      <ThemeModeIcon size={22} />
    </SCircleButton>
  );

  const bell = notifications ? (
    <SBellWrap onMouseEnter={showTooltip('Obaveštenja')} onMouseLeave={hideTooltip}>
      <Link
        href={notifications.href}
        aria-label={
          notifications.unread > 0
            ? `Obaveštenja, nepročitanih: ${notifications.unread}`
            : 'Obaveštenja'
        }
      >
        <SCircleButton as="span">
          <Icon name="bell" size={22} />
        </SCircleButton>
      </Link>
      {notifications.unread > 0 && (
        <SBellBadge aria-hidden="true">
          {notifications.unread > 9 ? '9+' : notifications.unread}
        </SBellBadge>
      )}
    </SBellWrap>
  ) : null;

  const subLinks = (category: TDashboardCategory, onNavigate?: () => void) =>
    category.items.map((item, i) => (
      <Fragment key={item.href}>
        {item.group && item.group !== category.items[i - 1]?.group && (
          <li data-heading>{item.group}</li>
        )}
        <li>
          <Link
            href={item.href}
            aria-current={active.item?.href === item.href ? 'page' : undefined}
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        </li>
      </Fragment>
    ));

  return (
    <>
      <SSkipLink href="#main">{t('common.skipToContent')}</SSkipLink>
      <SLayout $subnav={!!subnav}>
        <SRail>
          <SRailLogo>
            <Link href={homeHref} aria-label={`${companyName} — početna`}>
              <BrandLogo companyName={companyName} size="md" markOnly />
            </Link>
          </SRailLogo>
          <nav aria-label={navLabel} style={{ display: 'contents' }}>
            <SRailList>
              {railCategories.map((category) => (
                <SRailItem
                  key={category.key}
                  onMouseEnter={showTooltip(category.label)}
                  onMouseLeave={hideTooltip}
                  onFocus={showTooltip(category.label)}
                  onBlur={hideTooltip}
                >
                  <Link
                    href={category.items[0]?.href ?? homeHref}
                    aria-label={category.label}
                    aria-current={active.category?.key === category.key ? 'page' : undefined}
                    onClick={hideTooltip}
                  >
                    <Icon path={category.icon} size={22} />
                  </Link>
                </SRailItem>
              ))}
            </SRailList>
          </nav>
          <SRailBottom>
            {bell}
            {themeButton}
            {user && (
              <UserMenu
                user={user}
                links={userLinks}
                actions={userActions}
                linkComponent={Link}
                onLogout={onLogout}
                placement="right"
              />
            )}
          </SRailBottom>
          {tooltip && (
            <STooltip role="presentation" style={{ top: tooltip.top }}>
              {tooltip.label}
            </STooltip>
          )}
        </SRail>

        {subnav && (
          <SSubNav aria-label={subnav.label}>
            <SSubNavHeader>
              <span>{companyName}</span>
              <h2>{subnav.label}</h2>
            </SSubNavHeader>
            <SSubList>{subLinks(subnav)}</SSubList>
          </SSubNav>
        )}

        <SContent>
          <STopBar>
            {mobileNav === 'drawer' && (
              <SCircleButton
                type="button"
                aria-label="Meni"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <Icon name="burger" size={22} />
              </SCircleButton>
            )}
            <Link href={homeHref}>
              <BrandLogo companyName={companyName} suffix={suffix} size="sm" />
            </Link>
            {bell}
            {themeButton}
            {user && (
              <UserMenu
                user={user}
                links={userLinks}
                actions={userActions}
                linkComponent={Link}
                onLogout={onLogout}
                placement="below"
              />
            )}
          </STopBar>
          <SMain id="main" $maxWidth={contentMaxWidth} $tabs={mobileNav === 'tabs'}>
            {mobileNav === 'tabs' && subnav && subnav.items.length > 1 && (
              <SPills aria-label={subnav.label}>{subLinks(subnav)}</SPills>
            )}
            {banner && <SBanner>{banner}</SBanner>}
            {children}
          </SMain>
        </SContent>
      </SLayout>

      {mobileNav === 'tabs' && (
        <STabBar aria-label={navLabel}>
          <ul>
            {railCategories.map((category) => (
              <li key={category.key}>
                <Link
                  href={category.items[0]?.href ?? homeHref}
                  aria-current={active.category?.key === category.key ? 'page' : undefined}
                >
                  <Icon path={category.icon} size={22} />
                  <span>{category.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </STabBar>
      )}

      {mobileNav === 'drawer' && (
        <MobileDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          categories={categories}
          initialKey={active.category?.key ?? categories[0]?.key ?? ''}
          navLabel={navLabel}
          renderLinks={(category) => subLinks(category, () => setDrawerOpen(false))}
        />
      )}

      <ThemeModal open={themeOpen} onClose={() => setThemeOpen(false)} />
    </>
  );
};

type TMobileDrawerProps = {
  open: boolean;
  onClose: () => void;
  categories: readonly TDashboardCategory[];
  initialKey: string;
  navLabel: string;
  renderLinks: (category: TDashboardCategory) => ReactNode;
};

/** Slide-in rail + sub-navigation; tapping a category shows its pages without navigating. */
const MobileDrawer = ({
  open,
  onClose,
  categories,
  initialKey,
  navLabel,
  renderLinks,
}: TMobileDrawerProps) => {
  const { present, visible } = usePresence(open);
  const [selected, setSelected] = useState(initialKey);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(initialKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => panelRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, initialKey, onClose]);

  if (!present) return null;
  const category = categories.find((c) => c.key === selected) ?? categories[0];

  return (
    <SDrawerBackdrop
      data-open={visible}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <SDrawer
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={navLabel}
        tabIndex={-1}
        data-open={visible}
      >
        <div role="tablist" aria-orientation="vertical" aria-label={navLabel}>
          <SCircleButton type="button" aria-label="Zatvori meni" onClick={onClose}>
            <Icon name="close" size={22} />
          </SCircleButton>
          {categories.map((c) =>
            c.hideInRail ? null : (
              <SCircleButton
                key={c.key}
                type="button"
                role="tab"
                aria-selected={c.key === category?.key}
                aria-label={c.label}
                data-active={c.key === category?.key}
                onClick={() => setSelected(c.key)}
              >
                <Icon path={c.icon} size={22} />
              </SCircleButton>
            ),
          )}
        </div>
        {category && (
          <nav aria-label={category.label}>
            <SSubNavHeader>
              <span>{navLabel}</span>
              <h2>{category.label}</h2>
            </SSubNavHeader>
            <SSubList>{renderLinks(category)}</SSubList>
          </nav>
        )}
      </SDrawer>
    </SDrawerBackdrop>
  );
};

DashboardShell.displayName = 'DashboardShell';
