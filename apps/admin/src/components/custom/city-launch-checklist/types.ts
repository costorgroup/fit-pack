import type { TAdminCity } from '@fitpack/api-client';
import type { TOnGeographySaved } from '../geography-settings/types';

export type TCityLaunchChecklistProps = { city: TAdminCity; onSaved: TOnGeographySaved };
