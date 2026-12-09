import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import type { TSkeletonProps } from './types';

const shimmer = keyframes`
  from { background-position: 150% 0; }
  to { background-position: -50% 0; }
`;

const size = (value: number | string | undefined, fallback: string) =>
  value === undefined ? fallback : typeof value === 'number' ? `${value}px` : value;

export const SSkeleton = styled.span<{ $props: TSkeletonProps }>`
  display: block;
  width: ${({ $props }) => size($props.width, '100%')};
  height: ${({ $props }) =>
    size($props.height, $props.shape === 'text' || !$props.shape ? '1em' : '120px')};
  border-radius: ${({ theme, $props }) =>
    $props.shape === 'circle' ? '50%' : $props.shape === 'block' ? theme.radii.md : theme.radii.xs};
  background: linear-gradient(
      90deg,
      ${({ theme }) => theme.colors.surface.secondary} 25%,
      ${({ theme }) => theme.colors.border.subtle} 50%,
      ${({ theme }) => theme.colors.surface.secondary} 75%
    )
    0 0 / 200% 100%;
  animation: ${shimmer} 1.4s ease-in-out infinite;
`;
