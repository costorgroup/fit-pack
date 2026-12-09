import type { TAdminKitchen } from '@fitpack/api-client';
import type { TKitchenForm } from './types';

export const emptyKitchen = (lat: string, lng: string): TKitchenForm => ({
  id: null,
  name: '',
  addressLine: '',
  lat,
  lng,
  capacity: '',
  isActive: true,
});

export const kitchenForm = (k: TAdminKitchen): TKitchenForm => ({
  id: k.id,
  name: k.name,
  addressLine: k.addressLine,
  lat: k.lat,
  lng: k.lng,
  capacity: k.dailyCapacityPortions === null ? '' : String(k.dailyCapacityPortions),
  isActive: k.isActive,
});
