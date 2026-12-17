import { Icon } from '../../ui/icon';
import { SIcons } from './styles';
import type { TThemeModeIconProps } from './types';

/** Sun / moon / monitor for the stored light / dark / system preference. Decorative. */
export const ThemeModeIcon = ({ size = 20, className }: TThemeModeIconProps) => (
  <SIcons className={className} aria-hidden="true">
    <Icon name="sun" size={size} data-mode="light" />
    <Icon name="moon" size={size} data-mode="dark" />
    <Icon name="monitor" size={size} data-mode="system" />
  </SIcons>
);

ThemeModeIcon.displayName = 'ThemeModeIcon';
