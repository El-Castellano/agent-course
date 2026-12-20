#!/usr/bin/env node
/**
 * Content integrity checks. Runs without Astro so it is fast in CI and in
 * pre-commit hooks:  npm run test:content
 *
 * Validates the English release:
 *  - eight chapters numbered 0..7, unique slugs, total time of 240 minutes
 *  - frontmatter completeness and quiz answer bounds
 *  - MDX component usage (known components only, no leftover {{placeholders}})
 *  - every <Term id="..."> resolves to a glossary entry
 *  - every glossary entry is used somewhere, related ids resolve, no self-links
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const locale = process.argv[2] ?? 'en';
const chaptersDir = join(root, 'src', 'content', 'chapters', locale);
const glossaryFile = join(root, 'src', 'content', 'glossary', `${locale}.json`);

const EXPECTED_CHAPTERS = 8;
const EXPECTED_MINUTES = 240;

const ALLOWED_COMPONENTS = new Set([
  'KeyIdea',
  'Note',
  'Analogy',
  'Pitfall',
  'Term',
  'Disclosure',
  'CompareToggle',
  'Diagnose',
  'PracticePad',
  'CourseMap',
  'LoopDiagram',
  'ContextAssembly',
  'Checklist',
]);

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function parseFrontmatter(text, file) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    fail(`${file}: missing YAML frontmatter`);
    return null;
  }
  try {
    return parseYaml(match[1]);
  } catch (error) {
    fail(`${file}: invalid YAML frontmatter — ${error.message}`);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Glossary                                                            */
/* ------------------------------------------------------------------ */
if (!existsSync(glossaryFile)) {
  console.error(`Missing glossary file: ${glossaryFile}`);
  process.exit(1);
}

let glossary = [];
try {
  glossary = JSON.parse(readFileSync(glossaryFile, 'utf8'));
} catch (error) {
  fail(`glossary/${locale}.json: invalid JSON — ${error.message}`);
}
if (!Array.isArray(glossary)) {
  fail(`glossary/${locale}.json: expected a JSON array of terms`);
  glossary = [];
}

const glossaryById = new Map();
const glossaryCategories = new Set();
for (const [index, term] of glossary.entries()) {
  const where = `glossary[${index}] (${term?.id ?? 'no id'})`;
  for (const field of ['id', 'term', 'category', 'definition']) {
    if (typeof term?.[field] !== 'string' || term[field].trim() === '') {
      fail(`${where}: missing or empty "${field}"`);
    }
  }
  if (term?.id) {
    if (!/^[a-z0-9-]+$/.test(term.id)) fail(`${where}: id must be kebab-case`);
    if (glossaryById.has(term.id)) fail(`${where}: duplicate glossary id`);
    glossaryById.set(term.id, term);
    glossaryCategories.add(term.category);
  }
  if (term?.related !== undefined) {
    if (!Array.isArray(term.related)) {
      fail(`${where}: "related" must be an array`);
    } else {
      for (const rel of term.related) {
        if (rel === term.id) fail(`${where}: related entry points to itself`);
        else if (!glossary.some((t) => t.id === rel)) {
          fail(`${where}: related id "${rel}" does not exist`);
        }
      }
    }
  }
}
for (const term of glossary) {
  if (!("related" in term)) warn(`glossary: "${term.id}" has no related ids`);
}

/* ------------------------------------------------------------------ */
/* Chapters                                                            */
/* ------------------------------------------------------------------ */
if (!existsSync(chaptersDir)) {
  console.error(`Missing chapters directory: ${chaptersDir}`);
  process.exit(1);
}

const files = readdirSync(chaptersDir)
  .filter((name) => name.endsWith('.mdx'))
  .sort();

if (files.length !== EXPECTED_CHAPTERS) {
  fail(`expected ${EXPECTED_CHAPTERS} chapters for "${locale}", found ${files.length}: ${files.join(', ')}`);
}

const seenNums = new Map();
const seenSlugs = new Map();
const usedTerms = new Map();
let totalMinutes = 0;

for (const file of files) {
  const path = join(chaptersDir, file);
  const text = readFileSync(path, 'utf8');
  const data = parseFrontmatter(text, file);
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');

  if (data) {
    const num = data.num;
    if (!Number.isInteger(num) || num < 0 || num > 7) {
      fail(`${file}: "num" must be an integer 0..7`);
    } else {
      if (seenNums.has(num)) fail(`${file}: duplicate chapter number ${num} (also in ${seenNums.get(num)})`);
      seenNums.set(num, file);
      const expectedFile = `${num}-${data.slug}.mdx`;
      if (file !== expectedFile) {
        fail(`${file}: file name should be "${expectedFile}" to match frontmatter num/slug`);
      }
    }

    if (typeof data.slug !== 'string' || !/^[a-z0-9-]+$/.test(data.slug)) {
      fail(`${file}: "slug" must be kebab-case`);
    } else if (seenSlugs.has(data.slug)) {
      fail(`${file}: duplicate slug "${data.slug}" (also in ${seenSlugs.get(data.slug)})`);
    } else {
      seenSlugs.set(data.slug, file);
    }

    if (!Number.isInteger(data.minutes) || data.minutes <= 0) {
      fail(`${file}: "minutes" must be a positive integer`);
    } else {
      totalMinutes += data.minutes;
    }

    for (const field of ['title', 'shortTitle', 'summary']) {
      if (typeof data[field] !== 'string' || data[field].trim().length < 5) {
        fail(`${file}: "${field}" is missing or too short`);
      }
    }

    if (!Array.isArray(data.objectives) || data.objectives.length < 3) {
      fail(`${file}: needs at least 3 learning objectives`);
    } else {
      data.objectives.forEach((objective, i) => {
        if (typeof objective !== 'string' || objective.trim().length < 15) {
          fail(`${file}: objective ${i + 1} is empty or too short`);
        }
      });
    }

    if (!Array.isArray(data.quiz) || data.quiz.length < 2) {
      fail(`${file}: needs at least 2 quiz questions`);
    } else {
      const questionIds = new Set();
      data.quiz.forEach((question, qi) => {
        const qid = `quiz[${qi}]${question?.id ? ` (${question.id})` : ''}`;
        if (!question?.id) fail(`${file} ${qid}: missing id`);
        else if (questionIds.has(question.id)) fail(`${file} ${qid}: duplicate question id`);
        else questionIds.add(question.id);
        if (typeof question?.prompt !== 'string' || question.prompt.trim().length < 10) {
          fail(`${file} ${qid}: prompt is missing or too short`);
        }
        if (!Array.isArray(question?.options) || question.options.length < 3) {
          fail(`${file} ${qid}: needs at least 3 options`);
        } else {
          if (new Set(question.options).size !== question.options.length) {
            fail(`${file} ${qid}: duplicate options`);
          }
          if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length) {
            fail(`${file} ${qid}: answer index ${question.answer} is out of range`);
          }
        }
        if (typeof question?.explain !== 'string' || question.explain.trim().length < 20) {
          fail(`${file} ${qid}: explain is missing or too short`);
        }
      });
    }
  }

  // Leftover template markers from drafting.
  if (/\{\{/.test(body)) fail(`${file}: leftover {{...}} placeholder in body`);

  // Component usage.
  const openTags = [...body.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)].map((m) => m[1]);
  const closingTags = [...body.matchAll(/<\/([A-Z][A-Za-z0-9]*)>/g)].map((m) => m[1]);
  for (const tag of [...openTags, ...closingTags]) {
    if (!ALLOWED_COMPONENTS.has(tag)) {
      fail(`${file}: unknown component <${tag}> (allowed: ${[...ALLOWED_COMPONENTS].join(', ')})`);
    }
  }

  // Glossary term usage.
  const termUses = [...body.matchAll(/<Term\b([^>]*)>/g)];
  for (const use of termUses) {
    const idMatch = use[1].match(/\bid=(?:"([^"]+)"|'([^']+)'|\{\s*["']([^"']+)["']\s*\})/);
    if (!idMatch) {
      fail(`${file}: <Term> is missing an id attribute`);
      continue;
    }
    const id = idMatch[1] ?? idMatch[2] ?? idMatch[3];
    if (!glossaryById.has(id)) {
      fail(`${file}: <Term id="${id}"> does not exist in glossary/${locale}.json`);
    } else {
      usedTerms.set(id, (usedTerms.get(id) ?? 0) + 1);
    }
  }
  // Catch <Term> typos like <term id="..."> or closing mismatches.
  if (/<term\b/.test(body)) fail(`${file}: lowercase <term> found; use <Term id="...">`);

  // Chapter-specific expectations.
  if (data?.num === 0 && !/<CourseMap\b/.test(body)) {
    fail(`${file}: chapter 0 should embed <CourseMap />`);
  }
  if (/<CompareToggle\b/.test(body)) {
    if (!/slot="a"/.test(body) || !/slot="b"/.test(body)) {
      fail(`${file}: <CompareToggle> needs both slot="a" and slot="b" blocks`);
    }
  }
  if (/<Diagnose\b/.test(body)) {
    for (const diagnose of body.matchAll(/<Diagnose\b[\s\S]*?\/>/g)) {
      if (!/options=\{\[/.test(diagnose[0]) || !/answer=\{/.test(diagnose[0])) {
        warn(`${file}: a <Diagnose> block may be missing options={[...]} or answer={n}`);
      }
    }
  }
}

// Chapter numbering must be exactly 0..N-1.
for (let n = 0; n < EXPECTED_CHAPTERS; n += 1) {
  if (!seenNums.has(n)) fail(`missing chapter number ${n} in ${locale}`);
}
if (totalMinutes !== EXPECTED_MINUTES) {
  fail(`chapter minutes sum to ${totalMinutes}; expected ${EXPECTED_MINUTES}`);
}

// Every glossary term should be linked at least once from chapter content.
const unused = glossary.filter((t) => t.id && !usedTerms.has(t.id)).map((t) => t.id);
if (unused.length > 0) {
  fail(`glossary terms never referenced with <Term id="...">: ${unused.join(', ')}`);
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */
const termUseReport = [...usedTerms.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .map(([id, count]) => `${id}×${count}`)
  .join(', ');

if (warnings.length > 0) {
  console.log(`Content warnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  ! ${w}`);
}

if (errors.length > 0) {
  console.error(`\nContent check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(
  `Content OK · ${files.length} chapters · ${totalMinutes} min · ` +
    `${glossary.length} glossary terms, all linked (top: ${termUseReport || 'n/a'})`,
);
if (warnings.length > 0) process.exitCode = 0;
