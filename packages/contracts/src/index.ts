/**
 * Shared enums and primitive contracts. Request/response DTO types are generated from the
 * API's OpenAPI document into `@fitpack/api-client`; only hand-maintain values here that
 * clients need independently of a specific endpoint.
 */

export const ROLE_CODES = [
  'CUSTOMER',
  'SUPER_ADMIN',
  'OPERATIONS_MANAGER',
  'KITCHEN_MANAGER',
  'CHEF',
  'PACKER',
  'PROCUREMENT_MANAGER',
  'DISPATCHER',
  'DRIVER',
  'FINANCE',
  'SUPPORT',
  'CONTENT_EDITOR',
] as const;
export type TRoleCode = (typeof ROLE_CODES)[number];

/** Every mode in history; MULTIPLE_DAILY (per-meal delivery) is no longer offered (ADR 026). */
export const DELIVERY_MODES = ['MULTIPLE_DAILY', 'DAILY', 'EVERY_TWO_DAYS'] as const;
export type TDeliveryMode = (typeof DELIVERY_MODES)[number];
/** What customers choose: one delivery a day, or one every two days. */
export const OFFERED_DELIVERY_MODES = ['DAILY', 'EVERY_TWO_DAYS'] as const;
export type TOfferedDeliveryMode = (typeof OFFERED_DELIVERY_MODES)[number];
/** Weekdays only (Mon–Fri) or every day including the weekend. */
export const OFFERED_DAYS_PER_WEEK = [5, 7] as const;
export type TOfferedDaysPerWeek = (typeof OFFERED_DAYS_PER_WEEK)[number];

export const MEAL_SLOTS = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK_1', 'SNACK_2'] as const;
export type TMealSlot = (typeof MEAL_SLOTS)[number];

export const PAYMENT_METHODS = ['CARD', 'IPS', 'COD', 'BANK_TRANSFER'] as const;
export type TPaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Stable machine-readable error codes returned in `TApiErrorBody.code`. */
export const API_ERROR_CODES = [
  'VALIDATION_FAILED',
  'AUTH_REQUIRED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'VERSION_CONFLICT',
  'CUTOFF_PASSED',
  'ALLERGEN_RESTRICTION',
  'UNSAFE_DELIVERY_HORIZON',
  'SLOT_FULL',
  'NO_APPROVED_RECIPE',
  'INVALID_CREDENTIALS',
  'EMAIL_NOT_VERIFIED',
  'TOKEN_INVALID',
  'ADDRESS_NOT_SERVICEABLE',
  'ADDRESS_OTHER_CITY',
  'UNIT_CONVERSION_UNAVAILABLE',
  'RECIPE_NOT_EDITABLE',
  'RECIPE_CYCLE',
  'APPROVAL_BLOCKED',
  'MENU_NOT_EDITABLE',
  'PUBLISH_BLOCKED',
  'PRICE_NOT_AVAILABLE',
  'DELIVERY_MODE_UNAVAILABLE',
  'WINDOW_UNAVAILABLE',
  'PROMOTION_INVALID',
  'TRIAL_ALREADY_USED',
  'QUOTE_EXPIRED',
  'KITCHEN_UNAVAILABLE',
  'PAYMENT_METHOD_UNAVAILABLE',
  'ORDER_NOT_PAYABLE',
  'WEBHOOK_INVALID',
  'IDEMPOTENCY_KEY_REQUIRED',
  'NO_ENTITLEMENT',
  'PRODUCTION_BLOCKED',
  'STOCK_SHORTAGE',
  'QC_INCOMPLETE',
  'WRONG_PACKAGE',
  'DELIVERY_BLOCKED',
  'COD_REQUIRED',
  'MFA_REQUIRED',
  'MFA_ENROLLMENT_REQUIRED',
  'REGISTRATION_CLOSED',
  'LEGAL_ACCEPTANCE_REQUIRED',
  'LEGAL_VERSION_STALE',
  'LEGAL_DOCUMENTS_UNAVAILABLE',
  'CONSENT_REVISION_STALE',
  'RATE_LIMITED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;
export type TApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Error envelope returned by every API error response. */
export type TApiErrorBody = {
  statusCode: number;
  code: TApiErrorCode;
  /** Human-readable Serbian (sr-Latn) message safe to show to end users. */
  message: string;
  fieldErrors?: Record<string, string[]>;
  requestId: string;
};
export * from './forms';
export * from './plans';
export * from './orders';
export * from './onboarding-ui';
export * from './household-ui';
export * from './settings-ui';
export * from './legal';
export * from './meal-photo';
export * from './cookie-consent';
export * from './meal-choice';
export * from './plan-intent';
