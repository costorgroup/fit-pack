import type { TStaffMember } from '@fitpack/api-client';

export type TStaffStatusFilter = 'ALL' | 'ACTIVE' | 'INVITED' | 'DISABLED';

export type TStaffFilters = { status: TStaffStatusFilter; roles: string[] };

export const NO_FILTERS: TStaffFilters = { status: 'ALL', roles: [] };

export const STATUS_OPTIONS: readonly { value: TStaffStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Svi' },
  { value: 'ACTIVE', label: 'Aktivni' },
  { value: 'INVITED', label: 'Poziv poslat' },
  { value: 'DISABLED', label: 'Onemogućeni' },
];

/** How many filters are set (the number on the "Filteri" button). */
export const activeFilterCount = (filters: TStaffFilters) =>
  (filters.status === 'ALL' ? 0 : 1) + (filters.roles.length > 0 ? 1 : 0);

/** Lower case without Serbian diacritics, so "sasa" finds "Saša" and "djordje" finds "Đorđe". */
const fold = (text: string) =>
  text.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/\p{M}/gu, '');

const statusOf = (member: TStaffMember): TStaffStatusFilter =>
  member.status === 'DISABLED' ? 'DISABLED' : member.invitePending ? 'INVITED' : 'ACTIVE';

/** Quick search (name or e-mail) plus status and role filters; a member matches any chosen role. */
export const filterStaff = (
  members: readonly TStaffMember[],
  search: string,
  filters: TStaffFilters,
): TStaffMember[] => {
  const term = fold(search.trim());
  return members.filter(
    (m) =>
      (!term || fold(`${m.displayName ?? ''} ${m.email}`).includes(term)) &&
      (filters.status === 'ALL' || statusOf(m) === filters.status) &&
      (filters.roles.length === 0 || m.roles.some((r) => filters.roles.includes(r))),
  );
};
