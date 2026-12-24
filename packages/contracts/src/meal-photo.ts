/** Full address of a meal photo: the API returns a path on its own host (ADR 039). */
export const mealPhotoUrl = (apiUrl: string, photoPath: string | null | undefined) =>
  photoPath ? apiUrl.replace(/^(\w+:\/\/[^/]+).*$/, '$1') + photoPath : null;
