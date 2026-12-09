# ADR 014 — Multi-city and multi-kitchen

- Status: Accepted (Phase 8, multi-city & multi-kitchen only)
- Date: 2026-11-26

## Context

Spec acceptance criterion §20.4 #9 says operators must be able to add a second city and kitchen
through admin settings, with no code change. Demand must then split across kitchens, and each
kitchen must plan its own production. The data model already scopes zones, delivery settings,
menus, price books, cutoffs, stock, vehicles and drivers by city or kitchen (ADR 005, 008, 011,
012). What was missing:

- admin tools for cities, service areas, zones and kitchens;
- a way to choose a kitchen when one area has several;
- a check that a city is complete before customers can see it.

## Decision

### Configuration, not code

- `/v1/admin/geography` (`settings.geography`) manages:
  - cities;
  - service areas;
  - delivery zones (GeoJSON Polygon/MultiPolygon, validated, with a stored bounding box);
  - kitchens (address, coordinates, active flag, `dailyCapacityPortions`);
  - the areas each kitchen serves, with a priority.
- A kitchen serves only the areas of its own city.
- Every change is audited.
- **Kitchen safety status** is a separate permission (`allergens.review`) and is audited with
  its reason. A new kitchen starts `NOT_APPROVED`.
- **Service area activation** requires an active zone and an active linked kitchen.
- **City launch checklist** (`GET /admin/cities/:id/launch-checklist`). A city can be shown to
  customers only when every item passes:
  - active area with zones;
  - an active kitchen for each area;
  - kitchens APPROVED;
  - a complete allergen matrix (a decision for every allergen);
  - validated holding times;
  - a published menu covering the next 7 days;
  - a meal-selection cutoff policy;
  - storage locations;
  - an enabled delivery mode with periods and windows;
  - an effective price book;
  - a refrigerated vehicle and an active driver.
    Each item links to the admin screen that fixes it.
- Everything else already has a per-city or per-kitchen admin screen:
  - menus, recipe validations, the allergen matrix;
  - cutoffs, cost assumptions;
  - storage, vehicles, drivers;
  - delivery modes, periods and windows;
  - price books.
- A price book may now be cloned from **another city's** book to seed the prices. Zone
  surcharges are copied only within the same city, because they belong to that city's zones.

### Choosing a kitchen (demand split)

- `Kitchen.dailyCapacityPortions` (nullable means no limit, CHECK > 0) is a **planning
  capacity**: meals per consumption date. The load is the sum of `meal_selection.quantity` over
  days that are SCHEDULED, LOCKED, IN_PRODUCTION or PACKED.
- When a quote is built, the plan's consumption dates and meals per day are known. The quote
  takes the **first kitchen in priority order that has room on every date**. A kitchen with no
  limit always fits.
- If no kitchen fits, the quote is refused with `KITCHEN_UNAVAILABLE` and a customer-facing
  message. The system never overbooks.
- Checkout re-validates the quote. If the choice has changed (`KITCHEN_CHANGED`), the customer
  gets a new quote.
- The plan, its consumption days and therefore its production, stock, packing and dispatch all
  belong to that kitchen. Existing plans never move.
- The customer's menu and plan options use the kitchen of their active plan. Without one, they
  use the kitchen a new quote would choose (next 14 days, from today + 2, in Europe/Belgrade).
- Delivery-window capacity (ADR 010) stays the hard limit per window.
- **Known limit:** kitchen capacity is checked without a lock, so two checkouts at exactly the
  same moment can both take the last place. That is acceptable for a planning limit.

### Visibility

- Admin **Kuhinja → Opterećenje kuhinja** shows planned meals per kitchen and day against
  capacity. Days at 90% or more are labelled "Skoro puno", and days at 100% "Popunjeno".
- On the website, pricing and the weekly menu get a city switcher (`?grad=<slug>`), shown when
  more than one city is live. The public menu of a city shows its first-priority kitchen.

## Consequences

- A second city goes live entirely through admin. This is proven by `multicity.int.test.ts`:
  - a city, area, zone and two kitchens are configured only through admin APIs;
  - checkout works;
  - production previews are isolated per kitchen;
  - when kitchen A is full, a plan spills over to kitchen B;
  - when every kitchen is full, the quote is refused;
  - the checklist blocks activation until the city is complete.
- Not done (outside the chosen Phase 8 scope):
  - moving existing plans between kitchens;
  - cross-city drivers;
  - dynamic routing and ETA;
  - a capacity lock;
  - per-meal-slot capacity.
