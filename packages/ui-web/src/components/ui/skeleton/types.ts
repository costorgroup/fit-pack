export type TSkeletonProps = {
  width?: number | string;
  height?: number | string;
  /** `text` lines, `block` rectangles (cards/images), `circle` avatars. */
  shape?: 'text' | 'block' | 'circle';
};
