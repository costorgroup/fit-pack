# ADR 043 — The website's plan choice prefills sign-up

- Status: Accepted
- Date: 2026-12-24
- Builds on: ADR 038 (packages), ADR 042 (price page)

## Decision

- **Women or men:** the price page has a switch that shows the four levels of that sex.
- **Carried in the link:** a package row opens sign-up with the diet, sex, calories, full or partial
  package and number of meal days (`planIntentQuery` in `@fitpack/contracts`). Unknown values are
  dropped.
- **Kept in the browser:** the app stores the choice as `fp-plan-choice` (local storage, seven days),
  because the e-mail confirmation and login come before the questions. It is removed once the
  package step is saved. Opening the confirmation on another device loses it.
- **Only prefills:** every question is still shown and can be changed, an answer saved on the server
  wins over the link, and prices always come from the server's quote.
- **Two sexes in the form:** "Ne želim da kažem" is gone, because the packages differ by sex. The body
  questions as a whole stay optional. The API still accepts `UNSPECIFIED` for older profiles.
