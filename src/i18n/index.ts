import { en, type UiStrings } from './en';

/**
 * Locale architecture
 * ------------------
 * English is the primary locale. To add a second language later:
 *   1. Add `src/i18n/<locale>.ts` with the same shape as `en`.
 *   2. Add `src/content/chapters/<locale>/*.mdx` and
 *      `src/content/glossary/<locale>.json`.
 *   3. Add locale-aware routes under `src/pages/` (e.g. `[locale]/...`).
 * Components read labels through this module, never from hard-coded prose.
 */
export const locales = ['en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

const dictionaries: Record<Locale, UiStrings> = { en };

export const ui: UiStrings = dictionaries[defaultLocale];
export { en };
