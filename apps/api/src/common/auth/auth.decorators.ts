import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { type TAuthPrincipal } from './principal.js';

export const IS_PUBLIC_KEY = 'auth:isPublic';
export const REQUIRED_PERMISSIONS_KEY = 'auth:requiredPermissions';
export const REQUIRE_VERIFIED_EMAIL_KEY = 'auth:requireVerifiedEmail';
export const STAFF_ONLY_KEY = 'auth:staffOnly';
export const ALLOW_WITHOUT_MFA_KEY = 'auth:allowWithoutMfa';
export const HOUSEHOLD_SCOPED_KEY = 'auth:householdScoped';
export const ALLOW_WITHOUT_LEGAL_KEY = 'auth:allowWithoutLegal';
/** Header naming the household member the signed-in customer acts for (ADR 019). */
export const PERSON_HEADER = 'x-fp-person';

/** Marks a route as reachable without authentication. Everything else is protected. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Fine-grained permission codes (all required), e.g. `staff.manage`. Implies staff session. */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/** Requires a STAFF-audience session (admin console) without a specific permission. */
export const StaffOnly = () => SetMetadata(STAFF_ONLY_KEY, true);

/** Staff routes reachable before two-factor enrollment (enrollment itself, profile). */
export const AllowWithoutMfa = () => SetMetadata(ALLOW_WITHOUT_MFA_KEY, true);

/**
 * Customer routes that stay reachable while updated terms / privacy policy are not yet
 * confirmed (ADR 037): the review itself, account and security, support, billing history,
 * cancellation requests and privacy rights. Every other customer route answers
 * `LEGAL_ACCEPTANCE_REQUIRED` until the person confirms.
 */
export const AllowWithoutLegalAcceptance = () => SetMetadata(ALLOW_WITHOUT_LEGAL_KEY, true);

/**
 * Customer routes that may act for a household member: with the `x-fp-person` header the
 * principal becomes that member (only one the caller manages). Other routes ignore the header.
 */
export const HouseholdScoped = () => SetMetadata(HOUSEHOLD_SCOPED_KEY, true);

/** Inside a household-scoped controller: this route always uses the signed-in account. */
export const OwnAccountOnly = () => SetMetadata(HOUSEHOLD_SCOPED_KEY, false);

/** Paid/regular service actions require a verified email (spec §6.1). */
export const RequireVerifiedEmail = () => SetMetadata(REQUIRE_VERIFIED_EMAIL_KEY, true);

/** Injects the authenticated principal (only on non-public routes). */
export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TAuthPrincipal => {
    const principal = ctx.switchToHttp().getRequest<Request>().principal;
    if (!principal) throw new Error('CurrentPrincipal used on a route without authentication.');
    return principal;
  },
);

/** Stricter per-IP limit for credential and token endpoints (configurable for tests). */
export const AuthRateLimit = () =>
  Throttle({
    default: {
      ttl: 60_000,
      limit: (ctx: ExecutionContext) =>
        (ctx.switchToHttp().getRequest<Request>().app.get('fp.authRateLimit') as number) ?? 10,
    },
  });
