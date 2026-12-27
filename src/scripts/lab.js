// Browser UI for the Chapter 6 lab (geofence retry + regression test).
// The pure logic (mock environment, BUGGY runtime, runWith, regression checks)
// lives in lab-core.mjs so it can also be run headlessly by scripts/test-lab.mjs.
import { BUGGY, runWith, checks, POINTS } from './lab-core.mjs';

export function initLab(cfgId) {
  const cfgEl = document.getElementById(cfgId);
  const CFG = JSON.parse(cfgEl.dataset.cfg || '{}');

  // ---------- UI ---------- //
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
}
