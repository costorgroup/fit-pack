import { ApiError } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';

/** User-facing message for any thrown error; network failures get a connectivity hint. */
export const errorMessage = (error: unknown): string => {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError)
    return 'Nema veze sa serverom. Proverite internet (i EXPO_PUBLIC_API_URL u razvoju).';
  return t('common.errorGeneric');
};
