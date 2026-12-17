# ADR 033 — Notification center and security notices

- Status: Accepted (step 1 of: notifications → city first → announcements → automatic renewal)
- Date: 2026-12-16

## Context

Notices reached customers only by e-mail and push. A notice is lost when push is off, or when the
e-mail lands in spam. The owners want:

- one place in the app where every notice can be read;
- account-security notices, above all a sign-in from an unknown device with a way to say
  "that wasn't me";
- later, announcements for everyone (ADR to follow) and card notices for automatic renewal.

## Decision

- **`Notification` table** (migration `20261216090000_notification_center`):
  - who reads it: the account owner. A household member's notices go to the owner, with the
    member's name in the title and a `personId`;
  - category: `SECURITY`, `ACCOUNT`, `ORDERS`, `DELIVERY`, `REMINDERS`, `SUPPORT` or
    `ANNOUNCEMENT`;
  - title, body, an app path (`href`), and when it was read.
- **`NotificationCenterService.send`** (push module) is the single entry point. It stores the
  notice and pushes it to the phones that allowed notifications.
  - These existing notices now go through it: meal-choice reminder, delivery failed, delivery
    on the way, renewal reminder, support reply.
  - New ones: order confirmed and payment failed.
  - E-mail stays where it was: each call site sends it, and preferences still apply.
- **API:**
  - `GET /v1/me/notifications` returns the newest first, a cursor and the unread count;
  - `GET …/unread` gives the bell its count;
  - `POST …/read` marks some or all as read.
- **Sign-in device:**
  - `UserSession.deviceLabel` (`common/http/device-label.ts`) names the device: "Chrome na
    Windows-u", "Safari na iPhone-u", "Mobilna aplikacija (Android)";
  - device lists (web profile, phone settings, admin › Moj nalog) show it.
- **Security notices** (always on; these cannot be switched off):
  - **New device:** the account signs in from a device it has not used within 180 days. The
    first sign-in after registration is quiet.
    - It sends an e-mail `new_device_sign_in` and a SECURITY notice.
    - "Nisam bio ja" links to `/not-me?token=…`. The token is signed and valid for 7 days.
      Opening the page changes nothing; its button calls `POST /v1/auth/not-me`.
    - That call revokes every session, sends a new-password link and is audited as
      `user.not_me`.
    - The alert never blocks the sign-in.
  - **Lockout:** an e-mail `account_locked` and a notice, with a link to choose a new password.
  - **Password change or reset:** a SECURITY notice, next to the existing e-mail.
- **Web:**
  - `DashboardShell` takes an optional `notifications` prop, shown as a bell with the unread
    count in the rail and the top bar;
  - the customer app polls the count every minute;
  - `/notifications` lists them, with "mark all as read" and older pages. Opening a notice
    marks it read, switches to the household member if it is about one, and opens its page.
- **Phone:**
  - a bell with the count in the tab header, and a `notifications` screen;
  - `lib/links.ts` translates notice paths to phone screens (`/renew?…`, `/support/…`,
    `/profile/security` → settings), and push navigation uses the same mapping.
- **Demo seed:** the converted demo menu ended on 2026-12-20, so from that date new plans got no
  meals. The seed now adds an open-ended successor rotation starting the day after the last
  published menu ends.

## Consequences

- Nothing a customer was told is lost, even with push off or e-mail in spam.
- **Device detection** uses browser and system, not the exact build. A new browser version on
  the same computer is not "new"; a second Chrome on another Windows PC is the same device to
  us.
- **Location:** there is no location in the notice yet. It would need an IP-geolocation
  provider.
- **Tests** now see the new-device e-mail: tests that sign in from another kind of client get
  one, which is the intended behaviour. One test was adjusted to look for its own template.
- Tests:
  - unit: device names; the "Nisam bio ja" token (expiry, tampering); the security e-mail
    templates;
  - integration (`notifications.int.test.ts`):
    - quiet first sign-in, known device, new browser → e-mail and notice;
    - read one, unread count;
    - "Nisam bio ja" signs everything out and sends the reset; a bad token is refused;
    - lockout and password change notices;
    - device names in the session list;
  - the screens were checked in the browser: bell count, center, and "Firefox na Windows-u"
    detected as new.
