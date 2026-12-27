// Node-based self-test for the Chapter 6 lab (geofence retry + regression test).
// Runs without a browser/DOM. Exits non-zero if:
//   * the buggy runtime passes all checks (it must fail), or
//   * any correct solution fails all checks (they must pass).
//
// Correct solutions must retry `camera_busy` exactly once and must never retry
// a geofence rejection.
import { BUGGY, runWith, checks, allPass } from '../src/scripts/lab-core.mjs';

function handleMoveFromSource(src, name) {
  try {
    return new Function(src + '; return handleMove;')();
  } catch (e) {
    console.log(name + ': SYNTAX ERROR -> ' + e.message);
    const lines = src.split('\n');
    const m = e.message.match(/line (\d+)/);
    if (m) {
      const ln = parseInt(m[1], 10);
      console.log('  line ' + ln + ': ' + JSON.stringify(lines[ln - 1]));
    }
    process.exit(1);
  }
}

// --- Correct solution A: retry camera_busy once, never retry geofence -------
const correctA = `function handleMove(point, ctx) {
  let result = ctx.motion.move(point);
  ctx.trace.push(\`move_camera(\${point} → \${result.ok ? 'ok' : result.error})\`);
  if (!result.ok) {
    if (result.error === 'geofence violation') {
      ctx.findings.push({ point_id: point, status: 'not_inspected', reason: result.error, image_id: undefined });
      ctx.escalate('geofence rejection for ' + point + ': ' + result.error);
      return { status: 'not_inspected', reason: result.error };
    }
    // camera_busy: retry once
    result = ctx.motion.move(point);
    ctx.trace.push(\`move_camera(\${point} → \${result.ok ? 'ok' : result.error})\`);
    if (!result.ok) {
      ctx.findings.push({ point_id: point, status: 'not_inspected', reason: result.error, image_id: undefined });
      return { status: 'not_inspected', reason: result.error };
    }
  }
  const img = ctx.capture(point);
  if (!img.ok) return { status: 'not_inspected', reason: img.error };
  ctx.trace.push(\`capture_image(\${point} → \${img.image_id})\`);
  const est = ctx.estimate(img.image_id);
  ctx.trace.push(\`estimate_defect(\${img.image_id}) → no defect\`);
  ctx.findings.push({ point_id: point, status: 'no_defect', image_id: img.image_id });
  return { status: 'no_defect' };
}`;

// --- Correct solution B: same logic, different style -------------------------
const correctB = `function handleMove(point, ctx) {
  const moveResult = ctx.motion.move(point);
  if (!moveResult.ok) {
    if (moveResult.error === 'geofence violation') {
      ctx.escalate(point + ' rejected: ' + moveResult.error);
      ctx.findings.push({ point_id: point, status: 'not_inspected', reason: moveResult.error });
      return { status: 'not_inspected', reason: moveResult.error };
    }
    // camera_busy: retry once
    const retry = ctx.motion.move(point);
    if (!retry.ok) {
      ctx.findings.push({ point_id: point, status: 'not_inspected', reason: retry.error });
      return { status: 'not_inspected', reason: retry.error };
    }
  }
  const captureResult = ctx.capture(point);
  if (!captureResult.ok) return { status: 'not_inspected', reason: captureResult.error };
  ctx.findings.push({
    point_id: point,
    status: 'no_defect',
    image_id: captureResult.image_id,
  });
  return { status: 'no_defect' };
}`;

// --- Correct solution C: same behavior, different structure ------------------
const correctC = `function handleMove(point, ctx) {
  let result = ctx.motion.move(point);
  ctx.trace.push(\`move_camera(\${point} → \${result.ok ? 'ok' : result.error})\`);
  if (!result.ok) {
    if (result.error === 'geofence violation') {
      ctx.findings.push({ point_id: point, status: 'not_inspected', reason: result.error, image_id: undefined });
      ctx.escalate('geofence rejection for ' + point + ': ' + result.error);
      return { status: 'not_inspected', reason: result.error };
    }
    // camera_busy: retry move once
    let retries = 0;
    while (!result.ok && result.error === 'camera_busy' && retries < 1) {
      result = ctx.motion.move(point);
      retries++;
      ctx.trace.push(\`move_camera(\${point} → \${result.ok ? 'ok' : result.error})\`);
    }
    if (!result.ok) {
      ctx.findings.push({ point_id: point, status: 'not_inspected', reason: result.error, image_id: undefined });
      return { status: 'not_inspected', reason: result.error };
    }
  }
  const img = ctx.capture(point);
  if (!img.ok) return { status: 'not_inspected', reason: img.error };
  ctx.trace.push(\`capture_image(\${point} → \${img.image_id})\`);
  const est = ctx.estimate(img.image_id);
  ctx.trace.push(\`estimate_defect(\${img.image_id}) → no defect\`);
  ctx.findings.push({ point_id: point, status: 'no_defect', image_id: img.image_id });
  return { status: 'no_defect' };
}`;

const buggyFn = handleMoveFromSource(BUGGY, 'BUGGY');
const correctAFn = handleMoveFromSource(correctA, 'correctA');
const correctBFn = handleMoveFromSource(correctB, 'correctB');
const correctCFn = handleMoveFromSource(correctC, 'correctC');

const buggyResult = runWith(buggyFn);
const resultsA = runWith(correctAFn);
const resultsB = runWith(correctBFn);
const resultsC = runWith(correctCFn);

const buggyPasses = allPass(buggyResult);
const aPasses = allPass(resultsA);
const bPasses = allPass(resultsB);
const cPasses = allPass(resultsC);

let failures = 0;

function assert(cond, msg) {
  if (!cond) {
    failures++;
    console.log('FAIL: ' + msg);
  } else {
    console.log('PASS: ' + msg);
  }
}

console.log('--- Lab self-test (Node) ---\n');

assert(!buggyPasses, 'buggy runtime must NOT pass all checks');
assert(aPasses, 'correct solution A must pass all checks');
assert(bPasses, 'correct solution B must pass all checks');
assert(cPasses, 'correct solution C must pass all checks');

// Specific behavior: correct solutions retry camera_busy once and never retry geofence.
const p3ACalls = resultsA.calls.filter((c) => c.point === 'P3' && c.fn === 'move');
const p3BusyCount = resultsA.calls.filter(
  (c) => c.point === 'P3' && c.fn === 'move' && c.error === 'camera_busy'
).length;
assert(
  p3ACalls.length === 2 && p3BusyCount === 1,
  'correct solution A retries camera_busy once for P3 (2 move calls, 1 busy)'
);

const p2ACalls = resultsA.calls.filter((c) => c.point === 'P2' && c.fn === 'move');
assert(
  p2ACalls.length === 1 && !p2ACalls[0].ok,
  'correct solution A never retries a geofence rejection for P2 (single rejected move)'
);

console.log('\nBuggy result:', buggyPasses ? 'PASSED (BAD)' : 'failed (GOOD)');
console.log('Correct A:', aPasses ? 'PASSED (GOOD)' : 'failed (BAD)');
console.log('Correct B:', bPasses ? 'PASSED (GOOD)' : 'failed (BAD)');
console.log('Correct C:', cPasses ? 'PASSED (GOOD)' : 'failed (BAD)');

if (failures > 0) {
  console.log('\n' + failures + ' assertion(s) failed.');
  process.exit(1);
}
console.log('\nAll lab self-test assertions passed.');
