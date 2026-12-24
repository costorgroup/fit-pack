import { describe, expect, it } from 'vitest';
import { mealPhotoUrl } from './meal-photo';

describe('mealPhotoUrl', () => {
  it('puts the API host in front of the path, without its version prefix', () => {
    expect(mealPhotoUrl('http://192.168.1.5:4000/v1', '/media/meals/a.jpg')).toBe(
      'http://192.168.1.5:4000/media/meals/a.jpg',
    );
  });
  it('is null for a meal without a photo', () => {
    expect(mealPhotoUrl('http://localhost:4000/v1', null)).toBeNull();
  });
});
