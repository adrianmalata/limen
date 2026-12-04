<!-- PL: Recenzja ticketu R-142 (start koordynatora, spawn, kontynuacja i start grupy uruchamiają Pi tylko na Node
roota: kontrola silnika sprawdza najpierw `process.execPath` i odmawia `ENGINE_UNSAFE`, wskazując `/usr/bin/node`;
pokrętło testowe `LIMEN_NODE_TOP`). Runda 1 (4.12, noc, recenzent na effort high): PASS z czterema uwagami, żadna nie
wymaga zmiany: przenośność fiksturów i stałe `/usr/bin/node` do otwartych punktów, `next` null jak przy innych
odmowach silnika, nieaktualna linia `seat-check.mjs` do zmiany `Tools:` w dzień. Stan: recenzja zamknięta po jednej
rundzie. -->

# R-142 review

## Round 1 (2026-12-04, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2668/2668 (567.8 s), and `fails-before.mjs` → exit 0 (9 of 99 tests in 5 files fail at
  `HEAD`), and put both runs into `outcome.md`; it rewrote `## Deployment` 5.4's "until R-142" (Out of scope).
- Reply: `rebuild-reviewer` at effort `high`: 27 tool calls, 154 s, 117,551 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; four notes, no blocking finding. Taste questions: T-29, T-30, T-18 yes.
- The implementer's deviations 1–5 accepted (`ticket.md` → Decision 3).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the plant passes the Node only when the test account owns it, so on a host where the tests run as an ordinary account and Node is root's (a distribution's `/usr/bin/node`) every plant spawn would be refused; CI's `actions/setup-node` cache is normally the runner's (`test/plant.ts:715-720`, `.github/workflows/check.yml`) | no change: the laptop's and CI's Node are the test account's, and the gate passes; `outcome.md` → Open point 1 for gate 5.6 |
| 2 | note, observed: on spawn, continue and group start the Node refusal has `next` null, the fix only in the message (`src/runtime/engine.ts:129-143`) | no change: the same as every other engine refusal of `engineWriter`; only the start tool has a runnable command to name |
| 3 | note, observed: `ROOT_NODE` serves this refusal and `COORDINATOR_START`, while the seat's units, the GitHub setup and the doctor keep their own `/usr/bin/node` literals (`seat/github-setup.ts:58`, `src/platform/systemd-units.ts:53`, `src/integrations/github-doctor.ts:60`, `seat/units.ts`, `seat/egress.ts:150`, `seat/owner-channel.ts:101`) | no change: outside the ticket's change; `outcome.md` → Open points, for the ticket that next rewrites the seat's units |
| 4 | note, observed: `adrian-rebuild/tools/seat-check.mjs` still names a bare `node … coordinator.ts start` in its 5.4 `LOOK` line and 5.10 text, which now exits 4 before `COORDINATOR_LIVE` | no change in this ticket: a reserved tool, so a `Tools:` change by D-105's form (its test first, a review) by day, before a0.6.0's block `coordinator`; `plan.md` → `## State` → Next |
