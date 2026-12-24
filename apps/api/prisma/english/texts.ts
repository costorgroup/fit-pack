/**
 * English versions of the seeded website texts (ADR 044). Legal texts are left out on purpose:
 * only the Serbian text, once a lawyer approves it, is binding.
 */
export const PAGES_EN: Record<string, { titleEn: string; summaryEn: string; bodyEn: string }> = {
  'how-it-works': {
    titleEn: 'How it works',
    summaryEn: 'From choosing a plan to meals at your door.',
    bodyEn: `## 1. Choose your package
Diet, calories and length, from a one-day trial to three weeks, with or without weekends. You see the price before you pay.

## 2. Mark your allergens
Meals that contain your allergen, or may contain it, are never offered to you, not even as an automatic choice.

## 3. Pick what you feel like eating
For every meal you choose between several dishes. You can change your choice until the deadline, usually **two days before at 14:00**.

## 4. We cook and pack
Every meal has a label with allergens, a use-by date and storage instructions. We check the box by scanning it before it leaves.

## 5. It arrives in your time slot
We deliver in the two-hour slot you choose. Keep the meals in the fridge at 0–4 °C and eat them by the date on the label.`,
  },
  'food-safety': {
    titleEn: 'Food and safety',
    summaryEn: 'How we prepare, store and deliver meals.',
    bodyEn: `## Preparation
Recipes have approved versions, measured quantities and control points (such as core temperature and rapid cooling). Every batch has a check record before packing.

## Allergens
We track allergens for every ingredient and sub-recipe, including “may contain” and the risk of cross-contact in our kitchen. If we cannot control an allergen, we do not accept an order for that profile.

## Storage and use-by dates
The use-by date on the label is based on the validated holding time of the recipe in the kitchen. We transport meals only in a chilled vehicle, and the temperature is recorded at departure.

## Traceability
For every meal we know the batch and the ingredient lots, so if a product is recalled we know at once who to notify.`,
  },
  'delivery-areas': {
    titleEn: 'Delivery areas',
    summaryEn: 'Where we deliver in Kragujevac.',
    bodyEn: `## The evening before
All meals for the next day arrive between 18:00 and 20:00, or between 20:00 and 22:00.

## In the morning
All meals for the same day arrive between 08:00 and 10:00, or between 10:00 and 12:00.

## Up to 10 km from the centre
Delivery up to 5 km is included in the price. Beyond 5 km the price may be higher. You see the exact amount before you pay.`,
  },
};

/** By the Serbian question, which is what the seed creates each entry once for. */
export const FAQ_EN: Record<string, { questionEn: string; answerEn: string }> = {
  'Koliko unapred mogu da menjam obroke?': {
    questionEn: 'How far ahead can I change my meals?',
    answerEn:
      'Until the deadline shown in the calendar, usually two days before at 14:00. After that, ingredients are ordered and meals are cooked according to your choice.',
  },
  'Mogu li da pauziram dan?': {
    questionEn: 'Can I pause a day?',
    answerEn:
      'Yes, until the deadline for that day. A paused day is added to the end of your package, so you lose nothing.',
  },
  'Šta ako za neki dan nema obroka koji mi odgovara?': {
    questionEn: 'What if there is no suitable meal for me on some day?',
    answerEn:
      'We never pick a meal for you that is not safe for your profile. You will get a reminder to choose another one or to contact support.',
  },
  'Kako znam da obrok ne sadrži moj alergen?': {
    questionEn: 'How do I know a meal does not contain my allergen?',
    answerEn:
      'We track allergens for every ingredient and sub-recipe, including “may contain” and cross-contact in the kitchen. We do not offer you such meals.',
  },
  'Šta ako promenim alergene posle naručivanja?': {
    questionEn: 'What if I change my allergens after ordering?',
    answerEn:
      'All future meals are checked again right away. Days that are already locked are checked by our staff before cooking.',
  },
  'Kada stiže kutija?': {
    questionEn: 'When does the box arrive?',
    answerEn:
      'In the two-hour slot you chose. We do not promise an exact minute, but we do commit to the slot.',
  },
  'Šta ako nisam kod kuće?': {
    questionEn: 'What if I am not at home?',
    answerEn:
      'The driver records a failed delivery and we contact you about a new delivery while the food is still safe, or about compensation.',
  },
  'Kako mogu da platim?': {
    questionEn: 'How can I pay?',
    answerEn:
      'By card or IPS in advance, and for shorter packages also in cash on delivery, if it is available at your address.',
  },
  'Dobijam li fiskalni račun?': {
    questionEn: 'Do I get a fiscal receipt?',
    answerEn:
      'Yes. For payment in advance you get an advance receipt, and for cash on delivery you get the receipt at the door.',
  },
  'Mogu li da preuzmem ili obrišem svoje podatke?': {
    questionEn: 'Can I download or delete my data?',
    answerEn: 'Yes, in your profile: download your data, or request that your account is deleted.',
  },
};
