# ADR 020 — Copying between household people and taking over a profile

- Status: Accepted
- Date: 2026-11-27

## Context

ADR 019 left two gaps:

- **Typing everything twice.** People in one household usually share an address and often
  avoid the same foods, but every person was set up from scratch.
- **No way out.** A member had no login of their own, so a partner or grown-up child could not
  start managing their own plan without starting over and losing their history.

Allergens are the safety-critical part. Each person must answer the allergen question for
themselves (ADR 009), and copying must never change an answer someone has already given.

## Decision

### Copying (`POST /v1/me/household/copy`, or `copy` when adding a person)

- The owner chooses a source person, a target person and parts. Both people must be in the same
  household, and they must be different people. Each copy is audited as `household.copy`, with
  the owner as actor.
- **ADDRESS**: the source's default address, with coverage, pin and delivery notes, is copied as a
  new address for the target. It becomes the default if the target has none. An identical
  address (same city, street, number, entrance and flat) is not duplicated. The target still
  picks it in their own address step.
- **FOOD_PREFERENCES**: excluded ingredients and food groups are merged into the target's own.
  These are preferences, never safety rules.
- **ALLERGENS**, as a suggestion only:
  - allergen rows are merged in. More rows can only hide more meals, never fewer;
  - the allergen _answer_ (`allergenDeclaration`) is **not** copied, so the target still confirms
    their allergens in their own step before a quote is possible;
  - copying is **refused** once the target has answered.
- Adding a person can copy from the owner at once. The address is preselected when the owner has
  one.

### Taking over a profile (invite → claim)

- **Invite**: `POST /v1/me/household/members/:id/invite { email }`.
  - Issues a `VerificationToken` with purpose `HOUSEHOLD_INVITE` and the invited address stored on
    the token (new column `email`). It is valid for 7 days, and a new invite replaces the old one.
  - The invite can't go to the owner's own address, and only one can be sent per minute.
  - The e-mail goes straight to the invited address. It is not tied to the member, so the
    owner-redirect from ADR 019 does not apply.
  - The person card shows the open invite. `DELETE …/invite` cancels it, and removing the person
    cancels it too.
- **Claim**: public routes `GET`/`POST /v1/auth/household-claim`, under the auth rate limit.
  - The page shows who sent the invite and asks for a password and acceptance of the terms.
  - Claiming keeps the **same user id**:
    - the address becomes the login, verified by the link;
    - `managedById` and the label are cleared;
    - terms acceptance is recorded.
  - Plan, calendar, deliveries, body data and order history therefore stay with the person,
    and from then on their e-mail reaches their own mailbox.
  - The owner gets a "… sada ima svoj nalog" e-mail. The person disappears from the owner's
    household, and acting for them with `x-fp-person` now returns 404.
  - If the address already has an account, the claim is refused and the link stays usable. The
    invite is accepted without this check, so the owner never learns whether an address is
    registered. Merging into an existing account is not supported.
  - If someone else is signed in on the same browser (usually the owner), the claim page says so
    and signs them out after the claim.
- **Payments**: earlier group payments stay with the owner, who paid them. Each order already
  belongs to its person, so refunds keep working.

## Consequences

- Setting up a partner takes one click for the address, and their own allergen answer is still
  required.
- A member can leave the household and keep everything.
- The UI is on web and mobile. The claim page is on the web only, because the e-mail link opens
  there.
- **To confirm with the lawyer:** data about a member entered by someone else, the takeover text,
  and the "adults only" note on the invite.
- **Not done:**
  - merging into an existing account;
  - a member leaving with their own action (the owner removes them);
  - copying the plan itself.
