# ADR 030 — Renewal reminder and one-click renewal

- Status: Accepted
- Date: 2026-11-29
- Builds on: ADR 029 (plans of 7 or 21 days, trial day), ADR 013 (notification preferences),
  ADR 021 (phone notifications)

## Context

Plans last 7 or 21 days (ADR 029). Automatic renewal from a stored card waits for the bank's
answers (card-on-file billing). Until then the next period is a new order. The product owner
asked for:

- a reminder before a plan ends, and again before the last moment to continue without a pause;
- a renewal in one click at the price valid at that time;
- a clear notice when the price changed.

## Decision

### When a plan ends and until when to renew

- **Last day:** the last day with meals (scheduled, locked, in production or packed).
- **Next start:** the first day of the next period is the first day after the last day that
  matches the plan's 5 or 7 days a week.
- **No-pause deadline:** "order by" = the next start's midnight minus the delivery mode's order
  lead hours. These are the same rules that give a new quote its first date.

### Renewal (`GET` / `POST /v1/me/subscriptions/{id}/renewal`, household-scoped)

- **GET returns:**
  - the last day, the next start and the deadline;
  - the plans on offer (7 and 21 days, never the trial) at today's price list, for the same
    package, portion, delivery mode and days a week;
  - for the plan the customer has now: what they paid last time, so a changed price shows;
  - whether the plan is already renewed.
- **POST** creates a quote for the same plan with the chosen length:
  - same address, windows and diet program; no promo code;
  - starts on the next start (`CreateQuoteDto.startOn`), or the first possible day if the
    deadline has passed, never overlapping the current plan;
  - stores `Quote.renewalOfSubscriptionId`. Payment is the usual checkout.
- **Renewed** means one of:
  - an order (awaiting payment or confirmed) of a quote that renews this plan;
  - another active plan of the customer with days after this one.

  A renewed plan gets no reminders, no banner, and a second renewal is refused (409).

- **Refused when:**
  - the plan's address no longer exists or is not served;
  - the combination is no longer sold, e.g. 6 days a week.

  The customer is then sent to choose a new plan.

### Reminders (`RenewalService`, every 15 minutes when jobs are enabled)

- **First:** 3 days before the last day.
- **Last call:** 12 hours before the no-pause deadline. If the first reminder never went out, the
  last call replaces it.
- **Trial:** one message on the trial day, after 12:00 ("Kako vam se dopao probni dan?"), with
  7 and 21 days.
- **Each message:**
  - goes by e-mail (`renewal_reminder`) and to phones with notifications on;
  - is sent once (`NotificationLog` keys `renewal:first|last|trial:<id>`);
  - is skipped when the plan is renewed;
  - contains the prices of the next period and, when the customer's own plan costs more or less
    than they paid, "Cena vašeg paketa je promenjena: bila je …, sada je …".
- **Preference:** `NotificationPreference.renewalReminders` (default on), shown as "Podsetnik za
  obnovu paketa" (web) and "Obnova paketa" (phone).

### Customer screens

- **Home** (web and phone): banner "Paket se uskoro završava · Obnovi" in the last 3 days, or on
  the trial day. `OverviewDto.renewal` carries it.
- **Obnova paketa:** web `/renew?subscription=…`, phone `renew`.
  - shows the deadline, 7 or 21 days with meal days and prices, and a changed price plainly;
  - "Nastavi na plaćanje" opens the usual checkout with the renewal quote.
- **Notification link:** `/renew?subscription=…` opens the renewal screen on the phone too.

### Two plans back to back

- **Home overview:** it now shows the plan running now (the earliest active plan with days
  ahead), not the newest one.
- **Skipped days:** a day skipped in the first plan moves to the first free date. It never lands
  on a day of the customer's other plan, so the kitchen does not cook twice for one date.

## Consequences

- Customers can continue without a gap in two taps. The price is always today's, and a change
  is visible before paying.
- The 15-minute job looks at plans ending within 3 days (at most 500 per run). That is enough
  for the pilot; a larger city needs paging.
- **Automatic charging** replaces the second step once the bank confirms card-on-file billing.
  Reminders then announce the charge and price instead of asking to renew.
- Tests:
  - integration (`renewal.int.test.ts`):
    - options and the deadline;
    - a renewal quote that starts the day after, a renewed plan and a refused second renewal;
    - no double day after a skip;
    - first and last-call reminders once each (e-mail and phone);
    - preference off;
  - unit: the e-mail template;
  - the screens were checked in the browser with mocked responses (the demo customer has no
    plan).
