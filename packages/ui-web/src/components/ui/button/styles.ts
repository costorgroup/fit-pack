import { css, keyframes, type Theme } from '@emotion/react';
import styled from '@emotion/styled';
import type { TButtonSize, TButtonVariant } from './types';

export type TStyledButtonProps = {
  $variant: TButtonVariant;
  $size: TButtonSize;
  $fullWidth: boolean;
};

type TVariantColors = {
  bg: string;
  fg: string;
  hover: string;
  /** Colored lift under filled buttons. */
  glow: string | null;
  /** Inset hairline so tinted buttons hold their shape on tinted backgrounds. */
  edge: string | null;
};

const variantColors = (theme: Theme, variant: TButtonVariant): TVariantColors => {
  switch (variant) {
    case 'primary':
      return {
        bg: theme.colors.accent.solid,
        fg: theme.colors.accent.onSolid,
        hover: theme.colors.accent.hover,
        glow: theme.colors.accent.brand,
        edge: null,
      };
    case 'danger':
      return {
        bg: theme.colors.danger.solid,
        fg: theme.colors.danger.onSolid,
        hover: theme.colors.danger.solid,
        glow: theme.colors.danger.solid,
        edge: null,
      };
    case 'danger-soft':
      return {
        bg: theme.colors.danger.soft,
        fg: theme.colors.danger.text,
        hover: theme.colors.danger.soft,
        glow: null,
        edge: null,
      };
    case 'secondary':
      return {
        bg: theme.colors.surface.secondary,
        fg: theme.colors.text.primary,
        hover: theme.colors.border.subtle,
        glow: null,
        edge: null,
      };
    case 'outline':
      return {
        bg: theme.colors.surface.primary,
        fg: theme.colors.text.primary,
        hover: theme.colors.surface.secondary,
        glow: null,
        edge: theme.colors.border.strong,
      };
    case 'ghost':
      return {
        bg: 'transparent',
        fg: theme.colors.accent.text,
        hover: theme.colors.accent.soft,
        glow: null,
        edge: null,
      };
  }
};

const shadow = ({ glow, edge }: TVariantColors, strength: number) =>
  edge
    ? `inset 0 0 0 1px ${edge}`
    : glow
      ? `0 8px 20px -8px color-mix(in srgb, ${glow} ${strength}%, transparent)`
      : 'none';

export const BUTTON_HEIGHT: Record<TButtonSize, number> = { sm: 40, md: 48, lg: 56 };

/** Shared by Button, ButtonLink and IconButton. */
export const buttonBase = (theme: Theme, variant: TButtonVariant, size: TButtonSize) => {
  const colors = variantColors(theme, variant);
  return css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: ${theme.spacing[2]};
    min-height: ${BUTTON_HEIGHT[size]}px;
    border-radius: ${theme.radii.full};
    border: 0;
    background: ${colors.bg};
    color: ${colors.fg};
    box-shadow: ${shadow(colors, 60)};
    font-family: ${theme.typography.fontFamilyDisplay};
    font-size: ${size === 'lg' ? '17px' : size === 'sm' ? '14px' : '15px'};
    font-weight: ${theme.typography.weights.semibold};
    letter-spacing: -0.005em;
    line-height: 1.2;
    text-align: center;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition:
      background-color ${theme.motion.fast} ease,
      box-shadow ${theme.motion.normal} ${theme.motion.easing},
      transform ${theme.motion.fast} ${theme.motion.easing},
      filter ${theme.motion.fast} ease;

    svg {
      flex-shrink: 0;
      width: ${size === 'sm' ? 16 : 20}px;
      height: ${size === 'sm' ? 16 : 20}px;
    }

    &:hover:not(:disabled):not([aria-disabled='true']) {
      background: ${colors.hover};
      box-shadow: ${shadow(colors, 80)};
      transform: translateY(-1px);
      ${variant === 'danger' || variant === 'danger-soft' ? 'filter: brightness(0.95);' : ''}
    }
    &:active:not(:disabled):not([aria-disabled='true']) {
      transform: translateY(0) scale(0.97);
    }
    &:focus-visible {
      outline: 3px solid ${theme.colors.accent.focusRing};
      outline-offset: 3px;
    }
    &:disabled,
    &[aria-disabled='true'] {
      cursor: not-allowed;
      opacity: 0.5;
      box-shadow: none;
    }
  `;
};

const paddingX: Record<TButtonSize, number> = { sm: 16, md: 22, lg: 30 };

export const SButton = styled.button<TStyledButtonProps>`
  ${({ theme, $variant, $size }) => buttonBase(theme, $variant, $size)}
  width: ${({ $fullWidth }) => ($fullWidth ? '100%' : 'auto')};
  padding: 0 ${({ $size }) => paddingX[$size]}px;
`;

const spin = keyframes`to { transform: rotate(360deg); }`;

export const SSpinner = styled.span`
  width: 1em;
  height: 1em;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: ${spin} 700ms linear infinite;
`;
