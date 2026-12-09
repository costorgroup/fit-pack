# ADR 021 — Phone notifications

- Status: Accepted
- Date: 2026-11-27

## Context

The meal-choice reminder, "on the way" with an arrival range, and the failed-delivery notice
went out by e-mail only (ADR 013 and 015). On a phone they matter most when they arrive at
once. The spec lists push as optional for the pilot.

There are three constraints:

- No push provider account exists yet.
- Expo Go cannot get real push tokens without an EAS project, and has no remote push on
  Android at all.
- Provider integrations must not be faked; development adapters must be clearly labelled.

## Decision

- **Same notifications, same switches.** `NotificationsService` queues a push next to each of
  the three e-mails, inside the same transaction and dedupe claim. The existing preferences
  (`cutoffReminders`, `deliveryUpdates`) apply to both channels; there is no separate push
  setting. Transactional e-mails (orders, payments) have no push.
- **Opt-in per phone and per account.**
  - `PUT /v1/me/push-devices` registers a token after the phone grants permission. Customer
    sessions only.
  - The token is unique. Whoever signs in on that phone last owns it, so the row moves to the
    new account.
  - Signing out unregisters the phone first. The app also remembers _which account_ turned
    notifications on, so a later sign-in by someone else never re-registers on its own.
  - Devices are exported with the account and deleted on erasure.
- **Household (ADR 019).** A member has no phone of its own. Their notification goes to the
  owner's phones, titled "Sara: …" with `personId` in the data. Opening it switches the app to
  Sara and opens the screen. A notification can only open screens on a fixed list.
- **Outbox and dispatcher**, the same pattern as e-mail:
  - one `PushOutbox` row per device;
  - `FOR UPDATE SKIP LOCKED` with a lease, batches of 50, retries with backoff, at most 6
    attempts;
  - a provider answer "device not registered" disables the device and stops its messages.
- **Providers**, chosen with `PUSH_PROVIDER`:
  - `development` (default; refused in production, like the other development providers). It
    sends nothing. `GET /v1/dev/push-inbox` lists the messages, and admin shows them under
    **Razvoj → Razvojna obaveštenja**.
  - `expo` posts to the Expo push API, optionally with `EXPO_ACCESS_TOKEN`. It is unit-tested
    with a fake `fetch` only and **has not been tried against Expo** from this environment.
- **Tokens.**
  - Real tokens are `ExponentPushToken[…]`; the app needs `EXPO_PUBLIC_EAS_PROJECT_ID`.
  - Without a project id, a development build registers a labelled `DevPushToken[…]`, which
    the API accepts only while the development inbox is on. The app says that such
    notifications are recorded, not delivered. This lets the whole flow be tried in Expo Go.
- **Web.** The notification settings card lists the phones that get notifications. Phones are
  turned on and off in the mobile app.

## Consequences

- Customers get reminders and delivery news on the phone, with one set of preferences.
- Going live needs:
  - an EAS project, with APNs and FCM credentials uploaded to Expo;
  - `PUSH_PROVIDER=expo` and `EXPO_ACCESS_TOKEN`;
  - a staging check on real phones (launch readiness).
- **Not done:**
  - Expo push _receipts_ (the second, asynchronous delivery check). Only send-time ticket errors
    are handled.
  - Quiet hours.
  - Marketing push.
  - A badge count.
