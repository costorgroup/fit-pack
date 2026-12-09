# ADR 016 — Dashboard shell, auth layout and focused onboarding

- Status: Accepted (UI refresh after Phase 8 routing)
- Date: 2026-11-26

## Context

The admin console had one long grouped sidebar, and the customer app had only a top bar. Sign-in
screens were a card on a plain page, and onboarding was a nine-step form inside the app layout.
The product owner asked for:

- auth screens where only the form changes;
- one dashboard layout for admin and customers: category icons on the left, the logo on top,
  theme and account at the bottom, and a sub-navigation panel next to them;
- a theme modal with previews and a blurred, animated backdrop, modelled on `@costor/ui`;
- an onboarding with its own layout: a stepper on top, an X with a confirmation, back and next
  pinned at the bottom, few questions per screen, and pictures for choices (reference:
  nutribox.rs order form).

## Decision

### Shared pieces (`@fitpack/ui-web`)

- **`Modal`** (portal, `dialog`/`alertdialog`):
  - backdrop blur 10px with a fade, and a panel that rises and scales from 0.96, 240 ms
    ease-out (the `@costor/ui` motion);
  - stays mounted while it animates out;
  - Escape and a click outside close it, the page does not scroll behind it, and focus is
    moved in, trapped and restored.
- **`ThemeModal` + `ThemePreview`**: light, dark and system as real radios. Each shows a mini
  window of the dashboard in that scheme; system is split diagonally. The choice applies at
  once.
- **`DashboardShell`**:
  - **rail** of 48px circles with icons (circles match the pill buttons). The active category
    is filled with the brand color, including on child routes (the most specific matching
    item wins);
  - the logo mark on top; theme and the account menu at the bottom;
  - the **sub-navigation** panel lists the active category's pages;
  - **phones**: a top bar plus either a slide-in drawer (rail + pages; admin) or the existing
    bottom tab bar (customer, same five sections as the mobile app).
  - Links are injected (`linkComponent`), so apps keep typed routes.
- **`AuthLayout`**: a split screen. A dark brand panel (headline, illustration, two
  highlights) never changes; the form side animates in on each auth route. Phones show only
  the form, with logo and theme on top.

### Apps

- **Admin**: categories are the former nav groups with icons. The sub-navigation always shows,
  even for one page, so the layout is stable. Permissions still filter pages (convenience only;
  the API authorizes).
- **Customer**: the five §5.2 sections. Only Profil has sub-pages (account, diet and allergens,
  plans, billing, support), so the panel appears only there (`subnavMinItems = 2`).
- **Onboarding** moved to a `(focus)` route group: signed in, without the dashboard shell.
  - Six sections in the stepper (O vama, Adresa, Ishrana, Obroci, Dostava, Paket) over the nine
    saved server steps. A segmented progress bar fills screen by screen.
  - Each server step is split into short screens (`useScreens`): name → phone; saved address
    or map pin → street → courier details; program → foods to leave out; allergy question →
    allergen tiles → policy; package → portion → days; mode; one screen per delivery period;
    duration (promo code on request); review.
  - Screens are saved per server step, as before (resume on any device). The exit X asks for
    confirmation and says that the current screen is not saved.
  - **Illustrations**: about 70 flat SVGs (foods, the 14 EU allergens, meals, delivery, time of
    day), all decorative; the visible label carries the meaning.
  - **Ingredient tiles** come from food groups managed in admin (superseded by ADR 017; the
    first version used a curated list in the app).
  - Badges state only facts: "Najpovoljnije po danu" goes on the lowest price per meal day,
    computed from the price list.

## Consequences

- One navigation model for staff and customers; new admin modules are one entry in
  `ADMIN_NAV` with an icon.
- Onboarding is longer in screens but shorter per screen. The e2e journey covers it end to end
  (`journeys.spec.ts`), including the exit confirmation and an ingredient tile.
- **Not done**:
  - the Expo app keeps its own native onboarding and tabs;
  - illustrations are generic art, not brand illustrations;
  - (ingredient tiles: see ADR 017).
