import type { components } from '@fitpack/api-client';

type TSummary = components['schemas']['DashboardSummaryDto'];

export const SUMMARY_TILES: ReadonlyArray<{ key: keyof TSummary; label: string }> = [
  { key: 'customers', label: 'Kupci' },
  { key: 'verifiedCustomers', label: 'Potvrđena e-pošta' },
  { key: 'customersWithServiceableAddress', label: 'Sa adresom u zoni' },
  { key: 'staff', label: 'Zaposleni' },
  { key: 'activeCities', label: 'Aktivni gradovi' },
  { key: 'activeDeliveryZones', label: 'Aktivne zone dostave' },
];
