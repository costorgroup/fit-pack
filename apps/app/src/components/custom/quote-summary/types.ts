import type { TQuote } from '@fitpack/api-client';

export type TQuoteSummaryProps = {
  quote: TQuote;
  /** Show at most this many deliveries before "+N more". */
  maxDeliveries?: number;
};
