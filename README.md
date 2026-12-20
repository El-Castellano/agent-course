# Agentic AI — Architecture in Practice

A 4-hour intermediate textbook on building agentic AI systems that an engineer can specify, review, deploy, and evaluate. It is a static, no-login, GitHub Pages–friendly site built with Astro and MDX.

The course picks up where a conceptual “what is an agent?” introduction stops. Its claim is simple: a demo succeeds when one prompt gets lucky; a system has to succeed repeatedly, inside permissions and budgets, with traces you can inspect when it fails. Getting there is mostly architecture.

Running examples: **AeroInspect** (hangar drone/wing inspection), **ForgeFlow** (powder-bed furnace monitoring), and **SimPilot** (structural simulation orchestration).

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
- **i18n- and RTL-ready** — content, UI strings, glossary, and client strings are locale-separated. The current release is English only; see [Adding a second language](#adding-a-second-language-and-rtl).
- **Content integrity checks** — a dependency-light script validates chapter numbering, durations, quiz answers, component usage, and glossary links before every deploy.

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
| `npm run test:content` | Validate chapters, frontmatter, quizzes, components, glossary links, total time |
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
│   │   ├── chapters/en/*.mdx   # chapter content, one file per chapter
│   │   └── glossary/en.json    # glossary terms
│   ├── i18n/
│   │   ├── en.ts               # all UI strings, including client-script strings
│   │   └── index.ts            # active locale + dictionary registry
│   ├── lib/
│   │   ├── content.ts          # getChapters(), chapterHref()
│   │   ├── glossary.ts         # locale-aware glossary lookup
│   │   └── url.ts              # href(): applies the Astro base path
│   ├── components/             # shell, chapter view, interactive MDX components
│   ├── layouts/BaseLayout.astro
│   ├── pages/
│   │   ├── index.astro         # chapter 0 (welcome)
│   │   ├── chapters/[slug].astro
│   │   ├── glossary.astro
│   │   ├── progress.astro
│   │   └── 404.astro
│   ├── scripts/app.ts          # one client script: theme, menu, quiz, tabs, glossary…
│   └── styles/global.css       # design tokens, components, responsive, RTL hooks
├── scripts/
│   ├── check-content.mjs       # content integrity checks
│   └── check-dist.mjs          # post-build link / route smoke check
├── docs/
│   ├── editing-content.md      # authoring guide
│   └── instructor-notes.md     # teaching plan and pacing
└── public/favicon.svg
```

## How content works

- Chapters are MDX files in `src/content/chapters/en/`, loaded by Astro’s content layer with IDs like `en/1-agent-as-configured-system`.
- Frontmatter holds `num`, `slug`, `minutes`, `title`, `shortTitle`, `summary`, `objectives`, and `quiz` (prompt, options, answer index, explanation).
- The chapter component maps MDX tags to Astro components: `KeyIdea`, `Note`, `Analogy`, `Pitfall`, `Term`, `Disclosure`, `CompareToggle`, `Diagnose`, `PracticePad`, `Checklist`, `CourseMap`, `LoopDiagram`, `ContextAssembly`. `CheckUnderstanding` is rendered automatically from frontmatter after the body.
- Glossary definitions live in `src/content/glossary/en.json`; every term must be referenced from at least one chapter via `<Term id="…">`, and every reference must exist.
- Routes: `/` (chapter 0), `/chapters/<slug>/`, `/glossary/`, `/progress/`, and `404.html`.

See [`docs/editing-content.md`](docs/editing-content.md) for the authoring reference and component examples.

## Adding a second language and RTL

The reference site this course follows offers Farsi and English. This release ships **English only** — deliberately, rather than a partial machine translation — but the architecture is set up so Farsi (or any LTR/RTL language) can be added without rewriting components:

1. **UI strings** — add `src/i18n/<locale>.ts` with the same shape as `en.ts`, including `htmlLang`, `dir` (`'rtl'` for Farsi), and the `client` strings. Register it in `src/i18n/index.ts`.
2. **Content** — add `src/content/chapters/<locale>/*.mdx` and `src/content/glossary/<locale>.json`. The collection schema already accepts locale-prefixed IDs; `getChapters(locale)` filters by locale. Register the glossary in `src/lib/glossary.ts`.
3. **Routes** — generate locale-aware routes (for example `src/pages/[locale]/…`) and pass the active locale into layout/components. The layout already renders `<html lang={ui.htmlLang} dir={ui.dir}>`.
4. **Styling** — layout uses CSS logical properties (`margin-inline`, `inset-inline-start`, `border-inline-start`, `text-align: start`), and the stylesheet has `html[dir='rtl']` rules for typography and the mobile drawer. Add the font (e.g. Vazirmatn) and check diagrams, tables, and directional arrows in RTL.
5. **Directional content** — code blocks, the `LoopDiagram`, and the `ContextAssembly` figure are pinned `direction: ltr` because they represent code or left-to-right pipelines. `CompareToggle` arrow keys flip for RTL.
6. **Validate** — run `node scripts/check-content.mjs fa` after translating. Glossary categories must be consistent within the locale file.

Still English-only or content-level when you add a locale: labels inside `LoopDiagram`, `ContextAssembly`, and `Callout` (`Key idea`, `Note`, `Analogy`, `Pitfall`), plus any chapter cross-references. A language switcher and per-locale routes do not exist yet.

If you want the Farsi edition next, the cleanest path is: translate `en.ts` → `fa.ts`, `glossary/en.json` → `glossary/fa.json`, then the eight chapter MDX files; run both content checks; then add `[locale]` routes and a header language toggle.

## Design system

Tokens live at the top of `src/styles/global.css` and mirror the visual family of the referenced intro course:

| Token group | Light | Dark |
| --- | --- | --- |
| Background / surface / surface-2 | `#f6f7fb` / `#ffffff` / `#eef1f7` | `#0e131d` / `#161d2b` / `#1e2739` |
| Text / muted / border | `#17202f` / `#56617a` / `#dce1ec` | `#e8edf7` / `#9ba7bf` / `#2a3449` |
| Accent / accent-soft | `#2563eb` / `#e4edff` | `#6aa1ff` / `#1b2a4d` |
| Key callout | `#e8f0ff` bg, `#4f7bd9` border | `#16233d` bg, `#6c94e8` border |
| Analogy callout | `#fff4d6` bg, `#b7791f` border | `#3a2f10` bg, `#c9a227` border |

Layout: 56 px sticky header, 280 px sticky sidebar, prose capped around 820 px; content font is the system UI stack and code uses a system monospace stack. Callout variants: Key idea (blue), Note (neutral), Analogy (warm, dashed), Pitfall (red).

## Browser storage

| Key | Contents |
| --- | --- |
| `agentic-ai-arch-progress-v1` | JSON array of completed chapter slugs |
| `agentic-ai-arch-theme` | `"light"` or `"dark"` |
| `agentic-ai-arch-practice-<id>` | Practice pad draft text |
| `agentic-ai-arch-checklist-<id>` | JSON array of ticked checklist indices |

Nothing is sent anywhere. Clearing site data resets everything; the Progress page has a reset button for chapter completion.

## Verification

Before committing or deploying:

```bash
npm run verify
```

This runs the content integrity check, Astro type-check and build, and the built-output smoke check. The smoke check verifies all 11 expected pages exist and that every internal `href`/`src` resolves inside `dist/` under the configured base path.

## Documentation

- [`docs/editing-content.md`](docs/editing-content.md) — frontmatter schema, MDX components, glossary workflow, authoring checks
- [`docs/instructor-notes.md`](docs/instructor-notes.md) — 4-hour teaching plan, pacing, exercises, discussion prompts
- [`AGENTS.md`](AGENTS.md) — conventions for AI coding agents working in this repository
