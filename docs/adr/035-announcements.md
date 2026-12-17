# ADR 035 — Announcements for everyone

- Status: Accepted (step 3 of: notifications → city → announcements → automatic renewal)
- Date: 2026-12-17

## Context

The owners need to tell many people the same thing at once:

- planned maintenance;
- a change of package prices;
- news, such as a new menu or a new city.

The notification center (ADR 033) holds personal notices only. E-mail and push were sent one
person at a time, from the code that caused them.

## Decision

### Data (migration `20261218090000_announcements`)

- **`Announcement`:**
  - kind: `MAINTENANCE`, `PRICE_CHANGE` or `INFO`;
  - title (120 characters) and text (1,000);
  - audience: `ALL_CUSTOMERS`, `CITY_CUSTOMERS` (with `cityId`), `ACTIVE_PLAN_CUSTOMERS` or
    `STAFF`;
  - channels: `banner` (with `bannerFrom` and `bannerUntil`), `email` and `push`. The
    notification center always gets it;
  - status `DRAFT` → `SCHEDULED` → `SENT`, or `CANCELLED`; `sendAt`, `sentAt`, `recipientCount`
    and the author.
- **`Notification.announcementId`**, unique together with `userId`, so nobody gets the same
  announcement twice.
- **Permission `announcements.send`:** only the super administrator and the operations manager
  have it.

### Rules

1. **Audiences:**
   - customers are counted once per account. A household member's notices go to the owner, so a
     household is in a city, or has an active plan, when the owner or any member does;
   - only active accounts are counted;
   - staff are everyone with a staff role.
2. **Before sending**, the dialog shows how many accounts it reaches (`GET
   /v1/admin/announcements/audience`). Staff choose "Odmah" or "Zakaži" (up to 90 days ahead).
3. **Delivery job:**
   - runs every minute, and right after "Odmah";
   - takes recipients in batches of 500, each batch in one transaction: notices in the center,
     e-mails in the outbox, push messages for phones that allowed them;
   - a person who already has the notice is skipped, so a job interrupted halfway continues
     where it stopped;
   - when nobody is left, the announcement is `SENT` with its recipient count;
   - a cancellation is honoured between batches.
4. **E-mail:**
   - maintenance and price changes are service notices: every recipient gets them;
   - news (`INFO`) goes by e-mail only to customers who agreed to news (`marketing`). Staff
     always get it;
   - the template is `announcement_<kind>`; the button opens the notification center (the
     customer app, or the admin for staff).
5. **Banner:**
   - shown while its period lasts (`bannerFrom` empty means "from sending"; an end is required);
   - matched live against the audience, so someone who joins the city later still sees it;
   - customers see only customer banners, the admin only staff banners;
   - "Sakrij" hides it in that browser or phone; it stays in the center;
   - "Skini traku" ends it early for everyone.
6. **Editing:** drafts and scheduled announcements can be edited, scheduled ones re-timed or
   cancelled, and drafts deleted. A sent announcement cannot be changed, only its banner ended.
   Every change is audited.

### API

- `GET /v1/me/announcements`: banners to show now, for customers and staff.
- `GET/POST /v1/admin/announcements`, `PUT/DELETE …/{id}`, `POST …/{id}/publish` (`sendAt`
  optional), `POST …/{id}/cancel`, and `GET …/audience`.

### Screens

- **Admin › Kupci › Obaveštenja:**
  - the list with kind, audience, channels, status and the number of recipients;
  - "Novo obaveštenje" opens the editor, and saving goes straight to the send dialog with the
    count.
- **Banners:**
  - the customer web app, above every page (`AnnouncementBanners` in `@fitpack/ui-web`);
  - the admin, for staff;
  - the phone's home screen.
- **Maintenance** is shown as a warning, everything else as information.

## Consequences

- One message reaches everyone in minutes, and is never lost or doubled.
- **Price changes:** the owners announce them here. The renewal reminder (ADR 030) still states
  the new price for each customer.
- **E-mail volume:** a large audience puts many e-mails in the outbox at once. The dispatcher
  sends them at its usual pace, so delivery of the last ones may take a while.
- **Not yet implemented:**
  - a banner during real downtime: when the API is down, the app cannot fetch the banner. The
    announcement must go out before maintenance starts;
  - no audience by package or by kitchen, and no translations.
- Tests:
  - integration (`announcements.int.test.ts`):
    - the city audience gets it once, through the center, e-mail and push;
    - a second run sends nothing;
    - the banner is shown only to the city, also to someone who joins later, and disappears when
      ended;
    - news e-mail only with consent;
    - scheduled waits, cancelled never goes out;
    - validation and permissions;
    - active-plan and staff audiences; staff banners only in the admin;
  - unit: the e-mail template;
  - the screens were checked in the browser: admin editor, count and list, customer banner on
    desktop and phone width, staff banner in the admin.
