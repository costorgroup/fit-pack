# ADR 019 — Household profiles and paying for everyone

- Status: Accepted
- Date: 2026-11-26

## Context

Customers living together (a couple, a family) want to order for each other. Each person has
their own:

- body data and goals (ADR 018);
- allergens and foods to avoid (a safety matter: whose box is whose must be clear);
- address, which may differ;
- plan.

They want to pay for one person or for everyone at once. Everything per customer — onboarding,
safety profile, quote, order, subscription, calendar, shipments, labels — is keyed by the user.

## Decision

### People: managed customers

- A **household member is a `User` with `managedById`** pointing at the owner, plus an optional
  label ("Partnerka").
- It has no login:
  - no password;
  - its e-mail is a non-deliverable placeholder `clan-<id>@domacinstvo.invalid`;
  - password reset and sign-in need a password, so they never apply.
- It gets the CUSTOMER role and its own `CustomerProfile` (name).
- Every existing per-customer rule therefore applies to it unchanged: eligibility and allergens,
  capacity, cutoffs, entitlements, delivery. Box labels carry the member's name. Two plans at the
  same address share a delivery stop (ADR 012).
- **Limits:**
  - up to 6 members per owner;
  - a member cannot own a household;
  - removing a member archives it (status DISABLED; body, allergen and preference data deleted;
    orders kept). Removal is refused while it has an active plan or an unpaid order.

### Acting for a person

- **The header `x-fp-person: <memberId>`** is honoured only on routes marked
  `@HouseholdScoped()`: onboarding, food profile and food groups, nutrition, addresses, plan
  options and quotes, menu, calendar, deliveries, checkout and orders.
- **The guard checks** that the member is managed by the signed-in customer (otherwise 404) and
  sets the principal to the member, with `actingUserId` set to the owner.
- **Ignored on everything else:** sign-in, `/v1/me`, account, privacy and the household
  endpoints.
- `@OwnAccountOnly()` keeps single routes on the owner, e.g. group checkout.
- The header is allowed in CORS.
- **Audit:** entries made while acting record the owner as the actor (`actorUserId`); the entity
  is the member.
- **E-mail:** `EmailOutboxService.enqueue` sends a member's e-mail to the owner. This covers
  plan activation, reminders, "on the way" and payment failures.
- **Privacy:**
  - the owner's data export includes `household` (each member's full export);
  - deleting the owner's account is blocked by members' open items, then anonymises the
    members too.

### Paying for everyone

- **`POST /v1/checkouts/household`** (Idempotency-Key) takes `{ personId, quoteId }` items.
  - It validates every quote first, then creates one order per person through the same code as
    a normal checkout.
  - **Cash on delivery:** every order is confirmed; no payment group is created.
  - **Card or IPS:** a **`PaymentGroup`** (number `FPG-…`, total amount) links each order's own
    `PaymentIntent` (`groupId`). The provider sees one hosted payment for the total.
- **Webhook:** a provider reference that matches a group checks the amount, currency and group
  number, then confirms every order exactly like a single payment:
  - intent PAID;
  - its own ledger CAPTURE;
  - its own advance fiscal receipt;
  - activation.
    A failure fails every order, and each can be retried on its own.
- **Refunds** stay per order. A grouped order refunds to the card against the group's provider
  payment.
- **App:**
  - **Domaćinstvo** (Profil): people, status, "Podesi plan", "Ciljevi", pay for one person, and
    "Plati za sve";
  - a **"Prikaz za"** switcher above every page;
  - onboarding shows "Plan za: Ana";
  - `/checkout/household` for the combined payment;
  - the development payment page handles groups.
  - The chosen person is stored per device. It is reset whenever the session changes.
- **Admin:** customers list a member with the owner's e-mail and a "Domaćinstvo" badge.

## Consequences

- One account can run plans for several people with separate safety data and one payment.
- **To confirm with the accountant:** one card payment covering several orders, with a separate
  advance receipt per order (launch readiness).
- **Not done:**
  - members claiming their own login, and copying an address from another person: both done
    in ADR 020;
  - copying a plan.
- **Mobile (2026-11-27):** the Expo app has the same household support. A "Prikaz za" sheet
  sits in the tab header; the chosen person is kept in AsyncStorage, sent as `x-fp-person`
  and reset on sign-in and sign-out. The app also has a Domaćinstvo screen, "Plati za sve"
  (`/checkout/household`), and development payment and status screens that handle `?group=`.
