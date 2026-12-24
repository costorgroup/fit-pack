# ADR 026 — Weekdays or every day; daily or every-two-days delivery

- Status: Accepted (rework phase 4 of 4, after ADR 023–025)
- Date: 2026-11-29
- Changed by: ADR 038 (the days-per-week choice moved to the plan length step, and prices are per calorie level)
- Changes: ADR 008 (days per week 5/6/7, three delivery modes)

## Context

The kitchen cooks every day, weekends included (ADR 025). The product owner wants customers to
choose between meals on **weekdays only** or **every day**. Delivery happens **once a day** or
**once every two days**. Delivery per meal (`MULTIPLE_DAILY`) is not feasible and must no
longer be offered.

Published price books, quotes, orders and subscriptions already contain 6-day plans and
per-meal delivery. They are history and must stay readable and unchanged.

## Decision

- **What is offered:**
  - `daysPerWeek` is 5 (Mon–Fri) or 7 (every day);
  - delivery is `DAILY` or `EVERY_TWO_DAYS`.

  `OFFERED_DAYS_PER_WEEK` / `OFFERED_DELIVERY_MODES` in `@fitpack/contracts` and the API's
  `menu.dto.ts`, together with `MODE_ORDER` / `isOfferedCombo` in `pricing/labels.ts`, define
  this.

- **API inputs** accept only offered values; anything else gets 422:
  - onboarding meals and delivery-mode steps;
  - quote creation;
  - price book entries;
  - delivery periods;
  - cutoff policies.

  Delivery-mode settings take the mode in the path, and an unknown mode gets 400.

- **What customers see:**
  - plan options and the website's public prices list only offered combinations, even when a
    published price book still holds the old ones;
  - onboarding answers saved earlier with 6 days or per-meal delivery count as unanswered, so
    the customer chooses again.
- **Cloning a price book** leaves the old combinations out.
- **Database** (migration `20261211090000`):
  - per-meal delivery is switched off in every service area and its windows are deactivated;
  - a CHECK keeps it from being switched on again;
  - new `package_price`, `quote` and `subscription` rows must be 5/7 days and not per-meal
    (CHECK … `NOT VALID`, so existing history is untouched).
- **The enum value `MULTIPLE_DAILY` stays** so history keeps its meaning ("Dostava po obroku
  (ukinuto)"). For any old subscription, production demand and margin evaluation of old books
  still understand it. New quotes always use one delivery period: everything for the day, or
  for two days, in one box.
- **Customer wording:**
  - question: "Samo radnim danima ili i vikendom?";
  - choices: "Radnim danima (pon–pet)" and "Svaki dan, i vikendom";
  - the kitchen cooks every day either way.
- **Admin:** delivery settings, the price book editor and cutoff policies offer only the two
  modes and 5 or 7 days. Old periods of per-meal delivery are hidden from the settings
  screen.
- **Demo seed:** creates only the offered modes and 5/7-day prices.

## Consequences

- No new plan can be sold with 6 days or per-meal delivery. Old plans keep working until they
  end.
- Every-two-days delivery with 7 days pairs every day with the next. With 5 days, Friday and
  Monday never share a box (unchanged rule).
- The integration test database had collected more reservations than a demo window's 500
  stops. Its windows were raised to 5000; tests that book windows should eventually clean up
  after themselves.
