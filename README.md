# Agentic AI — Architecture in Practice

A 4-hour intermediate textbook on building agentic AI systems that an engineer can specify, review, deploy, and evaluate. It is a static, no-login, GitHub Pages–friendly site built with Astro and MDX, published in **English and Farsi (Persian)** with full right-to-left support.

The course picks up where a conceptual “what is an agent?” introduction stops. Its claim is simple: a demo succeeds when one prompt gets lucky; a system has to succeed repeatedly, inside permissions and budgets, with traces you can inspect when it fails. Getting there is mostly architecture.

Running examples: **AeroInspect** (hangar camera-gimbal wing inspection), **ForgeFlow** (powder-bed furnace monitoring), and **SimPilot** (structural simulation orchestration).

## Course at a glance

| # | Chapter | Topic | Time |
| --- | --- | --- | --- |
| 0 | Welcome & Course Map | How the course is organised, the running example, how to use the site | 10 min |
| 1 | The Agent as a Configured System | Markdown agent files, sections, context assembly, reviewing and evolving a configuration | 50 min |
| 2 | Core Loop Designs | Reactive, plan-then-execute, interleaved reasoning + tools, reflection, human-in-the-loop | 55 min |
| 3 | Memory, Context, and State Management | Working context vs external state, memory policy, compaction, failure modes | 25 min |
| 4 | Multi-Agent and Hierarchical Patterns | When one agent is enough, orchestrators and specialists, shared state, handoffs | 20 min |
| 5 | Deployment & Operational Reality | Local / hosted / hybrid, long-running tasks, observability, permissions, rollouts | 40 min |
| 6 | Evaluation, Failure Modes, and Best Practices | Evaluation harness, golden sets, regression runs, failure taxonomy | 25 min |
| 7 | Synthesis and a Look Forward | Full architecture review script, MCP and skills, honest forward look, capstone brief | 15 min |
| | **Total** | | **240 min** |

Every chapter opens with learning objectives, uses Key idea / Note / Analogy / Pitfall callouts, comparison tables, and at least one interactive moment (diagnose-a-failure, compare toggle, practice pad, or checklist), and ends with a “Check your understanding” quiz.

## Features

- **Static output** — plain HTML, CSS, and one small vanilla TypeScript file. No React, no backend, no analytics, no login.
- **Local progress** — chapters are marked complete when every quiz question in the chapter is solved. Progress, theme, practice drafts, and checklist ticks are stored in `localStorage` only.
- **Glossary** — 59 terms with inline popovers in chapters and a searchable, category-filtered glossary page. `<Term id="…">` links are validated at build time.
- **Dark / light theme** — respects a saved preference, applies it before first paint, and toggles from the header.
- **Responsive** — sticky sidebar on desktop; an off-canvas drawer on narrow screens.
- **Keyboard and screen-reader conscious** — skip link, focus-visible styling, ARIA on tabs/popovers/quizzes, reduced-motion support.
- **English + Farsi, RTL-aware** — every chapter, quiz, glossary entry, and UI label exists in both languages. English lives at the site root; Farsi at `/fa/…`. A header switch moves between the two editions of the page you are on, and the choice is remembered (`agentic-ai-arch-lang`) so the entry point opens in your language next time. Progress, practice drafts, and checklist ticks are shared across languages.
- **Content integrity checks** — a dependency-light script validates chapter numbering, durations, quiz answers, component usage, glossary links, and translation parity for every locale before every deploy.

## Quick start

Requirements: **Node.js ≥ 22.23.4** (Node 24 is used in CI) and npm.

```bash
npm install
npm run dev        # development server at http://localhost:4321
npm run build      # astro check && astro build → dist/
npm run preview    # serve the production build locally
```

Other scripts:

| Script | Purpose |
| --- | --- |
| `npm run check` | Astro + TypeScript diagnostics |
| `npm run test:content` | Validate every locale: chapters, frontmatter, quizzes, components, glossary links, total time, and parity with English |
| `npm run test:content:fa` | Validate the Farsi locale only (`node scripts/check-content.mjs fa`) |
| `npm run smoke` | Check the built `dist/` for expected pages and broken internal links (run after `npm run build`) |
| `npm run verify` | `test:content` → `build` → `smoke` |

### Testing a project-page base path locally

GitHub project pages are served from `/<repo>/`. The site reads `BASE_PATH` and `SITE_URL` at build time:

```powershell
# PowerShell
$env:BASE_PATH='/Agent/'; npm run build; npm run smoke
npm run preview   # then open http://localhost:4321/Agent/
```

```bash
# bash
BASE_PATH=/Agent/ npm run build && BASE_PATH=/Agent/ npm run smoke
npm run preview
```

## Deploying to GitHub Pages

1. Create a repository on GitHub and push this project to `main`.
2. In the repository: **Settings → Pages → Build and deployment → Source: "GitHub Actions"**. This is a one-time step; the workflow cannot enable Pages for you.
3. Push to `main`, or run the **Deploy to GitHub Pages** workflow manually.

`.github/workflows/deploy.yml` runs `npm ci`, content checks, computes `BASE_PATH` and `SITE_URL` from the repository name (root for `*.github.io`, `/<repo>/` otherwise), builds, runs the smoke check, uploads `dist/`, and deploys with `actions/deploy-pages`.

No repository name is hard-coded in the source. If you deploy to a custom domain or a different host, set `SITE_URL` and `BASE_PATH` in the build environment.

## Project structure

```text
.
├── astro.config.mjs            # static output, MDX, base path from BASE_PATH
├── src/
│   ├── content.config.ts       # chapter collection schema (zod)
│   ├── content/
│   │   ├── chapters/en/*.mdx   # English chapters, one file per chapter
│   │   ├── chapters/fa/*.mdx   # Farsi chapters, same file names and slugs
│   │   ├── glossary/en.json    # English glossary terms
│   │   └── glossary/fa.json    # Farsi glossary terms
│   ├── i18n/
│   │   ├── en.ts               # English UI strings (source of truth for the shape)
│   │   ├── fa.ts               # Farsi UI strings, typed against en.ts
│   │   └── index.ts            # locale registry, getUi(), formatNumber()
│   ├── lib/
│   │   ├── content.ts          # getChapters(locale), chapterHref(chapter, locale)
│   │   ├── glossary.ts         # locale-aware glossary lookup
│   │   └── url.ts              # href(path, locale), localeFromUrl()
│   ├── components/             # shell, chapter view, interactive MDX components
│   ├── layouts/BaseLayout.astro
│   ├── views/                  # shared page bodies, reused by both locales
│   ├── pages/
│   │   ├── index.astro         # English chapter 0 (welcome)
│   │   ├── chapters/[slug].astro
│   │   ├── glossary.astro
│   │   ├── progress.astro
│   │   ├── 404.astro
│   │   └── fa/                 # the same routes under /fa/ (Farsi)
│   ├── scripts/app.ts          # one client script: theme, menu, quiz, tabs, glossary…
│   └── styles/global.css       # design tokens, components, responsive, RTL rules
├── scripts/
│   ├── check-content.mjs       # content integrity checks
│   └── check-dist.mjs          # post-build link / route smoke check
├── docs/
│   ├── editing-content.md      # authoring guide
│   └── instructor-notes.md     # teaching plan and pacing
└── public/favicon.svg
```

## How content works

- Chapters are MDX files in `src/content/chapters/<locale>/`, loaded by Astro’s content layer with IDs like `en/1-agent-as-configured-system` or `fa/1-agent-as-configured-system`. Both locales use the same file names and slugs.
- Frontmatter holds `num`, `slug`, `minutes`, `title`, `shortTitle`, `summary`, `objectives`, and `quiz` (prompt, options, answer index, explanation). Those structural fields (`num`, `slug`, `minutes`, quiz ids and answer indices) are identical across locales; only the human-readable strings are translated.
- The chapter component maps MDX tags to Astro components: callouts and interactive blocks (`KeyIdea`, `Note`, `Analogy`, `Pitfall`, `Term`, `Disclosure`, `CompareToggle`, `Diagnose`, `PracticePad`, `Checklist`, `CourseMap`, `LoopDiagram`, `ContextAssembly`) plus the animation figures (`AeroInspectScene`, `WingModel3D`, `ConfigPipeline`, `ConfigMorph`, `ContextStack3D`, `HumanGate`, `RouteInspection`, `LoopRace`, `GimbalPath3D`, `Workbench`, `CompactionDemo`, `MemorySorter`, `MemoryFailures`, `TokenShelf3D`, `OrchestratorFlow`, `TopologyCompare`, `HandoffPacket`, `SimPilotFlow`, `AgentGraph3D`, `RolloutDemo`, `CheckpointRecovery`, `IdempotencyDemo`, `BudgetMeter`, `PermissionGate`, `DeploymentTopology3D`, `EvalHarness`, `RegressionDiff`, `MetricsDistribution`, `IncidentToRegression`, `FailureTaxonomyMap`, `TrialCloud3D`, `EndToEndRun`, `DigitalTwin3D`, `InteropPorts`). `CheckUnderstanding` is rendered automatically from frontmatter after the body.
- Animation figures are static-friendly: server markup shows the completed state, `src/scripts/anim.ts` adds play/pause/replay and interaction, and `prefers-reduced-motion` keeps the final state. All figure labels live in `ui.anim.*` (`src/i18n/en.ts` and `fa.ts`), so the MDX tags are identical in both locales.
- Component chrome (callout labels, diagram labels, diagnose feedback, practice-pad buttons) comes from the locale dictionary, so translated chapters only supply prose and human-visible props.
- Glossary definitions live in `src/content/glossary/<locale>.json`; every term must be referenced from at least one chapter via `<Term id="…">`, and every reference must exist. Farsi reuses the English ids and `related` graph.
- Routes: English at `/` (chapter 0), `/chapters/<slug>/`, `/glossary/`, `/progress/`; Farsi at `/fa/`, `/fa/chapters/<slug>/`, `/fa/glossary/`, `/fa/progress/`; plus a shared `404.html` that links to both editions.

See [`docs/editing-content.md`](docs/editing-content.md) for the authoring reference and component examples.

## Languages and RTL

The site ships two complete editions:

| | English (`en`) | Farsi (`fa`) |
| --- | --- | --- |
| Entry point | `/` | `/fa/` |
| Chapters 1–7 | `/chapters/<slug>/` | `/fa/chapters/<slug>/` |
| UI strings | `src/i18n/en.ts` | `src/i18n/fa.ts` |
| Chapters | `src/content/chapters/en/` | `src/content/chapters/fa/` |
| Glossary | `src/content/glossary/en.json` | `src/content/glossary/fa.json` |
| Digits | Latin | Persian (`۰۱۲۳۴۵۶۷۸۹`) in prose and UI numbers |

How it fits together:

- **Terminology** — following the reference intro course, specialized terms stay in English inside Persian sentences (`agent`, `tool`, `loop`, `context window`, `deployment`, …); everyday words, verbs, and connectors are Farsi. The glossary `term` values, `<Term>` labels, UI labels, and diagram labels all use the English canonical terms, so the vocabulary matches what learners will see in code, docs, and job postings. See the style guide in [`docs/editing-content.md`](docs/editing-content.md#translating-and-parity).
- **Locale from the URL** — each page derives its locale from its own path (`localeFromUrl(Astro.url)`), so MDX components such as `<Term>` and `<LoopDiagram>` need no locale prop. `src/views/` holds the shared page bodies; `src/pages/fa/…` are thin wrappers that render the same views under `/fa/`.
- **Links** — always build internal URLs with `href(path, locale)` or `chapterHref(chapter, locale)`; those apply both the locale prefix and the configured `BASE_PATH`. The smoke check rejects unprefixed or relative links.
- **Language switch** — the header link points to the other locale’s version of the current page, sets `agentic-ai-arch-lang`, and `BaseHead.astro` reads that key before first paint so opening `/` or `/fa/` takes returning learners to the edition they last chose. Deep links never redirect away from the URL that was opened.
- **Shared progress** — progress, practice drafts, and checklist ticks are keyed by chapter/component id, not locale, so switching languages keeps your place.
- **RTL** — the layout renders `<html lang={ui.htmlLang} dir={ui.dir}>`; styles use CSS logical properties; small-caps labels drop letter-spacing and uppercase under `html[dir='rtl']`; step diagrams, tables, and the mobile drawer flip; code blocks, traces, and inline code stay left-to-right. Previous/next arrows in Farsi point the RTL way (`prevArrow` / `nextArrow` in `fa.ts`).
- **Fonts** — Persian text uses the `--fa` stack (`Vazirmatn`, `Segoe UI`, `Tahoma`, system UI). Nothing is fetched from a third-party font CDN; if you want Vazirmatn everywhere, self-host it in `public/` and add an `@font-face` rule.

### Adding another locale

The architecture is not Farsi-specific. To add a locale:

1. Add `src/i18n/<locale>.ts` typed as `UiStrings` (copy the shape from `en.ts`), register it in `locales` / `dictionaries` in `src/i18n/index.ts`, and add it to `src/lib/glossary.ts`.
2. Add `src/content/chapters/<locale>/*.mdx` (same file names, `num`, `slug`, `minutes`, quiz ids/answers, storage ids, and `<Term id>`s as English) and `src/content/glossary/<locale>.json` (same ids and `related` graph).
3. Add thin route files under `src/pages/<locale>/` that render the views in `src/views/`, mirroring `src/pages/fa/`.
4. Tell the shell about it: add the locale to `Header.astro`’s language switch (currently a two-way toggle), `BaseHead.astro`’s `hreflang` alternates, the redirect script in `BaseHead.astro`, and `LOCALE_ATTRS` in `scripts/check-dist.mjs`.
5. Run `npm run test:content` — it validates each locale and checks parity with English — then `npm run verify`.

If you would rather add a locale cleanly as data (without touching the shell), the places to generalise are the language-switch links, hreflang tags, and `LOCALE_ATTRS`.

## Design system

Tokens live at the top of `src/styles/global.css` and mirror the visual family of the referenced intro course:

| Token group | Light | Dark |
| --- | --- | --- |
| Background / surface / surface-2 | `#f6f7fb` / `#ffffff` / `#eef1f7` | `#0e131d` / `#161d2b` / `#1e2739` |
| Text / muted / border | `#17202f` / `#56617a` / `#dce1ec` | `#e8edf7` / `#9ba7bf` / `#2a3449` |
| Accent / accent-soft | `#2563eb` / `#e4edff` | `#6aa1ff` / `#1b2a4d` |
| Key callout | `#e8f0ff` bg, `#4f7bd9` border | `#16233d` bg, `#6c94e8` border |
| Analogy callout | `#fff4d6` bg, `#b7791f` border | `#3a2f10` bg, `#c9a227` border |

Layout: 56 px sticky header, 280 px sticky sidebar, prose capped around 820 px; content font is the system UI stack (Persian uses `--fa`), code uses a system monospace stack. Callout variants: Key idea (blue), Note (neutral), Analogy (warm, dashed), Pitfall (red).

## Browser storage

| Key | Contents |
| --- | --- |
| `agentic-ai-arch-progress-v1` | JSON array of completed chapter slugs (shared by both languages) |
| `agentic-ai-arch-theme` | `"light"` or `"dark"` |
| `agentic-ai-arch-lang` | `"en"` or `"fa"` — the last edition chosen via the header switch |
| `agentic-ai-arch-practice-<id>` | Practice pad draft text |
| `agentic-ai-arch-checklist-<id>` | JSON array of ticked checklist indices |

Nothing is sent anywhere. Clearing site data resets everything; the Progress page has a reset button for chapter completion.

## Verification

Before committing or deploying:

```bash
npm run verify
```

This runs the content integrity check (both locales, plus translation parity), Astro type-check and build, and the built-output smoke check. The smoke check verifies all 21 expected pages exist (10 per locale plus `404.html`), that each entry page declares the right `lang`/`dir` and a language switch, and that every internal `href`/`src` resolves inside `dist/` under the configured base path.

## Documentation

- [`docs/editing-content.md`](docs/editing-content.md) — frontmatter schema, MDX components, glossary workflow, authoring checks
- [`docs/instructor-notes.md`](docs/instructor-notes.md) — 4-hour teaching plan, pacing, exercises, discussion prompts
- [`AGENTS.md`](AGENTS.md) — conventions for AI coding agents working in this repository
