/** Set when the visitor closes a note; the server then leaves it out (no flash). */
export const NOTE_COOKIES = {
  allergens: 'fp-allergen-note',
  delivery: 'fp-delivery-note',
} as const;
export const NOTE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
