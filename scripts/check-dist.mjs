#!/usr/bin/env node
/**
 * Post-build smoke check. Run after `astro build`:
 *   npm run smoke
 *
 * Verifies that:
 *  - every expected route was emitted for every locale (chapter 0 at the
 *    locale root, chapters 1..7 under chapters/<slug>/, glossary, progress)
 *    plus the shared 404.html
 *  - every internal href/src resolves to a file inside dist/ under the configured base
 *  - the client JSON island, bundled script, quiz markup and glossary popovers are present
 *  - each locale's entry page declares the right lang/dir and a language switch link
 *
 * Run it with the same BASE_PATH you built with, e.g. BASE_PATH=/Agent/ npm run smoke.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const chaptersRoot = join(root, 'src', 'content', 'chapters');

const LOCALE_ATTRS = {
  en: { lang: 'en', dir: 'ltr' },
  fa: { lang: 'fa', dir: 'rtl' },
};

function normalizeBase(value) {
  if (!value || value === '/') return '/';
  let base = value.startsWith('/') ? value : `/${value}`;
  if (!base.endsWith('/')) base += '/';
  return base;
}
const base = normalizeBase(process.env.BASE_PATH || '/');

const errors = [];
const fail = (msg) => errors.push(msg);

if (!existsSync(dist)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const locales = readdirSync(chaptersRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

/* Expected routes ---------------------------------------------------- */
const expected = new Set(['404.html']);
for (const locale of locales) {
  const prefix = locale === 'en' ? '' : `${locale}/`;
  expected.add(`${prefix}index.html`);
  expected.add(`${prefix}glossary/index.html`);
  expected.add(`${prefix}progress/index.html`);

  const chaptersDir = join(chaptersRoot, locale);
  for (const file of readdirSync(chaptersDir).filter((f) => f.endsWith('.mdx'))) {
    const text = readFileSync(join(chaptersDir, file), 'utf8');
    const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!fm) continue;
    const data = parseYaml(fm[1]);
    if (data.num !== 0) expected.add(`${prefix}chapters/${data.slug}/index.html`);
  }
}
for (const rel of expected) {
  if (!existsSync(join(dist, rel))) fail(`missing built page: ${rel}`);
}

/* HTML link check ---------------------------------------------------- */
function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === '_astro' || entry === '.prerender') continue;
      out.push(...walk(full));
    } else if (entry.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

function resolvesUnderDist(pathname) {
  // pathname is the base-stripped URL path, e.g. "chapters/x/" or "favicon.svg".
  let clean;
  try {
    clean = decodeURIComponent(pathname);
  } catch {
    clean = pathname;
  }
  const candidates = [];
  if (clean.endsWith('/')) candidates.push(join(dist, clean, 'index.html'));
  else {
    candidates.push(join(dist, clean));
    candidates.push(join(dist, clean, 'index.html'));
  }
  return candidates.some((candidate) => {
    if (!candidate.startsWith(dist)) return false;
    return existsSync(candidate) && statSync(candidate).isFile();
  });
}

const htmlFiles = walk(dist);
let checkedRefs = 0;
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const rel = relative(dist, file).split(sep).join('/');
  const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const raw of refs) {
    if (/^(?:[a-z]+:|\/\/|#)/i.test(raw)) continue;
    if (raw.startsWith('data:')) continue;
    const [pathAndQuery] = raw.split('#');
    const [pathname] = pathAndQuery.split('?');
    if (!pathname) continue;
    if (!pathname.startsWith('/')) {
      // Relative links are not emitted by this site's helpers; flag them so base handling stays centralized.
      fail(`${rel}: relative link "${raw}" — use href()/chapterHref() so the base path is applied`);
      continue;
    }
    checkedRefs += 1;
    if (base !== '/' && !pathname.startsWith(base)) {
      fail(`${rel}: link "${raw}" does not start with base "${base}"`);
      continue;
    }
    const stripped = base === '/' ? pathname.slice(1) : pathname.slice(base.length);
    if (!resolvesUnderDist(stripped)) {
      fail(`${rel}: link "${raw}" does not resolve to a built file in dist/`);
    }
  }
}

/* Per-locale entry page checks --------------------------------------- */
for (const locale of locales) {
  const prefix = locale === 'en' ? '' : `${locale}/`;
  const entryFile = join(dist, `${prefix}index.html`);
  if (!existsSync(entryFile)) continue;
  const html = readFileSync(entryFile, 'utf8');
  const attrs = LOCALE_ATTRS[locale];

  if (!html.includes('id="site-data"')) fail(`${prefix}index.html: missing #site-data JSON island`);
  if (!html.includes(`src="${base}_astro/`)) {
    fail(`${prefix}index.html: bundled script not prefixed with base "${base}"`);
  }
  if (!html.includes('class="gterm-btn"')) fail(`${prefix}index.html: glossary popovers were not rendered`);
  if (!html.includes('data-quiz')) fail(`${prefix}index.html: quiz markup was not rendered`);
  if (!html.includes('data-lang-switch')) fail(`${prefix}index.html: missing language switch link`);
  if (attrs) {
    const htmlTag = html.match(/<html\b[^>]*>/)?.[0] ?? '';
    if (!htmlTag.includes(`lang="${attrs.lang}"`)) fail(`${prefix}index.html: <html> is missing lang="${attrs.lang}"`);
    if (!htmlTag.includes(`dir="${attrs.dir}"`)) fail(`${prefix}index.html: <html> is missing dir="${attrs.dir}"`);
  }
}

/* Report ------------------------------------------------------------- */
if (errors.length > 0) {
  console.error(`\nDist smoke check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(
  `Dist OK · ${expected.size} expected pages present · ${htmlFiles.length} HTML files · ` +
    `${checkedRefs} internal links checked · locales: ${locales.join(', ')} · base "${base}"`,
);
