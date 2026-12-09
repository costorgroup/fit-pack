import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithTheme } from '../../../test/render';
import { findActive } from './data';
import { DashboardShell } from './index';
import type { TDashboardCategory, TDashboardLinkProps } from './types';

const CATEGORIES: TDashboardCategory[] = [
  { key: 'home', label: 'Pregled', icon: 'M0 0', items: [{ href: '/dashboard', label: 'Tabla' }] },
  {
    key: 'orders',
    label: 'Kupci',
    icon: 'M0 0',
    items: [
      { href: '/orders', label: 'Porudžbine' },
      { href: '/orders/archive', label: 'Arhiva' },
    ],
  },
];

const Link = ({ href, children, ...props }: TDashboardLinkProps) => (
  <a href={href} {...props}>
    {children}
  </a>
);

describe('findActive', () => {
  it('picks the most specific item and its category for nested paths', () => {
    expect(findActive(CATEGORIES, '/orders/archive/7').item?.href).toBe('/orders/archive');
    expect(findActive(CATEGORIES, '/orders/123').item?.href).toBe('/orders');
    expect(findActive(CATEGORIES, '/orders/123').category?.key).toBe('orders');
    expect(findActive(CATEGORIES, '/ordersx').category).toBeNull();
  });
});

describe('DashboardShell', () => {
  it('marks the active category in the rail, lists its pages and offers theme + account', () => {
    const onLogout = vi.fn();
    renderWithTheme(
      <DashboardShell
        companyName="FitPack"
        categories={CATEGORIES}
        pathname="/orders/123"
        linkComponent={Link}
        homeHref="/dashboard"
        navLabel="Moduli"
        user={{ name: 'Ana Anić', email: 'ana@example.test' }}
        onLogout={onLogout}
      >
        <p>Sadržaj</p>
      </DashboardShell>,
    );
    const rail = screen.getByRole('navigation', { name: 'Moduli' });
    expect(within(rail).getByRole('link', { name: 'Kupci' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(rail).getByRole('link', { name: 'Kupci' }).getAttribute('href')).toBe('/orders');
    const sub = screen.getByRole('navigation', { name: 'Kupci' });
    expect(within(sub).getByRole('link', { name: 'Porudžbine' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      within(sub).getByRole('link', { name: 'Arhiva' }).getAttribute('aria-current'),
    ).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: /^Tema/ })[0]!);
    expect(screen.getByRole('dialog', { name: 'Izgled aplikacije' })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Nalog: Ana Anić' })[0]!);
    expect(screen.getByText('ana@example.test')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Odjavi se' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
