import { en, type UiStrings, type DigitStyle } from './en';
import { fa } from './fa';

/**
 * Locale architecture
 * ------------------
 * English is served from the site root; every other locale lives under a
 * prefix (`/fa/...`). Each page derives its locale from its own URL via
 * `localeFromUrl()` (src/lib/url.ts), so components never need locale props
 * threaded through MDX. Chapter bodies live in
 * `src/content/chapters/<locale>/*.mdx` and glossaries in
 * `src/content/glossary/<locale>.json`.
 *
 * To add a locale:
 *   1. Add `src/i18n/<locale>.ts` typed as `UiStrings`.
 *   2. Register it in `locales` and `dictionaries` below.
 *   3. Add its chapters, glossary, and route files under `src/pages/<locale>/`.
 */
export const locales = ['en', 'fa'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

const dictionaries: Record<Locale, UiStrings> = { en, fa };

export function isLocale(value: string | null | undefined): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

export function getUi(locale: Locale = defaultLocale): UiStrings {
  return dictionaries[locale];
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'en' ? 'fa' : 'en';
}

/** Locale-neutral path prefix: '' for the default locale, '/fa' otherwise. */
export function localePrefix(locale: Locale): string {
  return locale === defaultLocale ? '' : `/${locale}`;
}

/**
 * Prefix a locale-neutral path ('/', '/glossary/') with the locale segment.
 * Does not apply Astro's base path — use href() from src/lib/url.ts for links.
 */
export function localizePath(path: string, locale: Locale = defaultLocale): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  return clean === '/' ? `/${locale}/` : `/${locale}${clean}`;
}

/** Remove a non-default locale prefix from a base-stripped pathname. */
export function stripLocale(pathname: string): string {
  for (const locale of locales) {
    if (locale === defaultLocale) continue;
    if (pathname === `/${locale}` || pathname === `/${locale}/`) return '/';
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** Format a number (or numeric string) using the locale's digit style. */
export function formatNumber(value: number | string, style: DigitStyle = 'latin'): string {
  const text = String(value);
  if (style !== 'fa') return text;
  return text.replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

export { en, fa };
export type { UiStrings, DigitStyle };
