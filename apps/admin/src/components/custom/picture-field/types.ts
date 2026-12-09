export type TPicture = { illustration: string | null; svgMarkup: string | null };

export type TPictureFieldProps = {
  value: TPicture;
  onChange: (value: TPicture) => void;
  /** Name shown under the preview tile. */
  previewLabel: string;
  /** Server error for `svgMarkup`. */
  error?: string;
};
