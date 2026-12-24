import { defineText } from '@/lib/i18n/locale';

export const TEXT = defineText({
  sr: {
    title: 'Piši nam',
    intro: 'Pitanje o ishrani, dostavi ili paketu? Pošalji poruku, a odgovor ti stiže na e-poštu.',
    name: 'Ime',
    email: 'E-pošta',
    phone: 'Telefon (opciono)',
    message: 'Poruka',
    send: 'Pošalji poruku',
    sentTitle: 'Poruka je stigla',
    sentBody: (email: string) => `Odgovorićemo ti na ${email}.`,
    again: 'Pošalji još jednu',
    error: 'Poruka nije poslata. Proveri podatke i pokušaj ponovo.',
    tooMany: 'Poslato je previše poruka. Pokušaj ponovo za deset minuta.',
    privacy: 'Podatke koristimo samo da ti odgovorimo.',
    privacyLink: 'Politika privatnosti',
    faq: 'Možda je odgovor već među čestim pitanjima',
  },
  en: {
    title: 'Write to us',
    intro:
      'A question about a diet, delivery or a package? Send a message and we will answer by e-mail.',
    name: 'Name',
    email: 'E-mail',
    phone: 'Phone (optional)',
    message: 'Message',
    send: 'Send message',
    sentTitle: 'We got your message',
    sentBody: (email) => `We will answer to ${email}.`,
    again: 'Send another one',
    error: 'The message was not sent. Check the details and try again.',
    tooMany: 'Too many messages were sent. Try again in ten minutes.',
    privacy: 'We use your details only to answer you.',
    privacyLink: 'Privacy policy',
    faq: 'The answer may already be among the common questions',
  },
});
