import styled from '@emotion/native';
import type { TCardProps } from './types';

type TStyledCardProps = {
  $elevated: boolean;
  $muted: boolean;
  $radius: NonNullable<TCardProps['radius']>;
};

const radiusNumber = { md: 'mdNumber', lg: 'lgNumber', xl: 'xlNumber' } as const;

export const SCard = styled.View<TStyledCardProps>(({ theme, $elevated, $muted, $radius }) => ({
  backgroundColor: $muted
    ? theme.colors.surface.secondary
    : $elevated
      ? theme.colors.surface.elevated
      : theme.colors.surface.primary,
  borderColor: $muted ? 'transparent' : theme.colors.border.subtle,
  borderWidth: 1,
  borderRadius: theme.radii[radiusNumber[$radius]],
  padding: $radius === 'xl' ? theme.spacingNumber[6] : theme.spacingNumber[5],
  gap: theme.spacingNumber[3],
  ...($muted ? {} : $elevated ? theme.nativeShadows.lg : theme.nativeShadows.sm),
}));
