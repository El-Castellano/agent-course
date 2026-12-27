/**
 * Client-side behavior for the whole site.
 * No framework, no backend: theme, navigation drawer, progress, quizzes,
 * comparison toggles, glossary search, and local practice notes.
 */

import type { ClientStrings } from '../i18n/en';
import { initAnimations } from './anim';

const PROGRESS_KEY = 'agentic-ai-arch-progress-v1';
const THEME_KEY = 'agentic-ai-arch-theme';
const LANG_KEY = 'agentic-ai-arch-lang';
const PRACTICE_PREFIX = 'agentic-ai-arch-practice-';
const CHECKLIST_PREFIX = 'agentic-ai-arch-checklist-';

interface CourseItem {
  slug: string;
  num: number;
  title: string;
  minutes: number;
  href: string;
}

/**
 * English fallback strings, used only if the #site-data JSON island is
 * missing. Normal pages embed the active locale's strings from src/i18n.
 */
const FALLBACK_STRINGS: ClientStrings = {
  themeToDark: 'Switch to dark theme',
  themeToLight: 'Switch to light theme',
  openMenu: 'Open navigation',
  closeMenu: 'Close navigation',
  nextPrefix: 'Next',
  upNextPrefix: 'Up next',
  allDone: 'Course complete — review any chapter or reset your progress.',
  startHere: 'Start with Chapter 0.',
  continuePrefix: 'Continue',
  reviewFromBeginning: 'Review from the beginning',
  complete: 'Complete',
  notYetComplete: 'Not yet complete',
  savedLocally: 'Saved locally in this browser.',
  saveUnavailable: 'Local saving is unavailable in this browser.',
  cleared: 'Cleared.',
  clear: 'Clear',
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  minutesShort: 'min',
  digits: 'latin',
  resetConfirm: 'Reset all saved progress on this device?',
  homeHref: '/',
};

function readSiteData(): { course: CourseItem[]; strings: ClientStrings } {
  const el = document.getElementById('site-data');
  if (!el?.textContent) return { course: [], strings: FALLBACK_STRINGS };
  try {
    const parsed = JSON.parse(el.textContent) as { course?: unknown; strings?: unknown };
    return {
      course: Array.isArray(parsed.course) ? (parsed.course as CourseItem[]) : [],
      strings: {
        ...FALLBACK_STRINGS,
        ...(parsed.strings && typeof parsed.strings === 'object' ? parsed.strings : {}),
      },
    };
  } catch {
    return { course: [], strings: FALLBACK_STRINGS };
  }
}

const siteData = readSiteData();
const courseData = siteData.course;
const t = siteData.strings;

/** Format a number with the active locale's digits (Persian digits for fa). */
function num(value: number | string): string {
  const text = String(value);
  if (t.digits !== 'fa') return text;
  return text.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

/* ---------- Progress storage ---------- */

function readProgress(): string[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeProgress(ids: string[]): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    /* storage unavailable: progress simply is not persisted */
  }
  updateProgressUI();
}

function markChapterComplete(slug: string): void {
  const ids = readProgress();
  if (!ids.includes(slug)) writeProgress([...ids, slug]);
}

function updateProgressUI(): void {
  const doneIds = readProgress();
  const done = new Set(doneIds);
  const total = courseData.length;
  const completedCount = courseData.filter((c) => done.has(c.slug)).length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  document.querySelectorAll<HTMLElement>('[data-progress-fill]').forEach((el) => {
    el.style.width = `${pct}%`;
  });
  document.querySelectorAll<HTMLElement>('[data-progress-pct]').forEach((el) => {
    el.textContent = `${num(pct)}%`;
  });
  document.querySelectorAll<HTMLElement>('[data-progress-pct-big]').forEach((el) => {
    el.textContent = `${num(pct)}%`;
  });
  document.querySelectorAll<HTMLElement>('[data-progress-count]').forEach((el) => {
    el.textContent = `${num(completedCount)} / ${num(total)}`;
  });

  for (const item of courseData) {
    const isDone = done.has(item.slug);
    document.querySelectorAll<HTMLElement>(`[data-nav-done="${item.slug}"]`).forEach((el) => {
      el.hidden = !isDone;
    });
    document.querySelectorAll<HTMLElement>(`[data-nav-chapter="${item.slug}"]`).forEach((el) => {
      el.classList.toggle('is-done', isDone);
    });
    document.querySelectorAll<HTMLElement>(`[data-map-done="${item.slug}"]`).forEach((el) => {
      el.hidden = !isDone;
    });
    document.querySelectorAll<HTMLElement>(`[data-map-chapter="${item.slug}"]`).forEach((el) => {
      el.classList.toggle('is-done', isDone);
    });
    document.querySelectorAll<HTMLElement>(`[data-progress-row="${item.slug}"]`).forEach((row) => {
      row.classList.toggle('is-done', isDone);
      const status = row.querySelector<HTMLElement>('[data-progress-status]');
      if (status) {
        status.textContent = isDone
          ? status.dataset.doneLabel || t.complete
          : status.dataset.todoLabel || t.notYetComplete;
      }
    });
  }

  const next = courseData.find((c) => !done.has(c.slug));
  document.querySelectorAll<HTMLElement>('[data-progress-next]').forEach((el) => {
    if (completedCount === total && total > 0) {
      el.textContent = t.allDone;
    } else if (next) {
      const sideStyle = Boolean(el.closest('.sidebar-progress')) || !el.classList.contains('progress-next');
      const prefix = sideStyle ? t.nextPrefix : t.upNextPrefix;
      el.textContent = `${prefix}: ${next.title} (${num(next.minutes)} ${t.minutesShort})`;
    } else {
      el.textContent = t.startHere;
    }
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-continue-link]').forEach((link) => {
    if (!next) {
      link.href = courseData[0]?.href || t.homeHref;
      link.textContent = t.reviewFromBeginning;
    } else {
      link.href = next.href;
      link.textContent = `${t.continuePrefix}: ${next.title}`;
    }
  });

  // Course-map route: light up completed stops, draw the path, and move the camera-rig marker.
  document.querySelectorAll<HTMLElement>('[data-course-route]').forEach((route) => {
    const nodes = Array.from(route.querySelectorAll<SVGGElement>('[data-route-node]'));
    const doneTitles: string[] = [];
    let lastIndex = -1;
    nodes.forEach((node, i) => {
      const isDone = done.has(node.dataset.routeNode || '');
      node.classList.toggle('is-done', isDone);
      if (isDone) {
        lastIndex = i;
        if (node.dataset.routeTitle) doneTitles.push(node.dataset.routeTitle);
      }
    });
    const currentIndex = nodes.findIndex((node) => !node.classList.contains('is-done'));
    nodes.forEach((node, i) => node.classList.toggle('is-current', i === currentIndex));
    const fraction =
      nodes.length > 1 && lastIndex >= 0 ? lastIndex / (nodes.length - 1) : 0;
    route.querySelectorAll<SVGPathElement>('[data-route-fill]').forEach((path) => {
      path.style.strokeDashoffset = String(1 - fraction);
    });
    const target = nodes[lastIndex >= 0 ? lastIndex : 0];
    const rig = route.querySelector<SVGGElement>('[data-route-gimbal]');
    if (rig && target) {
      rig.style.transform = `translate(${target.dataset.routeX || '0'}px, ${target.dataset.routeY || '0'}px)`;
    }
    const status = route.querySelector<HTMLElement>('[data-route-status]');
    if (status) {
      if (total > 0 && completedCount === total) {
        status.textContent = route.dataset.routeAll || '';
      } else if (completedCount === 0) {
        status.textContent = route.dataset.routeZero || '';
      } else {
        const sep = document.documentElement.dir === 'rtl' ? '، ' : ', ';
        status.textContent = `${route.dataset.routeSome || ''} ${doneTitles.join(sep)}`;
      }
    }
  });
}

/* ---------- Theme ---------- */

function initTheme(): void {
  const root = document.documentElement;
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');
  const apply = (dark: boolean, persist: boolean) => {
    root.classList.toggle('dark', dark);
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
      } catch {
        /* ignore */
      }
    }
    buttons.forEach((btn) => {
      const icon = btn.querySelector<HTMLElement>('[data-theme-icon]');
      if (icon) icon.textContent = dark ? '☀' : '☾';
      const label = dark ? t.themeToLight : t.themeToDark;
      btn.setAttribute('aria-label', label);
      btn.title = label;
    });
  };
  apply(root.classList.contains('dark'), false);
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => apply(!root.classList.contains('dark'), true));
  });
}

/* ---------- Language preference ---------- */
// The header switch is a plain link between the two language editions of the
// current page. Remember the choice so the course entry point (/) opens in the
// same language next time (the inline script in BaseHead reads this key).

function initLanguageSwitch(): void {
  document.querySelectorAll<HTMLAnchorElement>('[data-lang-switch]').forEach((link) => {
    link.addEventListener('click', () => {
      try {
        localStorage.setItem(LANG_KEY, link.dataset.langSwitch || '');
      } catch {
        /* ignore */
      }
    });
  });
}

/* ---------- Mobile sidebar ---------- */

function initMenu(): void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const sidebar = document.querySelector<HTMLElement>('[data-sidebar]');
  const scrim = document.querySelector<HTMLElement>('[data-menu-close]');
  if (!toggle || !sidebar) return;

  const setOpen = (open: boolean) => {
    sidebar.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? t.closeMenu : t.openMenu);
    if (scrim) scrim.hidden = !open;
  };

  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('open')));
  scrim?.addEventListener('click', () => setOpen(false));
  sidebar.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebar.classList.contains('open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) setOpen(false);
  });
}

/* ---------- Glossary popovers ---------- */

function initTermPopovers(): void {
  const closeAll = (except?: HTMLElement) => {
    document.querySelectorAll<HTMLButtonElement>('.gterm-btn').forEach((btn) => {
      const pop = btn.parentElement?.querySelector<HTMLElement>('.gterm-pop');
      if (!pop || pop === except) return;
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    });
  };

  document.querySelectorAll<HTMLButtonElement>('.gterm-btn').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const pop = btn.parentElement?.querySelector<HTMLElement>('.gterm-pop');
      if (!pop) return;
      const willOpen = pop.hidden;
      closeAll(pop);
      pop.hidden = !willOpen;
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  });

  document.addEventListener('click', (event) => {
    if (!(event.target as Element | null)?.closest('.gterm')) closeAll();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const openBtn = document.querySelector<HTMLButtonElement>('.gterm-btn[aria-expanded="true"]');
    if (openBtn) {
      closeAll();
      openBtn.focus();
    }
  });
}

/* ---------- Check-your-understanding quizzes ---------- */

function showSolvedQuestion(question: HTMLElement): void {
  const answer = Number(question.dataset.answer);
  const options = Array.from(question.querySelectorAll<HTMLButtonElement>('[data-option]'));
  options.forEach((option) => {
    option.disabled = true;
    option.classList.toggle('is-correct', Number(option.dataset.index) === answer);
    option.classList.remove('is-wrong');
  });
  const ok = question.querySelector<HTMLElement>('[data-feedback="ok"]');
  const no = question.querySelector<HTMLElement>('[data-feedback="no"]');
  if (ok) ok.hidden = false;
  if (no) no.hidden = true;
}

function initQuiz(root: HTMLElement): void {
  const chapterId = root.dataset.chapterId || '';
  const questions = Array.from(root.querySelectorAll<HTMLElement>('.quiz-question'));
  const completeBanner = root.querySelector<HTMLElement>('[data-check-complete]');
  if (!chapterId || questions.length === 0) return;

  if (readProgress().includes(chapterId)) {
    questions.forEach(showSolvedQuestion);
    if (completeBanner) completeBanner.hidden = false;
    return;
  }

  const solved = new Set<string>();
  questions.forEach((question, qIndex) => {
    const qId = question.dataset.questionId || String(qIndex);
    const answer = Number(question.dataset.answer);
    const options = Array.from(question.querySelectorAll<HTMLButtonElement>('[data-option]'));
    const ok = question.querySelector<HTMLElement>('[data-feedback="ok"]');
    const no = question.querySelector<HTMLElement>('[data-feedback="no"]');

    options.forEach((option) => {
      option.addEventListener('click', () => {
        const idx = Number(option.dataset.index);
        if (idx === answer) {
          showSolvedQuestion(question);
          solved.add(qId);
          if (solved.size === questions.length) {
            markChapterComplete(chapterId);
            if (completeBanner) completeBanner.hidden = false;
          }
        } else {
          option.classList.add('is-wrong');
          option.disabled = true;
          if (no) no.hidden = false;
          if (ok) ok.hidden = true;
        }
      });
    });
  });
}

function initQuizzes(): void {
  document.querySelectorAll<HTMLElement>('[data-quiz]').forEach(initQuiz);
}

/* ---------- Inline diagnose checks ---------- */

function initInlineChecks(): void {
  document.querySelectorAll<HTMLElement>('[data-inline-check]').forEach((root) => {
    const answer = Number(root.dataset.answer);
    const options = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-option]'));
    const ok = root.querySelector<HTMLElement>('[data-feedback="ok"]');
    const no = root.querySelector<HTMLElement>('[data-feedback="no"]');
    let solved = false;

    options.forEach((option) => {
      option.addEventListener('click', () => {
        if (solved) return;
        const idx = Number(option.dataset.index);
        if (idx === answer) {
          solved = true;
          option.classList.add('is-correct');
          options.forEach((o) => (o.disabled = true));
          if (ok) ok.hidden = false;
          if (no) no.hidden = true;
        } else {
          option.classList.add('is-wrong');
          option.disabled = true;
          if (no) no.hidden = false;
        }
      });
    });
  });
}

/* ---------- Comparison toggles ---------- */

function initCompares(): void {
  document.querySelectorAll<HTMLElement>('[data-compare]').forEach((root) => {
    const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-compare-tab]'));
    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-compare-panel]'));
    const activate = (index: number, focus = false) => {
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        if (selected && focus) tab.focus();
      });
      panels.forEach((panel, i) => {
        panel.hidden = i !== index;
      });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => activate(i));
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        // In right-to-left layouts the visual direction of the arrow keys flips.
        const rtl = document.documentElement.dir === 'rtl';
        const forward = rtl ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
        const delta = forward ? 1 : -1;
        activate((i + delta + tabs.length) % tabs.length, true);
      });
    });
    const start = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    activate(start >= 0 ? start : 0);
  });
}

/* ---------- Practice pads ---------- */

function initPracticePads(): void {
  document.querySelectorAll<HTMLElement>('[data-practice-pad]').forEach((pad) => {
    const id = pad.dataset.practiceId;
    if (!id) return;
    const key = `${PRACTICE_PREFIX}${id}`;
    const input = pad.querySelector<HTMLTextAreaElement>('[data-practice-input]');
    const status = pad.querySelector<HTMLElement>('[data-practice-status]');
    const clear = pad.querySelector<HTMLButtonElement>('[data-practice-clear]');
    if (!input) return;

    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) input.value = saved;
    } catch {
      /* ignore */
    }

    let saveTimer: number | undefined;
    input.addEventListener('input', () => {
      try {
        localStorage.setItem(key, input.value);
        if (status) status.textContent = t.savedLocally;
      } catch {
        if (status) status.textContent = t.saveUnavailable;
      }
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        if (status) status.textContent = t.savedLocally;
      }, 250);
    });

    clear?.addEventListener('click', () => {
      input.value = '';
      try {
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
      input.focus();
      if (status) status.textContent = t.cleared;
    });
  });
}

/* ---------- Checklists ---------- */

function initChecklists(): void {
  document.querySelectorAll<HTMLElement>('[data-checklist]').forEach((root) => {
    const id = root.dataset.checklistId;
    if (!id) return;
    const key = `${CHECKLIST_PREFIX}${id}`;
    const boxes = Array.from(root.querySelectorAll<HTMLInputElement>('[data-checklist-item]'));
    try {
      const raw = localStorage.getItem(key);
      const saved: number[] = raw ? JSON.parse(raw) : [];
      if (Array.isArray(saved)) {
        boxes.forEach((box) => {
          box.checked = saved.includes(Number(box.dataset.checklistItem));
        });
      }
    } catch {
      /* ignore */
    }
    boxes.forEach((box) => {
      box.addEventListener('change', () => {
        const checked = boxes
          .filter((b) => b.checked)
          .map((b) => Number(b.dataset.checklistItem));
        try {
          localStorage.setItem(key, JSON.stringify(checked));
        } catch {
          /* ignore */
        }
      });
    });
  });
}

/* ---------- Glossary page ---------- */

function initGlossary(): void {
  const search = document.querySelector<HTMLInputElement>('[data-glossary-search]');
  if (!search) return;
  const entries = Array.from(document.querySelectorAll<HTMLElement>('[data-glossary-entry]'));
  const categoryButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-glossary-category]'),
  );
  const count = document.querySelector<HTMLElement>('[data-glossary-count]');
  const empty = document.querySelector<HTMLElement>('[data-glossary-empty]');
  let activeCategory = '__all__';

  const apply = () => {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    entries.forEach((entry) => {
      const text = (entry.textContent || '').toLowerCase();
      const cat = entry.dataset.category || '';
      const matchesQuery = !query || text.includes(query);
      const matchesCategory = activeCategory === '__all__' || cat === activeCategory;
      const show = matchesQuery && matchesCategory;
      entry.hidden = !show;
      if (show) visible += 1;
    });
    if (count) count.textContent = String(visible);
    if (empty) empty.hidden = visible > 0;
  };

  search.addEventListener('input', apply);
  categoryButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.glossaryCategory || '__all__';
      categoryButtons.forEach((other) => {
        other.setAttribute('aria-pressed', other === btn ? 'true' : 'false');
      });
      apply();
    });
  });
  apply();
}

/* ---------- Progress page reset ---------- */

function initProgressPage(): void {
  const reset = document.querySelector<HTMLButtonElement>('[data-reset-progress]');
  if (!reset) return;
  reset.addEventListener('click', () => {
    const message = reset.dataset.confirm || t.resetConfirm;
    if (!window.confirm(message)) return;
    try {
      localStorage.removeItem(PROGRESS_KEY);
    } catch {
      /* ignore */
    }
    updateProgressUI();
  });
}

/* ---------- Prose enhancements ---------- */

function initProseEnhancements(): void {
  // Wrap wide tables so they scroll horizontally instead of breaking the column.
  document.querySelectorAll<HTMLTableElement>('.chapter-content table').forEach((table) => {
    if (table.parentElement?.classList.contains('table-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.parentElement?.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  // Copy buttons for code blocks.
  document.querySelectorAll<HTMLPreElement>('.chapter-content pre').forEach((pre) => {
    if (pre.querySelector('.copy-btn')) return;
    const code = pre.querySelector('code');
    const text = (code || pre).innerText;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-btn';
    button.textContent = t.copy;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = t.copied;
        window.setTimeout(() => (button.textContent = t.copy), 1600);
      } catch {
        button.textContent = t.copyFailed;
        window.setTimeout(() => (button.textContent = t.copy), 1600);
      }
    });
    pre.appendChild(button);
  });
}

/* ---------- Boot ---------- */

function boot(): void {
  initTheme();
  initLanguageSwitch();
  initMenu();
  initTermPopovers();
  initQuizzes();
  initInlineChecks();
  initCompares();
  initPracticePads();
  initChecklists();
  initGlossary();
  initProgressPage();
  initProseEnhancements();
  initAnimations();
  updateProgressUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
