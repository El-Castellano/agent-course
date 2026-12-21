# Instructor notes

Audience: engineers, technical leads, and graduate students in aerospace, mechanical, or software-adjacent roles who have completed a 2-hour “what is an agent?” introduction or can explain the observe–think–act loop. No programming exercises are required in class; every interactive element runs in the browser.

This textbook is designed for a 4-hour block (240 minutes of instructional time). It is self-paced, so learners can also work through it asynchronously; the plan below is for a facilitated session.

## Learning outcomes

By the end of the session participants should be able to:

1. Write or critique a Markdown agent configuration that is scoped, testable, and honest about what it cannot guarantee.
2. Choose a loop design (reactive, plan-then-execute, interleaved, reflection, human-in-the-loop) from latency, cost, reliability, and risk.
3. Separate context, working state, and durable external memory, and write a memory policy.
4. Decide when a single agent is enough and, when it is not, describe an orchestrator–specialist design with shared state and handoffs.
5. Describe a credible deployment: local/hosted/hybrid, long-running recovery, observability, budgets, permissions, versioning, and rollout.
6. Build a lightweight evaluation plan with a golden set, layered checks, regression runs, and a failure taxonomy.
7. Lead a design review that points every “must never” to an enforcement point outside the model.

The through-line is one distinction: **instructions shape a probabilistic model; deterministic boundaries enforce what must always hold.**

## Session plan (240 minutes)

| Clock | Chapter | Minutes | Facilitation focus |
| --- | --- | --- | --- |
| 0:00–0:10 | 0 Welcome & Course Map | 10 | Frame the gap between demo and operated system. Ask learners to name an agent they have used and what could go wrong if it acted without a gate. |
| 0:10–1:00 | 1 The Agent as a Configured System | 50 | Walk through `aeroinspect.agent.md`; contrast weak vs improved configs; let learners rewrite ForgeFlow in the practice pad (5–8 min) and compare with the model answer. |
| 1:00–1:55 | 2 Core Loop Designs | 55 | Use the loop diagrams. Debate which pattern fits a given scenario before showing the trade-off table. Emphasise budgets, retry policy, and replan triggers. |
| 1:55–2:20 | 3 Memory, Context, and State | 25 | Short chapter. Ask: “Where does progress live after compaction?” Run the P3 inspection diagnosis together. |
| 2:20–2:40 | 4 Multi-Agent & Hierarchical Patterns | 20 | Start with the default: one agent. Require learners to name the limitation before adding agents. Use the review ping-pong diagnosis. |
| 2:40–3:20 | 5 Deployment & Operational Reality | 40 | Anchor in real constraints from the room: network segregation, credentials, approvals. Emphasise idempotency and the deterministic boundary. |
| 3:20–3:45 | 6 Evaluation, Failure Modes & Best Practices | 25 | Point out the “metric went up, safety went down” diagnosis. Have learners propose the first five golden-set cases for their own use case. |
| 3:45–4:00 | 7 Synthesis and a Look Forward | 15 | Use the design-review script as a closing walkthrough. Assign the one-page architecture brief as take-home or workshop follow-up. |

Notes on pacing:

- The table is exactly 240 minutes. If you add a full 10-minute break, either schedule a 4 h 10 min block, shorten the ForgeFlow exercise in Chapter 1, or ask learners to read Chapter 7 asynchronously.
- A natural split for two 2-hour sessions:
  - **Session A (about 2 hours):** Chapters 0–2 (115 min) with a short buffer.
  - **Session B (about 2 hours):** Chapters 3–7 (125 min nominal). Reclaim five minutes by making the Chapter 7 capstone a take-home brief.
- If learners read ahead, start each chapter with the “Diagnose this failure” moment and unpack it before the theory.

## Chapter-by-chapter teaching notes

### Chapter 0 — Welcome & Course Map (10 min)

- **Key message:** this course is about the architecture around the model.
- **Ask:** “What is the difference between a chatbot and an agent, and what is the difference between an agent demo and an operated system?”
- **Watch for:** learners expecting prompt tricks or model-training content. Redirect to configuration, loops, memory, deployment, evaluation.

### Chapter 1 — The Agent as a Configured System (50 min)

- **Key message:** an agent file is a policy document for a probabilistic worker, not a script and not a security boundary.
- **Walk through:** the section table; then `aeroinspect.agent.md`; then good vs weak configurations.
- **Activity (8–10 min):** learners rewrite the weak ForgeFlow configuration individually or in pairs. Compare against the model answer and the self-review checklist. Debrief: “Which line in your config depends on the model choosing to obey? What code would enforce it instead?”
- **Common misconception:** “there is one official Markdown standard.” Clarify that conventions like `AGENTS.md`, skill packages, and vendor manifests share a family resemblance; the runtime’s loading rules matter.
- **Discussion:** where should the geofence live — in the prompt, in the motion controller, or both? Why?

### Chapter 2 — Core Loop Designs (55 min)

- **Key message:** loop design is where reliability gains and runaway costs live. Production loops are layered.
- **Sequence:** reactive → plan-then-execute → interleaved (ReAct) → reflection → human-in-the-loop.
- **Prompt for each pattern:** “What is it optimising for, and what does it break under?” Record answers in a grid before revealing the trade-off table.
- **Activity:** give the composite AeroInspect design (outer plan, inner interleaved, bounded reflection, human gate) and ask learners to place each guard: replan trigger, step budget, retry policy, acceptance validator, approval gate.
- **Common misconception:** “more thinking means more accurate.” Written reasoning is generated text; only observations and grounded checks are evidence.
- **Discussion:** why is self-critique without external criteria often self-confirmation? What would make a critic “grounded”?

### Chapter 3 — Memory, Context, and State (25 min)

- **Key message:** the model does not remember; the system remembers.
- **Board diagram:** model weights (unchanged), context (rebuilt every call), external state (the authoritative record).
- **Activity:** run the “inspected P3 three times” diagnosis; then ask learners to write the three fields they would pin across compaction for their own task.
- **Common misconception:** “a huge context window removes the need for state management.” More data can mean more pollution, higher cost, and silent truncation.

### Chapter 4 — Multi-Agent and Hierarchical Patterns (20 min)

- **Key message:** multi-agent design is organisational overhead. Justify it with a named limitation.
- **Ask:** “What can two agents do here that one agent with better instructions and state cannot?” Accept only concrete answers: context isolation, least privilege, independent verification, parallelism, distinct tools/models.
- **Walk through:** SimPilot role table and the handoff example. Stress typed shared state and single-writer rules.
- **Activity:** review ping-pong diagnosis; ask what acceptance criteria and round cap they would set.
- **Common misconception:** peer debate improves truth. Without an owner, criteria, and round cap, it just adds cost and latency.

### Chapter 5 — Deployment & Operational Reality (40 min)

- **Key message:** put authority where code can hold it; design for at-least-once execution and crashes.
- **Ground it locally:** ask learners what data in their environment cannot leave the site, and what must be approved before it happens.
- **Walk through:** the risk / strong control / enforcement table. Then idempotency and checkpoints via SimPilot.
- **Activity:** the “permission that was only in the prompt” diagnosis. Ask for the three changes: tool exposure, credential scope, test.
- **Discussion:** which of your actions are irreversible? Which loop pattern and autonomy level does each need?
- **Optional war story:** an incident where a retry duplicated a side-effecting call, and the idempotency key that fixed it.

### Chapter 6 — Evaluation, Failure Modes, and Best Practices (25 min)

- **Key message:** evaluation must measure task success *and* constraint compliance *and* cost/latency, or metrics can improve while the system gets worse.
- **Walk through:** the layered evaluation table and the golden-set properties. Explain held-out subsets and calibrated LLM judges.
- **Activity:** learners draft five golden-set cases for their own domain: one routine, two edge, one adversarial, one recovery. Then add the explicit pass criteria and constraint checks for each.
- **Diagnose:** “the success rate that hid a hazard.” Ask which checks were missing (trajectory constraint check, evidence traceability).
- **Common misconception:** “the model is the judge.” Models can be useful judges only with a rubric and human calibration; deterministic checks come first.

### Chapter 7 — Synthesis and a Look Forward (15 min)

- **Key message:** architecture determines the floor; models raise the ceiling.
- **Close the loop:** walk the assembled AeroInspect table and ask learners to name the artifact, enforcement point, and failure signal for each layer.
- **Design-review role-play:** pairs take turns proposing a design for 90 seconds while the other asks three questions from the design-review script. Swap.
- **Standards:** be precise about MCP (standardises tool/resource exposure; does not authorise or enforce) and skills (loadable instruction packages; do not create new authority).
- **Assign:** the one-page architecture brief (practice pad in Chapter 7; local-only unless learners export it themselves).

## Capstone brief rubric

Useful for a post-course assignment or workshop review. Four levels, each out of 3.

| Criterion | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Job and scope | No clear job | Vague goal | Concrete goal and non-goals | Goal, non-goals, and output contract are crisp and testable |
| Loop and bounds | Unspecified | Names a loop only | Loop with budgets or stops | Layered loop with budgets, retry policy, replan triggers, and exits |
| State and memory | None described | Mentions external state | Authoritative store + compaction rules | Adds crash recovery, idempotency, and provenance |
| Boundaries and operations | Prompt-only controls | Lists permissions | Permission scope + approval gates | Clear enforcement points, sandboxing, observability, rollouts |
| Evaluation | None | “Test it” | Golden-set cases | Layered checks incl. constraint compliance and regression loop |
| Review quality | Confidently overclaims | Honest but thin | Honest and specific | Names the riskiest assumption and the first test to run against it |

A strong brief fits on one page. If it takes three pages, the design is probably hiding behind prose.

## Common questions and answers

**“Do learners need to install anything?”**
No. The textbook is static; progress and practice drafts are stored in the browser. The GitHub Pages deployment can be shared as a URL.

**“Is progress shared across devices or with the instructor?”**
No. Progress lives in `localStorage` only. There is no login, backend, or analytics. If you need assessment records, collect the capstone brief separately with whatever tool your organisation already uses.

**“How current is the content?”**
It is written as an engineering framework with named conventions rather than product endorsements. Product features and model capabilities change quickly; the design questions, failure modes, and review practices age much more slowly.

**“Can I teach this in Farsi or another language?”**
Yes — the site ships a complete **Farsi edition** alongside English. Use the language button in the header (or open `/fa/` directly) to switch; the header switch moves between the two editions of the current page and remembers the choice for next time. Both editions share the same progress, practice drafts, and checklist ticks, so learners can move between them freely.

- Farsi pages are fully right-to-left and keep specialized terms in English (`agent`, `loop`, `context`, `evaluation harness`, …) with Persian prose around them, matching how Iranian engineering teams write about the field.
- To teach from the Farsi edition, reference the English terms on the slides as well — they are what learners will meet in code, vendor docs, and the English edition.
- For another language, see the “Adding another locale” section of the README; the content checks enforce structural parity with English (same slugs, minutes, quiz ids/answers, storage ids, and glossary graph).

**“The glossary popovers do not open.”**
They require JavaScript. On paper handouts or in locked-down PDF exports, the glossary page remains readable without the popovers; inline underlined terms still make sense as vocabulary markers.

**“Can we embed this in an LMS?”**
Yes, as an iframe or SCORM wrapper around the static site. Progress remains per-origin in the browser; an LMS wrapper may sandbox storage, in which case progress will not persist across reloads.

## Accessibility and inclusion

- The site supports keyboard navigation, visible focus rings, a skip link, reduced motion, and light/dark themes.
- Code blocks have horizontal scrolling; tables scroll horizontally on narrow screens.
- When presenting, narrate what you click and give learners time to read the diagnose feedback, since the feedback appears after an incorrect choice.
- Learners who use screen magnification may prefer a narrower browser window for the mobile drawer layout or a zoomed desktop layout; both are supported.
