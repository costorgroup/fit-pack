import { renderEmailLayout, type TRenderedEmail } from './layout.js';

export type TBrand = { companyName: string; accentHex: string };

const FOOTER =
  'Ovo je automatska poruka. Ako niste vi pokrenuli ovu radnju, slobodno je zanemarite.';

const greeting = (name?: string | null) => (name ? `Zdravo ${name},` : 'Zdravo,');

export const verificationEmail = (
  brand: TBrand,
  input: { displayName?: string | null; link: string; code: string; validHours: number },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Potvrdite adresu e-pošte',
    paragraphs: [
      greeting(input.displayName),
      `Hvala na registraciji. Potvrdite adresu e-pošte klikom na dugme ispod ili unesite kod ${input.code} u aplikaciji.`,
      `Link i kod važe ${input.validHours} h i mogu se iskoristiti samo jednom.`,
    ],
    action: { label: 'Potvrdi e-poštu', url: input.link },
    footer: FOOTER,
  });

export const existingAccountEmail = (
  brand: TBrand,
  input: { loginLink: string; resetLink: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Već imate nalog',
    paragraphs: [
      'Neko je pokušao da napravi nalog sa ovom adresom e-pošte, ali nalog već postoji.',
      `Ako ste to bili vi, prijavite se. Ako ste zaboravili lozinku, novu možete postaviti ovde: ${input.resetLink}`,
    ],
    action: { label: 'Prijavi se', url: input.loginLink },
    footer: FOOTER,
  });

export const passwordResetEmail = (
  brand: TBrand,
  input: { link: string; validMinutes: number },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Promena lozinke',
    paragraphs: [
      'Primili smo zahtev za promenu lozinke vašeg naloga.',
      `Link važi ${input.validMinutes} minuta i može se iskoristiti samo jednom. Posle promene bićete odjavljeni sa svih uređaja.`,
    ],
    action: { label: 'Postavi novu lozinku', url: input.link },
    footer: FOOTER,
  });

export const passwordChangedEmail = (brand: TBrand): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Lozinka je promenjena',
    paragraphs: [
      'Lozinka vašeg naloga je upravo promenjena i odjavljeni ste sa ostalih uređaja.',
      'Ako niste vi promenili lozinku, odmah kontaktirajte podršku.',
    ],
  });

export const staffInviteEmail = (
  brand: TBrand,
  input: { displayName?: string | null; link: string; roles: string[]; validDays: number },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Poziv u administraciju',
    paragraphs: [
      greeting(input.displayName),
      `Dodeljen vam je pristup administraciji sa ulogama: ${input.roles.join(', ')}.`,
      `Postavite lozinku putem linka ispod. Link važi ${input.validDays} dana.`,
    ],
    action: { label: 'Postavi lozinku', url: input.link },
    footer: FOOTER,
  });

export const householdInviteEmail = (
  brand: TBrand,
  input: { memberName: string; ownerName: string; link: string; validDays: number },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Preuzmite svoj profil',
    paragraphs: [
      greeting(input.memberName),
      `${input.ownerName} do sada vodi vaš ${brand.companyName} profil: adresu, alergene, plan i kalendar.`,
      'Postavite lozinku putem linka ispod i profil postaje vaš nalog sa ovom adresom e-pošte. Posle toga ga više ne vidi i ne menja niko drugi.',
      `Link važi ${input.validDays} dana. Ako ne očekujete ovu poruku, slobodno je zanemarite.`,
    ],
    action: { label: 'Preuzmi profil', url: input.link },
    footer: FOOTER,
  });

export const householdClaimedEmail = (
  brand: TBrand,
  input: { ownerName?: string | null; memberName: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: `${input.memberName} sada ima svoj nalog`,
    paragraphs: [
      greeting(input.ownerName),
      `Profil „${input.memberName}” je preuzet sa novom prijavom. Plan, kalendar i istorija porudžbina su prešli na taj nalog i više se ne vide u vašem domaćinstvu.`,
      'Ranija plaćanja ostaju u vašoj istoriji.',
    ],
  });

export const staffAccessGrantedEmail = (
  brand: TBrand,
  input: { link: string; roles: string[] },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Dodeljen pristup administraciji',
    paragraphs: [
      `Vašem postojećem nalogu dodeljene su uloge: ${input.roles.join(', ')}.`,
      'Prijavite se u administraciju postojećom lozinkom.',
    ],
    action: { label: 'Otvori administraciju', url: input.link },
  });

const formatDate = (date: string) => {
  const [y, m, d] = date.split('-');
  return `${Number(d)}. ${Number(m)}. ${y}.`;
};

export const orderConfirmedEmail = (
  brand: TBrand,
  input: {
    displayName?: string | null;
    orderNumber: string;
    packageName: string;
    /** Decimal string, gross RSD. */
    total: string;
    /** First consumption date, YYYY-MM-DD. */
    firstDate: string;
    cashOnDelivery: boolean;
    link: string;
  },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: `Porudžbina ${input.orderNumber} je potvrđena`,
    paragraphs: [
      greeting(input.displayName),
      `Vaš paket „${input.packageName}” je aktivan. Prvi dan obroka je ${formatDate(input.firstDate)}.`,
      input.cashOnDelivery
        ? `Iznos od ${input.total} RSD plaćate gotovinom dostavljaču.`
        : `Uplata od ${input.total} RSD je primljena.`,
      'U kalendaru birate obroke do roka koji piše uz svaki dan.',
    ],
    action: { label: 'Otvori kalendar', url: input.link },
  });

export const paymentFailedEmail = (
  brand: TBrand,
  input: { orderNumber: string; link: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Plaćanje nije uspelo',
    paragraphs: [
      `Plaćanje porudžbine ${input.orderNumber} nije uspelo i ništa nije naplaćeno.`,
      'Možete pokušati ponovo dok porudžbina ne istekne.',
    ],
    action: { label: 'Pokušaj ponovo', url: input.link },
  });

export const mealChoiceReminderEmail = (
  brand: TBrand,
  input: { date: string; cutoff: string; link: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Izaberite obrok pre roka',
    paragraphs: [
      `Za ${input.date} još nemamo bezbedan izbor za neki od vaših obroka.`,
      `Izaberite ga do ${input.cutoff}. Posle roka obrok ne menjamo automatski — javlja vam se podrška.`,
    ],
    action: { label: 'Izaberi obrok', url: input.link },
  });

/**
 * Before a plan ends (ADR 030): when it ends, the last moment to continue without a pause, the
 * next period's prices at the price list valid now, and whether a price changed.
 */
export const renewalReminderEmail = (
  brand: TBrand,
  input: {
    packageName: string;
    lastDate: string;
    /** Last moment to continue without a pause; null when a pause can no longer be avoided. */
    orderBy: string | null;
    /** "7 dana: 4.200,00 RSD" lines for the plans on offer. */
    prices: string[];
    /** Set when the price of the customer's own plan changed. */
    priceChange: string | null;
    lastCall: boolean;
    trial: boolean;
    link: string;
  },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: input.trial
      ? 'Nastavite posle probnog dana'
      : input.lastCall
        ? 'Poslednji dan za obnovu bez pauze'
        : 'Vaš paket se uskoro završava',
    paragraphs: [
      input.trial
        ? `Vaš probni dan (${input.packageName}) je ${input.lastDate}. Ako želite da nastavite, izaberite paket od 7 ili 21 dan.`
        : `Vaš paket ${input.packageName} traje do ${input.lastDate}.`,
      input.orderBy
        ? `Da obroci stižu bez pauze, poručite do ${input.orderBy}.`
        : 'Sledeći period počinje prvog slobodnog dana posle porudžbine.',
      `Cene za sledeći period: ${input.prices.join(' · ')}.`,
      ...(input.priceChange ? [input.priceChange] : []),
      'Sledeći period plaća se po ceni važećoj u trenutku obnove. Podsetnike za obnovu isključujete u podešavanjima obaveštenja.',
    ],
    action: { label: input.trial ? 'Izaberi paket' : 'Obnovi paket', url: input.link },
  });

/**
 * Our answer in a support thread (ADR 032). Sent from the support address; the customer simply
 * replies to continue the same thread.
 */
export const supportReplyEmail = (
  brand: TBrand,
  input: { number: number; text: string; link: string | null },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: `Odgovor podrške (S-${input.number})`,
    paragraphs: [
      ...input.text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
      'Odgovorite na ovu poruku ako želite da nastavimo razgovor.',
    ],
    ...(input.link ? { action: { label: 'Otvori u aplikaciji', url: input.link } } : {}),
  });

/**
 * A sign-in from a device this account has not used before (ADR 033). "Nisam bio ja" signs out
 * every device and sends a link to choose a new password.
 */
export const newDeviceSignInEmail = (
  brand: TBrand,
  input: { device: string; when: string; notMeLink: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Nova prijava na vaš nalog',
    paragraphs: [
      `Prijava sa uređaja: ${input.device}, ${input.when}.`,
      'Ako ste to bili vi, ne treba ništa da radite.',
      'Ako niste: kliknite dugme ispod. Odjavićemo sve uređaje i poslati vam link za novu lozinku.',
    ],
    action: { label: 'Nisam bio ja', url: input.notMeLink },
  });

/** Too many wrong passwords: the account is locked for a while (ADR 033). */
export const accountLockedEmail = (
  brand: TBrand,
  input: { minutes: number; resetLink: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Nalog je privremeno zaključan',
    paragraphs: [
      `Posle više pogrešnih lozinki zaključali smo prijavu na ${input.minutes} minuta.`,
      'Ako niste vi pokušavali da se prijavite, neko možda zna vašu e-poštu. Promenite lozinku u nešto što ne koristite nigde drugde.',
    ],
    action: { label: 'Promeni lozinku', url: input.resetLink },
  });

/**
 * A service announcement to many people (ADR 035): maintenance, price changes, news. Never a
 * promotion — those need marketing consent.
 */
export const announcementEmail = (
  brand: TBrand,
  input: { title: string; body: string; link: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: input.title,
    paragraphs: input.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean),
    action: { label: 'Otvori aplikaciju', url: input.link },
  });

export const deliveryFailedEmail = (
  brand: TBrand,
  input: { date: string; window: string; reason: string; link: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Dostava nije uspela',
    paragraphs: [
      `Dostava za ${input.date} (${input.window}) nije uspela: ${input.reason}`,
      'Javićemo vam se oko nove dostave ili nadoknade. Odgovorite na ovu poruku ako želite da nam nešto poručite.',
    ],
    action: { label: 'Moje dostave', url: input.link },
  });

/** The courier has left with the customer's box (ADR 015); the range is an estimate. */
export const deliveryOnTheWayEmail = (
  brand: TBrand,
  input: { date: string; range: string; window: string; link: string },
): TRenderedEmail =>
  renderEmailLayout({
    ...brand,
    title: 'Dostava je na putu',
    paragraphs: [
      `Kurir je krenuo sa vašim obrocima za ${input.date}. Očekujte ga okvirno između ${input.range} (dogovoreni termin ${input.window}).`,
      'Vreme je procena i osvežava se tokom vožnje u odeljku Moje dostave. Obroke odmah stavite u frižider (0–4 °C).',
    ],
    action: { label: 'Prati dostavu', url: input.link },
  });
