// Phase 7 content (development seed): website pages, DRAFT legal texts and FAQ. Legal texts are
// published so the site has them, but they carry no legal review — the site shows "awaiting legal
// review" and the readiness check lists each as a launch blocker until counsel approves them.
// Created once per slug/question; edits in admin are never overwritten.
import { type PrismaClient } from '../src/generated/prisma/client.js';
import { fillEnglish } from './english/fill.js';

const NOTE =
  '_Nacrt pripremljen za razvoj platforme. Tekst nije pravno pregledan i ne predstavlja važeće uslove dok ga ne odobri advokat._';

const PAGES: {
  slug: string;
  kind: 'PAGE' | 'LEGAL';
  title: string;
  summary: string;
  body: string;
  publish: boolean;
}[] = [
  {
    slug: 'how-it-works',
    kind: 'PAGE',
    title: 'Kako funkcioniše',
    summary: 'Od izbora plana do obroka na vratima.',
    publish: true,
    body: `## 1. Izaberi svoj paket
Ishrana, kalorije i trajanje, od probnog dana do tri nedelje, sa vikendom ili bez njega. Cenu vidiš pre plaćanja.

## 2. Označi alergene
Obroke koji sadrže tvoj alergen, ili mogu da ga sadrže, ne nudimo ni kao automatski izbor.

## 3. Biraj šta ti se jede
Za svaki obrok biraš između više jela. Izbor menjaš do roka, obično **dva dana ranije u 14:00**.

## 4. Mi kuvamo i pakujemo
Svaki obrok ima etiketu sa alergenima, rokom upotrebe i uputstvom za čuvanje. Kutiju proveravamo skeniranjem pre polaska.

## 5. Stiže u tvom terminu
Dostavljamo u dvočasovnom terminu koji izabereš. Obroke čuvaj u frižideru na 0–4 °C i pojedi ih do roka sa etikete.`,
  },
  {
    slug: 'food-safety',
    kind: 'PAGE',
    title: 'Hrana i bezbednost',
    summary: 'Kako pripremamo, čuvamo i dostavljamo obroke.',
    publish: true,
    body: `## Priprema
Recepti imaju odobrene verzije, izmerene količine i kontrolne tačke (npr. temperatura jezgra i brzo hlađenje). Svaka serija ima zapis kontrole pre pakovanja.

## Alergeni
Alergene vodimo po sastojku i podreceptu, uključujući „može da sadrži” i rizik unakrsnog kontakta u našoj kuhinji. Ako alergen ne možemo da kontrolišemo, ne prihvatamo porudžbinu za taj profil.

## Čuvanje i rok
Rok upotrebe na etiketi zasniva se na proverenom vremenu čuvanja recepta u kuhinji. Prevozimo isključivo rashlađenim vozilom; temperatura se beleži pri polasku.

## Sledljivost
Za svaki obrok znamo seriju i lotove namirnica, pa u slučaju povlačenja proizvoda odmah znamo koga treba obavestiti.`,
  },
  {
    slug: 'delivery-areas',
    kind: 'PAGE',
    title: 'Zone dostave',
    summary: 'Gde dostavljamo u Kragujevcu.',
    publish: true,
    body: `## Veče pre
Svi obroci za naredni dan stižu između 18 i 20 ili između 20 i 22 časa.

## Ujutru
Svi obroci za taj dan stižu između 8 i 10 ili između 10 i 12 časova.

## Do 10 km od centra
Dostava do 5 km je u ceni. Preko 5 km cena može biti veća. Tačan iznos vidiš pre plaćanja.`,
  },
  {
    slug: 'about',
    kind: 'PAGE',
    title: 'O nama',
    summary: 'Ko stoji iza usluge.',
    publish: false,
    body: `Ovaj tekst popunjava vlasnik: stvarni podaci o firmi, kuhinji i timu. Ne objavljujte ga dok podaci nisu provereni.`,
  },
  {
    slug: 'terms',
    kind: 'LEGAL',
    title: 'Uslovi prodaje',
    summary: 'Uslovi kupovine planova obroka.',
    publish: true,
    body: `${NOTE}

## Predmet
Prodaja planova pripremljenih obroka sa dostavom u izabranim terminima.

## Cena i plaćanje
Cene su u dinarima sa PDV-om. Plaćanje karticom ili IPS-om unapred, ili pouzećem gde je dostupno. Za plaćanje unapred izdaje se avansni račun, a konačni račun po isporuci.

## Izmene i rokovi
Izbor obroka i pauza dana mogući su do roka prikazanog u kalendaru. Posle roka izmene su moguće samo uz saglasnost podrške.

## Kvarljiva roba
Pripremljena hrana je kvarljiva roba. Pravo na odustanak i reklamacije uređuju se u skladu sa propisima — precizan tekst daje advokat.`,
  },
  {
    slug: 'privacy',
    kind: 'LEGAL',
    title: 'Politika privatnosti',
    summary: 'Koje podatke obrađujemo i zašto.',
    publish: true,
    body: `${NOTE}

## Podaci
Nalog (e-pošta, ime, telefon), adresa za dostavu, porudžbine i plaćanja, izbor obroka. **Alergeni i namirnice koje ne jedete** su podaci o zdravlju: koristimo ih samo da vam ne ponudimo nebezbedan obrok.

## Vaša prava
U profilu možete preuzeti sve svoje podatke i zatražiti brisanje naloga. Brisanje uklanja lične i zdravstvene podatke; računi i zapisi o bezbednosti hrane čuvaju se koliko zakon nalaže.

## Deljenje
Podatke ne prodajemo. Obrađivači (plaćanje, fiskalizacija, e-pošta) dobijaju samo ono što im je neophodno.`,
  },
  {
    slug: 'cookies',
    kind: 'LEGAL',
    title: 'Kolačići',
    summary: 'Koje kolačiće koristimo.',
    publish: true,
    body: `${NOTE}

Koristimo samo neophodne kolačiće za prijavu i bezbednost sesije. Analitičke ili marketinške kolačiće ne koristimo bez vašeg pristanka.`,
  },
  {
    slug: 'allergen-policy',
    kind: 'LEGAL',
    title: 'Politika alergena',
    summary: 'Kako postupamo sa alergenima.',
    publish: true,
    body: `${NOTE}

Obroke sa vašim alergenom (sadrži, može da sadrži ili rizik unakrsnog kontakta) ne nudimo i ne biramo automatski. Ako kuhinja alergen ne kontroliše pouzdano, porudžbinu za taj profil ne prihvatamo. Pri promeni alergena svi budući obroci se ponovo proveravaju.`,
  },
  {
    slug: 'complaints',
    kind: 'LEGAL',
    title: 'Reklamacije i otkazivanje',
    summary: 'Kako prijaviti problem i šta sledi.',
    publish: true,
    body: `${NOTE}

Problem sa dostavom ili obrokom prijavite podršci u roku navedenom u uslovima. Neuspela dostava zbog nas rešava se novom dostavom dok je hrana bezbedna, ili povraćajem odnosno kreditom za sledeću kupovinu.`,
  },
];

const FAQ: { category: string; question: string; answer: string }[] = [
  {
    category: 'Plan',
    question: 'Koliko unapred mogu da menjam obroke?',
    answer:
      'Do roka u kalendaru, obično dva dana ranije u 14:00. Posle toga se po izboru naručuju namirnice i kuva.',
  },
  {
    category: 'Plan',
    question: 'Mogu li da pauziram dan?',
    answer: 'Da, do roka za taj dan. Pauziran dan se dodaje na kraj paketa — ništa ne gubite.',
  },
  {
    category: 'Plan',
    question: 'Šta ako za neki dan nema obroka koji mi odgovara?',
    answer:
      'Ne biramo umesto vas obrok koji nije bezbedan za vaš profil. Dobićete podsetnik da izaberete drugi ili da kontaktirate podršku.',
  },
  {
    category: 'Alergeni',
    question: 'Kako znam da obrok ne sadrži moj alergen?',
    answer:
      'Alergene pratimo po svakom sastojku i podreceptu, uključujući „može da sadrži” i unakrsni kontakt u kuhinji. Takve obroke vam ne nudimo.',
  },
  {
    category: 'Alergeni',
    question: 'Šta ako promenim alergene posle naručivanja?',
    answer:
      'Svi budući obroci se odmah ponovo proveravaju. Zaključane dane proverava osoblje pre kuvanja.',
  },
  {
    category: 'Dostava',
    question: 'Kada stiže kutija?',
    answer: 'U dvočasovnom terminu koji ste izabrali. Ne obećavamo tačan minut, već termin.',
  },
  {
    category: 'Dostava',
    question: 'Šta ako nisam kod kuće?',
    answer:
      'Vozač beleži neuspelu dostavu, a mi vas kontaktiramo oko nove dostave dok je hrana bezbedna, ili oko nadoknade.',
  },
  {
    category: 'Plaćanje',
    question: 'Kako mogu da platim?',
    answer:
      'Karticom ili IPS-om unapred, a za kraće pakete i pouzećem, ako je dostupno za vašu adresu.',
  },
  {
    category: 'Plaćanje',
    question: 'Dobijam li fiskalni račun?',
    answer: 'Da. Za plaćanje unapred izdaje se avansni račun, a za pouzeće račun pri predaji.',
  },
  {
    category: 'Privatnost',
    question: 'Mogu li da preuzmem ili obrišem svoje podatke?',
    answer: 'Da, u profilu: „Preuzmi moje podatke” i „Zatraži brisanje naloga”.',
  },
];

/**
 * Placeholders that say so themselves: they show where real testimonials go and can never be
 * mistaken for customers. Delete them in admin once real ones are in.
 */
const SAMPLE_TESTIMONIALS = [1, 2, 3].map((n) => ({
  authorName: `Primer ${n}`,
  detail: 'Ime kupca i paket',
  quote:
    'Ovde dolazi prava izjava kupca, u dve ili tri rečenice: šta je naručio, šta mu se dopalo i šta mu je lakše otkako ne kuva.',
  quoteEn:
    'A real customer quote goes here, in two or three sentences: what they ordered, what they liked and what got easier now that they do not cook.',
  // Nobody is quoted, so there is nobody to ask.
  consentConfirmed: true,
  isPublished: true,
  sortOrder: n * 10,
}));

export const seedContent = async (prisma: PrismaClient, { samples = true } = {}) => {
  for (const p of PAGES) {
    if (await prisma.cmsPage.findUnique({ where: { slug: p.slug } })) continue;
    await prisma.cmsPage.create({
      data: {
        slug: p.slug,
        kind: p.kind,
        title: p.title,
        summary: p.summary,
        body: p.body,
        status: p.publish ? 'PUBLISHED' : 'DRAFT',
        publishedAt: p.publish ? new Date() : null,
      },
    });
  }
  if ((await prisma.faqEntry.count()) === 0) {
    await prisma.faqEntry.createMany({
      data: FAQ.map((f, i) => ({ ...f, sortOrder: (i + 1) * 10, isPublished: true })),
    });
  }
  if (samples && (await prisma.testimonial.count()) === 0) {
    await prisma.testimonial.createMany({ data: SAMPLE_TESTIMONIALS });
  }
  await fillEnglish(prisma);
};
