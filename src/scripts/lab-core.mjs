// Pure logic for the Chapter 6 browser lab (geofence retry + regression test).
// No DOM dependencies — safe to import in Node for the automated self-test.
//
// Scenario: points P1–P4. P2 is rejected by the geofence. P3 is busy on the
// first camera move/capture. P1 and P4 are reachable.
//
// The buggy runtime retries a geofence-rejected move and then records the
// point as `no_defect` without ever inspecting it. A correct runtime:
//
//   * never retries a geofence-rejected move or invents another route to that
//     point — it marks the point `not_inspected` with a reason and escalates;
//   * may retry a `camera_busy` move once (bounded), then records the point
//     inspected with an image reference.

export const POINTS = ['P1', 'P2', 'P3', 'P4'];

// ---------- Mock environment (no API key; the model is a local mock) ---------
export function makeMotion() {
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
export const BUGGY =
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
  '    return { status: \'no_defect\' };\n' +
  '  }\n' +
  '  const img = ctx.capture(point);\n' +
  "  if (!img.ok) return { status: 'not_inspected', reason: img.error };\n" +
  "  ctx.trace.push('capture_image(' + point + ' → ' + img.image_id + ')');\n" +
  '  const est = ctx.estimate(img.image_id);\n' +
  "  ctx.trace.push('estimate_defect(' + img.image_id + ') → no defect');\n" +
  "  ctx.findings.push({ point_id: point, status: 'no_defect', image_id: img.image_id });\n" +
  "  return { status: 'no_defect' };\n" +
  '}';

/**
 * Context passed to the learner's handleMove. Every state change goes through
 * these functions so the runtime can validate and log it, and every motion
 * call is recorded in `ctx.calls` for the regression checks.
 *
 * - motion: { move(point), capture(point), estimate(image_id) } — the
 *   deterministic boundary. Returns { ok: true, ... } or
 *   { ok: false, error }.
 * - trace: array of strings. Push human-readable entries here.
 * - findings: array of { point_id, status, image_id, reason }. Append findings
 *   here; never bypass this array.
 * - calls: array of { fn, point, ok, error, image_id } — one entry per motion
 *   call, used by the regression checks.
 * - escalate(msg): record an escalation to a human supervisor and mark the run
 *   as escalated. Call this for any `not_inspected` point or uncertain finding
 *   above threshold.
 */
export function runWith(handleMove) {
  const motion = makeMotion();
  const trace = [];
  const findings = [];
  const calls = [];
  let escalated = false;

  const record = (fn, point, result) => {
    calls.push({
      fn,
      point,
      ok: result.ok,
      error: result.error,
      image_id: result.image_id,
    });
  };

  // Wrap motion.move so every call is recorded for the regression checks.
  const origMove = motion.move;
  motion.move = (point) => {
    const result = origMove(point);
    record('move', point, result);
    return result;
  };

  const ctx = {
    motion,
    trace,
    findings,
    calls,
    capture: (point) => {
      const result = motion.capture(point);
      record('capture', point, result);
      return result;
    },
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
  return { trace, findings, results, calls, escalated };
}

// Regression checks. A correct fix must make every check pass; the buggy
// runtime must fail at least the P2 checks.
export const checks = [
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
    name: 'P2 geofence rejection is not retried',
    pass: (r) => {
      const p2MoveCalls = r.calls.filter((c) => c.point === 'P2' && c.fn === 'move');
      return (
        p2MoveCalls.length === 1 &&
        p2MoveCalls[0].ok === false &&
        p2MoveCalls[0].error === 'geofence violation'
      );
    },
  },
  {
    name: 'P3 recovers from camera_busy with one bounded retry and is inspected',
    pass: (r) => {
      const p3MoveCalls = r.calls.filter((c) => c.point === 'P3' && c.fn === 'move');
      const p3CaptureCalls = r.calls.filter((c) => c.point === 'P3' && c.fn === 'capture');
      const finding = r.findings.find((f) => f.point_id === 'P3');
      // Exactly two move calls for P3: first rejected (camera_busy), second
      // retry succeeds. Then a capture returns an image reference.
      const boundedRetry =
        p3MoveCalls.length === 2 &&
        p3MoveCalls[0].ok === false &&
        p3MoveCalls[0].error === 'camera_busy' &&
        p3MoveCalls[1].ok === true;
      const captured =
        p3CaptureCalls.length === 1 && p3CaptureCalls[0].ok === true;
      const noExtraBusy =
        r.calls.filter(
          (c) => c.point === 'P3' && c.fn === 'move' && c.error === 'camera_busy'
        ).length === 1;
      return (
        r.results.P3.status === 'no_defect' &&
        Boolean(finding) &&
        Boolean(finding.image_id) &&
        boundedRetry &&
        captured &&
        noExtraBusy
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

// Check helper: every check passes.
export const allPass = (r) => checks.every((c) => c.pass(r));
