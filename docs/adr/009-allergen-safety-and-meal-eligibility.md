# ADR 009 — Allergen safety, cross-contact matrix and meal eligibility

- Status: Accepted (Phase 3)
- Date: 2026-11-25

## Context

Spec §7.2 and §9.1 require allergens to be hard safety constraints checked at menu display,
checkout, planning, production and dispatch, a cross-contact capability matrix per kitchen,
and a refusal to promise allergen absence that the kitchen cannot establish (ADR list item 7).

## Decision

### Customer answer

- The wizard asks explicitly: no allergies, allergies (with a list), or "not sure — talk to
  the team" (`CustomerProfile.allergenDeclaration`). Nothing is defaulted. Any declared
  allergen requires confirming the current allergen/cross-contact policy version.
- Allergens (`CustomerAllergen`) and excluded ingredients (`CustomerExcludedIngredient`) stay
  separate relations. Exclusions are preferences and never relax a safety rule.

### Kitchen level (`KitchenAllergenCapability`)

| Kitchen record for a declared allergen | Result for that customer in that kitchen |
| -------------------------------------- | ---------------------------------------- |
| `ABSENT_FROM_SITE` or `CONTROLLED`     | profile can be served                    |
| `NOT_CONTROLLED`                       | `NOT_ELIGIBLE` — no meal is offered      |
| no record                              | `REQUIRES_MANUAL_REVIEW`                 |

Missing answer, a follow-up request or an unconfirmed policy also mean manual review. Changes
need `allergens.review`, require evidence and are audited.

### Meal level (pure function `assessOption`)

In order of severity: `NOT_ELIGIBLE` (the approved allergen snapshot has the allergen as
`CONTAINS`, `MAY_CONTAIN` or `CROSS_CONTACT_RISK`, the snapshot is missing, or the profile is
not serviceable) > `REQUIRES_MANUAL_REVIEW` > `MODE_INCOMPATIBLE` (no validated holding time
in this kitchen, or shorter than the delivery mode's minimum) > `NOT_IN_PROGRAM` >
`EXCLUDED_PREFERENCE` (an excluded ingredient anywhere, including sub-recipes and optional
garnishes) > `ELIGIBLE`.

- Allergen propagation through sub-recipes comes from the approval snapshot (ADR 007).
- Holding time is validated per kitchen and recipe version (`RecipeKitchenCapability`), so
  "two-day delivery" is a property of a validated process, never a blanket default.
- Clients receive the status and Serbian reasons from the server and offer only `ELIGIBLE`
  meals. Nothing is auto-substituted; a slot without a safe option is shown as such.

### Stages implemented now

- Menu display: `GET /v1/me/menu` (the public menu carries no personal data).
- Checkout stage: quote blockers and the review step refuse unsafe profiles; the quote warns
  about days or slots without a safe option.
- Planning, production and dispatch stages, and quarantining existing selections when a
  customer adds an allergen after lock (spec Workflow E), arrive with Phases 4–6 using the
  same functions.

## Consequences

- A kitchen must review all 14 allergens before customers with allergies can order; the demo
  seed leaves celery and mustard unreviewed and marks nuts as not controlled to show both paths.
- Matrix and holding values in seed data are fictional and are not HACCP validations.
