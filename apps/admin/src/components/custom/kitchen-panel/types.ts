import type { TAdminCity, TAdminKitchen } from '@fitpack/api-client';
import type { TOnGeographySaved } from '../geography-settings/types';

export type TKitchenPanelProps = {
  city: TAdminCity;
  kitchens: TAdminKitchen[];
  canEdit: boolean;
  canApprove: boolean;
  onSaved: TOnGeographySaved;
};

export type TKitchenForm = {
  id: string | null;
  name: string;
  addressLine: string;
  lat: string;
  lng: string;
  capacity: string;
  isActive: boolean;
};
