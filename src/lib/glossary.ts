import en from '../content/glossary/en.json';
import { defaultLocale, type Locale } from '../i18n';

export interface GlossaryEntry {
  id: string;
  term: string;
  category: string;
  definition: string;
  related?: string[];
}

/**
 * Locale-aware glossary lookup. To add a language, drop its JSON file in
 * src/content/glossary/ and register it here next to `en`.
 */
const glossaries: Record<Locale, GlossaryEntry[]> = {
  en: en as GlossaryEntry[],
};

export function getGlossary(locale: Locale = defaultLocale): GlossaryEntry[] {
  return glossaries[locale];
}

export function findTerm(id: string, locale: Locale = defaultLocale): GlossaryEntry | undefined {
  return getGlossary(locale).find((entry) => entry.id === id);
}
