import {
  ALLERGEN_ILLUSTRATIONS,
  ILLUSTRATION_DATA,
  ILLUSTRATION_NAMES,
  isIllustrationName,
  type TIllustrationName,
  type TIllustrationNode,
} from '@fitpack/theme';
import { createElement, type ReactNode } from 'react';

/** SVG elements from the shared shape data (`@fitpack/theme`, also drawn on native). */
const render = ([tag, attrs, children]: TIllustrationNode, key: number): ReactNode =>
  createElement(tag, { key, ...attrs }, children?.map(render));

export const ILLUSTRATIONS = Object.fromEntries(
  ILLUSTRATION_NAMES.map((name) => [name, <>{ILLUSTRATION_DATA[name].map(render)}</>]),
) as Record<TIllustrationName, ReactNode>;

export { ALLERGEN_ILLUSTRATIONS, ILLUSTRATION_NAMES, isIllustrationName };
export type { TIllustrationName };
