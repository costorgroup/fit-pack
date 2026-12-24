import { defineText } from '@/lib/i18n/locale';

export const TEXT = defineText({
  sr: { delivery: 'Dostava jednom dnevno, uveče ili ujutru', call: 'Pozovi', language: 'Jezik' },
  en: { delivery: 'Delivery once a day, evening or morning', call: 'Call', language: 'Language' },
});

export const LANGUAGES = [
  { locale: 'sr', short: 'SR', name: 'Srpski' },
  { locale: 'en', short: 'EN', name: 'English' },
] as const;
