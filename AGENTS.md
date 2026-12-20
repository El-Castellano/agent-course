# AGENTS.md

Guidance for AI coding agents and contributors working in this repository.

## What this is

A static Astro + MDX interactive textbook: **Agentic AI — Architecture in Practice**, a 4-hour intermediate course with 8 chapters, 59 glossary terms, local progress tracking, dark/light theme, and client-side interactions. There is no backend and no login. Progress, theme, practice drafts, and checklist ticks live in `localStorage`.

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

- `src/content/chapters/en/<num>-<slug>.mdx` — the eight chapters (chapter 0 is served at `/`).
- `src/content.config.ts` — chapter collection schema; `generateId` keeps the `en/` prefix so IDs look like `en/1-agent-as-configured-system`.
- `src/content/glossary/en.json` — array of `{ id, term, category, definition, related? }`.
- `src/i18n/en.ts` — all UI strings including the `client` object read by `app.ts`; `src/i18n/index.ts` exports the active `ui` and locale registry.
- `src/lib/` — `content.ts` (`getChapters`, `chapterHref`), `glossary.ts` (`getGlossary`, `findTerm`), `url.ts` (`href()` applies the Astro base path).
- `src/components/` — shell (`Header`, `Sidebar`, `Footer`, `BaseHead`), `ChapterView` (maps MDX tags and renders the quiz), `CheckUnderstanding`, and interactive MDX components.
- `src/layouts/BaseLayout.astro` — HTML shell; serializes `#site-data` (`{ course, strings }`) for the client script and imports `global.css` + `app.ts`.
- `src/scripts/app.ts` — the single client script. No framework. Gets its strings from `#site-data`
  (`t.*`) — do not add user-facing English literals here; add keys to `src/i18n/en.ts` (`client`) and the `FALLBACK_STRINGS` map.
- `src/styles/global.css` — design tokens, dark-mode overrides, all component/page CSS, responsive rules (`max-width: 860px`), RTL hooks.
- `src/pages/` — `index.astro` (chapter 0), `chapters/[slug].astro`, `glossary.astro`, `progress.astro`, `404.astro`.
- `scripts/check-content.mjs` — validates chapters, frontmatter, quiz bounds, allowed MDX components, `<Term>` references, glossary integrity. Accepts an optional locale arg (`node scripts/check-content.mjs en`).
- `scripts/check-dist.mjs` — post-build smoke check: expected pages and internal links under `BASE_PATH`.
- `docs/` — `editing-content.md` (authoring reference) and `instructor-notes.md` (teaching plan).

## Conventions and invariants

### Content

- All 8 chapters must exist with `num` 0..7, unique slugs, filename `<num>-<slug>.mdx`, and minutes summing to **240** (currently 10, 50, 55, 25, 20, 40, 25, 15). If totals change, update `EXPECTED_MINUTES` in `scripts/check-content.mjs`, the README table, and `docs/instructor-notes.md`.
- **Frontmatter is YAML** — quiz `options` are YAML lists there. `<Diagnose>` lives in the MDX body (JSX), so it uses `options={[…]}`, `answer={n}`. This mismatch is a common authoring bug.
- Only these capitalized MDX components are allowed: `KeyIdea`, `Note`, `Analogy`, `Pitfall`, `Term`, `Disclosure`, `CompareToggle`, `Diagnose`, `PracticePad`, `CourseMap`, `LoopDiagram`, `ContextAssembly`, `Checklist`. `CheckUnderstanding` is rendered by `ChapterView`, never written in MDX. Add new components to both `ChapterView.astro` and `ALLOWED_COMPONENTS` in `scripts/check-content.mjs`.
- Every glossary entry must be referenced at least once via `<Term id="…">`; every `<Term id>` must exist; `related` ids must exist with no self-references. Keep `glossary/en.json` valid JSON.
- `CompareToggle` requires both `<div slot="a">` and `<div slot="b">` blocks.
- Chapter 0 must keep `<CourseMap />`. `CourseMap` uses a fixed heading id, so use it only once per page.
- Do not use `{{ … }}` placeholders in MDX.
- Style: precise, honest, non-hype, engineer-friendly. Distinguish what a Markdown instruction requests from what runtime code enforces. Running examples: AeroInspect (hangar inspection), ForgeFlow (furnace monitoring), SimPilot (simulation orchestration). No heavy math, no full production code — config excerpts, schemas, and short trace blocks are the right register.
- `docs/` and README claims (slot names, props, scripts, counts) should stay in sync when changing components or glossary counts.

### Code and UI

- Astro static output only. No React or other UI framework. Keep interactivity in `src/scripts/app.ts` (vanilla TS), wired through `data-*` attributes in the Astro components.
- Internal links must go through `href()` (or `chapterHref()`) so project-page base paths work. Never hard-code a leading-slash internal URL in a component or page. In MDX prose, prefer plain relative-free text or existing chapter links; the smoke check flags relative or non-base-prefixed links.
- Import `z` from `astro/zod` (the `astro:content` re-export is deprecated in Astro 7 and shows up as check hints).
- Keep localStorage keys stable: `agentic-ai-arch-progress-v1`, `agentic-ai-arch-theme`, `agentic-ai-arch-practice-<id>`, `agentic-ai-arch-checklist-<id>`. Changing them breaks returning learners.
- A chapter is complete when all quiz questions in it are solved; solved state is re-rendered from progress on load. Don't add a separate "mark complete" button.
- PracticePad and Checklist `id`s must be unique across the site (they become storage keys).
- UI text belongs in `src/i18n/en.ts`; the active locale is a module constant (`ui`) and the HTML lang/dir come from `ui.htmlLang` / `ui.dir`. Use CSS logical properties (`margin-inline`, `inset-inline-start`, `border-inline-start`, `text-align: start`) so RTL keeps working. Code blocks, `LoopDiagram`, and `ContextAssembly` stay `direction: ltr`.
- Prefer editing existing CSS tokens/classes over adding one-off styles. Tokens are at the top of `src/styles/global.css`.
- Preserve accessibility: labels on icon-only buttons, `aria-expanded` on popovers/toggles, `aria-current` on nav, focus-visible styles, and the reduced-motion block.
- Avoid new runtime dependencies. `package.json` has only Astro, MDX, TypeScript, the Astro checker, and `yaml` (dev). If you add one, explain why.

## Verification before handing off

1. `npm run verify` passes (content check, astro check, build, smoke).
2. If you touched UI behavior, sanity-check the generated HTML or run the preview server and exercise the affected interaction (quiz completion + reload persistence, theme toggle persistence, glossary filter, compare tabs, practice pad storage).
3. `git status` is clean after committing — don't leave scratch files in the repo.

## Commits

- Work on `main` unless told otherwise. Commit in logical increments (scaffold, each chapter, tooling, docs/polish).
- Message style follows the history: `feat(content): chapter N — title`, `feat: …`, `docs: …`, `chore: …`, `fix: …`. Use a short body when the change is not obvious from the subject.
- Do not commit `dist/`, generated Astro files, secrets, or large binaries.
- Do not rewrite or squash existing commits unless the user explicitly asks.
