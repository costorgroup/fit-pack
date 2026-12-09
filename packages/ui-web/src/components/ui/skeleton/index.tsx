'use client';

import { SSkeleton } from './styles';
import type { TSkeletonProps } from './types';

/** Loading placeholder. Decorative: pair the loading region with `aria-busy`. */
export const Skeleton = (props: TSkeletonProps) => <SSkeleton $props={props} aria-hidden="true" />;
