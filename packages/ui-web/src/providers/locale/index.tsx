'use client';

import { createTranslator, DEFAULT_LOCALE, type TLocale, type TTranslator } from '@fitpack/i18n';
import { createContext, type ReactNode, useContext } from 'react';

const TRANSLATORS: Record<TLocale, TTranslator> = {
  'sr-Latn-RS': createTranslator('sr-Latn-RS'),
  en: createTranslator('en'),
};

const TranslatorContext = createContext<TTranslator>(TRANSLATORS[DEFAULT_LOCALE]);

/** Language of the shared components below; without it they speak Serbian. */
export const LocaleProvider = ({ locale, children }: { locale: TLocale; children: ReactNode }) => (
  <TranslatorContext value={TRANSLATORS[locale]}>{children}</TranslatorContext>
);

export const useT = () => useContext(TranslatorContext);
