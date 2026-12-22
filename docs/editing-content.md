# Editing content

All course content is plain Markdown/MDX and JSON. You do not need to touch components or the client script to edit chapters, quizzes, or glossary entries.

## Where things live

| What | Where |
| --- | --- |
| Chapters (English) | `src/content/chapters/en/<num>-<slug>.mdx` |
| Chapters (Farsi) | `src/content/chapters/fa/<num>-<slug>.mdx` (same file names) |
| Chapter schema | `src/content.config.ts` |
| Glossary (English / Farsi) | `src/content/glossary/en.json`, `src/content/glossary/fa.json` |
| UI labels and client strings | `src/i18n/en.ts` (shape), `src/i18n/fa.ts` (Farsi) |
| Chapter layout / quiz rendering | `src/components/ChapterView.astro`, `CheckUnderstanding.astro` |
| MDX components | `src/components/*.astro` (labels come from the locale dictionary) |
| Shared page bodies | `src/views/*.astro`, wrapped by `src/pages/…` and `src/pages/fa/…` |

## Adding or editing a chapter

1. Create or edit a file named `<num>-<slug>.mdx` in `src/content/chapters/en/` — and make the matching edit in `src/content/chapters/fa/` when the change is structural (see [Translating and parity](#translating-and-parity)). The filename must match the frontmatter `num` and `slug`; the content check enforces this.
2. Fill in the frontmatter (see below).
3. Write the body in Markdown and use the interactive components where they help.
4. Run `npm run test:content` and `npm run dev` to check your work.

Chapter 0 is special: its route is the locale root (`/` for English, `/fa/` for Farsi), not `/chapters/...`; it is expected to include `<CourseMap />`, and `num` must be `0`. Chapters 1–7 are generated at `/chapters/<slug>/` (English) and `/fa/chapters/<slug>/` (Farsi).

### Frontmatter reference

```yaml
---
num: 1                      # integer 0..7, unique
slug: agent-as-configured-system   # kebab-case, unique; also the URL segment (chapter 0 is still served at /)
minutes: 50                 # positive integer; all eight chapters must total 240
title: "The Agent as a Configured System"   # page <h1> and document title
shortTitle: "Agent Configuration & Markdown" # sidebar, course map, progress page
summary: "One or two sentences shown under the title and on the course map."
objectives:                 # at least 3, shown in the Learning objectives card
  - "First objective, phrased as something the learner can do."
  - "Second objective."
  - "Third objective."
quiz:                       # at least 2 questions; rendered in "Check your understanding"
  - id: q1                  # unique within the chapter
    prompt: "The question text."
    options:                # 3–6 options, all distinct
      - "Option A"
      - "Option B"
      - "Option C"
      - "Option D"
    answer: 1               # zero-based index into options
    explain: "Shown after a correct answer; explain why the answer is right."
  - id: q2
    label: "Applied scenario"   # optional small kicker above the prompt
    prompt: "A scenario-based question."
    options: ["A", "B", "C"]    # inline YAML flow lists also work in frontmatter
    answer: 0
    explain: "…"
---
```

Frontmatter is parsed as **YAML**, not JSX. In particular:

- Write `options:` as a YAML list, not `options={[…]}`. The `options={[…]}` form is for `<Diagnose>` inside the body, which is MDX/JSX.
- Keep `answer` as a number, not a string.
- Avoid `{` `}` in unquoted YAML scalars (e.g. wrap strings containing braces in double quotes).
- After editing, the schema in `src/content.config.ts` and `scripts/check-content.mjs` both validate the file.

Changing a chapter's `minutes` affects the sidebar and course map automatically. If you change totals, update the expected sum in `scripts/check-content.mjs` (`EXPECTED_MINUTES`) and the wording in the README and instructor notes.

Changing a `slug` changes its URL. Because progress is stored by slug, returning learners will lose completion marks for that chapter. Add a redirect if the course is already public. Slugs must stay identical across locales (the parity check in `test:content` enforces this), otherwise progress and language switching break for that chapter.

## Writing body content

The body is standard MDX: headings, paragraphs, lists, tables, blockquotes, fenced code blocks, and inline code all work. A few authoring notes:

- Use `##` for main sections and `###` for subsections. Each `##` gets a top border, so the first section after the intro looks cleaner if it starts with prose before the first heading.
- Wrap interactive components in blank lines; otherwise Markdown inside them may be parsed differently than you expect.
- The site does not use a syntax highlighter; code blocks are plain monospace on a dark panel. Add a language tag anyway (` ```markdown `) for editor tooling and future highlighting.
- Don't use `{{ ... }}`; it is not a template syntax here, and the content check flags it. Link terms with `<Term id="…">` instead.
- Tables get wrapped in a horizontal scroll container automatically.

### Callouts

Four callouts map to the four labels. They take no props; put Markdown between the opening and closing tags:

```mdx
<KeyIdea>
The claim the learner should retain.
</KeyIdea>

<Note>
An engineering nuance, caveat, or definition.
</Note>

<Analogy>
A concrete mental model from outside software.
</Analogy>

<Pitfall>
A common failure, ideally with the correct response.
</Pitfall>
```

Keep each callout to a few sentences. They are visual anchors, not dumping grounds.

## Interactive components

All components below are mapped globally in `ChapterView.astro`; do **not** import them in MDX. Using any other capitalized tag fails the content check.

### `<Term id="…">label</Term>`

Links a word or phrase to a glossary entry and renders a click-to-open definition popover.

```mdx
An <Term id="agent-loop">agent loop</Term> repeats observation, decision, and action.
```

- `id` must exist in the locale’s glossary (`en.json` for English chapters, `fa.json` for Farsi); the content check fails on unknown ids.
- The inner label is optional: `<Term id="tool" />` would render the glossary term itself. Farsi chapters use the same English term as the visible label (see the terminology table below) while keeping the `id`.
- **Every glossary entry must be linked at least once** across the chapters of each locale. If you add a glossary term, use it in a chapter (or remove it from the glossary) and add the matching entry in every locale file with the same `id` and `related` ids.

### `<Disclosure title="…" subtitle="…">…</Disclosure>`

A collapsible `<details>` block. Use it for model answers, hints, and optional depth. Props: `title` (required), `subtitle` (optional), `open` (optional boolean, default closed).

```mdx
<Disclosure title="Model answer" subtitle="One reasonable rewrite — yours need not match">
…Markdown…
</Disclosure>
```

### `<CompareToggle labels={[…]} ariaLabel="…" start={0}>…</CompareToggle>`

Two tabs that switch between two panels. Provide exactly two panels using the named slots `a` and `b`:

```mdx
<CompareToggle labels={["Weak configuration", "Improved configuration"]} ariaLabel="Compare agent configurations">
<div slot="a">

…Markdown for tab A…

</div>
<div slot="b">

…Markdown for tab B…

</div>
</CompareToggle>
```

Both panels' labels should make the contrast obvious. Keyboard arrow keys switch tabs (direction-aware in RTL).

### `<Diagnose … />`

An inline multiple-choice “diagnose this failure” moment. It is self-contained and not stored in progress. Props:

| Prop | Type | Notes |
| --- | --- | --- |
| `title` | string | Shown as the card's heading |
| `label` | string | Optional kicker; defaults to `Diagnose this failure` |
| `code` | string | Optional monospace evidence block (trace, log, config snippet). Use backticks with `\n` line breaks or a template literal. |
| `prompt` | string | The question |
| `options` | string[] | 3–6 choices; in MDX use `options={["…", "…", "…"]}` |
| `answer` | number | Zero-based index of the correct option; in MDX use `answer={2}` |
| `explain` | string | Shown after the correct choice |

```mdx
<Diagnose
  label="Diagnose this failure"
  title="The camera that kept retrying"
  code={`step 1: capture_image("P2") -> ERROR camera_busy
step 2: capture_image("P2") -> ERROR camera_busy`}
  prompt="Which change addresses the root cause?"
  options={[
    "Raise the step budget",
    "Add a retry policy and a per-point failure cap enforced by the loop controller",
    "Hide the error from the model"
  ]}
  answer={1}
  explain="Without a retry policy and a hard cap, flexibility turns into thrash."
/>
```

### `<PracticePad … />`

A textarea whose draft is saved to `localStorage` under `agentic-ai-arch-practice-<id>`. Nothing leaves the browser.

| Prop | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique across the site; becomes part of the storage key |
| `prompt` | string | The label above the textarea |
| `placeholder` | string | Optional; in MDX use `placeholder={"line one\nline two"}` |
| `rows` | number | Optional; default 10 |

### `<Checklist id="…" title="…" items={[…]} />`

A set of checkboxes that persist under `agentic-ai-arch-checklist-<id>`.

```mdx
<Checklist
  id="ch5-deployment-checklist"
  title="Operational readiness checklist"
  items={[
    "Data flow diagram shows what leaves the site",
    "Every side-effecting tool is idempotent"
  ]}
/>
```

- `id` must be unique and not reused for different items (saved ticks would attach to the wrong items).
- `items` is a string array; `title` is optional.

### `<CourseMap />`

Renders all chapters as a grid of links with minutes, summaries, and completion ticks. Takes no props. It is expected in chapter 0 and can be used in the final chapter as a recap if useful. (Using it twice on the same page would duplicate the `course-map-title` id, so avoid that.)

### `<LoopDiagram pattern="…" caption="…" />`

Renders one of four built-in loop diagrams:

- `reactive` — Observe → Choose one action → Act
- `plan` — Observe task → Draft plan → Execute step → Steps left?
- `interleaved` — Think → Call tool → Observe
- `reflection` — Draft → Critique → Revise → Good enough?

`caption` is optional and overrides the default caption. The diagram labels and default captions come from `loops.*` in the active locale dictionary (`src/i18n/en.ts`, `fa.ts`), so Farsi pages get Farsi step labels, captions, and step numbers without touching the MDX.

### `<ContextAssembly />`

The chapter 1 figure showing how an agent file, runtime context, model, and tool runtime relate. Takes no props and is currently AeroInspect-specific; its labels come from `assembly.*` in the locale dictionary.

### Animation figures

The chapters also embed 2D/3D animation figures (`<AeroInspectScene />`, `<ConfigPipeline />`, `<ContextStack3D />`, `<Workbench />`, `<AgentGraph3D />`, `<RolloutDemo />`, `<EvalHarness />`, `<DigitalTwin3D />`, …). They take **no human-visible props** — all labels come from `ui.anim.*` in the active locale dictionary (`src/i18n/en.ts`, `fa.ts`) — so write them identically in English and Farsi MDX, just as `<ContextAssembly />` or `<LoopDiagram pattern="…" />`. The shared shell is `AnimFigure.astro` (with `OrbitControls.astro` for 3D orbit figures), the behaviour lives in `src/scripts/anim.ts`, and the styles in `src/styles/animations.css`.

- Progressive enhancement: the server-rendered markup shows the final state; JavaScript adds `.anim-ready` (controls appear) and `.anim-run` (keyframes replay). `prefers-reduced-motion: reduce` and `.anim-static` keep the static final state.
- Do not add translated text props or author-supplied labels; add new strings to `anim` in both dictionaries instead (Farsi keeps canonical technical terms in English).
- Only insert the components that exist in `ChapterView.astro` and `ALLOWED_COMPONENTS` in `scripts/check-content.mjs`; the same set of figures must appear in both locales (the parity check compares component usage).

### Callout labels and other component chrome

`<KeyIdea>`, `<Note>`, `<Analogy>`, and `<Pitfall>` render the labels from `calloutKey` / `calloutNote` / `calloutAnalogy` / `calloutPitfall` in the active dictionary. Likewise `<Diagnose>` uses `diagnoseLabel`, `diagnoseCorrect`, `diagnoseWrong`; `<PracticePad>` uses `practicePlaceholder` and `client.clear`; `<Checklist>` uses `selfCheck` and `checklistNote`; `<CompareToggle>` uses `compareDefaultLabel` only when no `ariaLabel` is passed. Author-supplied props in MDX override those defaults.

### “Check your understanding”

Do not write this section in MDX. `ChapterView.astro` renders it automatically after the chapter body from the frontmatter `quiz` array, with the title and instructions from the active locale dictionary (`src/i18n/en.ts` or `fa.ts`).

How completion works:

- A wrong option is disabled and the learner can keep trying the remaining options.
- Choosing the correct option reveals the explanation and locks that question.
- The chapter is marked complete when all questions in that chapter have been answered correctly.
- Completion is stored in `agentic-ai-arch-progress-v1` and stays solved when the page is reloaded, unless the learner resets progress on the Progress page.

## Glossary workflow

Glossary entries are objects in `src/content/glossary/en.json` (and `fa.json`, with the same ids and `related` graph):

```json
{
  "id": "context-pollution",
  "term": "Context pollution",
  "category": "Memory & state",
  "definition": "The degradation in focus and instruction-following that happens when a context is filled with irrelevant, stale, or contradictory information.",
  "related": ["context-window", "compaction", "goal-drift"]
}
```

Rules enforced by `scripts/check-content.mjs`:

- `id` is unique, kebab-case, and matches how chapters reference it via `<Term id="…">`.
- `term`, `category`, and `definition` are non-empty strings.
- `related`, if present, is an array of existing ids with no self-reference.
- Every glossary entry is referenced at least once in chapter content.
- Every `<Term id>` in every chapter resolves to an entry.

Categories are derived from the entries themselves (plus an “All” filter), so adding a new category requires no other edit. The glossary page sorts entries alphabetically by `term` using the locale’s collation. Definition text is rendered as plain text and appears inside popovers, so keep entries concise (one to two sentences) and avoid Markdown syntax. Farsi category labels are used verbatim in both the glossary chips and the client-side category filter, so keep the set of category strings consistent within `fa.json`.

When you add a term: add the JSON entry to **every** locale glossary (same `id`, same `related`), then add a `<Term id="new-term">…</Term>` link at a natural first use in each locale’s chapters. When you remove a term: remove all references first.

## Translating and parity

Farsi lives alongside English, file-for-file: `src/content/chapters/fa/<num>-<slug>.mdx` mirrors `src/content/chapters/en/…`, `src/content/glossary/fa.json` mirrors `en.json`, and `src/i18n/fa.ts` is typed as `UiStrings` so a missing or misspelled key is a TypeScript error.

**Translate:** `title`, `shortTitle`, `summary`, `objectives`, quiz `label` / `prompt` / `options` / `explain`, headings, prose, table cells, and the human-visible props of MDX components (`labels`, `ariaLabel`, `title`, `subtitle`, `prompt`, `placeholder`, `options`, `explain`, Checklist `items`) plus the visible text inside `<Term>` tags (which stays the English term — see below).

**Keep unchanged:** `num`, `slug`, `minutes`, every quiz `id` and `answer` index, the option order and count, component names and identifier-like props (`id`, `pattern`, `slot`, `start`, `answer`), PracticePad/Checklist `id`s (they are storage keys shared across languages), all `<Term id>` values, and everything inside fenced code blocks, inline code, and `code={\`…\`}` template literals.

**Persian style guide used in this course:**

- **Keep specialized terms in English.** Like the reference intro course, specialized nouns stay in English (Latin script) inside the Persian sentence; everyday words, verbs, and connectors are Farsi. So it is «یک agent در یک environment قرار می‌گیرد و در یک loop مشاهده می‌کند، تصمیم می‌گیرد و action انجام می‌دهد», not a Persian coinage for each term. This applies to prose, headings, tables, quizzes, component props, and glossary definitions alike.
- Beyond the 59 glossary terms, recurring technical nouns also stay English: prompt, model, LLM, token, context, state, memory, runtime, schema, API, JSON, YAML, Markdown, instruction, plan, reasoning, configuration, workflow, verifier/validator, planner, gateway, benchmark, retry, timeout, budget, cost, latency, deploy/rollout/rollback, trace, log, policy, credential, constraint, toolset, session, endpoint, service account, test case. Everyday words stay Persian: goal (هدف), task (کار/وظیفه), step (گام), error/failure (خطا/خرابی), result (نتیجه), report (گزارش), question (پرسش), answer (پاسخ), review (بازبینی), example (مثال), time (زمان), file (فایل), sensor (حسگر), test (آزمون), rule (قاعده), limit (سقف/محدودیت).
- Formal written Persian, precise and non-hype; running examples keep their English names (AeroInspect, ForgeFlow, SimPilot); formats and identifiers stay in Latin script (`v1.6`, `P2`).
- Attach Persian plurals to Latin terms with ZWNJ: «agentها»، «toolها»، «promptها»، «loopها» — or rephrase.
- Use ZWNJ (نیم‌فاصله) in Persian compounds such as می‌شود، برنامه‌ریزی; Persian comma «،» and question mark «؟»; guillemets «…» for quotes and to avoid escaping double quotes inside JSX props.
- Persian digits (۰۱۲۳۴۵۶۷۸۹) in prose and UI numbers; Latin digits inside code, traces, identifiers, and versions.
- In YAML frontmatter, double-quote every translated string. Never use JSX `options={[…]}` syntax in frontmatter — it is plain YAML there.
- Glossary `term` values in `fa.json` and the visible label inside `<Term id="…">` both use the English canonical term. Mapping of `id` → text:

| id | term | id | term |
| --- | --- | --- | --- |
| `agent` | agent | `agent-loop` | agent loop |
| `environment` | environment | `observation` | observation |
| `action` | action | `tool` | tool |
| `tool-call` | tool call | `simulated-thinking` | simulated thinking |
| `agent-configuration-file` | agent configuration file | `deterministic-boundary` | deterministic boundary |
| `trajectory` | trajectory | `autonomy-level` | autonomy level |
| `reactive-loop` | reactive loop | `plan-then-execute` | plan-then-execute |
| `interleaved-reasoning` | interleaved reasoning | `re-act` | ReAct |
| `reflection-loop` | reflection loop | `human-in-the-loop` | human-in-the-loop (HITL) |
| `stop-condition` | stop condition | `escalation` | escalation |
| `reflection` | reflection | `context-window` | context window |
| `context-pollution` | context pollution | `goal-drift` | goal drift |
| `short-term-memory` | short-term memory | `long-term-memory` | long-term memory |
| `external-memory` | external memory | `memory-policy` | memory policy |
| `compaction` | compaction | `shared-state` | shared state |
| `orchestrator` | orchestrator | `specialist-agent` | specialist agent |
| `hierarchical-pattern` | hierarchical pattern | `peer-pattern` | peer pattern |
| `handoff` | handoff | `local-deployment` | local deployment |
| `hosted-deployment` | hosted deployment | `hybrid-deployment` | hybrid deployment |
| `observability` | observability | `trace` | trace |
| `cost-budget` | cost budget | `sandbox` | sandbox |
| `least-privilege` | least privilege | `guardrail` | guardrail |
| `dry-run` | dry run | `idempotency` | idempotency |
| `checkpoint` | checkpoint | `long-running` | long-running agent |
| `version-pinning` | version pinning | `shadow-deployment` | shadow deployment |
| `canary-release` | canary release | `evaluation-harness` | evaluation harness |
| `golden-set` | golden set | `regression-eval` | regression evaluation |
| `rubric` | rubric | `task-success-rate` | task success rate |
| `failure-taxonomy` | failure taxonomy | `mcp` | Model Context Protocol (MCP) |
| `skill` | skill | | |

**What `npm run test:content` enforces for parity** (when both locales are present):

- same chapters with the same `num`, `slug`, and `minutes` (so the total stays 240 per locale)
- same number of quiz questions, same quiz ids; a warning if option counts or answer indices differ from English
- identical PracticePad and Checklist storage ids (so a learner switching languages keeps drafts and ticks)
- identical MDX component usage per chapter (same animation figures and interactive blocks in the same chapters; `<Term>` links are compared separately via the glossary)
- identical glossary ids and `related` graphs in `fa.json` and `en.json`

`node scripts/check-content.mjs en` or `… fa` checks a single locale (and skips parity). Remember that content timestamps/provenance fields are not stored in frontmatter; record author and review notes in Git history or a separate ledger if you need an audit trail.

## RTL specifics

- The page shell sets `<html lang dir>` from the locale dictionary (`fa.ts` sets `lang: 'fa'`, `dir: 'rtl'`). Styles use CSS logical properties so most layout flips automatically.
- `html[dir='rtl']` rules in `src/styles/global.css` reset letter-spacing/uppercase on small-caps labels (they break Arabic-script joining), flip the mobile off-canvas drawer, give step diagrams (`LoopDiagram`) and the `ContextAssembly` figure RTL order, and keep code blocks, traces, and inline code left-to-right.
- Chapter navigation arrows come from `prevArrow` / `nextArrow` in the locale dictionary (reversed for RTL).
- Tables scroll horizontally in either direction; check long Farsi tables and dialogs in a browser when adding content.
- Content-level directional words such as “left/right” should be phrased spatially or reviewed per language.

## Verification checklist for authors

Run:

```bash
npm run test:content
npm run verify        # content check + astro check + build + dist smoke check
```

The content check reports:

- missing/extra chapters or duplicate numbers/slugs
- minutes that do not total 240
- missing objectives, summaries, or quiz fields
- quiz answer indices out of range or duplicate options
- unknown MDX components (for example a typo like `<Eterm>`)
- leftover `{{ … }}` placeholders
- glossary terms never referenced, unknown term ids, or self-referencing related ids
- missing `slot="a"` / `slot="b"` in a `CompareToggle`
- when checking every locale: translation parity errors (slug, minutes, quiz ids, storage ids, glossary ids/relations) and warnings for quiz layout differences

Fix errors before committing. `docs/editing-content.md` is the source of truth for component props; if you add a new component or prop, update this file and the allowed-component list in `scripts/check-content.mjs`.
