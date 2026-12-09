import { ApiError } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Maps an API error onto a react-hook-form: field errors go to their fields; everything else
 * becomes a form-level message (returned) shown in an Alert.
 */
export const applyApiError = <T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null => {
  if (!(error instanceof ApiError)) return t('common.errorGeneric');
  let assigned = false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (fields.includes(field) && messages[0]) {
      setError(field as Path<T>, { type: 'server', message: messages[0] });
      assigned = true;
    }
  }
  return assigned ? null : error.message;
};

/** One readable line for an API error (first field error, else the message). */
export const apiErrorText = (error: unknown): string => {
  if (!(error instanceof ApiError)) return t('common.errorGeneric');
  const first = Object.values(error.fieldErrors)[0]?.[0];
  return first ?? error.message;
};
