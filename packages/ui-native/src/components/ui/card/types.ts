import type { ViewProps } from 'react-native';

export type TCardProps = ViewProps & {
  /** Floating surface (sheets, highlighted panels). Plain cards still get a soft resting shadow. */
  elevated?: boolean;
  /** Tinted, shadowless panel for grouping inside another card. */
  muted?: boolean;
  /** `lg` (default) for cards in a screen; `xl` for top-level parent panels. */
  radius?: 'md' | 'lg' | 'xl';
};
