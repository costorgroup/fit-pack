import type { TRole, TStaffMember } from '@fitpack/api-client';

export type TStaffManagerProps = Record<string, never>;

export type TStaffRowProps = {
  member: TStaffMember;
  roles: TRole[];
  isSelf: boolean;
};
