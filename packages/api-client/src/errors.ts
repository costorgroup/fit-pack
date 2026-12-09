import { API_ERROR_CODES, type TApiErrorBody, type TApiErrorCode } from '@fitpack/contracts';

const isErrorCode = (value: unknown): value is TApiErrorCode =>
  typeof value === 'string' && (API_ERROR_CODES as readonly string[]).includes(value);

/** Thrown for non-2xx responses; carries the API's stable error code and Serbian message. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: TApiErrorCode;
  readonly fieldErrors: Record<string, string[]>;
  readonly requestId: string | undefined;

  constructor(status: number, body: unknown) {
    const parsed = ApiError.parseBody(body);
    super(parsed?.message ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = parsed?.code ?? (status >= 500 ? 'INTERNAL_ERROR' : 'CONFLICT');
    this.fieldErrors = parsed?.fieldErrors ?? {};
    this.requestId = parsed?.requestId;
  }

  static parseBody(body: unknown): TApiErrorBody | null {
    if (typeof body !== 'object' || body === null) return null;
    const candidate = body as Partial<TApiErrorBody>;
    if (!isErrorCode(candidate.code) || typeof candidate.message !== 'string') return null;
    return candidate as TApiErrorBody;
  }
}
