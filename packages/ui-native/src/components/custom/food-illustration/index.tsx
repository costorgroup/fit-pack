import { ILLUSTRATION_DATA, isIllustrationName, type TIllustrationNode } from '@fitpack/theme';
import { createElement, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect, SvgXml } from 'react-native-svg';
import type { TFoodGroupPictureProps, TFoodIllustrationProps } from './types';

const TAGS = { path: Path, circle: Circle, ellipse: Ellipse, rect: Rect, g: G } as const;

/** Shared shape data (`@fitpack/theme`) drawn with react-native-svg. */
const render = ([tag, attrs, children]: TIllustrationNode, key: number): ReactNode =>
  createElement(TAGS[tag] as never, { key, ...attrs }, children?.map(render));

/** Decorative food/concept illustration; the visible label next to it carries the meaning. */
export const FoodIllustration = ({ name, size = 56 }: TFoodIllustrationProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    {ILLUSTRATION_DATA[name].map(render)}
  </Svg>
);

/** A food group's picture: an uploaded SVG or a built-in illustration. */
export const FoodGroupPicture = ({
  illustration,
  svgMarkup,
  size = 56,
  fallback = 'plate',
}: TFoodGroupPictureProps) =>
  svgMarkup ? (
    <SvgXml
      xml={svgMarkup}
      width={size}
      height={size}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  ) : (
    <FoodIllustration
      name={isIllustrationName(illustration) ? illustration : fallback}
      size={size}
    />
  );
