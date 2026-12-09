import type { PressableProps } from 'react-native';

export type TChipProps = Omit<PressableProps, 'children'> & {
  label: string;
  /** Toggle chips expose a checked state; omit for plain action chips. */
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
};
