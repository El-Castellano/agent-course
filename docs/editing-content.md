# Editing content

All course content is plain Markdown/MDX and JSON. You do not need to touch components or the client script to edit chapters, quizzes, or glossary entries.

## Where things live

| What | Where |
| --- | --- |
| Chapters (English) | `src/content/chapters/en/<num>-<slug>.mdx` |
| Chapter schema | `src/content.config.ts` |
| Glossary (English) | `src/content/glossary/en.json` |
| UI labels and client strings | `src/i18n/en.ts` |
| Chapter layout / quiz rendering | `src/components/ChapterView.astro`, `CheckUnderstanding.astro` |
| MDX components | `src/components/*.astro` |

## Adding or editing a chapter

1. Create or edit a file named `<num>-<slug>.mdx` in `src/content/chapters/en/`. The filename must match the frontmatter `num` and `slug`; the content check enforces this.
2. Fill in the frontmatter (see below).
3. Write the body in Markdown and use the interactive components where they help.
4. Run `npm run test:content` and `npm run dev` to check your work.

Chapter 0 is special: its route is `/` (not `/chapters/...`), it is expected to include `<CourseMap />`, and `num` must be `0`. Chapters 1–7 are generated at `/chapters/<slug>/`.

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

Changing a `slug` changes its URL. Because progress is stored by slug, returning learners will lose completion marks for that chapter. Add a redirect if the course is already public.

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

- `id` must exist in `src/content/glossary/en.json`; the content check fails on unknown ids.
- The inner label is optional: `<Term id="tool" />` would render the glossary term itself.
- **Every glossary entry must be linked at least once** across the chapters. If you add a glossary term, use it in a chapter (or remove it from the glossary).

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

`caption` is optional and overrides the default caption. The diagram labels and captions are currently English-only component data.

### `<ContextAssembly />`

The chapter 1 figure showing how an agent file, runtime context, model, and tool runtime relate. Takes no props and is currently AeroInspect-specific.

### “Check your understanding”

Do not write this section in MDX. `ChapterView.astro` renders it automatically after the chapter body from the frontmatter `quiz` array, with the title and instructions from `src/i18n/en.ts`.

How completion works:

- A wrong option is disabled and the learner can keep trying the remaining options.
- Choosing the correct option reveals the explanation and locks that question.
- The chapter is marked complete when all questions in that chapter have been answered correctly.
- Completion is stored in `agentic-ai-arch-progress-v1` and stays solved when the page is reloaded, unless the learner resets progress on the Progress page.

## Glossary workflow

Glossary entries are objects in `src/content/glossary/en.json`:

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

Categories are derived from the entries themselves (plus an “All” filter), so adding a new category requires no other edit. The glossary page sorts entries alphabetically by `term`. Definition text is rendered as plain text and appears inside popovers, so keep entries concise (one to two sentences) and avoid Markdown syntax.

When you add a term: add the JSON entry, then add a `<Term id="new-term">…</Term>` link at a natural first use in a chapter. When you remove a term: remove all references first.

## Adding a locale (Farsi or another language)

The short version is in the README. In practice:

1. Copy `src/i18n/en.ts` to `src/i18n/fa.ts`; translate values; set `htmlLang: 'fa'` and `dir: 'rtl'`; register it in `src/i18n/index.ts` (`locales`, `dictionaries`).
2. Copy `src/content/glossary/en.json` to `fa.json`, translate `term`, `category`, `definition`; register it in `src/lib/glossary.ts`.
3. Copy the eight chapter files to `src/content/chapters/fa/` and translate titles, summaries, objectives, body, and quizzes. Keep `num`, `minutes`, and `slug` aligned with English unless you are intentionally changing structure. If you translate quiz option order, update `answer` indices accordingly.
4. Run `node scripts/check-content.mjs fa`.
5. Add locale-aware routing and a language switch. Until that exists, `ui` always resolves to `defaultLocale`; the components read it as a module constant.
6. RTL specifics: add the Persian font to `--fa` (already referenced by `html[dir='rtl'] body`), check tables and code blocks, and verify the mobile drawer (CSS already flips the off-canvas direction). `LoopDiagram`, `ContextAssembly`, and code blocks stay LTR. Content-level directional words such as “left/right” should be phrased spatially or reviewed per language.

`scripts/check-content.mjs` accepts a locale argument and falls back to `en`. Remember that the content timestamps/provenance fields are not stored in frontmatter; record author and review notes in Git history or a separate ledger if you need an audit trail.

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

Fix errors before committing. `docs/editing-content.md` is the source of truth for component props; if you add a new component or prop, update this file and the allowed-component list in `scripts/check-content.mjs`.
