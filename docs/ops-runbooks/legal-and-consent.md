# Legal documents and cookie consent — operations

How to publish terms, privacy and cookie policies, and how to manage the cookie registry and
consent revisions. The design is in ADR 037. Everything below is in **Admin → Pravno i
privatnost**. Editing needs the `legal.manage` permission; publishing needs `legal.publish`
(super administrators only).

## First setup (before production)

1. **Pravni dokumenti**: the three drafts copied from the old CMS pages (`nacrt-cms-v1`) are
   development text. Replace them with the lawyer-approved text:
   1. Open each draft and click **Izmeni**.
   2. Set a real version label (e.g. `2027-01`), the title and the text.
   3. Save.
   4. Enter the reviewer under **Pravni pregled**.
   5. Click **Objavi**. Publish the terms and the privacy policy first; the cookie policy is
      information only.

   In production nobody can open an account until both the terms and the privacy policy are
   in force (`LEGAL_DOCUMENTS_UNAVAILABLE`).

2. **Registar kolačića**: check every entry with the lawyer, especially that each one in
   **Neophodni** really is strictly necessary. The seed lists what the code stores today. On
   production, enter the same entries manually: migrations do not create them.
3. **Objava i istorija saglasnosti**:
   1. Write a summary.
   2. Open **Pregled banera i podešavanja** for each application.
   3. Click **Objavi reviziju**.
4. Check **Sistem → Spremnost za pokretanje**: the legal rows turn green once the documents are in
   force with a recorded review.

## Publishing a new version of the terms or privacy policy

1. On the version in force, click **Nova verzija iz ove** (it copies the text), or start with
   **Nova verzija**.
2. Fill in:
   - the version label;
   - **Šta je novo**, which customers see in the review dialog;
   - the text;
   - **Bitna izmena**:
     - **On** (default): every signed-in customer must confirm this exact version before using
       the app again. Web and phone show a blocking review with "Ne prihvatam — odjavi me".
     - **Off**: a correction that does not change rights or obligations. Customers who
       confirmed an earlier version continue; new customers confirm this one at sign-up.
3. Click **Pregled** to see the public page and the review dialog.
4. Click **Objavi** and confirm. This takes effect immediately and cannot be undone. The previous
   version becomes "Zamenjena" and stays readable at `/legal/{terms|privacy|cookies}/versions`.

To correct or restore earlier wording, publish a **new** version (copy it from the old one).
Published text is never edited or deleted (the database enforces this). Discarded drafts stay
in the list as "Odbačena".

While a customer has not confirmed, the API answers `LEGAL_ACCEPTANCE_REQUIRED` for ordinary
features. These stay available: account and security, support, billing history, the plan
overview and change requests (cancellation), and privacy rights (data export, deletion
request).

Nobody's account, subscription or data is changed because they declined. **Confirm with the
lawyer** how to treat existing contracts of customers who do not accept, before relying on the
gate in production.

## Cookie registry and consent revisions

- **Kategorije kolačića**: purposes (`necessary`, `functional`, `analytics`, `marketing`). The key is
  permanent and never reused. A category with entries cannot be archived.
- **Registar kolačića**: one entry per cookie, storage key or SDK. Each entry records:
  - the name or pattern;
  - the category and the provider (FitPack or a third party);
  - the technology;
  - the purpose and duration;
  - the domain and path;
  - where it is used: Sajt, Aplikacija, Administracija, API or Telefon.

  An optional category is offered to visitors of an application only if one of its entries is
  used there. Without optional entries there is no banner.

- **Nothing changes for visitors until you publish** in **Objava i istorija saglasnosti**:
  - The page lists the differences since the last revision. Changes marked _bitno_ (a new
    entry, a new provider, a longer duration, a new application) ask visitors again for that
    category.
  - You may also mark a category whose purpose changed substantially.
  - A visitor who refused stays refused.
- Each revision is an immutable snapshot (the history shows them with their receipt counts).
  The statistics show decision counts only.

## Adding an optional integration (analytics, ads, embeds)

Admins cannot add scripts. An integration needs code and review:

1. Write an adapter in the app's `src/lib/consent-integrations.ts` (website, app or admin). Give
   it a `key`, the `category` it needs, an idempotent `enable()`, a `disable()` that stops
   collection and removes listeners, and `cleanup` for the cookies and storage it leaves. Set
   `reloadOnRevoke` if the SDK cannot stop inside the page.
2. Add the key to `KNOWN_INTEGRATION_KEYS` in `apps/api/src/modules/cookie-consent/snapshot.ts`.
3. Deploy, then document the entries in the registry with that integration key, and publish a
   revision. Visitors see the banner, and the adapter runs only after they grant its category.
4. If it does server-side tracking or uses an SDK on the phone, gate that with the same
   category too. Apple's App Tracking Transparency prompt is a separate requirement for
   cross-app tracking.

Withdrawal stops the adapter at once and deletes the first-party cookies and storage
JavaScript can reach. HttpOnly and third-party cookies cannot be deleted from the page; the
cookie policy must explain how they expire.

## Retention and data

- **Consent receipts** contain:
  - a random browser id, the revision and the application;
  - the decision and the per-category choices.

  They contain no user, IP address or user agent. They are deleted
  `CONSENT_RECEIPT_RETENTION_DAYS` (default 1095) days after the decision expired; a decision
  expires after 12 months.

- **Legal acceptance records** (user, exact version, action, time, client, locale, text hash)
  are append-only evidence. Keep them for as long as the contract and claims require (confirm
  with the lawyer).

## Configuration

| Variable                         | Default | Meaning                                                    |
| -------------------------------- | ------- | ---------------------------------------------------------- |
| `LEGAL_JURISDICTION`             | `RS`    | Legal scope whose documents customers must confirm         |
| `CONSENT_RECEIPT_RETENTION_DAYS` | `1095`  | Days after expiry until a consent receipt is deleted       |
| `NEXT_PUBLIC_API_URL`            | —       | The website now calls the API from the browser for consent |

Consent and theme cookies are host-only: fitpack.rs, app.fitpack.rs and admin.fitpack.rs each
keep their own (and the phone its own).
