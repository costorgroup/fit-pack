'use client';

import { ApiError, type TRole, unwrap } from '@fitpack/api-client';
import { inviteStaffSchema, type TInviteStaffForm } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, Badge, Button, Card, Checkbox, Input, Table } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { useSession } from '@/lib/session';
import { SForm, SRow } from '../form-layout';
import { SBadges, SPerson, SEditor, SRoleGrid, SRowActions, SSectionTitle, SStack } from './styles';
import type { TStaffRowProps } from './types';

const STAFF_KEY = ['admin', 'staff'] as const;

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : t('common.errorGeneric');

const InviteCard = ({ roles }: { roles: TRole[] }) => {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState, reset } = useForm<TInviteStaffForm>({
    resolver: zodResolver(inviteStaffSchema),
    defaultValues: { email: '', displayName: '', roleCodes: [] },
  });
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setResult(null);
    try {
      const member = await unwrap(api.POST('/v1/admin/staff', { body: values }));
      setResult(
        member.invitePending
          ? `Poziv je poslat na ${member.email}.`
          : `Uloge su dodeljene postojećem nalogu ${member.email}.`,
      );
      reset();
      await queryClient.invalidateQueries({ queryKey: STAFF_KEY });
    } catch (error) {
      setFormError(applyApiError(error, setError, ['email', 'displayName', 'roleCodes']));
    }
  });
  return (
    <Card as="section">
      <SSectionTitle>Pozovi zaposlenog</SSectionTitle>
      <SForm method="post" onSubmit={onSubmit} noValidate>
        {result && <Alert tone="success">{result}</Alert>}
        {formError && <Alert tone="danger">{formError}</Alert>}
        <SRow>
          <Input
            label="E-pošta"
            type="email"
            {...register('email')}
            error={formState.errors.email?.message}
          />
          <Input label="Ime (opciono)" {...register('displayName')} />
        </SRow>
        <SRoleGrid>
          <legend>Uloge</legend>
          {roles.map((role) => (
            <Checkbox
              key={role.code}
              label={role.name}
              value={role.code}
              {...register('roleCodes')}
            />
          ))}
        </SRoleGrid>
        {formState.errors.roleCodes?.message && (
          <Alert tone="danger">{formState.errors.roleCodes.message}</Alert>
        )}
        <div>
          <Button type="submit" loading={formState.isSubmitting}>
            Pošalji poziv
          </Button>
        </div>
      </SForm>
    </Card>
  );
};

const StaffRow = ({ member, roles, isSelf }: TStaffRowProps) => {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'view' | 'roles' | 'status'>('view');
  const [selected, setSelected] = useState<string[]>(member.roles);
  const [reason, setReason] = useState('');
  const done = () => {
    setMode('view');
    setReason('');
    return queryClient.invalidateQueries({ queryKey: STAFF_KEY });
  };
  const saveRoles = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/staff/{id}/roles', {
          params: { path: { id: member.id } },
          body: { roleCodes: selected, reason },
        }),
      ),
    onSuccess: done,
  });
  const toggleStatus = useMutation({
    mutationFn: () =>
      unwrap(
        member.status === 'ACTIVE'
          ? api.POST('/v1/admin/staff/{id}/disable', {
              params: { path: { id: member.id } },
              body: { reason },
            })
          : api.POST('/v1/admin/staff/{id}/enable', {
              params: { path: { id: member.id } },
              body: { reason },
            }),
      ),
    onSuccess: done,
  });
  const roleName = (code: string) => roles.find((r) => r.code === code)?.name ?? code;
  const pending = saveRoles.isPending || toggleStatus.isPending;
  const error = saveRoles.error ?? toggleStatus.error;

  return (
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
      <td>
        {mode === 'view' && !isSelf && (
          <SRowActions>
            <Button variant="secondary" onClick={() => setMode('roles')}>
              Uloge
            </Button>
            <Button
              variant={member.status === 'ACTIVE' ? 'danger-soft' : 'secondary'}
              onClick={() => setMode('status')}
            >
              {member.status === 'ACTIVE' ? 'Onemogući' : 'Omogući'}
            </Button>
          </SRowActions>
        )}
        {isSelf && <span>Vaš nalog</span>}
        {mode !== 'view' && (
          <SEditor
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === 'roles') saveRoles.mutate();
              else toggleStatus.mutate();
            }}
          >
            {mode === 'roles' && (
              <SRoleGrid>
                <legend>Uloge</legend>
                {roles.map((role) => (
                  <Checkbox
                    key={role.code}
                    label={role.name}
                    checked={selected.includes(role.code)}
                    onChange={(e) =>
                      setSelected((s) =>
                        e.target.checked ? [...s, role.code] : s.filter((c) => c !== role.code),
                      )
                    }
                  />
                ))}
              </SRoleGrid>
            )}
            <Input
              label="Razlog (upisuje se u revizioni trag)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            {error && <Alert tone="danger">{errorMessage(error)}</Alert>}
            <SRowActions>
              <Button type="submit" loading={pending} disabled={reason.trim().length < 3}>
                {t('common.save')}
              </Button>
              <Button variant="ghost" onClick={() => setMode('view')}>
                {t('common.cancel')}
              </Button>
            </SRowActions>
          </SEditor>
        )}
      </td>
    </tr>
  );
};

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
  const staffRoles = (roles.data ?? []).filter((r) => r.isStaff);

  if (staff.isError || roles.isError)
    return <Alert tone="danger">{errorMessage(staff.error ?? roles.error)}</Alert>;
  return (
    <SStack>
      <InviteCard roles={staffRoles} />
      <Table caption="Zaposleni" aria-busy={staff.isPending}>
        <thead>
          <tr>
            <th scope="col">Osoba</th>
            <th scope="col">Uloge</th>
            <th scope="col">Status</th>
            <th scope="col">Radnje</th>
          </tr>
        </thead>
        <tbody>
          {staff.data?.map((member) => (
            <StaffRow
              key={member.id}
              member={member}
              roles={staffRoles}
              isSelf={member.id === me?.id}
            />
          ))}
        </tbody>
      </Table>
    </SStack>
  );
};
