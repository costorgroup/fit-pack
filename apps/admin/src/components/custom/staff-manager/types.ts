import type { TStaffMember } from '@fitpack/api-client';

export type TStaffRowProps = {
  member: TStaffMember;
  roleName: (code: string) => string;
  isSelf: boolean;
  onRoles: (member: TStaffMember) => void;
  onStatus: (member: TStaffMember) => void;
};
