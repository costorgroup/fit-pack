# ADR 034 — The customer's city: chosen first, changed by staff or on request

- Status: Accepted (step 2 of: notifications → city → announcements → automatic renewal)
- Date: 2026-12-17

## Context

FitPack serves several cities, each with its own kitchens, zones, price books and menus
(ADR 014). Until now a customer's city was only implied by their address. The onboarding map
also opened on the first city in the list.

The owners asked for:

- the city to be chosen first, with the address added inside it;
- staff to be able to change it;
- customers to be able to ask for a change.

## Decision

### Data (migration `20261217090000_customer_city`)

- **`CustomerProfile.cityId`:** existing customers get the city of their default (else latest)
  address.
- **`CityChangeRequest`:** from and to city, timing, status, who decided and why, `applyOn`, and
  cancelled days.
  - Timing is `ASAP` or `AFTER_PLAN`.
  - Status is `PENDING` → `SCHEDULED` / `APPLIED` / `REJECTED` / `CANCELLED`.
  - A partial unique index allows one open request (pending or scheduled) per customer.

### Rules

1. **Onboarding starts the address part with "U kom gradu želite dostavu?"** (active cities).
   - The map opens on that city, and saved addresses of other cities are not offered.
   - A pin outside the city, even in another zone, is refused.
   - The question is skipped once the city can no longer be chosen freely.
2. **Free choice only before the first order:** `PUT /v1/me/city`, while there is no order
   awaiting payment or confirmed and no open request. After that the customer sends a request.
3. **Every address is in the customer's city:**
   - address create and update return `ADDRESS_OTHER_CITY` (422) for another city;
   - the onboarding address step and quotes check it too;
   - an older account without a city takes the city of its first address.
4. **Requests:**
   - the customer chooses the new city, "posle kraja paketa" or "što pre", and adds an optional
     note (`POST /v1/me/city-change-requests`);
   - they can withdraw it while it waits;
   - staff approve it (and may change the timing) or reject it with a reason. The customer gets
     a notice either way.
5. **Staff change the city directly:** `PUT /v1/admin/customers/{id}/city`, with a reason. This
   replaces any open request and is audited; it also works for a household member.
6. **Carrying out a move:**
   - **Nothing ahead:** the city changes now. Old-city addresses stop being the default and stay
     saved, but cannot be used. The customer gets "Vaš grad dostave je sada …" and is sent to
     the onboarding.
   - **`AFTER_PLAN`:** the move is scheduled for the day after the last day with meals.
   - **`ASAP`:** the plan's days still open for changes are cancelled. Each cancelled day gets a
     `RELEASE` and an `ADJUST` −1, so it is set aside for a refund or credit through the usual
     Plaćanja flow and never rescheduled. Window reservations are re-synced. Locked days are
     still delivered to the old address, and the move happens the day after the last of them.
   - **Job:** every 15 minutes, due moves are applied. A day moved by a skip pushes the move back.
7. **Renewal:** it is refused while a move is pending or scheduled: "novi paket izaberite posle
   promene grada".
8. **Household members** start in the owner's city; staff can move a member on their own.

### Screens

- **Web and phone onboarding:** the city question, a city-aware map and saved-address list, and
  a "this location is not in {city}" message.
- **Web Profil › Lični podaci, and the phone's settings › Lični podaci:** a "Grad dostave" card
  with the city, the open request (waiting, or scheduled with its date), "Zatraži promenu
  grada" and "Povuci zahtev".
- **Admin › Kupci:** a "Grad" column with "Promeni". The dialog shows what each timing means for
  this customer: the last day, and the open and locked days.
- **Admin › Zahtevi za izmenu:** a "Promena grada" section with waiting and scheduled moves,
  approve (timing choice) and reject (reason, which the customer sees).
- **Permissions:** `customers.read` to see; `customers.write` to decide or change.

## Consequences

- Kitchens, zones, prices and menus already follow the address, so a customer only ever sees
  what their city offers.
- **Money is not moved automatically.** An ASAP move records the cancelled days; staff refund or
  credit them in Plaćanja, as for any other cancellation.
- **Announcements by city** (next step) can target `CustomerProfile.cityId`.
- **Not yet implemented:** the website's city choice (`?grad=`) is read only when it reaches the
  onboarding URL, and the website does not pass it through registration yet.
- Tests:
  - integration (`city.int.test.ts`):
    - free choice, then the other-city address refused;
    - after a purchase only a request;
    - ASAP: open days cancelled, nothing rescheduled, balance 0, city changed, notice;
    - permissions;
    - staff AFTER_PLAN move applied by the job on the right day;
    - reject with the reason in the notice; one open request only; withdraw;
  - e2e: the onboarding journey now answers the city question;
  - the admin dialog was checked against a real plan.
