<!-- PL: Specyfikacja zmiany narzędzi przebudowy z D-259 (1) (kontrola kursu), w kształcie ticket.md, dla
rebuild-implementer i rebuild-reviewer (narzędzie bez numeru R-NNN, jak evidence/cost-bash-split). `check.mjs` liczy
dystans do zamknięcia (znaleziska `fix` zamknięte i otwarte, zmiany `unmeasured` na etap, tickety etapu według rodzaju
źródeł) i wymaga linii `Vision: V-N` albo `Vision: none — <powód>` w każdym `ticket.md` ticketu, który nie jest
`done`; zdania `## Vision` dostają numery V-1–V-9 bez zmiany słowa. Stan: zrobione 11.12; recenzja PASS w rundzie 1. -->

# The rebuild's checker counts the distance to the close and requires a Vision line in every open ticket

## Problem

D-259 (1) (Adrian, 2026-12-11, Q-166 (a) + (e)): "At gates 5.8 and 5.9 and at the close, the rebuild checks that its
work still serves `## Vision` and the prompt's priorities: `check.mjs` counts the distance to the close (`fix` findings
with every ticket `done` and without, `unmeasured` entries without an M-NN, each stage's tickets by the kind of their
sources); a fresh, read-only, sceptical subagent reads `## Vision`, the priorities, the gate-2 decisions, `changes.md`
and the stage's session decisions cold, judges each Vision sentence (closer, unchanged, further, with evidence), names
the session decisions that bent a gate-2 intent and the work that serves no sentence, and raises two or three business
questions for Adrian; the result goes to `evidence/course-5.N.md` and its findings become the gate's decisions. With
it, (e): the sentences of `## Vision` get the numbers V-1 to V-9 with no word changed; every `ticket.md` not yet `done`
names in a line `Vision: V-N` the sentence it serves, or `Vision: none — <why>`, which the course check lists;
`check.mjs` checks the line; the course check verifies each claim." D-259 (2): "the `check.mjs` part comes before gate
5.8."

Facts at `86e0b338`:
- `checkCoverage` (`adrian-rebuild/tools/check.mjs:349-366`) checks that a `fix` finding has a ticket, not that the
  ticket is `done`; the first course check (`evidence/course-2026-12-11.md` §1) counted the distance by hand, as the
  gate inventories of stages 3–7 did.
- Every `changes.md` entry's `Measurement` already names an M-NN or says `measured`
  (`adrian-rebuild/tools/changes-entries.mjs:90-93`), so "`unmeasured` entries without an M-NN" is zero by that check;
  what the course check needs is the number of `unmeasured` entries per stage (§1 of the first check: "S1 9/17, …").
- The first course check's kinds of sources (§1): an original audit finding or gate-2 item; only rebuild-era findings
  (A-087 on; the audit at gate 2 ended at A-086, `input/gate-2-decisions.md` → §3); only taste rules and decisions;
  only decisions or engine facts.
- No `ticket.md` of a ticket that is not `done` exists at `86e0b338` (the folders of R-077, R-078, R-081–R-086,
  R-146, R-202, R-211 and R-213 are not written yet), so the Vision line binds from the next `ticket.md` on.

## Change

The main session makes change 4 before the implementer starts; the implementer makes changes 1–3.

1. `adrian-rebuild/tools/course.mjs` (new; a Polish summary comment first, like the other tools), pure functions on
   texts and parsed rows, no I/O:
   - `visionIds(planText)`: the labels of `## Vision`'s numbered sentences, lines `- V-<n>: <sentence>`, in order;
     with the errors when the labels are not `V-1` to `V-<k>` in order, without a gap or a repeat, or the section has
     none.
   - `checkVisionLines(tickets, files, ids)`: for every row of `## Tickets` whose `Status` is neither `done` nor
     `dropped (…)` and whose `ticket.md` is in `files` (the map `check.mjs` builds by `ticketFiles`), exactly one line
     `Vision: <list>` where `<list>` is one or more labels joined by `, `, each in `ids`, or `Vision: none — <why>`
     with a non-empty reason. Errors name the file and D-259 (1). It also returns the IDs of the tickets whose line
     is `none — …`, for the course check to list.
   - `distance({ tickets, findings, entries })`, with `findings` as `check.mjs`'s `findings(auditText)` gives them and
     `entries` as `parseEntries` of `changes-entries.mjs` gives them: one text line that starts with `course:` and
     gives (a) the `fix` findings (a `Decision` that starts with `fix` or is `rejected / fix`, as `checkCoverage`
     reads it) closed, that is named by at least one ticket and with every ticket that names them and is not
     `dropped (…)` `done`, and open, with the open IDs listed; (b) the `unmeasured` entries out of all entries, in total and
     per stage of the entry's ticket; (c) per stage, the tickets by the kind of their sources, the first kind that
     applies: `gate` (a finding A-001–A-086, a `G1.N`, `G2`–`G4`, `§N`, `S1+` or `H-NN`), `finding` (a finding A-087
     on), `taste` (a `T-NN`), `decision` (only `D-NNN` and `E-N`).
2. `adrian-rebuild/tools/test-course.mjs` (new; a Polish summary comment first): `node:test` tests on strings and
   rows, no repository: the numbered sentences read in order; a gap, a repeat and an empty section are errors; a
   ticket not `done` without the line, with two lines, with an unknown label, or with `none` and no reason is an
   error; a `done` ticket without the line is none; `Vision: V-2, V-5` and `Vision: none — <why>` pass, the latter
   listed; a finding with a `done` ticket is closed, with a `planned` one open, with only a `dropped (…)` one open; an
   `accepted-risk` finding is not counted; `rejected / fix` is counted; each kind of source wins over the ones after
   it; the unmeasured counts per stage.
3. `adrian-rebuild/tools/check.mjs`: reads `## Vision` with `visionIds`, runs `checkVisionLines` with the ticket rows
   and `ticketFiles(folders)`, adds their errors to `errors`, and prints the `distance` line on its own line before
   the summary line, followed by the tickets whose Vision is `none` when there are any; its Polish summary comment
   names the new checks. The exit code still comes from `errors` alone: the distance is information, not a failure.
4. Main session, `adrian-rebuild/plan.md`: `## Vision`'s nine sentences become the list `- V-1: …` to `- V-9: …` with
   no word changed; the template of `ticket.md` in `## Agents` gains the line `Vision: V-N | none — <why>` after the
   title; `## Stages` → Closing a stage gains the course check of D-259 (1) as a step.

## Out of scope

- The course check's subagent itself (a step of the gate, run by the main session; change 4 writes the step).
- A failure on the distance (D-259 (1) counts; it sets no threshold, and Q-166 (c), a scope budget, was not chosen).
- Process statistics beyond the three counts (D-194; D-259 (4) puts them after a1.0.0).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-course.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools/course.mjs adrian-rebuild/tools/test-course.mjs adrian-rebuild/tools/check.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0, and its standard output holds a line that starts with
  `course: ` and names the open `fix` findings.
- AC-4: `node --test adrian-rebuild/tools/test-ticket-rules.mjs adrian-rebuild/tools/test-changes-entries.mjs adrian-rebuild/tools/test-state-log.mjs` → exit 0.
- AC-5 (judgment): the nine sentences of `## Vision` are word for word those at `86e0b338`; only the labels and the
  line breaks differ.
- AC-6 (judgment): the counts of the `course:` line agree with the first course check's §1 where nothing changed
  since (`evidence/course-2026-12-11.md`: 102 `fix` findings, the open ones A-004, A-016, A-046, A-050 and A-084, less
  what R-210 closed), and any difference is explained in `outcome.md`.

## Migration

None: no on-disk format of Limen changes; the Vision line binds the `ticket.md` files written from now on, and no
`ticket.md` of an open ticket exists yet.

## Risk

A Vision line is a claim, not a proof (the sheet of Q-166, fact 12): the course check verifies each claim at the gate.

## Rollback

`git revert` of the `Tools:` commit.

## Decisions
