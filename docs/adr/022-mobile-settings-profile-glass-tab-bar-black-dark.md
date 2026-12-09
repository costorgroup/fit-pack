# ADR 022 — Settings-style Profil, floating glass tab bar, black dark theme

- Status: Accepted
- Date: 2026-11-27

## Context

The owner prefers the mobile patterns of another app of theirs (shime):

- a profile where every option sits in grouped categories, like a phone's settings or Instagram;
- a floating, blurred bottom navigation;
- a dark theme in neutral black, not the olive dark from ADR 006.

## Decision

- **Profil** (`(tabs)/profile`):
  - a header with avatar, name, e-mail and three tappable numbers: plan, household, credit;
  - a search over every setting. It ignores Serbian diacritics, so "obavestenja" finds
    Obaveštenja;
  - grouped cards: Nalog, Ishrana i domaćinstvo, Plan i plaćanja, Aplikacija, Privatnost i
    podrška;
  - a separate "Odjavi se" row that asks for confirmation.
- **Rows** use a shared kit (`settings-list`): an icon tile, a label, an optional detail and
  value, then a chevron or a switch.
- **Pages**: each row opens `/settings/[page]` or an existing screen:
  - Lični podaci;
  - Lozinka i bezbednost: change password, signed-in devices with sign-out, sign out
    everywhere;
  - Porudžbine i kredit;
  - Obaveštenja: this phone's push, plus the e-mail and phone switches;
  - Izgled;
  - Privatnost i podaci: deletion request and its status;
  - O aplikaciji;
  - Moji ciljevi and Domaćinstvo, which are existing screens.
- **Tab bar**:
  - a custom `tabBar` for Expo Router's `Tabs`: an icon-only pill floating above the bottom
    safe area, with the active tab on a soft highlight in the accent ink;
  - every tab keeps its title as the accessible name, and has `tab` role and selected state;
  - iOS uses a real backdrop blur (`expo-blur`). Android uses a near-opaque tint, because its
    blur needs a dedicated target view;
  - pages scroll under the glass, and `Screen` pads tab content by the space the bar covers.
- **Black dark theme everywhere** (amended 2026-11-28; at first mobile only):
  - `neutrals.dark` is neutral black: `#000000` background, `#121212` cards, `#1C1C1E`
    secondary, `#1E1E20` raised surfaces, `#2C2C2E` dividers;
  - it covers mobile, the web customer app, admin and the website, so the per-app option was
    removed;
  - the accent, status colors and contrast rules are unchanged, and the palette tests check
    every accent against it.
- **Web Profil** (amended 2026-11-28): `/profile` is the same hub as on mobile, with header,
  three numbers, search and groups. Its rows open `/profile/account`, `/profile/security`,
  `/profile/notifications`, `/profile/appearance` and `/profile/privacy`, plus the existing
  pages: Moji ciljevi, Ishrana i alergeni, Domaćinstvo, Planovi, Plaćanja i porudžbine,
  Podrška.
  - The search lives in `@fitpack/contracts` (`searchSettings`) and is shared with mobile.
  - Theme sync with the account now runs in the app shell, on every page. It also no longer
    overwrites the account's theme at sign-in.

## Consequences

- Web and mobile share one Profil structure and one dark look.
- Mobile can edit name and phone (`PATCH /v1/me`), as the web could already.
