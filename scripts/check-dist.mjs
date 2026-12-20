#!/usr/bin/env node
/**
 * Post-build smoke check. Run after `astro build`:
 *   npm run smoke
 *
 * Verifies that:
 *  - all expected routes were emitted (chapter 0, chapters 1..7, glossary, progress, 404)
 *  - every internal href/src resolves to a file inside dist/ under the configured base
 *  - the client JSON island and the bundled script are present
 *
 * Run it with the same BASE_PATH you built with, e.g. BASE_PATH=/Agent/ npm run smoke.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const locale = process.env.SMOKE_LOCALE ?? 'en';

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

/* Expected routes ---------------------------------------------------- */
const chaptersDir = join(root, 'src', 'content', 'chapters', locale);
const chapterFiles = readdirSync(chaptersDir).filter((f) => f.endsWith('.mdx'));
const expected = new Set([
  'index.html',
  'glossary/index.html',
  'progress/index.html',
  '404.html',
]);
for (const file of chapterFiles) {
  const text = readFileSync(join(chaptersDir, file), 'utf8');
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) continue;
  const data = parseYaml(fm[1]);
  if (data.num === 0) expected.add('index.html');
  else expected.add(`chapters/${data.slug}/index.html`);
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

/* JSON island and script presence ------------------------------------ */
const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8');
if (!indexHtml.includes('id="site-data"')) fail('index.html: missing #site-data JSON island');
if (!indexHtml.includes(`src="${base}_astro/`)) fail(`index.html: bundled script not prefixed with base "${base}"`);
if (!indexHtml.includes('class="gterm-btn"')) fail('index.html: glossary popovers were not rendered');
if (!indexHtml.includes('data-quiz')) fail('index.html: quiz markup was not rendered');

/* Report ------------------------------------------------------------- */
if (errors.length > 0) {
  console.error(`\nDist smoke check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(
  `Dist OK · ${expected.size} expected pages present · ${htmlFiles.length} HTML files · ` +
    `${checkedRefs} internal links checked · base "${base}"`,
);
