import { defaultLocale, isLocale, localizePath, stripLocale, type Locale } from '../i18n';

function basePrefix(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

/**
 * Build an internal URL that respects both Astro's configured `base`
 * (e.g. `/Agent/` on GitHub project pages) and the active locale:
 *   href('/glossary/', 'en') -> /Agent/glossary/
 *   href('/glossary/', 'fa') -> /Agent/fa/glossary/
 */
export function href(path: string, locale: Locale = defaultLocale): string {
  const normalizedBase = basePrefix();
  return `${normalizedBase}${localizePath(path, locale)}` || '/';
}

/** Same as href(), but keeps in-page hashes and absolute URLs untouched. */
export function linkUrl(value: string, locale: Locale = defaultLocale): string {
  if (/^(https?:|mailto:|tel:|#)/.test(value)) return value;
  return href(value, locale);
}

/** Strip the configured base path from a URL pathname. */
export function stripBase(pathname: string): string {
  const normalizedBase = basePrefix();
  if (!normalizedBase) return pathname || '/';
  if (pathname === normalizedBase) return '/';
  if (pathname.startsWith(`${normalizedBase}/`)) return pathname.slice(normalizedBase.length);
  return pathname;
}

/** Resolve the active locale from the page URL (English is the fallback). */
export function localeFromUrl(url: URL): Locale {
  const segment = stripBase(url.pathname).split('/').filter(Boolean)[0];
  return isLocale(segment) ? segment : defaultLocale;
}

/**
 * Locale-neutral path for the current page, always with a trailing slash:
 *   /chapters/core-loop-designs/      -> /chapters/core-loop-designs/
 *   /Agent/fa/glossary/               -> /glossary/
 * Used for the language switch and hreflang alternates.
 */
export function neutralPathFromUrl(url: URL): string {
  let neutral = stripLocale(stripBase(url.pathname) || '/');
  if (!neutral.startsWith('/')) neutral = `/${neutral}`;
  if (!neutral.endsWith('/') && !/\.[a-z0-9]+$/i.test(neutral)) neutral = `${neutral}/`;
  return neutral;
}
