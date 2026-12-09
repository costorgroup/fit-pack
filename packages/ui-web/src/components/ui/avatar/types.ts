export type TAvatarSize = 'sm' | 'md' | 'lg';

export type TAvatarProps = {
  /** Full name or e-mail; initials are derived from it. */
  name: string;
  imageUrl?: string | null;
  size?: TAvatarSize;
  /** Decorative when the name is already visible next to it (default). */
  decorative?: boolean;
};
