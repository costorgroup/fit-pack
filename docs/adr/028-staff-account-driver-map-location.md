# ADR 028 — Own account for every staff role, driver map with own position

- Status: Accepted
- Date: 2026-11-29
- Changes: ADR 013 (staff MFA page), ADR 027 (driver map)

## Context

After ADR 027, the product owner signed in as `vozac@fitpack.test` and reported three gaps:

- **No routes.** The demo data had no route for this driver.
- **No account page.** A driver could not manage their own account (name, password, …), and
  that should be possible for every type of user. Customers already had this in the web app
  and on mobile. Staff had only "Bezbednost naloga" (two-step sign-in).
- **No map.** The driver expected a map with their own location, or with the route and all its
  stops when one exists. The map showed only inside a route card, so with no route there was
  none.

## Decision

### "Moj nalog" for every staff role

- **Its own menu group**, last in the rail next to the user avatar, with one page per topic.
  This is the same pattern as the customers' Profil hub, so a phone shows one topic at a time.
  Edits open in a dialog.
  - **Profil** (`/account`): name, phone (Serbian number; the API normalises it), e-mail and roles shown
    read-only;
  - **Lozinka** (`/account/password`): current, new and repeated; afterwards only this device stays signed in;
  - **Prijavljeni uređaji** (`/account/devices`): sign out a single device, or "Odjavi sve uređaje" after a
    confirmation;
  - **Potvrda u dva koraka** (`/account/two-step`): the existing MFA settings.
- **API:** the existing `PATCH /v1/me`, `POST /v1/auth/change-password`, `GET/DELETE
/v1/me/sessions` and `POST /v1/auth/logout-all`. They already serve every signed-in user, so
  the API is unchanged.
- **Navigation:**
  - the group needs no permission, so every role has it;
  - the user menu links to Profil;
  - `/security` (the old address) redirects to Potvrda u dva koraka, where sign-in also sends
    staff who must enrol.
- E-mail and roles stay with administrators ("Zaposleni").

### Driver map

- **Placement:** "Današnja ruta" starts with a map card for every day, with or without a route.
  - With a route: kitchen (K), numbered stops (orange = next), the line, and the buttons "Moja
    lokacija" and "Navigacija kroz celu rutu".
  - Without a route: the map opens at the pickup kitchen of the driver's city. The new
    `DriverTodayDto.home` gives that kitchen, or the city centre.
- **Own position:** the browser's geolocation (`watchPosition`, high accuracy) shows a blue
  dot with an accuracy circle.
  - It stays on the phone and is not sent to the server; this is not tracking.
  - "Moja lokacija" asks again and centres the map.
  - When the position is missing, the driver is told why: no permission, no signal, or a page
    not opened over HTTPS. Phones give a location only to HTTPS pages (and localhost).
- **Layout:**
  - the scan field no longer takes focus on load, which scrolled the map out of view;
  - "Moj prosek" moved to the bottom of the page;
  - map buttons stack on a phone.

### Ready boxes only, and demo routes

- **"Samo spremne kutije":** `PlanRoutesDto.readyOnly` plans only boxes verified at packing.
  Boxes still being packed wait for a later run. The Rute screen has a switch for it.
- **Demo routes:** `pnpm --filter @fitpack/api demo:driver-routes [YYYY-MM-DD] [driver e-mail]`
  (development only). It runs the kitchen and dispatch steps through the running API:
  1. production plan, stock receipts for shortages, batches produced, checked, approved and
     packed;
  2. labels verified;
  3. shipments planned;
  4. routes planned for the driver with `readyOnly`, with a van assigned.
- **Rerunning the demo:** a rerun replaces that driver's planned routes for the day, as long as
  nothing is loaded yet.
- **Demo addresses:** automated-test accounts (`…@e2e.fitpack.test` and household members
  without e-mail) are moved to demo streets of the DEMO zone, so the map shows separate stops.
  Real accounts are never changed.

## Consequences

- Every staff role manages its own profile, password and devices in one place. Customers keep
  their existing Profil pages (web and mobile).
- On a phone opened over plain `http://<LAN IP>:3002`, the browser refuses geolocation. The
  route and stops still show, and the screen says why the blue dot is missing. Use HTTPS (for
  example a tunnel) to try the location on a phone.
- In the development database on 2026-11-29, 18 locked meal days were never produced: they
  were locked after the day's production plan. Their boxes wait without a route. The demo route
  for `vozac@fitpack.test` has the 4 boxes that were packed.
- Tests:
  - integration: the driver's day returns the route and the `home` point;
  - e2e (desktop and phone): the "Moj nalog" group and its pages, the password dialog check, the
    devices list and the `/security` redirect; the driver map without a route, showing the kitchen and own position.
