'use client';

import { ApiError, type TStaffMember, unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, Badge, Button, Icon, Input, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { PageHeader } from '../page-header';
import { activeFilterCount, filterStaff, NO_FILTERS, type TStaffFilters } from './filters';
import {
  InviteStaffModal,
  STAFF_KEY,
  StaffFiltersModal,
  StaffRolesModal,
  StaffStatusModal,
} from './modals';
import { SMuted } from '../catalog-layout';
import { SBadges, SPerson, SRowActions, SStack, SToolbar } from './styles';
import type { TStaffRowProps } from './types';

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : t('common.errorGeneric');

const StaffRow = ({ member, roleName, isSelf, onRoles, onStatus }: TStaffRowProps) => (
  <tr>
    <td>
      <SPerson>
        <strong>{member.displayName ?? '—'}</strong>
        <span>{member.email}</span>
      </SPerson>
    </td>
    <td>
      <SBadges>
        {member.roles.map((code) => (
          <Badge key={code} tone="accent">
            {roleName(code)}
          </Badge>
        ))}
      </SBadges>
    </td>
    <td>
      {member.status === 'DISABLED' ? (
        <Badge tone="danger">Onemogućen</Badge>
      ) : member.invitePending ? (
        <Badge tone="warning">Poziv poslat</Badge>
      ) : (
        <Badge tone="success">Aktivan</Badge>
      )}
    </td>
    <td>{member.lastLoginAt ? formatInstant(member.lastLoginAt) : <SMuted>—</SMuted>}</td>
    <td>
      {isSelf ? (
        <SMuted>Vaš nalog</SMuted>
      ) : (
        <SRowActions>
          <Button size="sm" variant="secondary" onClick={() => onRoles(member)}>
            Uloge
          </Button>
          <Button
            size="sm"
            variant={member.status === 'ACTIVE' ? 'danger-soft' : 'secondary'}
            onClick={() => onStatus(member)}
          >
            {member.status === 'ACTIVE' ? 'Onemogući' : 'Omogući'}
          </Button>
        </SRowActions>
      )}
    </td>
  </tr>
);

/** Staff: invite, roles and access (modals), with quick search and filters (spec §6.2). */
export const StaffManager = () => {
  const { data: me } = useSession();
  const roles = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: () => unwrap(api.GET('/v1/admin/roles')),
  });
  const staff = useQuery({
    queryKey: STAFF_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/staff')),
  });
  const [inviting, setInviting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [filtering, setFiltering] = useState(false);
  const [filters, setFilters] = useState<TStaffFilters>(NO_FILTERS);
  const [search, setSearch] = useState('');
  const [editingRoles, setEditingRoles] = useState<TStaffMember | null>(null);
  const [changingStatus, setChangingStatus] = useState<TStaffMember | null>(null);

  const staffRoles = useMemo(() => (roles.data ?? []).filter((r) => r.isStaff), [roles.data]);
  const roleName = (code: string) => staffRoles.find((r) => r.code === code)?.name ?? code;
  const all = useMemo(() => staff.data ?? [], [staff.data]);
  const shown = useMemo(() => filterStaff(all, search, filters), [all, search, filters]);
  const filterCount = activeFilterCount(filters);
  const narrowed = filterCount > 0 || search.trim() !== '';
  const reset = () => {
    setFilters(NO_FILTERS);
    setSearch('');
  };

  return (
    <>
      <PageHeader
        title="Zaposleni"
        description="Pozivanje zaposlenih, uloge i pristup. Svaka promena se beleži u revizioni trag."
        actions={<Button onClick={() => setInviting(true)}>Dodaj zaposlenog</Button>}
      />
      <SStack>
        {notice && (
          <Alert
            tone="success"
            action={
              <Button size="sm" variant="ghost" onClick={() => setNotice(null)}>
                U redu
              </Button>
            }
          >
            {notice}
          </Alert>
        )}
        {staff.isError || roles.isError ? (
          <Alert tone="danger">{errorMessage(staff.error ?? roles.error)}</Alert>
        ) : (
          <>
            <SToolbar role="search" onSubmit={(e) => e.preventDefault()}>
              <Input
                label="Pretraga zaposlenih"
                hideLabel
                type="search"
                placeholder="Pretraži po imenu ili e-pošti"
                startAdornment={<Icon name="search" />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button
                variant="secondary"
                startIcon={<Icon name="sliders" />}
                onClick={() => setFiltering(true)}
              >
                {filterCount > 0 ? `Filteri (${filterCount})` : 'Filteri'}
              </Button>
              {narrowed && (
                <Button variant="ghost" onClick={reset}>
                  Poništi
                </Button>
              )}
            </SToolbar>
            {narrowed && staff.data && (
              <SMuted aria-live="polite">
                Prikazano {shown.length} od {all.length}
              </SMuted>
            )}
            <Table caption="Zaposleni" aria-busy={staff.isPending}>
              <thead>
                <tr>
                  <th scope="col">Osoba</th>
                  <th scope="col">Uloge</th>
                  <th scope="col">Status</th>
                  <th scope="col">Poslednja prijava</th>
                  <th scope="col">Radnje</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((member) => (
                  <StaffRow
                    key={member.id}
                    member={member}
                    roleName={roleName}
                    isSelf={member.id === me?.id}
                    onRoles={setEditingRoles}
                    onStatus={setChangingStatus}
                  />
                ))}
                {staff.data && shown.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      {narrowed ? 'Nema zaposlenih za ovu pretragu.' : 'Još nema zaposlenih.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </>
        )}
      </SStack>

      <InviteStaffModal
        open={inviting}
        roles={staffRoles}
        onClose={() => setInviting(false)}
        onInvited={setNotice}
      />
      <StaffFiltersModal
        key={filtering ? 'open' : 'closed'}
        open={filtering}
        roles={staffRoles}
        value={filters}
        onApply={setFilters}
        onClose={() => setFiltering(false)}
      />
      <StaffRolesModal
        key={`roles-${editingRoles?.id ?? 'none'}`}
        member={editingRoles}
        roles={staffRoles}
        onClose={() => setEditingRoles(null)}
      />
      <StaffStatusModal
        key={`status-${changingStatus?.id ?? 'none'}`}
        member={changingStatus}
        onClose={() => setChangingStatus(null)}
      />
    </>
  );
};
