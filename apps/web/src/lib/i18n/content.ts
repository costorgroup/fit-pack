import type { TFaqEntry, TMenuOption, TPublicPage, TPublicTestimonial } from '@fitpack/api-client';
import type { TSiteLocale } from './locale';

/** Published content in a language; a text without an English version stays Serbian. */
export const localPage = (page: TPublicPage | null, locale: TSiteLocale): TPublicPage | null =>
  page && locale === 'en'
    ? {
        ...page,
        title: page.titleEn ?? page.title,
        summary: page.summaryEn ?? page.summary,
        body: page.bodyEn ?? page.body,
      }
    : page;

export const localFaq = (entries: TFaqEntry[], locale: TSiteLocale): TFaqEntry[] =>
  locale === 'en'
    ? entries.map((e) => ({
        ...e,
        question: e.questionEn ?? e.question,
        answer: e.answerEn ?? e.answer,
      }))
    : entries;

export const localTestimonials = (list: TPublicTestimonial[], locale: TSiteLocale) =>
  list.map((t) => ({ ...t, quote: (locale === 'en' && t.quoteEn) || t.quote }));

export const dishName = (option: Pick<TMenuOption, 'name' | 'nameEn'>, locale: TSiteLocale) =>
  (locale === 'en' && option.nameEn) || option.name;

/** Names kept in the database by code; Serbian comes from the API itself. */
const EN_NAMES: Record<string, string> = {
  // Diets
  BALANCED: 'Balanced',
  PROTEIN: 'High-protein',
  FISH: 'Fish',
  VEGAN: 'Vegan',
  VEGETARIAN: 'Vegetarian',
  KETO: 'Keto',
  // Meals
  'slot:BREAKFAST': 'Breakfast',
  'slot:SNACK': 'Snacks',
  'slot:LUNCH': 'Lunch',
  'slot:DINNER': 'Dinner',
  // Allergens
  'allergen:GLUTEN': 'cereals containing gluten',
  'allergen:CRUSTACEANS': 'crustaceans',
  'allergen:EGGS': 'eggs',
  'allergen:FISH': 'fish',
  'allergen:PEANUTS': 'peanuts',
  'allergen:SOYBEANS': 'soybeans',
  'allergen:MILK': 'milk',
  'allergen:NUTS': 'nuts',
  'allergen:CELERY': 'celery',
  'allergen:MUSTARD': 'mustard',
  'allergen:SESAME': 'sesame',
  'allergen:SULPHITES': 'sulphur dioxide and sulphites',
  'allergen:LUPIN': 'lupin',
  'allergen:MOLLUSCS': 'molluscs',
  // Question categories
  'faq:Plan': 'Plan',
  'faq:Alergeni': 'Allergens',
  'faq:Dostava': 'Delivery',
  'faq:Plaćanje': 'Payment',
  'faq:Privatnost': 'Privacy',
};
const named = (key: string, serbian: string, locale: TSiteLocale) =>
  (locale === 'en' && EN_NAMES[key]) || serbian;

export const programName = (p: { code: string; name: string }, locale: TSiteLocale) =>
  named(p.code, p.name, locale);
export const slotName = (s: { mealCategory: string; label: string }, locale: TSiteLocale) =>
  named(`slot:${s.mealCategory}`, s.label, locale);
export const allergenName = (a: { code: string; label: string }, locale: TSiteLocale) =>
  named(`allergen:${a.code}`, a.label.toLowerCase(), locale);
export const faqCategory = (category: string, locale: TSiteLocale) =>
  named(`faq:${category}`, category, locale);
