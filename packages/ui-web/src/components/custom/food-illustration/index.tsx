import { ILLUSTRATIONS, isIllustrationName } from './illustrations';
import type { TFoodGroupPictureProps, TFoodIllustrationProps } from './types';

/** Decorative illustration; the visible label next to it carries the meaning. */
export const FoodIllustration = ({ name, size = 56, className }: TFoodIllustrationProps) => (
  <svg
    viewBox="0 0 64 64"
    width={size}
    height={size}
    fill="none"
    aria-hidden="true"
    focusable="false"
    className={className}
    data-illustration
  >
    {ILLUSTRATIONS[name]}
  </svg>
);

FoodIllustration.displayName = 'FoodIllustration';

/**
 * A food group's picture: an uploaded SVG (rendered through <img>, where scripts never run)
 * or a built-in illustration.
 */
export const FoodGroupPicture = ({
  illustration,
  svgMarkup,
  photoUrl,
  size = 56,
  fallback = 'plate',
  className,
}: TFoodGroupPictureProps) =>
  photoUrl ? (
    <img
      src={photoUrl}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      className={className}
      style={{ objectFit: 'cover', borderRadius: size / 6, flexShrink: 0 }}
    />
  ) : svgMarkup ? (
    <img
      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className={className}
      data-illustration
      style={{ objectFit: 'contain' }}
    />
  ) : (
    <FoodIllustration
      name={isIllustrationName(illustration) ? illustration : fallback}
      size={size}
      className={className}
    />
  );

FoodGroupPicture.displayName = 'FoodGroupPicture';
