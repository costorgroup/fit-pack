import { Decimal as DecimalJs } from 'decimal.js';

/**
 * Decimal constructor for all catalog math (ADR 007): 40 significant digits, half-up.
 * Prisma returns its own Decimal instances; always wrap them with `dec()`.
 */
export const Dec = DecimalJs.clone({ precision: 40, rounding: DecimalJs.ROUND_HALF_UP });
export type TDec = InstanceType<typeof Dec>;

export const dec = (value: { toString(): string } | string | number): TDec =>
  new Dec(typeof value === 'number' ? value : value.toString());

export const ZERO = dec(0);
export const ONE = dec(1);
export const HUNDRED = dec(100);

/** RSD to para (2 dp), half-up — the only rounding applied to money totals. */
export const roundMoney = (value: TDec): TDec => value.toDecimalPlaces(2, Dec.ROUND_HALF_UP);

export const sum = (values: readonly TDec[]): TDec => values.reduce((a, b) => a.plus(b), ZERO);
