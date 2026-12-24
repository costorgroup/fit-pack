export type TAreaForm = { id: string | null; cityId: string; name: string; status: string };

export type TZoneForm = {
  id: string | null;
  serviceAreaId: string;
  name: string;
  priority: string;
  geometry: string;
  isActive: boolean;
};
