import type { TIconName } from '@fitpack/theme';
import type { SVGAttributes } from 'react';

export type TIconProps = Omit<SVGAttributes<SVGSVGElement>, 'children'> & {
  /** A shared icon from `@fitpack/theme` … */
  name?: TIconName;
  /** … or any 24×24 stroke path. */
  path?: string;
  /** Edge length in px (default 20). */
  size?: number;
};
