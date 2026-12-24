import type { TAppScreen } from './types';
import { defineText } from '@/lib/i18n/locale';

/** Draft marketing copy: only what the platform really does (docs/implementation-status.md). */
export const TEXT = defineText({
  sr: {
    dishes: {
      title: 'Šta se jede',
      intro: 'Prava jela sa menija za naredne dane.',
      diet: 'Ishrana',
      all: 'Ceo meni',
      back: 'Prethodna jela',
      forward: 'Sledeća jela',
    },
    compare: {
      title: 'Kuvaš ili jedeš uz nas?',
      topic: 'Šta poredimo',
      home: 'Kod kuće',
      rows: [
        {
          topic: 'Priprema',
          home: 'Planiraš, kupuješ, seckaš, kuvaš i pereš sudove.',
          ours: 'Svi obroci za dan stižu gotovi, samo ih podgreješ.',
        },
        {
          topic: 'Kalorije',
          home: 'Meriš namirnice i računaš svaki obrok, ili procenjuješ od oka.',
          ours: 'Biraš paket od 1300 do 3000 kcal, a kalorije i proteini pišu uz svako jelo.',
        },
        {
          topic: 'Izbor',
          home: 'Jede se ono što se nađe u frižideru.',
          ours: 'Šest vrsta ishrane i više jela za svaki obrok, svakog dana drugačije.',
        },
        {
          topic: 'Alergeni',
          home: 'Čitaš deklaraciju svake namirnice.',
          ours: 'Prijaviš ih jednom i jela koja ih sadrže ti ne nudimo.',
        },
        {
          topic: 'Vreme',
          home: 'Uklapaš prodavnicu i kuvanje u svaki dan.',
          ours: 'Jedna dostava dnevno, u terminu od dva sata koji izabereš.',
        },
      ],
    },
    packages: {
      title: 'Koliko dana jedeš uz nas?',
      length: 'Trajanje',
      days: { 1: '1 dan', 7: '7 dana', 21: '21 dan' } as Record<number, string>,
      texts: {
        1: 'Probaj bez pretplate, pa odluči.',
        7: 'Jedna nedelja, sa vikendom ili bez njega.',
        21: 'Tri nedelje, sa vikendom ili bez njega.',
      } as Record<number, string>,
      from: 'od',
      perDay: 'po danu',
      cheaper: (percent: number) => `${percent}% povoljnije od probnog dana`,
      choose: 'Pogledaj sve cene',
      note: 'Najniže cene celodnevnog paketa, sa PDV-om.',
    },
    delivery: {
      title: 'Jedna dostava, svi obroci',
      intro: 'Izaberi kada ti više odgovara.',
      evening: 'Veče pre',
      eveningText: 'Obroci te čekaju u frižideru kad ustaneš.',
      morning: 'Ujutru',
      morningText: 'Obroci stižu istog dana kad ih jedeš.',
      near: ['Zona A (0–5 km)', 'Totalna pokrivenost (besplatna dostava)'],
      far: ['Zona B (5–10 km)', 'Delimična pokrivenost (blago skuplji paketi)'],
      map: 'Proveri svoju adresu',
    },
    app: {
      title: (name: string) => `${name} ti je u džepu`,
      body: 'Meni, dostava i paket na jednom mestu, u aplikaciji za iPhone i Android.',
      picture: (screen: string) => `Aplikacija na telefonu, ekran: ${screen}`,
      features: [
        {
          screen: 'menu' as TAppScreen,
          title: 'Biraš jela za svaki dan',
          body: 'Za svaki obrok izabereš šta ti se jede, do jasno označenog roka.',
        },
        {
          screen: 'deliveries' as TAppScreen,
          title: 'Znaš kad stiže',
          body: 'Vidiš termin i dokle je kutija stigla, od pripreme do vrata.',
        },
        {
          screen: 'home' as TAppScreen,
          title: 'Obnoviš paket u par dodira',
          body: 'Podsetimo te pre isteka, da obroci stižu bez pauze.',
        },
      ],
    },
    testimonials: { title: 'Šta kažu kupci', pick: 'Izaberi utisak' },
  },
  en: {
    dishes: {
      title: 'What you will eat',
      intro: 'Real dishes from the menu for the coming days.',
      diet: 'Diet',
      all: 'Full menu',
      back: 'Previous dishes',
      forward: 'Next dishes',
    },
    compare: {
      title: 'Cook or eat with us?',
      topic: 'What we compare',
      home: 'At home',
      rows: [
        {
          topic: 'Cooking',
          home: 'You plan, shop, chop, cook and wash up.',
          ours: 'All meals for the day arrive ready, you only heat them up.',
        },
        {
          topic: 'Calories',
          home: 'You weigh ingredients and add up every meal, or guess.',
          ours: 'Packages from 1300 to 3000 kcal, with calories and protein listed for every dish.',
        },
        {
          topic: 'Choice',
          home: 'You eat whatever is in the fridge.',
          ours: 'Six diets and several dishes for every meal, different each day.',
        },
        {
          topic: 'Allergens',
          home: 'You read the label of every ingredient.',
          ours: 'Tell us once and we do not offer you dishes that contain them.',
        },
        {
          topic: 'Time',
          home: 'You fit the shop and the cooking into every day.',
          ours: 'One delivery a day, in the two-hour window you choose.',
        },
      ],
    },
    packages: {
      title: 'How many days will you eat with us?',
      length: 'Length',
      days: { 1: '1 day', 7: '7 days', 21: '21 days' },
      texts: {
        1: 'Try it without a subscription, then decide.',
        7: 'One week, with or without weekends.',
        21: 'Three weeks, with or without weekends.',
      },
      from: 'from',
      perDay: 'per day',
      cheaper: (percent) => `${percent}% less than the trial day`,
      choose: 'See all prices',
      note: 'Lowest prices of the full-day package, VAT included.',
    },
    delivery: {
      title: 'One delivery, all your meals',
      intro: 'Choose what suits you better.',
      evening: 'The evening before',
      eveningText: 'Your meals are in the fridge when you wake up.',
      morning: 'In the morning',
      morningText: 'Your meals arrive on the day you eat them.',
      near: ['Zone A (0–5 km)', 'Full coverage (free delivery)'],
      far: ['Zone B (5–10 km)', 'Partial coverage (slightly more expensive packages)'],
      map: 'Check your address',
    },
    app: {
      title: (name) => `${name} in your pocket`,
      body: 'Menu, delivery and package in one place, in the app for iPhone and Android.',
      picture: (screen) => `The app on a phone, screen: ${screen}`,
      features: [
        {
          screen: 'menu' as TAppScreen,
          title: 'Choose dishes for every day',
          body: 'For every meal you pick what you feel like, until a clearly marked deadline.',
        },
        {
          screen: 'deliveries' as TAppScreen,
          title: 'Know when it arrives',
          body: 'See the time and how far the box has come, from the kitchen to your door.',
        },
        {
          screen: 'home' as TAppScreen,
          title: 'Renew in a few taps',
          body: 'We remind you before it ends, so your meals keep coming.',
        },
      ],
    },
    testimonials: { title: 'What customers say', pick: 'Choose a review' },
  },
});
