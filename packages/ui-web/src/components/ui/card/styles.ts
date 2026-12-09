import styled from '@emotion/styled';
import type { TCardPadding, TCardRadius } from './types';

const paddingKey = { sm: 4, md: 5, lg: 6 } as const;
const paddingKeyWide = { sm: 4, md: 6, lg: 10 } as const;
export const radiusForPadding: Record<TCardPadding, TCardRadius> = { sm: 'md', md: 'lg', lg: 'xl' };

type TStyledCardProps = {
  $padding: TCardPadding;
  $radius: TCardRadius;
  $elevated: boolean;
  $muted: boolean;
};

export const SCard = styled.div<TStyledCardProps>`
  background: ${({ theme, $elevated, $muted }) =>
    $muted
      ? theme.colors.surface.secondary
      : $elevated
        ? theme.colors.surface.elevated
        : theme.colors.surface.primary};
  border: 1px solid ${({ theme, $muted }) => ($muted ? 'transparent' : theme.colors.border.subtle)};
  border-radius: ${({ theme, $radius }) => theme.radii[$radius]};
  box-shadow: ${({ theme, $elevated, $muted }) =>
    $muted ? 'none' : $elevated ? theme.shadows.lg : theme.shadows.sm};
  padding: ${({ theme, $padding }) => theme.spacing[paddingKey[$padding]]};

  ${({ theme }) => theme.media.md} {
    padding: ${({ theme, $padding }) => theme.spacing[paddingKeyWide[$padding]]};
  }
`;
