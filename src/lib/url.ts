/**
 * Build an internal URL that respects Astro's configured `base`
 * (e.g. `/Agentic-AI-Architecture/` on GitHub project pages).
 */
export function href(path = '/'): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  if (!path || path === '/') return `${normalizedBase}/` || '/';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

/** Same as href(), but keeps in-page hashes and absolute URLs untouched. */
export function linkUrl(value: string): string {
  if (/^(https?:|mailto:|tel:|#)/.test(value)) return value;
  return href(value);
}
