/** Where the API serves meal photos (ADR 039). */
export const MEAL_PHOTO_ROUTE = '/media/meals';

/** Path of a recipe's photo on the API host; clients put their API origin in front. */
export const mealPhotoPath = (recipe: { photoFile: string | null }): string | null =>
  recipe.photoFile ? `${MEAL_PHOTO_ROUTE}/${encodeURIComponent(recipe.photoFile)}` : null;
