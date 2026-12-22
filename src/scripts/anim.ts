/**
 * Animation controller for the interactive textbook figures.
 *
 * Progressive enhancement: the server-rendered markup shows the completed /
 * final state. When JavaScript runs and the visitor has not asked for reduced
 * motion, the generic player adds `.anim-run` to replay the CSS keyframes and
 * wires the play/pause/replay controls. Interactive figures (sorting, tabs,
 * stepping, 3D orbit) are also wired here.
 */

import '../styles/animations.css';

interface AnimState {
  playing: boolean;
  reduced: boolean;
}

const states = new WeakMap<HTMLElement, AnimState>();
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function formatNum(value: number | string, digits: string | undefined): string {
  const text = String(value);
  if (digits !== 'fa') return text;
  return text.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

function syncToggle(root: HTMLElement, state: AnimState): void {
  root.querySelectorAll<HTMLButtonElement>('[data-anim-toggle]').forEach((btn) => {
    btn.textContent = state.playing ? btn.dataset.labelPause || 'Pause' : btn.dataset.labelPlay || 'Play';
    btn.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
  });
}

function emit(root: HTMLElement, state: AnimState, replay: boolean): void {
  root.dispatchEvent(
    new CustomEvent('anim:state', { detail: { playing: state.playing, replay, reduced: state.reduced } }),
  );
}

function setPlaying(root: HTMLElement, state: AnimState, playing: boolean): void {
  state.playing = playing;
  if (playing) root.removeAttribute('data-paused');
  else root.setAttribute('data-paused', 'true');
  syncToggle(root, state);
  emit(root, state, false);
}

function restart(root: HTMLElement, state: AnimState): void {
  state.playing = !state.reduced;
  root.removeAttribute('data-paused');
  if (root.dataset.autoplay === 'true' && !state.reduced) {
    root.classList.remove('anim-run');
    void root.offsetWidth; // force reflow so CSS animations restart
    root.classList.add('anim-run');
  }
  syncToggle(root, state);
  emit(root, state, true);
}

/* ---------- Orbit (CSS 3D) ---------- */

function setupOrbit(root: HTMLElement, state: AnimState): void {
  const scene = root.querySelector<HTMLElement>('[data-orbit-scene]');
  if (!scene) return;
  const baseRx = Number(root.dataset.rx ?? 14);
  const baseRy = Number(root.dataset.ry ?? -24);
  const spin = Number(root.dataset.spin ?? 0.18);
  const sway = root.dataset.orbitSway === 'true';
  let rx = baseRx;
  let ry = baseRy;
  let phase = 0;
  let manual = false;
  let drag: { x: number; y: number; ry: number; rx: number } | null = null;

  const apply = () => {
    const ryNow = sway && !manual ? baseRy + Math.sin(phase) * 24 : ry;
    scene.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ryNow.toFixed(2)}deg)`;
  };
  apply();

  const viewport = scene.parentElement ?? root;
  viewport.addEventListener('pointerdown', (event) => {
    if ((event.target as Element | null)?.closest('button, a, input')) return;
    drag = { x: event.clientX, y: event.clientY, ry, rx };
    manual = true;
    root.classList.add('is-dragging');
    try {
      viewport.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is optional */
    }
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!drag) return;
    ry = drag.ry + (event.clientX - drag.x) * 0.5;
    rx = Math.max(-80, Math.min(80, drag.rx - (event.clientY - drag.y) * 0.35));
    apply();
  });
  const endDrag = () => {
    drag = null;
    root.classList.remove('is-dragging');
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('lostpointercapture', endDrag);

  root.querySelector('[data-orbit-left]')?.addEventListener('click', () => {
    manual = true;
    ry -= 30;
    apply();
  });
  root.querySelector('[data-orbit-right]')?.addEventListener('click', () => {
    manual = true;
    ry += 30;
    apply();
  });
  root.querySelector('[data-orbit-reset]')?.addEventListener('click', () => {
    manual = false;
    rx = baseRx;
    ry = baseRy;
    phase = 0;
    apply();
  });
  root.addEventListener('anim:state', (event) => {
    const detail = (event as CustomEvent<{ replay?: boolean }>).detail;
    if (detail?.replay) {
      rx = baseRx;
      ry = baseRy;
      phase = 0;
      manual = false;
      apply();
    }
  });

  const frame = () => {
    if (state.playing && !state.reduced && !drag) {
      if (sway && !manual) {
        phase += 0.02;
        apply();
      } else if (!sway) {
        ry += spin;
        apply();
      }
    }
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

/* ---------- Kind-specific behaviour ---------- */

function initLoop(root: HTMLElement, state: AnimState): void {
  const steps = Array.from(root.querySelectorAll<HTMLElement>('.loop-step'));
  const stepBtn = root.querySelector<HTMLButtonElement>('[data-loop-step]');
  if (!stepBtn || steps.length === 0) return;
  let current = -1;
  const clear = () => steps.forEach((step) => step.classList.remove('is-active'));
  stepBtn.addEventListener('click', () => {
    if (state.playing) setPlaying(root, state, false);
    current = (current + 1) % steps.length;
    clear();
    steps[current].classList.add('is-active');
  });
  root.addEventListener('anim:state', (event) => {
    const detail = (event as CustomEvent<{ playing: boolean; replay: boolean }>).detail;
    if (detail.replay || detail.playing) {
      current = -1;
      clear();
    }
  });
}

function initGate(root: HTMLElement): void {
  const set = (phase: string) => {
    root.dataset.phase = phase;
  };
  root.querySelector('[data-gate-approve]')?.addEventListener('click', () => set('approved'));
  root.querySelector('[data-gate-reject]')?.addEventListener('click', () => set('rejected'));
  root.querySelector('[data-gate-reset]')?.addEventListener('click', () => set('waiting'));
}

function initRace(root: HTMLElement, state: AnimState): void {
  const digits = root.dataset.digits;
  const racers = Array.from(root.querySelectorAll<HTMLElement>('[data-racer]')).map((el) => ({
    el,
    max: Number(el.dataset.max ?? 10),
    tokensPerStep: Number(el.dataset.tokensPerStep ?? 400),
    costPerStep: Number(el.dataset.costPerStep ?? 0.02),
    cap: Number(el.dataset.cap ?? 99),
    tick: 0,
    elapsed: 0,
  }));
  if (racers.length === 0) return;

  const render = (racer: (typeof racers)[number]) => {
    const { el } = racer;
    const tokens = racer.tick * racer.tokensPerStep;
    const cost = racer.tick * racer.costPerStep;
    const setText = (selector: string, value: string) => {
      const node = el.querySelector<HTMLElement>(selector);
      if (node) node.textContent = value;
    };
    setText('[data-racer-steps]', formatNum(racer.tick, digits));
    setText('[data-racer-tokens]', formatNum(tokens.toLocaleString('en-US'), digits));
    setText('[data-racer-cost]', `$${formatNum(cost.toFixed(2), digits)}`);
    const bar = el.querySelector<HTMLElement>('[data-racer-bar]');
    if (bar) bar.style.width = `${Math.round((racer.tick / racer.max) * 100)}%`;
    const isOver = racer.cap < racer.max && racer.tick >= racer.cap;
    el.classList.toggle('is-over', isOver);
    el.classList.toggle('is-done', racer.tick >= racer.max || isOver);
    const done = el.querySelector<HTMLElement>('[data-outcome-done]');
    const over = el.querySelector<HTMLElement>('[data-outcome-over]');
    if (done) done.hidden = !(racer.tick >= Math.min(racer.max, racer.cap));
    if (over) over.hidden = !(racer.cap < racer.max && racer.tick >= racer.cap);
  };

  const reset = () => {
    for (const racer of racers) {
      racer.tick = 0;
      racer.elapsed = 0;
      render(racer);
    }
    if (state.reduced) {
      for (const racer of racers) {
        racer.tick = Math.min(racer.max, racer.cap);
        render(racer);
      }
    }
  };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = now - last;
    last = now;
    if (state.playing && !state.reduced) {
      for (const racer of racers) {
        if (racer.tick >= Math.min(racer.max, racer.cap)) continue;
        racer.elapsed += dt;
        if (racer.elapsed >= 620) {
          racer.elapsed = 0;
          racer.tick += 1;
          render(racer);
        }
      }
    }
    window.requestAnimationFrame(frame);
  };
  root.addEventListener('anim:state', (event) => {
    if ((event as CustomEvent<{ replay?: boolean }>).detail?.replay) reset();
  });
  reset();
  window.requestAnimationFrame(frame);
}

function initWorkbench(root: HTMLElement): void {
  const digits = root.dataset.digits;
  const desk = root.querySelector<HTMLElement>('[data-wb-desk]');
  const evicted = root.querySelector<HTMLElement>('[data-wb-evicted]');
  const addBtn = root.querySelector<HTMLButtonElement>('[data-wb-add]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-wb-reset]');
  const count = root.querySelector<HTMLElement>('[data-wb-count]');
  const status = root.querySelector<HTMLElement>('[data-wb-status]');
  if (!desk || !evicted || !addBtn || !resetBtn) return;
  const noise = Array.from(desk.querySelectorAll<HTMLElement>('[data-wb-noise]'));
  const items = Array.from(desk.querySelectorAll<HTMLElement>('[data-wb-item]'));
  let noiseIndex = 0;

  const update = () => {
    const visible = Array.from(desk.children).filter(
      (child) => !(child as HTMLElement).hidden && (child as HTMLElement).dataset.wbItem !== 'pinned-only',
    );
    if (count) count.textContent = formatNum(visible.length, digits);
    if (status) {
      status.textContent = noiseIndex > 0 ? root.dataset.fullLabel || '' : '';
      status.classList.toggle('is-warn', noiseIndex > 0);
    }
    addBtn.disabled = noiseIndex >= noise.length;
  };

  addBtn.addEventListener('click', () => {
    const nextNoise = noise[noiseIndex];
    if (!nextNoise) return;
    noiseIndex += 1;
    nextNoise.hidden = false;
    desk.appendChild(nextNoise);
    const candidates = Array.from(desk.querySelectorAll<HTMLElement>('[data-wb-item]')).filter(
      (item) =>
        !item.hidden &&
        item.dataset.wbItem !== 'noise' &&
        item.dataset.pinned !== 'true' &&
        item.parentElement === desk,
    );
    const victim = candidates[candidates.length - 1];
    if (victim) evicted.appendChild(victim);
    update();
  });

  resetBtn.addEventListener('click', () => {
    noiseIndex = 0;
    noise.forEach((n) => {
      n.hidden = true;
    });
    items.forEach((item) => {
      item.classList.remove('is-evicted');
      if (item.dataset.wbItem === 'noise') return;
    });
    const ordered = items
      .filter((item) => item.dataset.wbItem !== 'noise')
      .sort((a, b) => Number(a.dataset.order ?? 0) - Number(b.dataset.order ?? 0));
    ordered.forEach((item) => desk.appendChild(item));
    update();
  });

  update();
}

function initSorter(root: HTMLElement): void {
  const pool = root.querySelector<HTMLElement>('[data-sort-pool]');
  const bucketList = (id: string) => root.querySelector<HTMLElement>(`[data-bucket-list="${id}"]`);
  const status = root.querySelector<HTMLElement>('[data-sort-status]');
  const sortAllBtn = root.querySelector<HTMLButtonElement>('[data-sort-all]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-sort-reset]');
  const allItems = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-sort-item]'));
  if (!pool || !status || allItems.length === 0) return;

  let selected: HTMLButtonElement | null = null;
  let timer: number | undefined;

  const say = (text: string) => {
    status.textContent = text;
    status.classList.remove('is-ok', 'is-warn');
  };

  const selectItem = (item: HTMLButtonElement) => {
    if (selected === item) {
      item.classList.remove('is-selected');
      item.setAttribute('aria-pressed', 'false');
      selected = null;
      return;
    }
    allItems.forEach((other) => {
      other.classList.remove('is-selected');
      other.setAttribute('aria-pressed', 'false');
    });
    selected = item;
    item.classList.add('is-selected');
    item.setAttribute('aria-pressed', 'true');
  };

  const place = (item: HTMLButtonElement, animate: boolean) => {
    const target = bucketList(item.dataset.bucket || '');
    if (!target) return;
    item.classList.remove('is-selected', 'is-wrong');
    item.setAttribute('aria-pressed', 'false');
    item.classList.add('is-placed');
    item.disabled = true;
    if (animate) {
      item.classList.remove('is-just-placed');
      void item.offsetWidth;
      item.classList.add('is-just-placed');
    }
    target.appendChild(item);
    if (selected === item) selected = null;
  };

  allItems.forEach((item) => {
    item.addEventListener('click', () => {
      if (item.classList.contains('is-placed')) return;
      selectItem(item);
      say(root.dataset.pickLabel || '');
    });
  });

  root.querySelectorAll<HTMLElement>('[data-bucket-target]').forEach((bucket) => {
    const activate = () => {
      if (!selected) {
        say(root.dataset.pickLabel || '');
        return;
      }
      const targetId = bucket.dataset.bucketTarget || '';
      if (selected.dataset.bucket === targetId) {
        place(selected, true);
        const remaining = pool.querySelectorAll('[data-sort-item]').length;
        if (remaining === 0) {
          status.textContent = root.dataset.doneLabel || '';
          status.classList.add('is-ok');
        } else {
          say('');
        }
      } else {
        const item = selected;
        item.classList.remove('is-wrong');
        void item.offsetWidth;
        item.classList.add('is-wrong');
        bucket.classList.remove('is-wrong');
        void bucket.offsetWidth;
        bucket.classList.add('is-wrong');
        status.textContent = root.dataset.wrongLabel || '';
        status.classList.add('is-warn');
        window.setTimeout(() => {
          item.classList.remove('is-wrong');
          bucket.classList.remove('is-wrong');
        }, 600);
      }
    };
    bucket.addEventListener('click', activate);
    bucket.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });

  const reset = () => {
    window.clearTimeout(timer);
    selected = null;
    allItems.forEach((item) => {
      item.classList.remove('is-placed', 'is-selected', 'is-wrong', 'is-just-placed');
      item.disabled = false;
      item.setAttribute('aria-pressed', 'false');
      pool.appendChild(item);
    });
    say('');
  };

  sortAllBtn?.addEventListener('click', () => {
    window.clearTimeout(timer);
    const remaining = Array.from(pool.querySelectorAll<HTMLButtonElement>('[data-sort-item]'));
    if (selected) {
      selected.classList.remove('is-selected');
      selected.setAttribute('aria-pressed', 'false');
      selected = null;
    }
    let i = 0;
    const step = () => {
      const item = remaining[i];
      if (!item) {
        status.textContent = root.dataset.doneLabel || '';
        status.classList.add('is-ok');
        return;
      }
      place(item, true);
      i += 1;
      timer = window.setTimeout(step, 320);
    };
    step();
  });
  resetBtn?.addEventListener('click', reset);

  // Start from the interactive pool; the server-rendered buckets are the no-JS fallback.
  reset();
}

function initFailures(root: HTMLElement): void {
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-fail-tab]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-fail-panel]'));
  if (tabs.length === 0) return;
  const activate = (index: number, focus = false) => {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
    panels.forEach((panel, i) => {
      panel.hidden = i !== index;
      if (i === index) {
        panel.classList.remove('is-live');
        void panel.offsetWidth;
        panel.classList.add('is-live');
      }
    });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(i));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const rtl = document.documentElement.dir === 'rtl';
      const forward = rtl ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
      activate((i + (forward ? 1 : -1) + tabs.length) % tabs.length, true);
    });
  });
  root.addEventListener('anim:state', (event) => {
    if (!(event as CustomEvent<{ replay?: boolean }>).detail?.replay) return;
    const active = panels.findIndex((panel) => !panel.hidden);
    activate(active >= 0 ? active : 0);
  });
  activate(0);
}

function initShelf(root: HTMLElement): void {
  const setMode = (mode: 'full' | 'compacted') => {
    root.dataset.mode = mode;
  };
  root.querySelector('[data-shelf-compact]')?.addEventListener('click', () => setMode('compacted'));
  root.querySelector('[data-shelf-refill]')?.addEventListener('click', () => setMode('full'));
  root.addEventListener('anim:state', (event) => {
    if ((event as CustomEvent<{ replay?: boolean }>).detail?.replay) setMode('full');
  });
}

function initHandoff(root: HTMLElement): void {
  const btn = root.querySelector<HTMLButtonElement>('[data-handoff-toggle]');
  if (!btn) return;
  const apply = (incomplete: boolean) => {
    root.classList.toggle('is-incomplete', incomplete);
    btn.textContent = incomplete ? btn.dataset.labelShow || '' : btn.dataset.labelHide || '';
    btn.setAttribute('aria-pressed', incomplete ? 'true' : 'false');
  };
  btn.addEventListener('click', () => apply(!root.classList.contains('is-incomplete')));
  apply(false);
}

function initStack(root: HTMLElement): void {
  const explodeBtn = root.querySelector<HTMLButtonElement>('[data-stack-explode]');
  const budgetBtn = root.querySelector<HTMLButtonElement>('[data-stack-budget]');
  const setMode = (mode: 'stacked' | 'exploded') => {
    root.dataset.mode = mode;
    if (explodeBtn) {
      explodeBtn.textContent =
        mode === 'exploded' ? explodeBtn.dataset.explodeOn || '' : explodeBtn.dataset.explodeOff || '';
    }
    explodeBtn?.setAttribute('aria-pressed', mode === 'exploded' ? 'true' : 'false');
  };
  const setBudget = (budget: 'ok' | 'over') => {
    root.dataset.budget = budget;
    if (budgetBtn) {
      budgetBtn.textContent =
        budget === 'over' ? budgetBtn.dataset.budgetOn || '' : budgetBtn.dataset.budgetOff || '';
    }
    budgetBtn?.setAttribute('aria-pressed', budget === 'over' ? 'true' : 'false');
  };
  explodeBtn?.addEventListener('click', () =>
    setMode(root.dataset.mode === 'exploded' ? 'stacked' : 'exploded'),
  );
  budgetBtn?.addEventListener('click', () =>
    setBudget(root.dataset.budget === 'over' ? 'ok' : 'over'),
  );
  setMode('stacked');
  setBudget('ok');
}

function initGraph(root: HTMLElement): void {
  const nodes = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-graph-node]'));
  const details = Array.from(root.querySelectorAll<HTMLElement>('[data-graph-detail]'));
  const edges = Array.from(root.querySelectorAll<HTMLElement>('[data-edge]'));
  if (nodes.length === 0) return;
  const select = (id: string, focus = false) => {
    nodes.forEach((node) => {
      const on = node.dataset.graphNode === id;
      node.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on && focus) node.focus();
    });
    details.forEach((detail) => {
      detail.hidden = detail.dataset.graphDetail !== id;
    });
    edges.forEach((edge) => {
      const hot = edge.dataset.edgeFrom === id || edge.dataset.edgeTo === id;
      edge.classList.toggle('is-hot', hot);
      edge.classList.toggle('is-dim', !hot);
    });
  };
  nodes.forEach((node) => {
    node.addEventListener('click', () => select(node.dataset.graphNode || ''));
  });
  select(nodes[0].dataset.graphNode || '');
}

function initIdempotency(root: HTMLElement): void {
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-idem-mode]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-idem-panel]'));
  if (tabs.length === 0) return;
  const activate = (mode: string) => {
    tabs.forEach((tab) => tab.setAttribute('aria-selected', tab.dataset.idemMode === mode ? 'true' : 'false'));
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.idemPanel !== mode;
    });
  };
  tabs.forEach((tab) => tab.addEventListener('click', () => activate(tab.dataset.idemMode || 'same')));
  root.addEventListener('anim:state', (event) => {
    if (!(event as CustomEvent<{ replay?: boolean }>).detail?.replay) return;
    const active = panels.find((panel) => !panel.hidden);
    activate(active?.dataset.idemPanel || 'same');
  });
  activate('same');
}

function initTopology3d(root: HTMLElement): void {
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-topo-tab]'));
  const notes = Array.from(root.querySelectorAll<HTMLElement>('[data-topo-note]'));
  if (tabs.length === 0) return;
  const activate = (mode: string) => {
    root.dataset.mode = mode;
    tabs.forEach((tab) => tab.setAttribute('aria-selected', tab.dataset.topoTab === mode ? 'true' : 'false'));
    notes.forEach((note) => {
      note.hidden = note.dataset.topoNote !== mode;
    });
  };
  tabs.forEach((tab) => tab.addEventListener('click', () => activate(tab.dataset.topoTab || 'local')));
  activate(tabs[0].dataset.topoTab || 'local');
}

function initRegression(root: HTMLElement): void {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-reg-row]'));
  buttons.forEach((btn) => {
    const row = btn.closest<HTMLElement>('[data-reg-item]');
    const trace = row?.querySelector<HTMLElement>('.reg-trace');
    const open = () => {
      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (trace) trace.hidden = !willOpen;
      row?.classList.toggle('is-open', willOpen);
    };
    btn.addEventListener('click', open);
  });
}

function initE2e(root: HTMLElement, state: AnimState): void {
  const stages = Array.from(root.querySelectorAll<HTMLElement>('[data-e2e-stage]'));
  const traces = Array.from(root.querySelectorAll<HTMLElement>('[data-e2e-trace]'));
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-e2e-next]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-e2e-reset]');
  const counter = root.querySelector<HTMLElement>('[data-e2e-index]');
  const total = stages.length;
  if (total === 0) return;
  let current = state.reduced ? total : 0;
  let timer: number | undefined;

  const render = () => {
    stages.forEach((stage, i) => {
      stage.classList.toggle('is-done', i < current);
      stage.classList.toggle('is-active', i === current - 1);
    });
    traces.forEach((trace, i) => {
      trace.classList.toggle('is-done', i < current);
      trace.classList.toggle('is-active', i === current - 1);
    });
    root.dataset.complete = current >= total ? 'true' : 'false';
    if (counter) counter.textContent = formatNum(Math.min(current, total), root.dataset.digits);
    if (nextBtn) nextBtn.disabled = current >= total;
  };
  const stop = () => window.clearInterval(timer);
  const advance = () => {
    if (current < total) {
      current += 1;
      render();
    }
    if (current >= total) stop();
  };
  const auto = () => {
    stop();
    if (state.reduced) return;
    timer = window.setInterval(() => {
      if (!state.playing) return;
      advance();
    }, 950);
  };

  nextBtn?.addEventListener('click', () => {
    stop();
    advance();
  });
  resetBtn?.addEventListener('click', () => {
    current = 0;
    render();
    state.playing = !state.reduced;
    auto();
  });
  root.addEventListener('anim:state', (event) => {
    const detail = (event as CustomEvent<{ replay?: boolean; playing?: boolean }>).detail;
    if (detail?.replay) {
      current = 0;
      render();
      auto();
    }
  });
  render();
  auto();
}

function initTwin(root: HTMLElement): void {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-twin-stage]'));
  const details = Array.from(root.querySelectorAll<HTMLElement>('[data-twin-detail]'));
  if (buttons.length === 0) return;
  const select = (id: string, focus = false) => {
    buttons.forEach((btn) => {
      const on = btn.dataset.twinStage === id;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on && focus) btn.focus();
    });
    details.forEach((detail) => {
      detail.hidden = detail.dataset.twinDetail !== id;
    });
  };
  buttons.forEach((btn) => btn.addEventListener('click', () => select(btn.dataset.twinStage || '')));
  select(buttons[0].dataset.twinStage || '');
}

function initWing(root: HTMLElement): void {
  const hots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wing-hot]'));
  const readout = root.querySelector<HTMLElement>('[data-wing-readout]');
  if (hots.length === 0 || !readout) return;
  const select = (hot: HTMLButtonElement) => {
    hots.forEach((other) => other.classList.toggle('is-hot', other === hot));
    const chip = document.createElement('span');
    chip.className = 'anim-chip accent';
    chip.textContent = hot.dataset.label || '';
    const tool = document.createElement('span');
    tool.className = 'anim-mono';
    tool.textContent = hot.dataset.tool || '';
    readout.replaceChildren(chip, tool);
  };
  hots.forEach((hot) => {
    hot.addEventListener('mouseenter', () => select(hot));
    hot.addEventListener('focus', () => select(hot));
    hot.addEventListener('click', () => select(hot));
  });
  select(hots[0]);
}

function initKind(root: HTMLElement, state: AnimState): void {
  switch (root.dataset.animKind) {
    case 'wing3d':
      initWing(root);
      break;
    case 'loop':
      initLoop(root, state);
      break;
    case 'gate':
      initGate(root);
      break;
    case 'race':
      initRace(root, state);
      break;
    case 'workbench':
      initWorkbench(root);
      break;
    case 'sorter':
      initSorter(root);
      break;
    case 'failures':
      initFailures(root);
      break;
    case 'shelf3d':
      initShelf(root);
      break;
    case 'handoff':
      initHandoff(root);
      break;
    case 'stack3d':
      initStack(root);
      break;
    case 'graph3d':
      initGraph(root);
      break;
    case 'idempotency':
      initIdempotency(root);
      break;
    case 'topology3d':
      initTopology3d(root);
      break;
    case 'regression':
      initRegression(root);
      break;
    case 'e2e':
      initE2e(root, state);
      break;
    case 'twin3d':
      initTwin(root);
      break;
    default:
      break;
  }
}

/* ---------- Boot ---------- */

export function initAnimations(): void {
  document.querySelectorAll<HTMLElement>('[data-anim]').forEach((root) => {
    const reduced = reduceQuery.matches;
    const state: AnimState = { playing: false, reduced };
    states.set(root, state);
    root.classList.add('anim-ready');
    if (reduced) root.classList.add('anim-static');

    if (root.dataset.autoplay === 'true' && !reduced) {
      state.playing = true;
      root.classList.add('anim-run');
    }
    syncToggle(root, state);

    root.querySelectorAll<HTMLButtonElement>('[data-anim-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => setPlaying(root, state, !state.playing));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-anim-replay]').forEach((btn) => {
      btn.addEventListener('click', () => restart(root, state));
    });

    initKind(root, state);
    setupOrbit(root, state);
  });

  // If the visitor flips reduced motion while the page is open, stop auto-orbit
  // and timers; CSS media rules already collapse keyframe animations.
  const onReduceChange = (event: MediaQueryListEvent) => {
    document.querySelectorAll<HTMLElement>('[data-anim]').forEach((root) => {
      const state = states.get(root);
      if (!state) return;
      state.reduced = event.matches;
      state.playing = event.matches ? false : root.dataset.autoplay === 'true';
      root.classList.toggle('anim-static', event.matches);
      root.classList.toggle('anim-run', !event.matches && root.dataset.autoplay === 'true');
      syncToggle(root, state);
      emit(root, state, false);
    });
  };
  reduceQuery.addEventListener?.('change', onReduceChange);
}
