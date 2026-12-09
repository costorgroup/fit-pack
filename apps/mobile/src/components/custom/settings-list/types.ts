import type { TIconName } from '@fitpack/theme';
import type { ReactNode } from 'react';

export type TSettingsRowProps = {
  icon: TIconName;
  label: string;
  /** Second line under the label. */
  detail?: string;
  /** On the right, before the chevron. */
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  /** Replaces the chevron (a switch, a badge). */
  trailing?: ReactNode;
};
