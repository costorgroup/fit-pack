# ADR 044 — Delivery at launch, two site languages, testimonials

- Status: Accepted; the surcharge, the public texts about it and the contact fields were changed by ADR 045
- Date: 2026-12-24
- Builds on: ADR 026 (delivery modes), ADR 040 (price list)

## Decision

- **One delivery a day.** Only the daily mode is enabled in Kragujevac. The customer picks the time:
  the evening before (18–20 or 20–22) or the same morning (8–10 or 10–12). When an area offers one
  mode, the API answers that sign-up step itself and the apps leave it out; the step returns as soon
  as a second mode is enabled. Existing two-day subscriptions keep their mode.
- **Two zones around the center.** Up to 5 km delivery is included; from 5 to 10 km each delivery
  costs extra (`ZoneSurcharge` in the price book, 100 RSD since ADR 045). GeoJSON has no circles, so
  `circleZone` makes a 72-point polygon and the outer zone is a ring with a hole. The public map
  draws a zone without a surcharge green and one with it yellow, and the check under the pin says
  whether the price may be higher (ADR 045).
- **Set up by a command.** `pnpm db:delivery [city]` writes the zones, windows and mode and publishes a
  copy of the price book with the surcharge. It can be repeated. The seed keeps its rectangle and
  two modes, because the tests need both.
- **Languages.** Serbian stays at the root, English is under `/en`. `proxy.ts` rewrites `/en/x` to
  `/x` and passes the language in a request header, so there is one set of pages. Texts of the
  interface stand next to their component (`defineText`, the types require both languages). Pages,
  questions, dish names and testimonials have optional English columns, editable in admin; an empty
  one shows the Serbian text. `pnpm db:english` fills the first translations and never overwrites.
  The switch is a plain link, because the language of the whole document changes.
- **Only in Serbian:** legal documents (a notice says so on the English site), the customer app, the
  mobile app, admin and the descriptions of cookies.
- **Testimonials** are entered in admin (Sadržaj sajta → Utisci kupaca). One can be published only with
  the customer's consent marked, which the database enforces too. Without any, the home page has no
  such section. The seed adds texts marked "Primer"; they are not statements of customers.
- **Phone** (admin, Sadržaj sajta → Kontakt i mreže): the support phone of the brand settings appears in the top bar, the phone menu and the
  footer; while it is empty nothing is shown.

## Consequences

- Pages read the language from the request, so they are rendered per request; their data stays
  cached for five minutes.
- `Permissions-Policy` of the website now allows geolocation for the site itself. It blocked
  "Koristi moju lokaciju" before.
- A meal delivered between 10 and 12 comes after the usual time of breakfast.
