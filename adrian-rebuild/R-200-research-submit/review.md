<!-- PL: Recenzja R-200 (`limen research submit` kolejkuje pytanie, a skaner odmawia pytania z sekretem albo bez
źródła). Runda 1 (10.12, w dzień): PASS, AC-1–AC-9 spełnione, cztery uwagi bez blokujących; dwie poprawia świeży
implementer (komentarz skanera i linia grupy w pomocy mówią o tym, czego jeszcze nie ma, D-121), dwie idą do notatek
R-202, który prowadzi stany pytania i zwalnia jego slot. Runda 2: PASS, jedna uwaga (dwa komentarze o usłudze
R-201) idzie do notatki R-201. Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-200

## Round 1 (2026-12-10, by day)

- Before: the first `rebuild-implementer` → `BLOCKED` before any edit (the entropy rule), settled as Decisions 9 and
  10 and the same agent resumed (D-220 (4)) → `DONE`; `compare --git` → "within its limits"; the gate → exit 0
  (3807/3807, tools 840/840); `fails-before.mjs` → exit 0 (9 test files fail at HEAD); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met (AC-5 and AC-6 from the gate's
  file); four notes, none blocking; T-18, T-19, T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a process that dies between the record's write and the spool request's leaves a `queued` record with no request, holding a slot no command frees (T-38 (3)) | to R-202's note (D-092): R-202 writes the states after `queued` and what frees a question's slot, so its sweep or its states take a record whose request is gone; the module is off by default and installed after R-202 (`## Risk`) |
| 2 | note · observed: a queued question keeps its slot after the owner switches the module off, since `queuedQuestions` does not read the switch | to R-202's note (D-092), with note 1: the same owner of a question's states and its slot |
| 3 | note · proven: `src/research/scanner.ts` lines 3-5 say in the present tense that R-201's service scans every spool request again, which does not exist at this commit | to fix: `ticket.md` → Decisions 11 (D-121, as R-167's round 1 note 5) |
| 4 | note · observed: the research group's line in `limen --help`, "questions answered from the sources they name", describes what no code does at this commit; Change 4 set the words | to fix: `ticket.md` → Decisions 11 (D-121); the ticket's wording was wrong, not the diff |

## Round 2 (2026-12-10, by day)

- Before: a fresh `rebuild-implementer` (D-220 (4)) made Decisions 11 (a) and (b) → `DONE`; `compare --git` →
  "within its limits"; the gate → exit 0 (3807/3807, tools 840/840); no `fails-before.mjs` run, since the round changes
  words and goldens, no mechanism; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-9 met at the new tip; one note, not blocking (T-06: outside the round's change); T-06, T-18, T-19,
  T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `src/research/requests.ts` line 6 and `src/job/job-slots.ts` line 4 speak of R-201's service in the present tense, as round 1's note 3 did of the scanner's header | to R-201's note (D-092): both sentences become true at R-201's commit, the next of this chain, which checks them; a third round for two comment lines would cost a gate and a review for words that R-201 makes true |
