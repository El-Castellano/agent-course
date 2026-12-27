# AGENTS.md

Guidance for AI coding agents and contributors working in this repository.

## What this is

A static Astro + MDX interactive textbook: **Agentic AI — Architecture in Practice**, a 4-hour intermediate course with 8 chapters, 59 glossary terms, local progress tracking, dark/light theme, and client-side interactions, published in **English and Farsi** (RTL, `/fa/…`). There is no backend and no login. Progress, theme, language preference, practice drafts, and checklist ticks live in `localStorage`.

## Commands

```bash
npm install
npm run dev           # dev server on http://localhost:4321
npm run test:content  # fast content integrity check (no Astro needed)
npm run check         # astro check (expect 0 errors, 0 warnings, 0 hints)
npm run build         # astro check && astro build → dist/
npm run smoke         # verify built dist/ pages + internal links
npm run verify        # test:content → build → smoke
```

- **Node:** ≥ 22.23.4 required by Astro 7; CI uses Node 24. `yaml` is a devDependency used only by the check scripts.
- Run `npm run verify` before finishing any change. For content-only edits, `npm run test:content` gives faster feedback, but a build must still pass before commit.
- Base-path build check: `BASE_PATH=/Agent/ npm run build && BASE_PATH=/Agent/ npm run smoke` (PowerShell: set `$env:BASE_PATH='/Agent/'` first, then reset it afterwards).
- Do not commit `dist/`, `.astro/`, or `node_modules/` — they are gitignored.

## Layout

- `src/content/chapters/en/<num>-<slug>.mdx` and `src/content/chapters/fa/<num>-<slug>.mdx` — the eight chapters per locale, same file names and slugs (chapter 0 is served at `/` and `/fa/`).
- `src/content.config.ts` — chapter collection schema; `generateId` keeps the locale prefix so IDs look like `en/1-agent-as-configured-system` and `fa/1-agent-as-configured-system`.
- `src/content/glossary/en.json`, `src/content/glossary/fa.json` — arrays of `{ id, term, category, definition, related? }` with the same ids and `related` graph.
- `src/i18n/en.ts` — English UI strings including `client` (read by `app.ts`) and component chrome (`loops`, `assembly`, callout labels); it defines the `UiStrings` shape. `fa.ts` is typed against it. `src/i18n/index.ts` exports `locales`, `getUi(locale)`, `formatNumber()`, `localizePath()`.
- `src/lib/` — `content.ts` (`getChapters(locale)`, `chapterHref(chapter, locale)`), `glossary.ts` (`getGlossary`, `findTerm`), `url.ts` (`href(path, locale)` applies base + locale prefix; `localeFromUrl(url)`, `neutralPathFromUrl(url)`).
- `src/components/` — shell (`Header`, `Sidebar`, `Footer`, `BaseHead`), `ChapterView` (maps MDX tags and renders the quiz), `CheckUnderstanding`, and interactive MDX components. Components derive the locale from `Astro.url`; no locale props.
- `src/views/` — shared page bodies (`WelcomeView`, `ChapterPageView`, `GlossaryView`, `ProgressView`) rendered by both locales’ route files.
- `src/layouts/BaseLayout.astro` — HTML shell; sets `<html lang dir>` + `data-*` attributes for the saved-language redirect, serializes `#site-data` (`{ locale, course, strings }`) for the client script, and imports `global.css` + `app.ts`.
- `src/scripts/app.ts` — the main client script; `src/scripts/anim.ts` holds the animation player/controllers (imported and initialized by `app.ts`) and imports `src/styles/animations.css`. No framework. Gets its strings from `#site-data`
  (`t.*`) — do not add user-facing literals here; add keys to `src/i18n/en.ts` (`client`) and `fa.ts` (`client`) and to `FALLBACK_STRINGS`. Use its `num()` helper for numbers so Persian digits work.
- `src/styles/global.css` — design tokens, dark-mode overrides, all component/page CSS, responsive rules (`max-width: 860px`), RTL rules (`html[dir='rtl']`). `src/styles/animations.css` holds the animation/animation-figure styles.
- `src/pages/` — English routes (`index.astro`, `chapters/[slug].astro`, `glossary.astro`, `progress.astro`, `404.astro`) and thin Farsi wrappers under `src/pages/fa/`.
- `scripts/check-content.mjs` — validates each locale (chapters, frontmatter, quiz bounds, allowed MDX components, `<Term>` references, glossary integrity) and checks parity with English (`slug`, `minutes`, quiz ids/answers, storage ids, component usage, glossary ids/relations). No arg = every locale; optional locale arg = one locale.
- `scripts/check-dist.mjs` — post-build smoke check: expected pages for every locale (10 each + `404.html`), `lang`/`dir`/language-switch checks, and all internal links under `BASE_PATH`.
- `docs/` — `editing-content.md` (authoring + Farsi style guide) and `instructor-notes.md` (teaching plan).

## Conventions and invariants

### Content

- All 8 chapters must exist with `num` 0..7, unique slugs, filename `<num>-<slug>.mdx`, and minutes summing to **240** (currently 10, 50, 55, 25, 20, 40, 25, 15). If totals change, update `EXPECTED_MINUTES` in `scripts/check-content.mjs`, the README table, and `docs/instructor-notes.md`.
- **Frontmatter is YAML** — quiz `options` are YAML lists there. `<Diagnose>` lives in the MDX body (JSX), so it uses `options={[…]}`, `answer={n}`. This mismatch is a common authoring bug.
- Only these capitalized MDX components are allowed: `KeyIdea`, `Note`, `Analogy`, `Pitfall`, `Term`, `Disclosure`, `CompareToggle`, `Diagnose`, `PracticePad`, `CourseMap`, `LoopDiagram`, `ContextAssembly`, `Checklist`, plus the animation figures `AeroInspectScene`, `WingModel3D`, `ConfigPipeline`, `ConfigMorph`, `ContextStack3D`, `HumanGate`, `RouteInspection`, `LoopRace`, `GimbalPath3D`, `Workbench`, `CompactionDemo`, `MemorySorter`, `MemoryFailures`, `TokenShelf3D`, `OrchestratorFlow`, `TopologyCompare`, `HandoffPacket`, `SimPilotFlow`, `AgentGraph3D`, `RolloutDemo`, `CheckpointRecovery`, `IdempotencyDemo`, `BudgetMeter`, `PermissionGate`, `DeploymentTopology3D`, `EvalHarness`, `RegressionDiff`, `MetricsDistribution`, `IncidentToRegression`, `FailureTaxonomyMap`, `TrialCloud3D`, `EndToEndRun`, `DigitalTwin3D`, `InteropPorts`. `CheckUnderstanding` is rendered by `ChapterView`, never written in MDX. Add new components to both `ChapterView.astro` and `ALLOWED_COMPONENTS` in `scripts/check-content.mjs`.
- Animation figures take no human-visible props (all labels come from `ui.anim.*` in `en.ts`/`fa.ts`), so they are written identically in both locales. Shared shell is `AnimFigure.astro` (+ `OrbitControls.astro` for 3D figures); interactive behaviour lives in `src/scripts/anim.ts` and the styles in `src/styles/animations.css`. Progressive enhancement: server markup shows the final state; JS adds `.anim-ready` / `.anim-run`; `prefers-reduced-motion` and `.anim-static` show the static final state. Keep them identical in EN/FA MDX and do not add translated text props.
- Every glossary entry must be referenced at least once via `<Term id="…">` in each locale; every `<Term id>` must exist; `related` ids must exist with no self-references. Keep both glossary JSON files valid JSON, with identical ids and `related` graphs.
- `CompareToggle` requires both `<div slot="a">` and `<div slot="b">` blocks.
- Chapter 0 must keep `<CourseMap />`. `CourseMap` uses a fixed heading id, so use it only once per page.
- Do not use `{{ … }}` placeholders in MDX.
- Style: precise, honest, non-hype, engineer-friendly. Distinguish what a Markdown instruction requests from what runtime code enforces. Running examples: AeroInspect (hangar inspection), ForgeFlow (furnace monitoring), SimPilot (simulation orchestration). No heavy math, no full production code — config excerpts, schemas, and short trace blocks are the right register.
- **Farsi convention (user requirement):** keep specialized terms in English inside Persian sentences — `agent`, `tool`, `loop`, `context`, `state`, `memory`, `trajectory`, `deployment`, `evaluation harness`, … — with Farsi verbs/connectors/everyday words around them. Do not coin Persian equivalents. The 59 glossary `term`s, `<Term>` labels, `fa.ts` labels, and diagram/assembly strings all use the English canonical terms (mapping in `docs/editing-content.md`). Translate only prose, headings, quiz/objective strings, and human-visible props; keep `num`, `slug`, `minutes`, quiz ids/answers, option order/count, component names, identifier props, storage ids, `<Term id>` values, and all code/traces byte-identical to English. Farsi chapter titles may mix English technical nouns with Persian. Persian digits (۰–۹) in prose, Latin digits in code/identifiers. Use ZWNJ, «…», «،», «؟». Double-quote translated YAML strings.
- Farsi HTML is `dir="rtl"`; layout uses CSS logical properties. Code blocks, inline code, and traces stay `direction: ltr`; `LoopDiagram` and `ContextAssembly` flip to RTL; `prevArrow`/`nextArrow` are reversed in `fa.ts`. Some small-caps labels reset letter-spacing/uppercase under `html[dir='rtl']`.
- `docs/` and README claims (slot names, props, scripts, counts, languages) should stay in sync when changing components or glossary counts.

### Code and UI

- Astro static output only. No React or other UI framework. Keep interactivity in `src/scripts/app.ts` (vanilla TS), wired through `data-*` attributes in the Astro components.
- Internal links must go through `href(path, locale)` (or `chapterHref(chapter, locale)`) so the locale prefix and project-page base path are applied. Never hard-code a leading-slash internal URL in a component or page. In MDX prose, prefer plain relative-free text or existing chapter links; the smoke check flags relative or non-base-prefixed links.
- Import `z` from `astro/zod` (the `astro:content` re-export is deprecated in Astro 7 and shows up as check hints).
- Keep localStorage keys stable: `agentic-ai-arch-progress-v1`, `agentic-ai-arch-theme`, `agentic-ai-arch-lang`, `agentic-ai-arch-practice-<id>`, `agentic-ai-arch-checklist-<id>`. Changing them breaks returning learners. Progress/practice/checklist state is intentionally shared between locales (keyed by slug/id, not language).
- A chapter is complete when all quiz questions in it are solved; solved state is re-rendered from progress on load. Don't add a separate "mark complete" button.
- PracticePad and Checklist `id`s must be unique per locale and identical across locales (they become storage keys).
- UI text belongs in the locale dictionary (`src/i18n/en.ts` and `fa.ts`); components call `getUi(localeFromUrl(Astro.url))`. Never hard-code user-facing strings in components. `<html lang dir>` come from `ui.htmlLang` / `ui.dir`. Use CSS logical properties (`margin-inline`, `inset-inline-start`, `border-inline-start`, `text-align: start`) so RTL keeps working. Code/traces and inline code stay LTR; `LoopDiagram` and `ContextAssembly` flip to RTL.
- Prefer editing existing CSS tokens/classes over adding one-off styles. Tokens are at the top of `src/styles/global.css`.
- Preserve accessibility: labels on icon-only buttons, `aria-expanded` on popovers/toggles, `aria-current` on nav, focus-visible styles, and the reduced-motion block. The header language switch is a real link with `hreflang`/`lang` on the target-language label; do not replace it with a JS-only toggle.
- Language preference: clicking the header switch stores `agentic-ai-arch-lang`; `BaseHead.astro`'s pre-paint script redirects only the two course entry points (`data-lang-redirect="true"`) when a different language is saved. Deep links and `404.html` must never redirect.
- Avoid new runtime dependencies. `package.json` has only Astro, MDX, TypeScript, the Astro checker, and `yaml` (dev). If you add one, explain why.

## Verification before handing off

1. `npm run verify` passes (content check for both locales + parity, astro check, build, smoke). Also run the base-path build check when touching routing/links.
2. If you touched UI behavior, sanity-check the generated HTML or run the preview server and exercise the affected interaction (quiz completion + reload persistence, theme toggle persistence, language switch + saved-language redirect, glossary filter/search, compare tabs, practice pad storage) in **both** English and Farsi, including RTL layout.
3. `git status` is clean after committing — don't leave scratch files in the repo.

## Commits

- Work on `main` unless told otherwise. Commit in logical increments (scaffold, each chapter, tooling, docs/polish).
- Message style follows the history: `feat(content): chapter N — title`, `feat: …`, `docs: …`, `chore: …`, `fix: …`. Use a short body when the change is not obvious from the subject.
- Do not commit `dist/`, generated Astro files, secrets, or large binaries.
- Do not rewrite or squash existing commits unless the user explicitly asks.
