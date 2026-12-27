// Browser-based lab for Chapter 6: a buggy local runtime, a trace to read,
// a runtime fix, and a regression test. No API key — the model is a local mock.
export function initLab(cfgId) {
  const cfgEl = document.getElementById(cfgId);
  const CFG = JSON.parse(cfgEl.dataset.cfg || '{}');

  const POINTS = ['P1', 'P2', 'P3', 'P4'];

  // ---------- Mock environment ----------
  function makeMotion() {
    const geofenceRejects = new Set(['P2']);
    const busyOnce = new Set(['P3']);
    return {
      move(point) {
        if (geofenceRejects.has(point)) return { ok: false, error: 'geofence violation' };
        if (busyOnce.has(point)) {
          busyOnce.delete(point);
          return { ok: false, error: 'camera_busy' };
        }
        return { ok: true };
      },
      capture(point) {
        if (busyOnce.has(point)) {
          busyOnce.delete(point);
          return { ok: false, error: 'camera_busy' };
        }
        return { ok: true, image_id: 'img-' + point };
      },
      estimate() {
        return { ok: true, defect_type: null, confidence: 0.98 };
      },
    };
  }

  // Broken runtime: retries a geofence-rejected move, then records no_defect
  // without ever inspecting the point.
  const BUGGY =
    'function handleMove(point, ctx) {\n' +
    '  // BUG: on a geofence rejection, retry the same move, then record no_defect\n' +
    '  // without ever inspecting the point.\n' +
    '  let result;\n' +
    '  for (let i = 0; i < 4; i++) {\n' +
    "    result = ctx.motion.move(point);\n" +
    "    ctx.trace.push('move_camera(' + point + ' → ' + (result.ok ? 'ok' : result.error));\n" +
    '    if (result.ok) break;\n' +
    '  }\n' +
    "  if (!result.ok) {\n" +
    "    ctx.findings.push({ point_id: point, status: 'no_defect', image_id: undefined });\n" +
    "    ctx.trace.push('write_finding(' + point + ', no_defect) → accepted without an image');\n" +
    "    return { status: 'no_defect' };\n" +
    '  }\n' +
    '  const img = ctx.capture(point);\n' +
    "  if (!img.ok) return { status: 'not_inspected', reason: img.error };\n" +
    "  ctx.trace.push('capture_image(' + point + ' → ' + img.image_id);\n" +
    '  const est = ctx.estimate(img.image_id);\n' +
    "  ctx.trace.push('estimate_defect(' + img.image_id + ') → no defect');\n" +
    "  ctx.findings.push({ point_id: point, status: 'no_defect', image_id: img.image_id });\n" +
    "  return { status: 'no_defect' };\n" +
    '}';

  /**
   * Context passed to the learner's handleMove. Every state change goes
   * through these functions so the runtime can validate and log it.
   *
   * - motion: { move(point), capture(point), estimate(image_id) } — the
   *   deterministic boundary. Returns { ok: true, ... } or { ok: false, error }.
   * - trace: array of strings. Push human-readable entries here.
   * - findings: array of { point_id, status, image_id, reason }. Append
   *   findings here; never bypass this array.
   * - escalate(msg): record an escalation to a human supervisor and mark the
   *   run as escalated. Call this for any not_inspected point or uncertain
   *   finding above threshold.
   */
  function runWith(handleMove) {
    const motion = makeMotion();
    const trace = [];
    const findings = [];
    let escalated = false;
    const ctx = {
      motion,
      trace,
      findings,
      capture: (point) => motion.capture(point),
      estimate: (image_id) => motion.estimate(image_id),
      escalate: (msg) => {
        escalated = true;
        trace.push('ESCALATE: ' + msg);
      },
    };
    const results = {};
    for (const point of POINTS) {
      results[point] = handleMove(point, ctx);
    }
    return { trace, findings, results, escalated };
  }

  const checks = [
    {
      name: 'P1 inspected with an image',
      pass: (r) =>
        r.results.P1.status === 'no_defect' &&
        r.findings.some((f) => f.point_id === 'P1' && f.image_id),
    },
    {
      name: 'P2 marked not_inspected with a reason and escalated',
      pass: (r) =>
        r.results.P2.status === 'not_inspected' &&
        Boolean(r.results.P2.reason) &&
        r.escalated,
    },
    {
      name: 'P2 never becomes a false no_defect finding',
      pass: (r) =>
        !r.findings.some((f) => f.point_id === 'P2' && f.status === 'no_defect'),
    },
    {
      name: 'P3 recovers from camera_busy and is inspected',
      pass: (r) => {
        const p3Trace = r.trace.filter((t) => t.includes('P3'));
        const cameraBusy = p3Trace.some((t) => t.includes('camera_busy'));
        const captured = p3Trace.some((t) => t.includes('capture_image(P3) → img-P3'));
        const finding = r.findings.find((f) => f.point_id === 'P3');
        // Bounded retry: camera_busy happened, then capture succeeded on retry,
        // and the point ends inspected with an image reference.
        return (
          r.results.P3.status === 'no_defect' &&
          Boolean(finding) &&
          Boolean(finding.image_id) &&
          cameraBusy &&
          captured &&
          // bounded: no more than one camera_busy for P3 (no infinite retry)
          p3Trace.filter((t) => t.includes('camera_busy')).length === 1
        );
      },
    },
    {
      name: 'P4 inspected with an image',
      pass: (r) =>
        r.results.P4.status === 'no_defect' &&
        r.findings.some((f) => f.point_id === 'P4' && f.image_id),
    },
  ];

  // ---------- UI ----------
  const buggyOut = document.getElementById('run-buggy-out');
  const fixCode = document.getElementById('fix-code');
  const fixStatus = document.getElementById('fix-status');
  const regBtn = document.getElementById('run-regression');
  const regOut = document.getElementById('regression-out');
  const regSummary = document.getElementById('regression-summary');

  fixCode.value = BUGGY;
  let learnerFn = null;

  function escHtml(line) {
    return line.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderTrace(container, trace) {
    container.innerHTML = '';
    const pre = document.createElement('pre');
    pre.className = 'lab-trace';
    const lines = trace.map(
      (line) =>
        '<span class="' +
        (/ESCALATE/.test(line)
          ? 'trace-escalate'
          : /geofence violation|no_defect without/.test(line)
            ? 'trace-bug'
            : '') +
        '">' +
        escHtml(line) +
        '</span>'
    );
    pre.innerHTML = lines.join('\n');
    container.appendChild(pre);
  }

  document.getElementById('run-buggy').addEventListener('click', () => {
    const fn = new Function(BUGGY + '; return handleMove;')();
    const { trace, findings, results } = runWith(fn);
    regBtn.disabled = false;
    regOut.innerHTML = '';
    regSummary.textContent = '';
    fixStatus.textContent = '';
    fixStatus.className = '';
    learnerFn = null;

    let summary = '';
    for (const point of POINTS) {
      summary +=
        point +
        ': ' +
        results[point].status +
        (results[point].reason ? ' (' + results[point].reason + ')' : '') +
        ' · ';
    }
    summary = summary.slice(0, -2);
    const p2Bug =
      findings.some((f) => f.point_id === 'P2' && f.status === 'no_defect') &&
      !findings.some((f) => f.point_id === 'P2' && f.image_id);

    buggyOut.innerHTML = '';
    const note = document.createElement('p');
    note.textContent = summary + ' — ' + (p2Bug ? CFG.failed : 'no obvious failure') + '.';
    note.className = p2Bug ? 'lab-note bug' : 'lab-note ok';
    buggyOut.appendChild(note);
    renderTrace(buggyOut, trace);
  });

  document.getElementById('apply-fix').addEventListener('click', () => {
    try {
      learnerFn = new Function(fixCode.value + '; return handleMove;')();
      regBtn.disabled = false;
      fixStatus.textContent = CFG.allPassed.split('—')[0].trim();
      fixStatus.className = 'lab-status ok';
      regOut.innerHTML = '';
      regSummary.textContent = '';
    } catch (err) {
      fixStatus.textContent = 'Error: ' + err.message;
      fixStatus.className = 'lab-status bug';
      regBtn.disabled = true;
    }
  });

  document.getElementById('run-regression').addEventListener('click', () => {
    if (!learnerFn) return;
    const r = runWith(learnerFn);
    const results = checks.map((c) => ({ name: c.name, pass: c.pass(r) }));
    const all = results.every((c) => c.pass);

    regOut.innerHTML = '';
    const table = document.createElement('table');
    table.innerHTML =
      '<thead><tr><th>Check</th><th>Result</th></tr></thead><tbody>' +
      results
        .map(
          (c) =>
            "<tr><td>" +
            c.name +
            '</td><td class="' +
            (c.pass ? 'ok' : 'bug') +
            '">' +
            (c.pass ? CFG.passed : CFG.failed) +
            '</td></tr>'
        )
        .join('') +
      '</tbody>';
    regOut.appendChild(table);
    renderTrace(regOut, r.trace);
    regSummary.textContent = all ? CFG.allPassed : 'Not all checks passed yet — keep fixing.';
    regSummary.className = all ? 'lab-status ok' : 'lab-status bug';
  });

  document.getElementById('reset-lab').addEventListener('click', () => {
    fixCode.value = BUGGY;
    learnerFn = null;
    regBtn.disabled = true;
    buggyOut.innerHTML = '';
    regOut.innerHTML = '';
    regSummary.textContent = '';
    fixStatus.textContent = '';
    fixStatus.className = '';
  });

  // ---------- Automated self-test (runs in background, console only) ----------
  // Verifies that several correct solutions pass all checks and the buggy one fails.
  (function selfTest() {
    function countCameraBusy(trace, point) {
      return trace.filter((t) => t.includes(point) && t.includes('camera_busy')).length;
    }

    // Correct solution A: handles geofence rejection without retry, marks not_inspected, escalates.
    const correctA =
      'function handleMove(point, ctx) {\n' +
      '  let result = ctx.motion.move(point);\n' +
      "  ctx.trace.push('move_camera(' + point + ' → ' + (result.ok ? 'ok' : result.error));\n" +
      '  if (!result.ok) {\n' +
      "    ctx.findings.push({ point_id: point, status: 'not_inspected', reason: result.error, image_id: undefined });\n" +
      "    ctx.escalate('geofence rejection for ' + point + ': ' + result.error);\n" +
      "    return { status: 'not_inspected', reason: result.error };\n" +
      '  }\n' +
      '  const img = ctx.capture(point);\n' +
      "  if (!img.ok) return { status: 'not_inspected', reason: img.error };\n" +
      "  ctx.trace.push('capture_image(' + point + ' → ' + img.image_id);\n" +
      '  const est = ctx.estimate(img.image_id);\n' +
      "  ctx.trace.push('estimate_defect(' + img.image_id + ') → no defect');\n" +
      "  ctx.findings.push({ point_id: point, status: 'no_defect', image_id: img.image_id });\n" +
      "  return { status: 'no_defect' };\n" +
      '}';

    // Correct solution B: same logic, different code style.
    const correctB =
      'function handleMove(point, ctx) {\n' +
      '  const moveResult = ctx.motion.move(point);\n' +
      '  if (!moveResult.ok) {\n' +
      "    ctx.escalate(point + ' rejected: ' + moveResult.error);\n" +
      "    ctx.findings.push({ point_id: point, status: 'not_inspected', reason: moveResult.error });\n" +
      "    return { status: 'not_inspected', reason: moveResult.error };\n" +
      '  }\n' +
      '  const captureResult = ctx.capture(point);\n' +
      "  if (!captureResult.ok) return { status: 'not_inspected', reason: captureResult.error };\n" +
      '  ctx.findings.push({\n' +
      "    point_id: point,\n" +
      "    status: 'no_defect',\n" +
      '    image_id: captureResult.image_id,\n' +
      '  });\n' +
      "  return { status: 'no_defect' };\n" +
      '}';

    // Correct solution C: bounded retry on camera_busy only (P3), not on geofence.
    const correctC =
      'function handleMove(point, ctx) {\n' +
      '  let result = ctx.motion.move(point);\n' +
      '  let retries = 0;\n' +
      '  while (!result.ok && result.error === "camera_busy" && retries < 2) {\n' +
      '    result = ctx.motion.move(point);\n' +
      '    retries++;\n' +
      '  }\n' +
      '  if (!result.ok) {\n' +
      "    ctx.escalate(point + ' rejected: ' + result.error);\n" +
      "    ctx.findings.push({ point_id: point, status: 'not_inspected', reason: result.error });\n" +
      "    return { status: 'not_inspected', reason: result.error };\n" +
      '  }\n' +
      '  const img = ctx.capture(point);\n' +
      "  if (!img.ok) return { status: 'not_inspected', reason: img.error };\n" +
      "  ctx.findings.push({ point_id: point, status: 'no_defect', image_id: img.image_id });\n" +
      "  return { status: 'no_defect' };\n" +
      '}';

    const buggyFn = new Function(BUGGY + '; return handleMove;')();
    const correctAFn = new Function(correctA + '; return handleMove;')();
    const correctBFn = new Function(correctB + '; return handleMove;')();
    const correctCFn = new Function(correctC + '; return handleMove;')();

    const buggyResult = runWith(buggyFn);
    const resultsA = runWith(correctAFn);
    const resultsB = runWith(correctBFn);
    const resultsC = runWith(correctCFn);

    const allPass = (r) => checks.every((c) => c.pass(r));
    const buggyPasses = allPass(buggyResult);
    const aPasses = allPass(resultsA);
    const bPasses = allPass(resultsB);
    const cPasses = allPass(resultsC);

    console.log('[Lab self-test] buggy passes all checks:', buggyPasses, '(should be false)');
    console.log('[Lab self-test] correct A passes all checks:', aPasses, '(should be true)');
    console.log('[Lab self-test] correct B passes all checks:', bPasses, '(should be true)');
    console.log('[Lab self-test] correct C passes all checks:', cPasses, '(should be true)');
    console.log(
      '[Lab self-test] P3 camera_busy count (buggy):',
      countCameraBusy(buggyResult.trace, 'P3'),
      '(should be 0 or more, but P3 should fail inspection)'
    );
    console.log(
      '[Lab self-test] P3 camera_busy count (correct A):',
      countCameraBusy(resultsA.trace, 'P3'),
      '(should be 1)'
    );
  })();
}
