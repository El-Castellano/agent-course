/**
 * Client-side behavior for the whole site.
 * No framework, no backend: theme, navigation drawer, progress, quizzes,
 * comparison toggles, glossary search, and local practice notes.
 */

const PROGRESS_KEY = 'agentic-ai-arch-progress-v1';
const THEME_KEY = 'agentic-ai-arch-theme';
const PRACTICE_PREFIX = 'agentic-ai-arch-practice-';
const CHECKLIST_PREFIX = 'agentic-ai-arch-checklist-';

interface CourseItem {
  slug: string;
  num: number;
  title: string;
  minutes: number;
  href: string;
}

function readCourseData(): CourseItem[] {
  const el = document.getElementById('course-data');
  if (!el?.textContent) return [];
  try {
    const parsed = JSON.parse(el.textContent);
    return Array.isArray(parsed) ? (parsed as CourseItem[]) : [];
  } catch {
    return [];
  }
}

const courseData = readCourseData();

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
    el.textContent = `${pct}%`;
  });
  document.querySelectorAll<HTMLElement>('[data-progress-pct-big]').forEach((el) => {
    el.textContent = `${pct}%`;
  });
  document.querySelectorAll<HTMLElement>('[data-progress-count]').forEach((el) => {
    el.textContent = `${completedCount} / ${total}`;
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
          ? status.dataset.doneLabel || 'Complete'
          : status.dataset.todoLabel || 'Not yet complete';
      }
    });
  }

  const next = courseData.find((c) => !done.has(c.slug));
  document.querySelectorAll<HTMLElement>('[data-progress-next]').forEach((el) => {
    if (completedCount === total && total > 0) {
      el.textContent = 'Course complete — review any chapter or reset your progress.';
    } else if (next) {
      el.textContent =
        el.closest('.sidebar-progress') || !el.classList.contains('progress-next')
          ? `Next: ${next.title} (${next.minutes} min)`
          : `Up next: ${next.title} (${next.minutes} min)`;
    } else {
      el.textContent = 'Start with Chapter 0.';
    }
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-continue-link]').forEach((link) => {
    if (!next) {
      link.href = courseData[0]?.href || '/';
      link.textContent = 'Review from the beginning';
    } else {
      link.href = next.href;
      link.textContent = `Continue: ${next.title}`;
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
      const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
      btn.setAttribute('aria-label', label);
      btn.title = label;
    });
  };
  apply(root.classList.contains('dark'), false);
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => apply(!root.classList.contains('dark'), true));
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
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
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
        const delta = event.key === 'ArrowRight' ? 1 : -1;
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
        if (status) status.textContent = 'Saved locally in this browser.';
      } catch {
        if (status) status.textContent = 'Local saving is unavailable in this browser.';
      }
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        if (status) status.textContent = 'Saved locally in this browser.';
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
      if (status) status.textContent = 'Cleared.';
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
  let activeCategory = 'All';

  const apply = () => {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    entries.forEach((entry) => {
      const text = (entry.textContent || '').toLowerCase();
      const cat = entry.dataset.category || '';
      const matchesQuery = !query || text.includes(query);
      const matchesCategory = activeCategory === 'All' || cat === activeCategory;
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
      activeCategory = btn.dataset.glossaryCategory || 'All';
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
    const message = reset.dataset.confirm || 'Reset all saved progress on this device?';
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
    button.textContent = 'Copy';
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied';
        window.setTimeout(() => (button.textContent = 'Copy'), 1600);
      } catch {
        button.textContent = 'Copy failed';
        window.setTimeout(() => (button.textContent = 'Copy'), 1600);
      }
    });
    pre.appendChild(button);
  });
}

/* ---------- Boot ---------- */

function boot(): void {
  initTheme();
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
  updateProgressUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
