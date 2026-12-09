import { ICON_PATHS } from '@fitpack/theme';
import { SIcon } from './styles';
import type { TIconProps } from './types';

/** Decorative 24×24 stroke icon (hidden from assistive tech; pair it with text or a label). */
export const Icon = ({ name, path, size = 20, ...props }: TIconProps) => (
  <SIcon viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" {...props}>
    <path d={path ?? (name ? ICON_PATHS[name] : '')} />
  </SIcon>
);

Icon.displayName = 'Icon';
