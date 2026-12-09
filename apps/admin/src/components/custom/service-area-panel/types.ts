import type { TAdminCity } from '@fitpack/api-client';
import type { TOnGeographySaved } from '../geography-settings/types';

export type TServiceAreaPanelProps = {
  city: TAdminCity;
  kitchenNames: Map<string, string>;
  canEdit: boolean;
  onSaved: TOnGeographySaved;
};

export type TZoneForm = {
  id: string | null;
  serviceAreaId: string;
  name: string;
  priority: string;
  geometry: string;
  isActive: boolean;
};
