import { plusDays } from '@/lib/kitchen';

export const EMPTY_RECEIPT = {
  item: '',
  quantity: '',
  unit: 'KG',
  totalNetCost: '',
  lotCode: '',
  expiryDate: '',
  storageLocationId: '',
  reason: 'Kupovina bez narudžbenice',
};

export const EMPTY_ADJUSTMENT = { type: 'WASTE' as 'WASTE' | 'ADJUST', quantity: '', reason: '' };

/** Expiry tone: expired lots are never issued; two days ahead is a warning. */
export const expiryTone = (expiry: string | null, today: string) => {
  if (!expiry) return 'neutral' as const;
  if (expiry < today) return 'danger' as const;
  if (expiry <= plusDays(today, 2)) return 'warning' as const;
  return 'success' as const;
};
