<!-- PL: Recenzja ticketu R-154 (A-097: test `ticket done` nie zamknął kart, bo losowy token id joba, F i siedem
cyfr, czytał się jako numer ticketu, który nigdy nie jest zamknięty; poprawka w `src/job/job.ts`). Runda 1 (4.12, noc,
trzeci przebieg, recenzent na effort high): PASS z trzema uwagami; pierwszą (słowo „token” w `docs/commands.md` węższe
niż kod) poprawiła sesja główna bez kolejnej rundy (D-053 (2)), dwie pozostałe bez zmiany. Stan: recenzja zamknięta po
jednej rundzie. -->

# R-154 review

## Round 1 (2026-12-04, in the night, run 3)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2699/2699 (576.6 s), and `fails-before.mjs` → exit 0 (2 of 3 tests in 1 file fail at
  `HEAD`), put both runs into `outcome.md`, and recorded the implementer's deviations 1–3 as a night default
  (`ticket.md` → Decision 2).
- Reply: `rebuild-reviewer` at effort `high`: 14 tool calls, 84 s, 44,768 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-5 met; three notes, no blocking finding. Taste questions: T-29, T-30, T-25 yes; T-18 the
  wording of note 1.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the docs sentence "(the token that ends the ID names none)" uses "token", which `src/job/id.ts:8` defines as the 8 hex characters only, while `namedFeatures` also drops the 4 that end an older-form id (T-18) | fixed by the main session, the round closed with no further round (D-053 (2), docs only): `docs/commands.md`'s land paragraph now reads "(the hex characters that end the ID, its token or the 4 of an older ID, name none)"; `node --test test/help.test.ts test/references.test.ts` → exit 0, 19/19 |
| 2 | note, guessed: `hexEndOf` strips a last part of 4 or 8 hex characters whether or not the id has the job-id form, so an id of another form ending in a ticket number of 4 hex characters (`…-f123`) would lose that ticket | no change: every id Limen has written has the form `JOB_ID` (`src/job/id.ts:20`), whose last part is always the random hex end (the token, or the 4 characters of the older form), so a last part such as `f123` is never a ticket the label or slug chose; a record of another form would be no job record Limen reads |
| 3 | note, observed: the change reaches every reader of a job's features (the sweep's tab close, wake, the board, a resume's task, land); `closeTicketTabs` itself is unchanged | no change: what Decision 2 (3) accepts; the gate passed with all 2699 tests |
