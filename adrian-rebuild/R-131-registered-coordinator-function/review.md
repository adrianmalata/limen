<!-- PL: Recenzja ticketu R-131 (jedna funkcja „wywołujący jest zarejestrowanym koordynatorem” zamiast zmiennych
środowiska w poleceniach GitHub; `LIMEN_COORDINATOR` usunięty; ID sesji w rejestracji). Runda 1 (2.12, dzień, recenzent
na effort high): PASS z ośmioma uwagami; poprawki F1–F4 w Decyzji 7 ticketu (jedno sprawdzenie scope'u joba, linia
zlecającego przed zapisami, test rozdzielony, ID sesji sprawdzane), cztery bez zmian albo do innych ticketów. Runda 2:
PASS z czterema uwagami (trzy do R-132 i R-082, jedna bez zmian). Stan:
recenzja zamknięta po dwóch rundach. -->

# R-131 review

## Round 1 (2026-12-02, by day, `limen-rebuild-64`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session ran `gate.mjs` → exit 0, 2195/2195 (452.6 s), and `fails-before.mjs` → exit 0 (83 tests in 13 files fail at
  `HEAD`), and put that run into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 53 tool calls, 358 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-9 met; eight notes, no blocking finding. Taste questions: T-18 yes (one help line slightly
  off), T-29 mostly (note 7), T-30 mostly.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: T-25: the caller's job-scope check is copied verbatim in `src/runtime/coordinator-registration.ts:147` and `src/runtime/sweeping.ts:140` | fix F1 (`ticket.md` → Decision 7) |
| 2 | note: the poller reads `.limen/coordinator.json`, written with the writer's umask; under `077` no no-job answer is taken | no code change: the job records the poller reads follow the same rule; step 5.4 checks the file as the poller's account (the main session's text in `## Deployment`); `outcome.md` → Open point 2 |
| 3 | note: an answer is tied to the registration's pid and `startedAt`, so one recorded before a restart is never taken and the claim waits for inspection | no change: that is the identity the answer needs (Deviation 5), and the claim is not lost (`outcome.md` → Open point 3) |
| 4 | note: `spawnerLine` runs in spawn's apply, so a damaged registration fails a spawn with `BAD_DATA` after writes (T-38) | fix F2 |
| 5 | note, proven: T-27 (1): the change edits `limenWake`'s factory and leaves its "split pending" suppression | no change: as earlier tickets, R-082's ratchet owns the split (`outcome.md` → Open point 4) |
| 6 | note, proven: T-18: the diff adds "doorbell" in identifiers and messages where T-18 says "the GitHub module" | no change here: `HEAD` uses the word widely; a note on R-085, which closes T-18's renames with the final help (settled by the session under D-183, D-186) |
| 7 | note: T-29 (3): the old-binding connect test checks two mechanisms; the deliver-pane test fails at `HEAD` through the fake Herdr, not the pane | fix F3 for the first; no change for the second, which after the change checks the pane, and at `HEAD` no pane from a registration exists to prompt |
| 8 | note, guessed: `addCoordinatorSession` writes a session id unchecked; a bad one would make the registration `BAD_DATA` for every reader | fix F4: a cheap guard on the one writer of shared state |

## Round 2 (2026-12-02, by day, `limen-rebuild-64`), the first round of fixes

- Before: the resumed `rebuild-implementer` made F1–F4 (`ticket.md` → Decision 7) and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2200/2200
  (621.3 s), and `fails-before.mjs` → exit 0 (87 tests in 16 files fail at `HEAD`), and put that run into
  `outcome.md` → `## Fails before`. The main session's own text: step 5.4 checks the registration as the poller's
  account (round 1 note 2), R-085's note (note 6) and R-133's note (`outcome.md` → Open point 1).
- Reply: `rebuild-reviewer` at effort `high`: 41 tool calls, 228 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-9 met; four notes, no blocking finding. Taste questions: T-18 yes, T-29 yes but one
  poller test (note 4), T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: T-01: a failed add of the session id to the registration shows only as a `ui.notify` warning, in no seat log and not in `limen status` (`hook/wake.ts:101-116`) | to R-132's notes (D-092): R-132 reads the registration's sessions for wake routing, so it makes that failure visible where `limen status` reads it |
| 2 | note: T-25 (2): the start tool's command text is written out in six places, `START` not exported | to R-132's notes: R-132 reworks the registration module and the wake path that name it; one exported constant |
| 3 | note: T-27 (2): the no-job answer file is still read through an unvalidated `JSON.parse(text) as {…}`, now with `coordinator: {pid, startedAt}` (`src/integrations/github-poller.ts:443`) | to R-082's notes: R-082's ratchet brings the casts to zero; the `unknown` fields keep the comparison safe meanwhile |
| 4 | note: T-29 (3): one poller test loops over an answer of another registration and one in the old pane form | no change: both cases test one mechanism, an answer whose coordinator is not the live registration is not taken |

The review is closed after two rounds.
