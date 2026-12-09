export type TAudience = 'CUSTOMER' | 'STAFF';

/** The authenticated caller, attached to the request by `AuthGuard`. */
export type TAuthPrincipal = {
  userId: string;
  sessionId: string;
  audience: TAudience;
  emailVerified: boolean;
  roles: readonly string[];
  /** Granted only for STAFF sessions (ADR 003). */
  permissions: ReadonlySet<string>;
  /** Staff account has confirmed TOTP two-factor sign-in. */
  mfaEnabled: boolean;
  /**
   * Set when a customer acts for a household member: `userId` is the member and this is the
   * signed-in owner (ADR 019).
   */
  actingUserId?: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      principal?: TAuthPrincipal;
    }
  }
}
