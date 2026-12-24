# ADR 045 — Contact channels, contact form, home page in motion

- Status: Accepted
- Date: 2026-12-24
- Builds on: ADR 032 (support inbox), ADR 036 (accent), ADR 044 (delivery at launch)

## Decision

- **Beyond 5 km each delivery costs 100 RSD more**: 500 or 700 for one week, 1500 or 2100 for three
  (without or with weekends). The website only says that the price may be higher; the amount is a
  line of the quote before payment. `pnpm db:delivery` publishes a new copy of the price book when the
  amount changes; existing orders keep theirs.
- **Contact channels** are brand settings edited in admin (Sadržaj sajta → Kontakt i mreže): phone,
  e-mail, Viber, WhatsApp, Instagram, Facebook, TikTok and the two store links. An empty one is not
  shown anywhere. Links are accepted only on the domain of their network.
- **Contact form** (`POST /v1/public/contact`) opens a thread in the support inbox with the channel
  `WEB`; staff answer by e-mail. The address is not verified, so the thread is never linked to the
  account that uses it. A hidden field and a limit of five messages in ten minutes stop bots.
- **Home page:** sections run across the full width instead of cards, and move with the scroll
  (CSS `animation-timeline`). Without support or with reduced motion everything is in place.
- **Delivery scene:** while the page scrolls the van leaves a box at the first house in the evening
  (3 km from the centre) and at the second one in the morning (10 km). It counts the kilometres, and a
  scale below shows where the price may be higher (`view-timeline` on a tall section, sticky stage). Otherwise the two halves
  stand next to each other.
- **At home or with us:** five points side by side instead of crossed out text, which was unreadable.
- **Mobile app section:** the phone is drawn in HTML after the screens of `apps/mobile`, so it
  follows the theme and the current menu. The frame has the measures of the iPhone 18 Pro Max; the size of its
  Dynamic Island is an estimate. When those screens change, `home-sections/phone.tsx`
  should too. A store without a link shows "Uskoro".
- **Contrast:** text on a soft accent uses the separate color `onSoft` with at least 8:1; the
  top bar is white on the deep brand green.

## Consequences

- An ancestor with `overflow: hidden` becomes the scroller of `view()`; use `overflow: clip`.
- Staff get no separate e-mail about a new message from the form; it waits in the inbox.
