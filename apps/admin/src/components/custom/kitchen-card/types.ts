import type { TAdminCity, TAdminKitchen } from '@fitpack/api-client';
import type { TOnGeographySaved } from '../geography-settings/types';

export type TKitchenCardProps = {
  kitchen: TAdminKitchen;
  city: TAdminCity;
  canEdit: boolean;
  canApprove: boolean;
  onEdit: () => void;
  onSaved: TOnGeographySaved;
};
