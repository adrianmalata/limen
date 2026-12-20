<!-- PL: Specyfikacja raportu z całej przebudowy (prośba Adriana z 20.12, przed wdrożeniem a1.0.1, D-294): porównanie
Limena przy a1.0.1 z pierwotnym audytem (A-001–A-086 z bramki 2) i ze znaleziskami z przebudowy (A-087–A-124),
sprawdzone w kodzie, a nie w statusach ticketów, oraz przebieg przebudowy od etapu 0 i pomiary przed i po. Kryteria
akceptacji ustaliła sesja przed analizą; sprawdzają je skrypt `check-report.mjs`, niezależna kontrola próbki werdyktów
i cold read. Stan: zrobione 20.12; raport w `report.md`, sprawdzenia w `review.md`, notatki czytelników w `sources/`. -->

# Review of the whole rebuild against the original audit (D-294)

## Problem

- Adrian, 2026-12-20, before the deployment of a1.0.1: "chciałbym, żebyś przeprowadził szczegółową analizę obecnej
  wersji limen w porównaniu z pierwotnym audytem. ustal kryteria akceptacji tego raportu, chcę dowiedzieć się jak poszła
  cała przebudowa od początku".
- The original audit is `audit.md` as closed at gate 2 (`476ba2de`, 2026-11-17): 86 findings, A-001–A-086, with
  references at `rebuild-base` (`3b5edd7c`). A-087–A-124 were found during the rebuild (A-087 on 2026-11-18, D-029). Every fix finding is closed by
  its ticket's status (`tools/course.mjs`), but no record yet checks, finding by finding, that the code at a1.0.1 no
  longer has the problem.
- The rebuild prompt's priorities: 1 reliability and security, 2 determinism (code, not prose), 3 autonomy, 4 cost.

## Change

1. `adrian-rebuild/evidence/rebuild-review/report.md`: the report, in English with a Polish summary.
2. `adrian-rebuild/evidence/rebuild-review/check-report.mjs`: the check of AC-1 and AC-2, run by the main session.
3. `adrian-rebuild/evidence/rebuild-review/review.md`: the independent spot check (AC-4) and the cold read (AC-11).

## Out of scope

- Any change of Limen's code, tests or tools: a problem the review finds is a finding for Adrian (a fix of stage 9 by
  D-293, or work after the rebuild), not a change made here.
- Seat measurements: what only the seat can show is reported as waiting for its step.

## Acceptance

- AC-1 (coverage): the report's findings table has exactly one row for each finding of `audit.md` (A-001–A-124),
  with its origin (`audit` for A-001–A-086, `stage N` for the others), severity, decision, tickets, state at a1.0.1
  (`resolved`, `partly`, `open`, `accepted-risk` or `rejected`) and evidence; the state of a `fix` finding is never
  `accepted-risk` or `rejected`. `node adrian-rebuild/evidence/rebuild-review/check-report.mjs` → exit 0.
- AC-2 (evidence at a1.0.1): every `path:line` the evidence column cites exists at the tag `a1.0.1` (the file is there
  and has that line); a `resolved` or `partly` row cites at least one. Checked by the same script.
- AC-3 (the code, not the status): the state comes from reading the code and tests at a1.0.1, not from the ticket's
  status; for each critical and high finding the evidence names the mechanism that removes the problem and a test that
  covers it, and a finding whose ticket is `done` but whose mechanism is missing or partial is `partly` or `open`.
- AC-4 (independent spot check): a fresh subagent that did not write the rows re-verifies at least 15 verdicts against
  the code at a1.0.1, every critical finding among them and the rest drawn across the ID range; each disagreement is
  fixed in the report or recorded with its reason in `review.md`.
- AC-5 (gate-2 intents): for each cross-cutting decision of gate 2 (`audit.md` → §2, G1–G4 included), each of the
  author's intents of §5 and each of Adrian's pass-2 hypotheses of §4, the report states whether a1.0.1 holds it, with
  evidence.
- AC-6 (measured before and after): `rebuild-base` against a1.0.1 for lines and files of `src/`, `test/`, `templates/`
  and `bin/`, the number of CLI commands, runtime dependencies, fixed context per role (M-01), the gate's run time
  (M-10) and its test count; each number names the command or evidence file it comes from, so it can be rerun.
- AC-7 (how the rebuild went): a timeline of stages 0–9 and every tag with dates; tickets per stage by size and mode;
  decisions by Adrian and settled by sessions; failures of gates and tests found during the rebuild; voided reviews,
  `BLOCKED` replies, night runs and sessions where the records hold them; the measured cost of the rebuild's work where
  `evidence/cost-*` and `tools/rebuild-cost.mjs` hold it; every number with its source, and a gap named as a gap.
- AC-8 (what is left): the unmeasured changes grouped by metric and seat step; the open points by class (D-285 (8) and
  those placed after it); the accepted risks; what the deployment's checks (9.0, 9.2, 9.3) will settle.
- AC-9 (verdict): the report opens with a verdict of at most ten sentences on how the rebuild went against the
  prompt's four priorities, each sentence backed by a section below.
- AC-10 (form): `node adrian-rebuild/tools/check.mjs` → exit 0 and `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0; no secret and no seat detail (host, address, key name, home path) in the report.
- AC-11 (cold read): a fresh subagent reads only the report and lists claims without evidence and unclear places; each
  is fixed or recorded in `review.md`, and none is left open.

## Migration

None: a report.

## Risk

- Verdicts written by several readers drift in strictness: AC-3's rule and AC-4's independent sample bound it.

## Rollback

`git revert` of the report's commit.

## Decisions
