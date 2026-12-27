#!/usr/bin/env node
/**
 * Content integrity checks. Runs without Astro so it is fast in CI and before
 * committing:  npm run test:content            (every locale, plus parity)
 *              node scripts/check-content.mjs fa  (one locale only)
 *
 * For each locale it validates:
 *  - eight chapters numbered 0..7, unique slugs, total time of 240 minutes
 *  - frontmatter completeness and quiz answer bounds
 *  - MDX component usage (known components only, no leftover {{placeholders}})
 *  - every <Term id="..."> resolves to a glossary entry
 *  - every glossary entry is used somewhere, related ids resolve, no self-links
 * When checking all locales it also verifies that every translation mirrors the
 * English structure: same chapter numbers, slugs, minutes, quiz ids/answers,
 * checklist/practice ids, glossary ids and glossary relations.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chaptersRoot = join(root, 'src', 'content', 'chapters');
const glossaryRoot = join(root, 'src', 'content', 'glossary');

const PRIMARY_LOCALE = 'en';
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
  'AeroInspectScene',
  'WingModel3D',
  'ConfigPipeline',
  'ConfigMorph',
  'ContextStack3D',
  'HumanGate',
  'RouteInspection',
  'LoopRace',
  'GimbalPath3D',
  'Workbench',
  'CompactionDemo',
  'MemorySorter',
  'MemoryFailures',
  'TokenShelf3D',
  'OrchestratorFlow',
  'TopologyCompare',
  'HandoffPacket',
  'SimPilotFlow',
  'AgentGraph3D',
  'RolloutDemo',
  'CheckpointRecovery',
  'IdempotencyDemo',
  'BudgetMeter',
  'PermissionGate',
  'DeploymentTopology3D',
  'EvalHarness',
  'RegressionDiff',
  'MetricsDistribution',
  'IncidentToRegression',
  'FailureTaxonomyMap',
  'EndToEndRun',
  'DigitalTwin3D',
  'InteropPorts',
  'LabLink',
]);

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function parseFrontmatter(text, file, locale) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    fail(`[${locale}] ${file}: missing YAML frontmatter`);
    return null;
  }
  try {
    return parseYaml(match[1]);
  } catch (error) {
    fail(`[${locale}] ${file}: invalid YAML frontmatter — ${error.message}`);
    return null;
  }
}

function readJson(file, locale) {
  if (!existsSync(file)) {
    fail(`[${locale}] missing glossary file: ${file}`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`[${locale}] glossary file is not valid JSON — ${error.message}`);
    return null;
  }
}

function checkLocale(locale) {
  const chaptersDir = join(chaptersRoot, locale);
  const glossaryFile = join(glossaryRoot, `${locale}.json`);
  const tag = `[${locale}]`;

  if (!existsSync(chaptersDir)) {
    fail(`${tag} missing chapters directory: ${chaptersDir}`);
    return null;
  }

  /* ---------------- Glossary ---------------- */
  let glossary = readJson(glossaryFile, locale);
  if (glossary !== null && !Array.isArray(glossary)) {
    fail(`${tag} glossary: expected a JSON array of terms`);
    glossary = [];
  }
  glossary ??= [];

  const glossaryById = new Map();
  for (const [index, term] of glossary.entries()) {
    const where = `${tag} glossary[${index}] (${term?.id ?? 'no id'})`;
    for (const field of ['id', 'term', 'category', 'definition']) {
      if (typeof term?.[field] !== 'string' || term[field].trim() === '') {
        fail(`${where}: missing or empty "${field}"`);
      }
    }
    if (term?.id) {
      if (!/^[a-z0-9-]+$/.test(term.id)) fail(`${where}: id must be kebab-case`);
      if (glossaryById.has(term.id)) fail(`${where}: duplicate glossary id`);
      glossaryById.set(term.id, term);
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
    if (!('related' in term)) warn(`${tag} glossary: "${term.id}" has no related ids`);
  }

  /* ---------------- Chapters ---------------- */
  const files = readdirSync(chaptersDir)
    .filter((name) => name.endsWith('.mdx'))
    .sort();

  if (files.length !== EXPECTED_CHAPTERS) {
    fail(`${tag} expected ${EXPECTED_CHAPTERS} chapters, found ${files.length}: ${files.join(', ')}`);
  }

  const seenNums = new Map();
  const seenSlugs = new Map();
  const usedTerms = new Map();
  let totalMinutes = 0;
  const chaptersMeta = new Map(); // num -> structural fingerprint for parity checks
  const storageIds = new Map(); // PracticePad / Checklist id -> file

  for (const file of files) {
    const path = join(chaptersDir, file);
    const text = readFileSync(path, 'utf8');
    const data = parseFrontmatter(text, file, locale);
    const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
    const openTags = [...body.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)].map((m) => m[1]);
    const componentTags = openTags.filter((tagName) => tagName !== 'Term').sort();

    if (data) {
      const num = data.num;
      if (!Number.isInteger(num) || num < 0 || num > 7) {
        fail(`${tag} ${file}: "num" must be an integer 0..7`);
      } else {
        if (seenNums.has(num)) fail(`${tag} ${file}: duplicate chapter number ${num} (also in ${seenNums.get(num)})`);
        seenNums.set(num, file);
        const expectedFile = `${num}-${data.slug}.mdx`;
        if (file !== expectedFile) {
          fail(`${tag} ${file}: file name should be "${expectedFile}" to match frontmatter num/slug`);
        }
      }

      if (typeof data.slug !== 'string' || !/^[a-z0-9-]+$/.test(data.slug)) {
        fail(`${tag} ${file}: "slug" must be kebab-case`);
      } else if (seenSlugs.has(data.slug)) {
        fail(`${tag} ${file}: duplicate slug "${data.slug}" (also in ${seenSlugs.get(data.slug)})`);
      } else {
        seenSlugs.set(data.slug, file);
      }

      if (!Number.isInteger(data.minutes) || data.minutes <= 0) {
        fail(`${tag} ${file}: "minutes" must be a positive integer`);
      } else {
        totalMinutes += data.minutes;
      }

      for (const field of ['title', 'shortTitle', 'summary']) {
        if (typeof data[field] !== 'string' || data[field].trim().length < 5) {
          fail(`${tag} ${file}: "${field}" is missing or too short`);
        }
      }

      if (!Array.isArray(data.objectives) || data.objectives.length < 3) {
        fail(`${tag} ${file}: needs at least 3 learning objectives`);
      } else {
        data.objectives.forEach((objective, i) => {
          if (typeof objective !== 'string' || objective.trim().length < 15) {
            fail(`${tag} ${file}: objective ${i + 1} is empty or too short`);
          }
        });
      }

      const quizMeta = [];
      if (!Array.isArray(data.quiz) || data.quiz.length < 2) {
        fail(`${tag} ${file}: needs at least 2 quiz questions`);
      } else {
        const questionIds = new Set();
        data.quiz.forEach((question, qi) => {
          const qid = `quiz[${qi}]${question?.id ? ` (${question.id})` : ''}`;
          if (!question?.id) fail(`${tag} ${file} ${qid}: missing id`);
          else if (questionIds.has(question.id)) fail(`${tag} ${file} ${qid}: duplicate question id`);
          else questionIds.add(question.id);
          if (typeof question?.prompt !== 'string' || question.prompt.trim().length < 10) {
            fail(`${tag} ${file} ${qid}: prompt is missing or too short`);
          }
          let optionCount = 0;
          if (!Array.isArray(question?.options) || question.options.length < 3) {
            fail(`${tag} ${file} ${qid}: needs at least 3 options`);
          } else {
            optionCount = question.options.length;
            if (new Set(question.options).size !== question.options.length) {
              fail(`${tag} ${file} ${qid}: duplicate options`);
            }
            if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length) {
              fail(`${tag} ${file} ${qid}: answer index ${question.answer} is out of range`);
            }
          }
          if (typeof question?.explain !== 'string' || question.explain.trim().length < 20) {
            fail(`${tag} ${file} ${qid}: explain is missing or too short`);
          }
          // Balance check: the correct answer should not usually be the longest option.
          // Flag when the correct option is > 1.6x the average length of the distractors.
          if (Array.isArray(question?.options) && question.options.length >= 3) {
            const correctLen = question.options[question.answer].length;
            const distractorLens = question.options
              .map((o, i) => i === question.answer ? 0 : o.length)
              .filter((l) => l > 0);
            if (distractorLens.length > 0) {
              const avgDistractor =
                distractorLens.reduce((a, b) => a + b, 0) / distractorLens.length;
              if (correctLen > avgDistractor * 1.6) {
                warn(
                  `${tag} ${file} ${qid}: correct answer is ${Math.round(
                    (correctLen / avgDistractor) * 10
                  ) / 10}x the average distractor length — consider balancing option lengths`,
                );
              }
            }
          }
          quizMeta.push({ id: question?.id, answer: question?.answer, options: optionCount });
        });
      }

      chaptersMeta.set(num, {
        file,
        slug: data.slug,
        minutes: data.minutes,
        objectives: Array.isArray(data.objectives) ? data.objectives.length : 0,
        quiz: quizMeta,
        components: componentTags,
      });
    }

    // Leftover template markers from drafting.
    if (/\{\{/.test(body)) fail(`${tag} ${file}: leftover {{...}} placeholder in body`);

    // Component usage.
    const closingTags = [...body.matchAll(/<\/([A-Z][A-Za-z0-9]*)>/g)].map((m) => m[1]);
    for (const tagName of [...openTags, ...closingTags]) {
      if (!ALLOWED_COMPONENTS.has(tagName)) {
        fail(`${tag} ${file}: unknown component <${tagName}> (allowed: ${[...ALLOWED_COMPONENTS].join(', ')})`);
      }
    }

    // Glossary term usage.
    const termUses = [...body.matchAll(/<Term\b([^>]*)>/g)];
    for (const use of termUses) {
      const idMatch = use[1].match(/\bid=(?:"([^"]+)"|'([^']+)'|\{\s*["']([^"']+)["']\s*\})/);
      if (!idMatch) {
        fail(`${tag} ${file}: <Term> is missing an id attribute`);
        continue;
      }
      const id = idMatch[1] ?? idMatch[2] ?? idMatch[3];
      if (!glossaryById.has(id)) {
        fail(`${tag} ${file}: <Term id="${id}"> does not exist in glossary/${locale}.json`);
      } else {
        usedTerms.set(id, (usedTerms.get(id) ?? 0) + 1);
      }
    }
    // Catch <Term> typos like <term id="..."> or closing mismatches.
    if (/<term\b/.test(body)) fail(`${tag} ${file}: lowercase <term> found; use <Term id="...">`);

    // Practice pads and checklists become localStorage keys, so ids must be unique per locale.
    for (const m of body.matchAll(/<(?:PracticePad|Checklist)\b[^>]*?\bid=["']([^"']+)["']/g)) {
      const id = m[1];
      if (storageIds.has(id)) {
        fail(`${tag} ${file}: storage id "${id}" is already used in ${storageIds.get(id)}`);
      } else {
        storageIds.set(id, file);
      }
    }

    // Chapter-specific expectations.
    if (data?.num === 0 && !/<CourseMap\b/.test(body)) {
      fail(`${tag} ${file}: chapter 0 should embed <CourseMap />`);
    }
    if (/<CompareToggle\b/.test(body)) {
      if (!/slot="a"/.test(body) || !/slot="b"/.test(body)) {
        fail(`${tag} ${file}: <CompareToggle> needs both slot="a" and slot="b" blocks`);
      }
    }
    if (/<Diagnose\b/.test(body)) {
      for (const diagnose of body.matchAll(/<Diagnose\b[\s\S]*?\/>/g)) {
        if (!/options=\{\[/.test(diagnose[0]) || !/answer=\{/.test(diagnose[0])) {
          warn(`${tag} ${file}: a <Diagnose> block may be missing options={[...]} or answer={n}`);
        }
      }
    }
  }

  // Chapter numbering must be exactly 0..N-1.
  for (let n = 0; n < EXPECTED_CHAPTERS; n += 1) {
    if (!seenNums.has(n)) fail(`${tag} missing chapter number ${n}`);
  }
  if (totalMinutes !== EXPECTED_MINUTES) {
    fail(`${tag} chapter minutes sum to ${totalMinutes}; expected ${EXPECTED_MINUTES}`);
  }

  // Every glossary term should be linked at least once from chapter content.
  const unused = glossary.filter((t) => t.id && !usedTerms.has(t.id)).map((t) => t.id);
  if (unused.length > 0) {
    fail(`${tag} glossary terms never referenced with <Term id="...">: ${unused.join(', ')}`);
  }

  const termUseReport = [...usedTerms.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => `${id}×${count}`)
    .join(', ');

  return {
    locale,
    fileCount: files.length,
    totalMinutes,
    termCount: glossary.length,
    termUseReport,
    chaptersMeta,
    glossary,
    storageIds,
  };
}

/** Compare a translated locale's structure with the English source. */
function checkParity(locale, result, primary) {
  const tag = `[${locale}]`;
  for (const [num, base] of primary.chaptersMeta) {
    const other = result.chaptersMeta.get(num);
    if (!other) continue; // already reported as a missing chapter
    if (other.slug !== base.slug) {
      fail(`${tag} chapter ${num}: slug "${other.slug}" differs from en "${base.slug}"`);
    }
    if (other.minutes !== base.minutes) {
      fail(`${tag} chapter ${num}: minutes ${other.minutes} differs from en ${base.minutes}`);
    }
    if (other.objectives !== base.objectives) {
      warn(`${tag} chapter ${num}: ${other.objectives} objectives vs ${base.objectives} in en`);
    }
    if ((other.components ?? []).join(',') !== (base.components ?? []).join(',')) {
      fail(
        `${tag} chapter ${num}: MDX components differ from en` +
          ` (en: ${(base.components ?? []).join(' ') || 'none'}; ${locale}: ${(other.components ?? []).join(' ') || 'none'})`,
      );
    }
    if (other.quiz.length !== base.quiz.length) {
      fail(`${tag} chapter ${num}: ${other.quiz.length} quiz questions vs ${base.quiz.length} in en`);
    } else {
      base.quiz.forEach((baseQ, i) => {
        const otherQ = other.quiz[i];
        if (otherQ.id !== baseQ.id) {
          fail(`${tag} chapter ${num}: quiz[${i}] id "${otherQ.id}" differs from en "${baseQ.id}"`);
        }
        if (otherQ.answer !== baseQ.answer || otherQ.options !== baseQ.options) {
          warn(
            `${tag} chapter ${num} quiz (${otherQ.id}): answer/options layout differs from en ` +
              `(en: ${baseQ.answer}/${baseQ.options}, ${locale}: ${otherQ.answer}/${otherQ.options}) — check that the translation is still correct`,
          );
        }
      });
    }
  }

  // Same storage ids so a learner switching languages keeps practice drafts and ticks.
  for (const [id, baseFile] of primary.storageIds) {
    if (!result.storageIds.has(id)) {
      fail(`${tag} missing PracticePad/Checklist id "${id}" (used in en ${baseFile})`);
    }
  }
  for (const [id, file] of result.storageIds) {
    if (!primary.storageIds.has(id)) {
      fail(`${tag} ${file}: storage id "${id}" does not exist in en`);
    }
  }

  // Glossary must mirror the English ids, order-independent, with the same relations.
  const primaryById = new Map(primary.glossary.map((t) => [t.id, t]));
  const otherById = new Map(result.glossary.map((t) => [t.id, t]));
  for (const [id, baseTerm] of primaryById) {
    const other = otherById.get(id);
    if (!other) {
      fail(`${tag} glossary is missing term id "${id}"`);
      continue;
    }
    const a = [...(baseTerm.related ?? [])].sort().join(',');
    const b = [...(other.related ?? [])].sort().join(',');
    if (a !== b) fail(`${tag} glossary "${id}": related [${b}] differs from en [${a}]`);
  }
  for (const id of otherById.keys()) {
    if (!primaryById.has(id)) fail(`${tag} glossary has extra term id "${id}" not in en`);
  }
}

/* ------------------------------------------------------------------ */
/* Run                                                                 */
/* ------------------------------------------------------------------ */
const requested = process.argv[2];
const available = existsSync(chaptersRoot)
  ? readdirSync(chaptersRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  : [];
const localesToCheck = requested ? [requested] : available;

if (requested && !available.includes(requested)) {
  console.error(`No chapters directory for locale "${requested}" under src/content/chapters/`);
  process.exit(1);
}

const results = new Map();
for (const locale of localesToCheck) {
  const result = checkLocale(locale);
  if (result) results.set(locale, result);
}

const primary = results.get(PRIMARY_LOCALE);
if (primary) {
  for (const [locale, result] of results) {
    if (locale !== PRIMARY_LOCALE) checkParity(locale, result, primary);
  }
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */
if (warnings.length > 0) {
  console.log(`Content warnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  ! ${w}`);
}

if (errors.length > 0) {
  console.error(`\nContent check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

for (const result of results.values()) {
  console.log(
    `Content OK [${result.locale}] · ${result.fileCount} chapters · ${result.totalMinutes} min · ` +
      `${result.termCount} glossary terms, all linked (top: ${result.termUseReport || 'n/a'})`,
  );
}
if (!primary && !requested) {
  console.log('Note: English (en) content was not among the checked locales; parity checks skipped.');
}
if (warnings.length > 0) process.exitCode = 0;
