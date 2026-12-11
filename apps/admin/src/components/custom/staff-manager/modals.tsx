'use client';

import { ApiError, type TRole, type TStaffMember, unwrap } from '@fitpack/api-client';
import { inviteStaffSchema, type TInviteStaffForm } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, Button, Checkbox, Input, Modal, RadioGroup } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/form-errors';
import { SForm } from '../form-layout';
import { NO_FILTERS, STATUS_OPTIONS, type TStaffFilters, type TStaffStatusFilter } from './filters';
import { SRoleGrid } from './styles';

export const STAFF_KEY = ['admin', 'staff'] as const;

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : t('common.errorGeneric');

const INVITE_FORM_ID = 'invite-staff';

/** New staff member: e-mail, optional name and roles; the invitation is e-mailed. */
export const InviteStaffModal = ({
  open,
  roles,
  onClose,
  onInvited,
}: {
  open: boolean;
  roles: TRole[];
  onClose: () => void;
  onInvited: (message: string) => void;
}) => {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState, reset } = useForm<TInviteStaffForm>({
    resolver: zodResolver(inviteStaffSchema),
    defaultValues: { email: '', displayName: '', roleCodes: [] },
  });
  const close = () => {
    reset();
    setFormError(null);
    onClose();
  };
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const member = await unwrap(api.POST('/v1/admin/staff', { body: values }));
      await queryClient.invalidateQueries({ queryKey: STAFF_KEY });
      onInvited(
        member.invitePending
          ? `Poziv je poslat na ${member.email}.`
          : `Uloge su dodeljene postojećem nalogu ${member.email}.`,
      );
      close();
    } catch (error) {
      setFormError(applyApiError(error, setError, ['email', 'displayName', 'roleCodes']));
    }
  });
  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Novi zaposleni"
      description="Pozivnica stiže e-poštom; zaposleni sam postavlja lozinku."
      actions={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={INVITE_FORM_ID} loading={formState.isSubmitting}>
            Pošalji poziv
          </Button>
        </>
      }
    >
      <SForm id={INVITE_FORM_ID} method="post" onSubmit={onSubmit} noValidate>
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Input
          label="E-pošta"
          type="email"
          data-autofocus
          {...register('email')}
          error={formState.errors.email?.message}
        />
        <Input label="Ime (opciono)" {...register('displayName')} />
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
      </SForm>
    </Modal>
  );
};

const ReasonInput = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <Input
    label="Razlog (upisuje se u revizioni trag)"
    value={value}
    onChange={(e) => onChange(e.target.value)}
  />
);

/** Change a member's roles, with an audit reason. */
export const StaffRolesModal = ({
  member,
  roles,
  onClose,
}: {
  member: TStaffMember | null;
  roles: TRole[];
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>(member?.roles ?? []);
  const [reason, setReason] = useState('');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/staff/{id}/roles', {
          params: { path: { id: member!.id } },
          body: { roleCodes: selected, reason },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: STAFF_KEY });
      onClose();
    },
  });
  return (
    <Modal
      open={member !== null}
      onClose={onClose}
      title={`Uloge: ${member?.displayName ?? member?.email ?? ''}`}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={reason.trim().length < 3 || selected.length === 0}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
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
      <ReasonInput value={reason} onChange={setReason} />
    </Modal>
  );
};

/** Disable or re-enable a member's access, with an audit reason. */
export const StaffStatusModal = ({
  member,
  onClose,
}: {
  member: TStaffMember | null;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const disabling = member?.status === 'ACTIVE';
  const save = useMutation({
    mutationFn: () => {
      const options = { params: { path: { id: member!.id } }, body: { reason } };
      return unwrap(
        disabling
          ? api.POST('/v1/admin/staff/{id}/disable', options)
          : api.POST('/v1/admin/staff/{id}/enable', options),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: STAFF_KEY });
      onClose();
    },
  });
  const who = member?.displayName ?? member?.email ?? '';
  return (
    <Modal
      open={member !== null}
      onClose={onClose}
      role="alertdialog"
      size="sm"
      title={disabling ? `Onemogući pristup: ${who}` : `Omogući pristup: ${who}`}
      description={
        disabling
          ? 'Zaposleni se odmah odjavljuje i više ne može da se prijavi.'
          : 'Zaposleni ponovo može da se prijavi sa svojim ulogama.'
      }
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={disabling ? 'danger' : 'primary'}
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={reason.trim().length < 3}
          >
            {disabling ? 'Onemogući' : 'Omogući'}
          </Button>
        </>
      }
    >
      {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
      <ReasonInput value={reason} onChange={setReason} />
    </Modal>
  );
};

/** Status and role filters; applied only on "Primeni", so the table does not jump while choosing. */
export const StaffFiltersModal = ({
  open,
  roles,
  value,
  onApply,
  onClose,
}: {
  open: boolean;
  roles: TRole[];
  value: TStaffFilters;
  onApply: (filters: TStaffFilters) => void;
  onClose: () => void;
}) => {
  const [draft, setDraft] = useState<TStaffFilters>(value);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Filteri"
      actions={
        <>
          <Button variant="ghost" onClick={() => setDraft(NO_FILTERS)}>
            Poništi
          </Button>
          <Button
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Primeni
          </Button>
        </>
      }
    >
      <RadioGroup
        legend="Status"
        name="staff-status"
        options={STATUS_OPTIONS}
        value={draft.status}
        onChange={(status) => setDraft((d) => ({ ...d, status: status as TStaffStatusFilter }))}
      />
      <SRoleGrid>
        <legend>Uloge (bilo koja od izabranih)</legend>
        {roles.map((role) => (
          <Checkbox
            key={role.code}
            label={role.name}
            checked={draft.roles.includes(role.code)}
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                roles: e.target.checked
                  ? [...d.roles, role.code]
                  : d.roles.filter((c) => c !== role.code),
              }))
            }
          />
        ))}
      </SRoleGrid>
    </Modal>
  );
};
