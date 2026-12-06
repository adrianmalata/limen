<!-- PL: Inwentarz do bramki 5.6 (zamknięcie etapu 6 przebudowy Limena, tag a0.6.0), zebrany tylko do odczytu przy
`HEAD` `5b0317d3` z plików `ticket.md`, `review.md` i `outcome.md` 28 ticketów etapu 6, z `plan.md` (D-196–D-228,
`## Tickets`, `## Deployment` → After stage 6, `## Measurement`, `## State`), `state-log.md`, `audit.md` i
`.night/questions.md`. Zbiera punkty rozstrzygnięte przez sesje i noce pod D-183 i D-186 oraz domyślne decyzje nocne,
pozycje nazwane dla bramki 5.6 lub dla Adriana, otwarte punkty z oznaczeniem (a)/(b)/(c), pozycje `unmeasured`, nowe
kody i sformułowania, znaleziska A-NNN, kroki 6.0–6.6 i pytania nocne; służy sesji głównej do podsumowania bramki i
niczego nie rozstrzyga. Stan: 142 rozstrzygnięte wpisy (9 potwierdza D-214 lub D-224 (6)), 21 domyślnych decyzji
nocnych (jedną potwierdza D-222 (2)), 142 otwarte punkty (55 (a), 40 (b), 47 (c)), 41 nowych kodów błędów, żadnego
otwartego pytania nocnego; dla list nocy 3/4.12 nie ma zapisu, że trafiły do Adriana, a pola `Final` w `audit.md`
nie ma. -->

# Gate 5.6 inventory (stage 6)

Read at `HEAD` `5b0317d3` (branch `adrian-rebuild`, 2026-12-06), read-only; the working tree holds another agent's
uncommitted change of `adrian-rebuild/tools/seat-check.mjs` and `test-seat-check.mjs` and an untracked
`evidence/seat-check-citations/outcome.md`, none of them read. Sources: `adrian-rebuild/R-NNN-<slug>/` (`ticket.md`,
`review.md`, `outcome.md`) of the 28 stage-6 tickets (R-139, R-061, R-140, R-141, R-142, R-144, R-062, R-152–R-158,
R-063, R-159–R-166, R-168, R-064, R-065, R-066, R-068), extracted by four read-only subagents with the main
inventory's spot checks against the files; `plan.md` → `## Decisions` (D-196–D-228, the last entry D-228),
`## Stages` (Stage 6, the cost table), `## Tickets` (the 28 stage-6 rows, the notes blocks of gate 5.5, R-061's
review, a0.5.2, a0.5.3, stage 6's start, R-062, D-215, D-217, R-152, D-224), `## Deployment` → After stage 5 (5.3, 5.4,
5.15) and After stage 6, `## Measurement`, `## State` (the entry of `limen-rebuild-84` and `Next`); `state-log.md`
from gate 5.5's close (line 5700) to its end (line 7457); `audit.md` (the 15 findings' sections); `.night/questions.md`
(untracked). Checked against the code: `git grep` of quoted `UPPER_SNAKE` strings in `src`, `hook`, `seat`, `bin` at
`a0.5.0` (`841ffb40`) and `HEAD`, the first commit of each new code by `git log -S`, and the comments of R-159 Open
point 8. Not read: the inventories under `evidence/inventories/`, the variants sheets (outside the repository), the
`## Proof`, `## Fails before` and fix-round sections of the outcomes beyond greps (R-160's 662 lines of fix rounds by
grep and spot reads), and anything under `adrian-rebuild/tools/`. "OP n" is `outcome.md` → `## Open points` item n
(unnumbered bullets are numbered by order and said so); "Rk nn" is `review.md` → Round k note n; "Decision n" is
`ticket.md` → `## Decisions` item n.

## 1. Points settled by the session (D-183, D-186) and night defaults (D-054 (2))

Every `ticket.md` → `## Decisions` entry labelled settled by the session or by a night under D-183 (or D-183 and
D-186), one row per ticket, including the entries "settled by the sources as the sheet listed them (D-183)" (marked
"sheet"). "Confirmed by" names a later decision of Adrian's (a D-NNN quoting him) that confirms the entry.

| Session | Ticket | Entries (`ticket.md` → `## Decisions`), one line each | Confirmed by |
|---|---|---|---|
| by day, `limen-rebuild-69`, 2026-12-03 | R-139 | 1–5 ("the session's reading under D-183 and D-186"): 1 the runner refused with any `--on-` option, not a list; 2 `--timer-property` refused; 3 `systemctl` on an agent's unit file out of scope; 4 `atq`, `atrm` pass; 5 `docs/seat/README.md` points to Hooks (A-085); 6 (after the hand-back, D-183) a quoted timer option refused | none (Decision 7, Adrian's "uznaję", accepts the voided run, not 1–6) |
| by day, `limen-rebuild-69`, 2026-12-03 | R-061 | 1–15 (D-183, from the inventory): 1 a narrow parser in `src/spec/`, Picture keeps `frontmatter.ts` until R-080; 2 the place-id check through one gated `import()`; 3 the reader takes only the lane shapes Limen writes; 4 front matter required only in `active`; 5 (= D-198) R-140's migration a `limen migrate` step; 6 `needs-adam` keys stay until R-075; 7 `wrong` keys stay; 8 `milestone:` R-066's; 9 the board format unchanged; 10 the section parser skips fenced headings only; 11 the core record keeps the title forms; 12 one ticket-number pattern; 13 (= D-198) the split; 14 the close refuses a ticket it cannot parse; 15 untyped throws stay for R-082; 16 (after the hand-back, D-183) the gated `import()` in `src/spec/map-check.ts` | none (D-198 is the session's) |
| 1 `limen-rebuild-74`, 2026-12-03; 2–3 night run 1 of 2026-12-03/04 | R-140 | 1 (D-183) any unconvertible ticket stops a real run, `opened:` from git, the step in `src/spec/`; 2 (D-183, D-186) facts re-read at `1137dc4`; 3 (D-183, D-186) deviations 1–9 accepted, F1 tickets commit before any job-folder write, F2 the header | none ("listed for the morning", `state-log.md:6560`; no answer recorded) |
| night run 1 of 2026-12-03/04 | R-141 | 1 (D-183, D-186, = D-211) the unrelated `ticket done` failure measured by D-133's method, A-097, R-154; 2 (D-183, D-186) deviations 1–4 accepted, note 3 no change, note 4 rejected | none ("D-211 and A-097 for Adrian to confirm", `state-log.md:6541`; no answer recorded) |
| 1 `limen-rebuild-74`, 2026-12-03; 2–3 night run 1 | R-142 | 1 (D-183) the test knob `LIMEN_NODE_TOP`; 2 (D-183, D-186) facts at `6430845`; 3 (D-183, D-186) deviations 1–5 accepted, four notes no change | none |
| by day, `limen-rebuild-77`, 2026-12-04 | R-144 | 1 (D-183, D-186) npm's flat layout in `input/vendor/node_modules/`; 2 no `fails-before.mjs` run, a negative control instead | none |
| 1–7 `limen-rebuild-74`, 2026-12-03; 8–9 night run 1 | R-062 | 1–7 (D-183): 1 the split (D-210); 2 `maxJobs` required, no code default; 3 the other limits optional; 4 every `starting`/`running` job counts; 5 `testLineCap` `{lines, path}`; 6 an invalid optional entry ignored and named; 7 migrate reports, writes no owner file; 8 (D-183, D-186) F1–F3; 9 (D-183, D-186) F4–F5 | none |
| 1–6 `limen-rebuild-74` ("at night by day session"), 2026-12-04 | R-152 | 1–6 (D-183): 1 the coordinator's route into `routes.json`; 2 seven role keys, no group key, no engine field; 3 groups keep `--team` until R-077; 4 every route flag refused (`OLD_FLAGS`); 5 `continue` and resume on the parent's recorded route; 6 `LIMEN_WORKER_MODEL` a removed name, migrate's report, the claim text | none |
| 2 sheet; 3–4 `limen-rebuild-76`, 2026-12-04 | R-153 | 2 (sheet, D-214) only `maxJobs`, `modules`, four routes; a rerun keeps the files; 3 (D-183) the old file's access ACL onto the temp before the rename; 4 (D-183) the Modules header keeps its text | 2: D-214 ("Every point the sheets listed as settled by the sources stands"); 3–4: none (told to Adrian, "No answer yet", `limen-rebuild-76`) |
| night run 3 of 2026-12-04 | R-154 | 1 (D-183, D-186) facts at `c0da119` | none |
| by day, `limen-rebuild-77`, 2026-12-04 | R-155 | 1–4 (D-183, D-186): 1 the rules in the strict check of changed tickets, in their own module; 2 eight rule IDs; 3 the Outcome's sentence count stays a judgment; 4 the register keeps the judgment rules | none |
| 2 sheet; 3 `limen-rebuild-82`, 2026-12-05; 5 night of 2026-12-05/06 | R-156 | 2 (sheet, D-224 (6)) a `reference-transaction` hook, the pass, `next` by case, "the session's words listed at gate 5.6", install, `publish:diverged`, the repair; 3 (D-183) the names `LIMEN_SESSION`, `LIMEN_MAIN_BY`, the words in the hook file, a tracked `core.hooksPath` refused; 5 (= D-226, D-183 and D-186) the voided run accepted | 2: D-224 (6); 3, 5: none |
| 3 sheet; 4 `limen-rebuild-82` | R-157 | 3 (sheet, D-224 (6)) the flag, the Check, the Judgment, `notes.md`, the `next`, the texts; 4 (D-183) one `notes.md`, an empty change runs the gate, S → M | 3: D-224 (6); 4: none |
| — | R-158 | `## Decisions` is empty (the file ends at the heading) | — |
| by day, `limen-rebuild-77`, 2026-12-04 | R-063 | 1–14 (D-183, D-186): 1 the line grammar; 2 one parser `src/spec/acceptance.ts`; 3 what the check covers and refuses; 4 one `Ticket:` pointer, more refuse at spawn; 5 no pointer, no criteria; 6 criteria from the published copy (`TICKET_NOT_PUBLISHED`); 7 `continue` re-reads, one line; 8 the fixed judgments to R-064 (changed by R-064 Decision 3, `limen-rebuild-78`, D-183); 9 register and template texts; 10 the word `Check:`, field `criteria`; 11 migrate lists untyped tickets; 12 `limen show` prints the criteria; 13 record fields, version 1; 14 R-157 depends on R-063 | none |
| by day, `limen-rebuild-78`, 2026-12-04 | R-159 | 1–14 (D-183, D-186): 1 `gateCommand`; 2 a run due at a ticketed writing job's `done`; 3 an internal runner in a `limen-run-*` scope; 4 a detached worktree at the tip; 5 the Checks, then `AC-gate`; 6 an allow-listed environment; 7 30 min default, no upper bound; 8 `criteriaRuns`, output file, tail; 9 one restart of a lost runner; 10 `limen show`'s lines; 11 the steer "Limen runs the checks"; 12 `worker.md:31` out; 13 the plant's `gateCommand: "true"`; 14 the split with R-162 | none |
| 1–4 `limen-rebuild-79`, 2026-12-04; 9, 12 night of 2026-12-05/06 | R-160 | 1–4 (D-183, D-186): 1 what a limit is; 2 the templates check a gate test; 3 `limit:` and `judgment` marks; 4 the module `limit-registry`; 9 ("by D-222 (3), with no question") the `seat-check.mjs` citation `SYSTEM_UNITS`; 12 (= D-225, D-183 and D-186) A-100 → R-168 | none |
| by day, `limen-rebuild-78` | R-161 | 1 (D-183, D-186) `HANDSHAKE_MS` 60 s if the bound is the cause; 2 Change 3 bounded at 5 runs | none |
| by day, `limen-rebuild-79` | R-162 | 1–7 (D-183, D-186): 1 R-064's lookup, a `passed` entry for exactly the candidate; 2 the codes `CRITERIA_*`; 3 no refusal without a record or ticket, a pre-R-159 job refused; 4 one wake, held; 5 the line "Criteria …", one function, a golden; 6 "and the judgments" only with criteria; 7 only `reviewer.md:9`'s sentence leaves | none |
| by day, the main session, 2026-12-05 | R-163 | 2 ("settled by D-222 (3)", on the `BLOCKED`) the two `seat-check.mjs` citations | none |
| 2 sheet; 3 `limen-rebuild-82` | R-164 | 2 (sheet, D-224 (6)) `--dry-run`, each section whole, one commit, Adrian decides at 6.4, "the words are the session's, listed at gate 5.6"; 3 (D-183) NOW and PROVEN not printed, the trailer `Limen-Command: migrate board` | 2: D-224 (6); 3: none |
| 2 sheet; 3 `limen-rebuild-82` | R-165 | 2 (sheet, D-224 (6)) refusals with `next: limen spec fix`, the keeper gone whole, migrate names the `keeper` key, texts at gate 5.6; 3 (D-183) the check reads `main`'s `HEAD`, the fix line and the branch refusal name `limen continue` | 2: D-224 (6); 3: none |
| 2 sheet; 3 `limen-rebuild-82`; 5–10 `limen-rebuild-83`, 2026-12-06 | R-166 | 2 (sheet, D-224 (6)) A-045's form, the coordinator picks the number, words at gate 5.6; 3 (D-183) only a planned ticket on `main`; 5 (D-183) `TICKET_STARTED`, `NUMBER_TAKEN`; 6 (D-183) the two locks, `STATE_CHANGED`; 7 a rerun prints "already"; 8 the duplicate check reads the merge's tickets; 9 `ticket commit` names the free number; 10 (D-183) extra tests, the success line names the commit | 2: D-224 (6); others: none |
| by day, `limen-rebuild-83`, 2026-12-06 | R-168 | 1 (D-183, D-186) the cause is the checkout's path, the test's environment fixed; 2 (D-183) the product stays; 3 (D-183) `fails-before.mjs` expected to exit 1 | none |
| by day, `limen-rebuild-78`, 2026-12-04 | R-064 | 1–10 (D-183, D-186): 1 the reviewed job's criteria copied at the review's spawn; 2 the asked IDs; 3 `AC-tests`, `AC-docs`, the carry-over to R-069; 4 the reply's line forms; 5 the no-verdict rules; 6 parsed at a reviewer's `done`; 7 the `review` field; 8 the wake's `Verdict:` line; 9 the task's criteria list; 10 the template paragraph (superseded by 11); 11 (D-183, on the `BLOCKED`) the implementer's 648-byte paragraph; 12 (D-183) its eight readings | none |
| 2 sheet; 3–5 `limen-rebuild-76`; 7, 8, 10 `limen-rebuild-79`, 2026-12-04 | R-065 | 2 (sheet, D-214) names, forms, subjects, trailers, codes and texts "listed at gate 5.6"; 3 (D-183) a job naming no ticket lands as today; 4 an existing `outcome.md` refuses the close; 5 `Commits:` lines within 100 characters; 7 Change 8 uses `TICKET_NOT_PUBLISHED`; 8 (review round 1) the folder's last commit on `main`; 10 (review round 2, D-183) the hand-moved start, `manual.md:28` | 2: D-214; 3–5: none (told to Adrian, "No answer yet"); 7, 8, 10: none |
| 3 sheet; 4 `limen-rebuild-82` | R-066 | 3 (sheet, D-224 (6)) the whole board generated, `spec fix`, `board --write` exits 2, texts at gate 5.6; 4 (D-183) title room 78/91, the archive count, Dropped's order, an uncommitted edit refuses, the anchor check | 3: D-224 (6); 4: none |
| 4 sheet; 5 `limen-rebuild-76` | R-068 | 4 (sheet, D-214) names, kinds, flags, roles, records, state, limit, wake, status, alerts, `next`; 5 (D-183) one ticket | 4: D-214; 5: none |

Night defaults (D-054 (2)) of stage 6:

| Night | Ticket | Night defaults (`ticket.md` → `## Decisions`) | Confirmed by |
|---|---|---|---|
| night run 2 of 2026-12-04 | R-152 | 7 deviations 1–8 accepted (1 `GROUP_ROUTE` goes, D-054 (2) (a)); 8 AC-3 as two `fails-before.mjs` calls (D-054 (2) (a)) | none ("go to Adrian one line each in the morning", `state-log.md:6606`; no answer recorded) |
| night run 3 of 2026-12-04 | R-154 | 2 deviations 1–3 accepted: the cause a token read as a ticket, a deterministic reproduction | none (`state-log.md:6640`; no answer recorded) |
| night of 2026-12-04/05 | R-153 | 7 the F10 gate failure fixed in the ticket's commit (two `seat-check.mjs` citations, Change 7) | none: D-222 (3) "Settled by the session under D-183 and told to him, his to overturn" |
| same | R-155 | 5 (1) T-22's body rules kept off the spawn ("For Adrian to confirm in the morning") | D-222 (2) (Adrian, "przyjmuję rekomendacje"; T-22 amended) |
| same | R-159 | 15 (a) the two `seat-check.mjs` citations | none: D-222 (3), as R-153's |
| night of 2026-12-05/06 | R-160 | 5 the limits of R-065, R-068, R-155, R-159 join; 6 the files `limen init` copies carry no mark; 8 every cut a reader meets is a limit; 10 (2) a warning after a silence and a view's window are limits; 11 three warning counts and the start queue's defaults in, init's route limits out | none (sent to Adrian by `limen-rebuild-82`; answer pending, `## State` → Next 3) |
| same | R-161 | 4 the five A-100 failures are R-168's data | none (same) |
| same | R-162 | 8 (2) no reason in the wake's `not run` line; 8 (3) a reviewer without `--review` refused too; 9 a flaky test read as the lock outliving the outcome write, fixed in `ticketWorker` | none (same) |
| same | R-157 | 6 the gate skip reads the change from the merge base with `main` | none (same) |
| same | R-066 | 6 the uncommitted-board refusal keeps `busyRefusal`'s code, `next` the same command; 7 the run's engineering choices (a)–(k); 8 review round 1's fixes where they choose words or a form | none (same) |
| same | R-164 | 6 an uncommitted old-board edit refused with "commit it … or restore it" (its "commit it" "for Adrian to weigh") | none (same) |
| same | R-165 | 5 the keeper row leaves `test-context-size.mjs`'s `ROWS` | none (same) |

- Overturned by Adrian: none. No entry of D-196–D-228 reverses a settled point (D-209 (2) rejects a proposal of the
  session, not a settled point).
- Settled at the level of `plan.md` → `## Decisions` (not counted in the rows): D-196 (confirmed by D-197: "the points
  the sessions settled (… D-196) stand"), D-198, D-199, D-200, D-201, D-202, D-204 (the stages and split part), D-205,
  D-206, D-207, D-208, D-210, D-211, D-212 (the form; Adrian agreed to the change), D-213, D-215 ("by the R-065
  sheet's proposal that D-214 accepted"), D-216, D-217, D-218, D-219, D-220 (6), D-222 (3), D-223 (2)'s 5.23 `LOOK`
  part, D-224's last paragraph (R-163's `changes.md` entry), D-225, D-226, D-228 (1)'s night-end push. None but D-196
  (and D-215 by its own words) is confirmed by Adrian.
- Ambiguous: R-160 Decision 9 and R-163 Decision 2 say "by D-222 (3)" (the session's rule), not "under D-183"
  (counted); R-166 Decisions 6–9 name no session (its Polish header: `limen-rebuild-83`); R-152's night list says
  "Decisions 7–9" (`state-log.md:6601`), while 9 carries no night-default label; R-063 Decision 8 was changed by R-064
  Decision 3.
- Not counted (Adrian's answers, D-054 (3) rows, unlabelled review fixes): R-139 7; R-152 9; R-153 1, 5, 6, 8; R-155
  5 (2), (3), 6; R-156 1, 4; R-157 1, 2, 5; R-159 16 (Q-156, D-222 (1)), 17; R-160 7, 10 (1); R-161 3 (D-221 (1));
  R-162 8 (1); R-163 1 (D-223 (1)), 3 (Q-158, D-224 (7)); R-164 1, 4, 5; R-165 1, 4; R-166 1, 4, 11; R-065 1, 6, 9;
  R-066 1, 2, 5; R-068 1–3, 6–9 (8 and 9 carry "the how … is the implementer's (D-054 (2) (b))", and the night's entry
  says "No night question, no night default"); R-063's two unnumbered review-round-1 paragraphs; R-140's unnumbered
  round-2 bullet; R-062's unnumbered round-3 paragraph; R-155 5 and R-159 17 also carry "the how is the
  implementer's (D-054 (2) (b))".
- Told to Adrian: the night of 2026-12-03/04's lists ("Settled by this night …, listed for the morning": R-062 8–9,
  R-140 2–3, R-141 1–2 with D-211, A-097 and R-154, R-142 2–3; runs 2–3: R-152 7–9, R-154 2) are routed "to Adrian
  one line each" (`state-log.md:6558–6564`, 6606, 6640, 6645), but no later entry records that they were sent or
  answered (`limen-rebuild-75`'s entry and D-212–D-214 name none of them). The day sessions' lists were sent
  (`limen-rebuild-76`: "D-215; R-153 Decisions 3–4; R-065 Decisions 3–5; R-068 Decision 5. No answer yet";
  `limen-rebuild-77`, `-78`, `-79` name R-063 1–14, R-155 1–4, R-064 1–10, R-144 1–2, R-159 1–14, R-162 1–7, R-160
  1–4, R-065 7 as "Adrian's to overturn", with no record of sending). The night of 2026-12-05/06's list went "to
  Adrian in one plain message" (`state-log.md:7404–7407`); his answer is `## State` → Next 3.

## 2. Items named for gate 5.6 or for Adrian

| Ticket | Source | Items |
|---|---|---|
| R-140 | R2 n2; OP 3 (a) ("for gate 5.6") | a `CHECKOUT_BEHIND` after the tickets commit ends the run before the job steps, `next` null, its message does not name the job folders |
| R-142 | R1 n1; OP 1 ("for gate 5.6") | the plant passes the Node only when the test account owns it, so on a host with a root-owned Node every plant spawn is refused |
| R-062 | OP 6 ("For the stage's gate"); R3 n1 (D-092) | the headers of `test/job/spawning.test.ts` (2 lines) and `test/cli/group.test.ts` (5) run past T-29 (5)'s one line |
| R-152 | R2 n1; OP 7 ("for gate 5.6, where a later ticket of the start tool may reword it"); R1 n4 ("listed for Adrian in the morning"); Decisions 7–8 ("for Adrian to confirm") | the start tool's `next` for an unreadable routes file still says "the owner sets the coordinator entry"; research's two opinions on one `researcher` route (R-078's note); the night defaults |
| R-153 | Decision 7 ("for Adrian to confirm") | the night default (D-222 (3)) |
| R-154 | Decision 2 ("for Adrian to confirm") | the night default |
| R-155 | Decision 5 (1); R2 n2; OP 6 ("For Adrian to confirm"); OP 5 (R3 n3, D-092) | body rules off the spawn (answered, D-222 (2)); header comments longer than T-30 (1) asks |
| R-156 | Change 1, Decision 2 ("the session's words, … listed for Adrian at gate 5.6"); R1 n2; OP 1 ("For gate 5.6 (the session's words)") | the hook's two refusal lines and `next` lines; "your files and the index are kept" is untrue after `reset --hard` or a rebase |
| R-157 | Change 2, Change 4 ("the session's words, listed for Adrian at gate 5.6"); R1 n2; OP 3 ("listed for Adrian at gate 5.6 (with R-085)"); Decision 6 | the success's second line and `next`; the criteria lines and template texts; the night default |
| R-159 | Decision 15 (night default); Decision 16 ("waiting for Adrian"); `## Out of scope` ("Adrian sets them … at step 6.1") | the citation fix (D-222 (3)); the stray file (Q-156, answered, D-222 (1)); each project's `gateCommand` at 6.1 |
| R-160 | Decisions 5, 6, 8, 10 (2), 11 ("for Adrian to confirm"); OP 3; OP 9 ("they wait for Adrian's word on Decisions 10 (2) and 11"); R3 n1 | what the registry counts; `OVERDUE_MS`/`QUOTA_RESUMES` and `SEAT_RING_MS` left out |
| R-161 | Decision 4 ("for Adrian to confirm") | the night default |
| R-162 | Decisions 8 (2), 8 (3), 9 ("for Adrian to confirm") | the night defaults |
| R-164 | Decision 2 ("the words are the session's, listed at gate 5.6"); Decision 6 ("the words are listed at gate 5.6", "For Adrian's confirmation"); `review.md` taste T-18 → OP 4 ("the help's words at gate 5.6"); Change 4, `## Out of scope` (Adrian reads the printout at 6.4) | the printed lines; the "commit it … or restore it" refusal ("for Adrian to weigh", `state-log.md:7363`); `migrate`'s help summary names no board |
| R-165 | Change 3, Decision 2 ("texts listed for Adrian at gate 5.6"); `outcome.md` → `## Texts for gate 5.6`; Decision 5 | the texts (section 5); the `keeper` key "which Adrian removes through the owner channel"; the night default |
| R-166 | Change 1, Decision 2, Deviation 1, OP 1 ("For gate 5.6 (the session's words)") | the success lines, `TICKET_STARTED` and `NUMBER_TAKEN` refusals, the duplicate refusal's two fix lines, the summary |
| R-065 | Change 13 ("the session lists their words for Adrian at gate 5.6 (D-104)"); Decision 2; `outcome.md` → What was done 3, Deviations 4 and 14 ("D-104: listed for gate 5.6"); R2 n1 ("A-099 occurrence, for Adrian (D-029)"); OP 6, OP 7 (D-092) | the eight new codes, their words, the success lines (section 5); A-099 (answered, D-221 (1)); two left-as-found gaps for the stage's gate |
| R-064 | OP 6 (R1 n7, D-092) | the record validator's own `REVIEW_SHA` beside `verdict.ts` (T-25) |
| R-066 | Change 9, Decision 3 ("texts listed for Adrian at gate 5.6"); `outcome.md` → Done 9; Deviations 7, 10 ("this run's words"); Decisions 6–8 | the board's texts (section 5); the night defaults |
| R-139 | Decision 7 (Adrian, "uznaję") | answered |
| R-163 | Decisions 1, 3 (Adrian, D-223 (1); Q-158 (a)) | answered |

No stage-6 `ticket.md` marks an item (A). R-061, R-141, R-144, R-158, R-168 and R-068 name neither gate 5.6 nor an item
for Adrian in their three files; R-063, R-064's other entries and R-065's other entries say only "Adrian's to
overturn".

`plan.md`:
- `## Stages` → Cost and effect per stage, row 6, "Expected decisions" (6): "gate 5.6; the refusal and message texts
  of the ticket commands (R-065); the board, and which old prose sections go to `docs/` (R-066, 6.4); the question
  blocks (R-068); the variants sheets of R-153, R-065 and R-068 (D-214); the `limen init` values (6.1)". R-068's files
  list no words for the gate; the sheets are answered (D-214).
- `## State` → Next 1 (line 5221): "The summary of gate 5.6 …: tickets, closed findings, `unmeasured` changes, fixed
  context before and after (`node adrian-rebuild/tools/context-size.mjs <ref>`), the texts' list of D-104 and D-145
  (R-166's words among them), the seat steps; D-220's measurement again at the stage's close (`rebuild-cost.mjs`). The
  tag is set at the gate with Adrian; the gate's decision gets a push (D-228 (2))". Next 3: "Adrian's answers to the
  night's decisions (the list in `state-log.md`, `limen-rebuild-82`'s entry)".
- `## Deployment` 6.0 ("the full SHA from gate 5.6"), 6.1 ("a missing gate command, which Adrian sets through the
  owner channel"), 6.4 ("that printout is the text Adrian reads"; "Adrian removes it through the owner channel").
- D-223 (3): stage 7's first commit waits for 6.6's measurement; a missing host is a PATCH a0.6.1.
- D-224 (6) itself says "Every point the three sheets listed as settled by the sources stands (D-183)"; the phrase
  "the session's words … listed at gate 5.6" is the tickets' (R-156 Change 1 and Decision 2, R-157 Change 4, R-164
  Decision 2, R-165 Change 3, R-166 Decision 2, R-066 Change 9), citing D-224 (6).

`state-log.md` lists for gate 5.6, by entry:
- Night run 1 of 2026-12-03/04: R-062 OP 2–4 and 6 and `## Unmeasured` (6.1; M-09, M-11) (line 6507); R-140 OP 1,
  3–6 and `## Unmeasured` (6.2's dry run) (6524); R-141 OPs and `## Unmeasured` (5.3, block `engine`), "D-211 and
  A-097 for Adrian to confirm" (6540–6541); R-142 OPs and `## Unmeasured` (5.4's `LOOK` line) (6556).
- Night run 2: R-152 OPs and `## Unmeasured`; "for Adrian in the morning: Decisions 7–9, and that the research
  module's two opinions now run on one `researcher` route (the R-078 note)" (6600–6602).
- Night run 3: R-154 OP 1–3 (6634–6636).
- `limen-rebuild-79`: R-065 "New codes for gate 5.6 in `outcome.md`" (7025).
- Night of 2026-12-04/05: R-153 Decision 7, R-159 Decision 15 (a) ("night default for Adrian to confirm"); R-155
  Decision 5 (1) ("**For Adrian to confirm**") (7121–7130); all three settled by D-222.
- `limen-rebuild-82`: "Settled by the session under D-183, each in its ticket's `## Decisions` for Adrian to
  overturn: the names `LIMEN_SESSION` and `LIMEN_MAIN_BY`; R-066's title room …; R-165's board check on `main`'s
  `HEAD`; R-166 renumbering only a planned ticket on `main`" (7283).
- Night of 2026-12-05/06: R-160's night defaults and OP 9 (7309–7313); R-157 "The success words wait for gate 5.6"
  (7339); R-156 "the refusal's words after `reset --hard` wait for gate 5.6" (7347); R-164's "commit it" "for Adrian
  to weigh" (7363); Next 1: "For Adrian, in one plain message with a push, as decisions to confirm (D-054 (2)), none
  blocking: R-160 Decisions 5, 6, 8, 10 (2), 11; D-225; R-161 Decision 4; R-162 Decisions 8 (2), 8 (3), 9; R-157
  Decision (6); D-226; R-066 Decisions (6)–(8); R-164 Decision (6); R-165 Decision (5). The texts of R-156, R-157,
  R-066, R-164 and R-165 wait for gate 5.6" (7379–7384), sent (7404–7407).
- `limen-rebuild-83`: R-166 "its words for gate 5.6 in `outcome.md` → Open point 1" (7434).

Gaps of the State lists against the files: no `state-log.md` gate list names R-155 OP 5, R-064 OP 6, R-065 OP 6 and
7 (each D-092's "open points for the stage's gate"), R-164 OP 4 ("the help's words at gate 5.6") or R-062 OP 6 beyond
6507; Next 1's texts list names R-166's words and the night's names R-156, R-157, R-066, R-164, R-165, while R-065's
codes are named only at 7025 and the cost row's R-068 question blocks and R-153 init values in no State entry. R-140's
State line leaves out OP 2 ("For the main session and the reviewer").

## 3. Open points

Marks as asked: (a) needs a place (a note for a planned ticket of stages 7–9, a fix ticket, a `Tools:` change or a
seat step), including a point the source sends to gate 5.6 itself or to the stage's gate by D-092 (written "(a) gate")
and a destination named but holding no such line; (b) already placed (a note in `plan.md` → `## Tickets`, a
`## Deployment` step, a D-NNN, or a later ticket that took it, done or not); (c) no action, with the source's reason.
`## State` → `Next` and `state-log.md` routing lines are plans, not places, and are named as such. Review notes are
listed where the review or outcome sends them onward; "= OP n" marks a note that is also an open point (counted once,
as the OP).

R-139 (review: 1 round, 3 notes: 1 fixed by the main session, 1 no change, 1 → OP 1)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | `makesTimer` reads every word of the runner's command, so `systemd-run --user --scope grep --on-x f` is refused | "Decision 6 keeps it as it is" (fails closed) |
| OP 2 | c | R-121 OP 3 and R-060 OP 2 closed in code; the first hand-back's OP 1 closed by Decision 6 | closed |
| R1 n3 | = OP 1 | the command's words are read too | "no change: Decision 6 keeps it" |

R-061 (review: 1 round, 10 notes: 2 settled in the ticket (n3, n6 → Decision 16), 8 onward)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | `jobFeatures`/`closedJobFeatures` read `f` plus seven digits of a job token as a ticket | fixed in code by R-154 (done: `namedFeatures` drops the hex end); R-154 does not cite this point |
| OP 2 | c | `moduleOn` reads the copy, so `ticket check` and `ticket new --touches` exit 4 `NO_PUBLISHED_COPY` without one | "Every Limen project has one since R-133" |
| OP 3 | a | the `ticket.no-touches` warning stays in the core reader with Picture off (`src/spec/tickets.ts:301` at `HEAD`) | "Moving it to Picture fits R-080"; no R-080 note names it |
| OP 4 | b | `limen keeper` stats `.limen/picture` before `moduleOn` | "keeper is R-066's"; overtaken by R-165's cut (done; no keeper command at `HEAD`) |
| OP 5 | a | the `withLanded` refusal (now `withDate`, R-065) cannot be reached after validate; no test | no destination |
| R1 n1 | b | land reads the target's copy of a malformed ticket | "R-140's migration at step 6.2" (R-140 done; 6.2) |
| R1 n2, n4 | b | stale comments in `ticket-folders.ts`; `series.ts`'s trim untested | `## Tickets` → Notes of R-061's review, R-065 (line 4194); R-065 done |
| R1 n5 | b | hand-written ticket-number patterns remain | Notes of R-061's review, R-067 (line 4202), Picture's to R-080 there |
| R1 n7 | = OP 3 | `ticket.no-touches` with Picture off | a |
| R1 n8 | b | `buildModel`'s two "split pending" suppressions | "R-082's ratchet": only the general rule of `## Stages` (line 3183: "R-082 and R-083 bring the counts to zero"); no note names `buildModel` (ambiguous) |
| R1 n9 | b | a literal U+FEFF in three files | Notes of R-061's review, R-140 (line 4215); done in R-140 |
| R1 n10 | b | `test/project/lanes.test.ts` tests `src/spec/lanes.ts` from its old path | "R-083's": only R-083's row scope; no note names the file (ambiguous) |

R-140 (review: 2 rounds, 7 notes with a T-30 remark: 3 fixed, 1 onward, 3 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | an `active` ticket with no front matter is neither changed nor named by the step | "as before (an error since R-061)" |
| OP 2 | a | the edit tools turn a four-digit escape into the character: write `\u{…}`, grep with `-P '\x{FEFF}'` | "For the main session and the reviewer"; in no plan, taste or agent text |
| OP 3 | a gate | (a) a `CHECKOUT_BEHIND` after the tickets commit ends the run before the job steps, `next` null (= R2 n2); (b) `stateChanged`'s "wrote nothing" for land's close after its merge | (a) "for gate 5.6"; (b) "(outside this ticket)", names no ticket |
| OP 4 | c | content faults convert as shapes and fail `ticket check` | "fails `limen ticket check` as before" |
| OP 5 | a | `opened:` is the committer's day, not the seat's local day | no disposition |
| OP 6 | a | the plan reads one blob per ticket (about 200 git calls) | no disposition |

R-141 (review: 1 round, 4 notes: 0 fixed, n3 → OP 6, n1–2 accepted deviations, n4 rejected)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | the platform package name `<package>-<platform>-<arch>`; musl and fallbacks not looked for | "(Out of scope)" |
| OP 2 | c | the name lives in `seat/engine-setup.ts` until a second user appears | conditional; no second user in `src`, `seat`, `hook`, `bin` at `HEAD` (tools not checked) |
| OP 3 | c | the platform package has no declared integrity | kept by D-178 (4) |
| OP 4 | b | the fake binary is never run; block `engine` at 5.3 checks | step 5.3 |
| OP 5 | b | 5.3: from a0.6.0 the install prints `placed` and needs no hand link | step 5.3 (line 4741) |
| OP 6 | c | a failed `rm` in `atomicLink`'s `finally` replaces the rename error (= R1 n3) | "the install then still stops before the swap" |

R-142 (review: 1 round, 4 notes: 0 fixed, 3 onward, 1 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a gate | plant portability with a root-owned Node (= R1 n1) | "for gate 5.6"; `state-log.md:6556` routes it |
| OP 2 | b | `seat-check.mjs`'s 5.4 `LOOK` line and 5.10 text named a bare `node` (= R1 n4) | done: `Tools:` change `evidence/seat-check-routes/` (`state-log.md:6714`) |
| OP 3 | c | the neighbour run's `github-doctor` failure (`/tmp` 1777) | "not a D-029 finding; the gate passed it" |
| OP 4 | c | the check is a guard, not a boundary (z. 14) | stated as intended |
| OP 5 | c | `limen` runs on `/usr/local/bin/node`, which passes | "(the ticket's first Risk)" |
| OP 6 | b | 5.4's "until R-142" | step 5.4 (lines 4747–4750) |
| OP 7 | a | `ROOT_NODE` against the other `/usr/bin/node` literals (`seat/github-setup.ts:58`, `src/platform/systemd-units.ts:54`, `seat/units.ts:25`, …) (= R1 n3) | "For the ticket that next rewrites the seat's units"; no note |

R-144: `outcome.md` has no `## Open points` section; its `## cli/args.js` section records that Change 3d's second test
was not written (unvendored imports) and that "`--no-approve` stays covered by R-147's E-3 test". Review: 1 round, 4
notes, 1 into `outcome.md` → Deviation 4, none onward. Outside the 28: R-151 (stage 5, after gate 5.5) `outcome.md` →
OP 1 sends "whether `cc-plugin-agents-md@builtin` runs under the bridge's settings" to "R-144's contract test and the
seat"; R-144's files never mention it and no `plan.md` line names it.

R-062 (review: 3 rounds, 10 notes: 6 fixed, 2 onward, 2 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | pointers that name R-062 for the routes and init stay (= R1 n5) | `## Tickets` → Notes of R-062 (line 4262): R-152, R-153; both done, no pointer left |
| OP 2 | c | a `running` record whose wrapper died holds a slot until the sweep | "the count is by state, as Change 2 says" |
| OP 3 | c | a due quota resume fails each sweep with `LIMITS_FIELD` while the copy has no `maxJobs` | "Until 6.1 the projects are paused (D-113)" |
| OP 4 | b | set `maxJobs` and `testLineCap` by `land-owner` before the first start | steps 6.0 and 6.1; no sentence says `testLineCap` is set by `land-owner` (partly) |
| OP 5 | c | the twin of review note 1 in `docs/setup.md` | fixed by the main session (D-053 (2)) |
| OP 6 | a gate | two test headers past T-29 (5) (= R3 n1) | "For the stage's gate; no ticket rewrites these headers" (D-092) |

R-152 (review: 2 rounds, 6 notes: 2 fixed, 3 onward, 1 confirmation)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | team templates and the quality manual still read as passing a route (R1 n3 = its part) | `## Tickets` → Notes of R-152 (line 4306): R-077, R-078, R-079 |
| OP 2 | b | block `engine` still checks `/etc/limen/coordinator-route.json` | done: `Tools:` change `evidence/seat-check-routes/` (`state-log.md:6709–6714`) |
| OP 3 | b | `## Deployment` 6.0 and 6.1 | steps 6.0, 6.1 |
| OP 4 | c | 25 `github poll` tests, `s10-doorbell` and one `github-doctor` test fail with `TMPDIR=/tmp` | "they pass in the main session's gates" |
| OP 5 | c | the wrapper keeps its 90-minute fallback | "every spawn and continue now passes one … so no start reaches it" |
| OP 6 | a | `limen show` and `limen stats` do not display `route.timeout` | no destination |
| OP 7 | a gate | the start tool's `next` for an unreadable routes file (= R2 n1) | "for gate 5.6, where a later ticket of the start tool may reword it" |
| R1 n4 | b | research's two opinions now come from one model | Notes of R-152, R-078 (line 4311); "listed for Adrian in the morning" |

R-153 (review: 2 rounds, 3 notes: 1 fixed (Decision 8), 1 onward, 1 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP (one bullet) | a | the wake hook's `registerProject(root).catch(() => {})` (`hook/wake.ts:1143`) loses a `REGISTRY_ACL` failure (= R1 n2) | "no change: the catch is older than this ticket and outside its scope"; names no ticket |

R-154 (review: 1 round, 3 notes: 1 fixed by the main session, 2 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | `hook/wake.ts:1525-1526` passes `record.label \|\| id` | "no job of this version reaches it; left as it is" |
| OP 2 | c | `src/spec/series.ts:117` keeps its own pattern | "it also reads branch names …, so it stays" |
| OP 3 | c | seat jobs whose token read as a ticket kept tabs and named made-up tickets | "after this change it behaves as any other job" |

R-155 (review: 3 rounds, 12 notes: 6 fixed, 3 onward, 3 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a | the `ticket new` template fails `ticket.item-count` (= R1 n4) | "outside this ticket" ("a taste choice"); R-157 Deviation 1 and OP 3 meet it too; no place |
| OP 2 | c | a package path in prose is refused as a branch name | "the fix says to put a path in inline code" |
| OP 3 | b | the bounds are constants of `ticket-rules.ts` | Notes of D-217, R-160 ("R-155's counts included"); done in R-160 Decision 5 |
| OP 4 | c | the register's questions start with "Ask:" | informational |
| OP 5 | a gate | header comments of `ticket-check.ts:6-10`, `ticket-rules.ts:7-11` longer than T-30 (1) (= R3 n3) | "the rounds of fixes are spent (D-092)" |
| OP 6 | b | Decision 5 for Adrian to confirm (R2 n2) | D-222 (2) |

R-156 (review: 1 round, 5 notes: 1 done (n5), 3 onward, 1 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a gate | "your files and the index are kept" is untrue after `reset --hard` or a rebase (= R1 n2) | "For gate 5.6 (the session's words)" |
| OP 2 | a | `templates/manual.md` still teaches hand merges ("Recover from a bad merge" at `:143` at `HEAD`) (= R1 n3) | "for the ticket that rewrites those passages (T-34 (4))"; no ticket named, no note |
| OP 3 | b | stale `seat-check.mjs` citations of `owner-channel.ts` | `evidence/seat-check-citations/ticket.md` (committed at `5b0317d3`, its change in progress); `## State` → Next 2 |
| OP 4 | a | older git may report a branch switch as a `HEAD` line | "the seat's git version is the seat check's to confirm"; D-215 (3)'s seat check exists as a destination, but neither it nor Next 2 names the git version |
| OP 5 | b | the seat check of D-215 (3) should cover these cases | D-215 (3); `## Tickets` → Notes of D-215, R-156 ("a block `publish` line … and a step after stage 6, by a `Tools:` change"); not yet written (Next 2) |
| OP 6 | b | a detach, tag or bisect checkout on `main` is probably refused (= R1 n1) | within OP 5's seat check; Next 2 names "a detach case (R-156 Open point 6)"; "a refusal found there is a fix ticket" |

R-157 (review: 1 round, 4 notes: 0 fixed, 3 onward, 1 rejected)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a | the base of a continuation, answered by Decision 6 (pending Adrian) | "R-071's land condition reads the same change"; the R-071 note (Notes of D-224, line 4318) says "change against its base", not the merge base |
| OP 2 | b | R-071 reads the reason `ONLY_SPEC` | Notes of D-224, R-071 (line 4318) |
| OP 3 | a gate | the success's second line and `next` (= R1 n2) | "listed for Adrian at gate 5.6 (with R-085)" |
| OP 4 | c | a nested repository; the survey Check points at no folder | "(inventory open point 7, allowed)" |
| OP 5 | c | `mergeBase` treats every git failure as no merge base (= R1 n1) | "Rejected", reason in `review.md` |
| OP 6 | a | header line 3 of `test/cli/ticket.test.ts` is 167 characters (= R1 n3) | "the next change of that header reflows it"; no place |
| OP 7 | a | `refs/heads/main` a local constant in two modules, a literal in a third (= R1 n4) | "the next ticket that reads `main`'s ref gives it one exported name (T-25)"; no place |

R-158 (review: 1 round, 3 notes: 0 fixed, 1 onward, 2 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | the whole suite without the flag runs only in the main session's gate | resolved by OP 7 |
| OP 2 | b | `fails-before.mjs` still runs with `--test-force-exit` | done: D-216 (3)'s `Tools:` change (`evidence/fails-before-no-force-exit/`, `ad0ab965`) |
| OP 3 | c | local `until` helpers of two test files | "they are unchanged" |
| OP 4 | c | `tracingChannel` not used | "`package.json` declares Node ≥ 24" |
| OP 5 | c | 96 folders `/tmp/r158-cause-*` | "they stay until `/tmp` is cleaned" |
| OP 6 | b | two `WRAPPER_NOT_READY` failures (= R1 n2) | D-218 (A-099, R-161, done) |
| OP 7 | c | the gate's full run, 2701/2701 | a record |

R-063 (review: 2 rounds, 15 notes: 4 fixed, 3 onward, 8 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | `status --ticket FNNN` not built (= R1 n8) | Notes of R-061's review, R-067 (line 4206) |
| OP 2 | a | `docs/` describes none of the grammar, refusals, `show` block or migrate lines | "R-081 writes the docs from the final code, or the main session places a note"; no note |
| OP 3 | c | `copiedText` follows a symlink on `main` | "the path must also be a file at the job's base commit … the text only becomes criteria" (R-068 OP 4 raises the same function's wider reach) |
| OP 4 | b | R-065 refuses an unpublished ticket commit with `TICKET_NOT_PUBLISHED` | R-065 `ticket.md` → Decision 7 (done) |
| OP 5 | b | the plant's ticket has no Check | R-159 `ticket.md` fact 8, Decision 13 (done) |
| OP 6 | b | a keeper of a branch-only ticket refuses (= R1 n5) | R-165's cut (done) |
| OP 7 | b | the validator takes only `AC-<n>`; the reviewer's copy | Notes of R-061's review, R-064 (line 4208); done |
| R1 n3 | c | the specs register shows no brackets | "a budget raise needs a measurement (T-09), and R-066 cuts the keeper" |

R-159 (review: 2 rounds, 12 notes: 8 fixed, 2 onward, 1 rejected, 1 confirming; the file orders OPs 1–5, 7, 8, 6)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | the wake still comes at `done`; the review waits for no pass | D-219 (2), R-162 (done) |
| OP 2 | c | `limen status` names no run | "(Decision 10 asks no more)" |
| OP 3 | b | the 30-minute default and the tail are code constants | R-160 Decision 5 (`check-minutes`, `check-tail-lines`, `check-tail-bytes`; done) |
| OP 4 | c | a run's worktree and install cost CPU beside the next job | "(Risk)"; Decision 7 |
| OP 5 | c | the stray file | removed by Adrian (D-222 (1)) |
| OP 6 | b | the `seat-check.mjs` citation fix, a night default | D-222 (3) |
| OP 7 | c | a removal that keeps failing keeps a run `pending` (= R2 n3) | "the failure is visible (T-01)" |
| OP 8 | a | three comments cite "review round 1 note N" without "R-159" (`src/job/criteria-runs.ts:131`, `:511`, `src/job/finalize.ts:198`, unchanged at `HEAD`) (= R2 n5) | "the next ticket that changes either file adds 'R-159'"; no place |
| R1 n6 | c | a detached process might commit after the tip is read | "rejected: … R-162 compares a run's tip with the branch's newest" |

R-160 (review: 3 rounds, 12 findings (2 blocking): 7 fixed, 4 onward, 1 rejected)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | `maxJobs`, `testLineCap` have no code value, no entry | AC-6, met in round 3 |
| OP 2 | c | `test/cli/github.test.ts` fails 25 tests outside the gate's `TMPDIR` | "the main session's gate passed them all" |
| OP 3 | a gate | Decisions 5, 6, 8, 10 (2), 11 night defaults | Adrian's confirmation pending (section 1; `## State` → Next 3) |
| OP 4 | c | `test/s10-doorbell.test.ts` fails outside the gate | "the main session's gate is its proof" |
| OP 5 | c | three entries closest to Decision 8 (2)'s exceptions | AC-6, round 3 `PASS` |
| OP 6 | c | fix round 1's patterns missed some bounds | closed by fix round 2 (d)–(g) |
| OP 7 | b | eight stale `seat-check.mjs` citations | `evidence/seat-check-citations/ticket.md` (in progress); Next 2 |
| OP 8 | a | `github-discussion-characters` (12,000) cuts nothing a thread gives (= R2 n2) | "a later decision"; no place |
| OP 9 | a gate | `OVERDUE_MS`/`QUOTA_RESUMES` and `SEAT_RING_MS` stay out (= R3 n1) | "they wait for Adrian's word on Decisions 10 (2) and 11" |
| OP 10 | a | the place test does not bind a read to its function (= R3 n2) | "a later change of the registry's test may"; no place |
| OP 11 | a | the `deadlineSteer` test checks two outputs (= R3 n3) | "for the next change of the steer"; no place |
| OP 12 | b | A-100, the foreign `status.test.ts` failure | D-225, R-168 (done) |

R-161 (review: 1 round, 4 notes: 0 fixed, 0 onward)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | the T-10 width test failed 5 of 5 in the runs (A-100) | D-225; R-168 `ticket.md` ("among them R-161's 5 of 5"), done |
| OP 2 | a | handshake times run from creation; the spawn's wait is recorded nowhere; 6.7 s leaves 3.3 s to the bound | no disposition (cf. `## Unmeasured`, M-11) |

R-162 (review: 2 rounds, 8 notes: 3 fixed, 0 onward, 5 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | `github.test.ts` and `s10-doorbell` not run in the gate's environment | the gate (3011/3011) confirmed them |
| OP 2 | a | a review of a still `running` job refuses `CRITERIA_NOT_RUN` with no continue hint | no destination |
| OP 3 | a | `waitJob` (`test/plant.ts`) returns before the runner releases the lock; only `ticketWorker` fixed | Decision 9: "`outcome.md` → Open point 3 for the day, not a finding"; no place (`state-log.md:7332` restates it) |

R-163 (review: 1 round, 2 notes: 0 fixed, 1 onward, 1 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | texts still name step 5.16 (`docs/seat/README.md:126`, `seat/egress.ts:332`, `seat/egress-proxy.ts:6`, `test/config.test.ts:554`, block `egress`) (= R1 n2) | "step 5.16 keeps its text in `## Deployment`, moved to 6.6 by D-223" |

R-164 (review: 1 round, 4 notes: 0 fixed in code, 3 onward, 1 no change; the taste line sends one more)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a gate | answered by Decision 6 (night default); its "commit it" is a hand commit the hook refuses for a session | Adrian's confirmation pending (section 1) |
| OP 2 | c | text above the first `##` is not printed (= R1 n4) | "it stays in `<sha12>`"; "No change" |
| OP 3 | a | `seat-check.mjs` block 5.1 may read printed prose as drift (= R1 n2) | "the seat check is a `Tools:` change by day"; named only in `## State` → Next 2 |
| OP 4 | a gate | `migrate`'s help summary does not name the board (taste T-18) | "the help's words at gate 5.6" |
| OP 5 | a | `coverage-rule.ts`'s comment on `migrate` names only the tickets step | "the file was not changed (seat-check imports it)"; no place |
| OP 6 | b / a | the printout comes only when the whole run succeeds (= R1 n1) | step 6.4 gives the recovery command (b); "printing each section before the commit is for the next change of the step" (a) |
| OP 7 | a | no race test of the step's own `STATE_CHANGED`; one test checks two things (= R1 n3) | "both for the next change of the step"; no place |

R-165 (review: 1 round, 5 notes: 0 fixed, 4 onward, 1 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a | `biome.jsonc` keeps an override for the deleted `src/commands/keeper.ts` (= R1 n4) | "a lint-config change for the main session to decide"; no place |
| OP 2 | a | a land with `--keep-open` or with no ticket leaves `main`'s board stale (= R1 n2) | "R-071"; no R-071 note holds it; `## State` → Next 2: "R-071's notes take R-165's Open points 2–4" (a plan) |
| OP 3 | a | land still declares `BOARD_NOT_GENERATED`, which `BOARD_DIFFERS` always precedes (= R1 n1) | "R-071 … drops the declared code"; as OP 2 |
| OP 4 | a | a job running `ticket commit`/`start`/`drop` commits the board, which land refuses (= R1 n3) | "is for R-071"; as OP 2 |

R-166 (review: 2 rounds, 8 notes: 5 fixed, 1 onward, 2 rejected or no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | a gate | the session's words | "For gate 5.6"; `## State` → Next 1 names "R-166's words" |
| OP 2 | c | `ticket.duplicate-id` still says "(limen ticket new picks one)" | kept by Decision 9 |
| OP 3 | a | the re-read under the ticket-number lock has no test (= R2 n1) | "Rejected for this ticket, an open point"; no place |
| OP 4 | c | no `review-guard.mjs compare` after round 1 | checked afterwards (`review.md` → Round 1; `state-log.md:7435`) |
| R1 n6 | c | renumber in a job's worktree would commit on the job's branch | "Rejected … would be a ticket of its own" (same class as R-165 OP 4) |

R-168 (review: 1 round, no notes)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | other status tests still print the alerts' hint; none checks every line's width | "the ticket's Out of scope"; the test's comment names it (Risk) |

R-064 (review: 1 round, 8 notes: 3 fixed, 2 onward, 3 no change)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | a continued reviewer has no `candidate`, so no verdict | Notes of R-061's review, R-069 (line 4211) |
| OP 2 | a | `docs/` does not describe the `review` field, the task tail or the show block | "R-081 … or the main session places a note"; no note |
| OP 3 | a | a reviewed job whose `base` Git no longer holds makes the review spawn end `CHECK_FAILED` | no destination |
| OP 4 | a | the reviewed job is looked up only in `.limen/jobs/`, not the archive | no destination |
| OP 5 | a | `verdictSource`: a non-`BAD_DATA` read failure throws inside the transition | "Not seen"; no destination |
| OP 6 | a gate | the record validator's own `REVIEW_SHA` (T-25) (= R1 n7) | "no ticket rewrites that part, so it stays an open point here" (D-092) |
| R1 n4 | b | a continued reviewer prints "removed AC-tests" | Notes of R-061's review, R-069 (line 4211) |
| R1 n8 | c | a bulleted finding line counts as free text | "no change … the model's adherence is step 6.3" |

R-065 (review: 3 rounds, 18 notes (5 blocking): 11 fixed, 4 onward, 3 other)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | the board's generated marker names the old writers (R1 n8) | R-066 (done) |
| OP 2 | b | the manual's Board section says the board is kept by hand (R1 n8) | R-066 (done, Change 9) |
| OP 3 | b | a coordinator's hand commit of a ticket folder is `uncovered` | R-156's hook on `main` (done) |
| OP 4 | a | `src/parser.ts:170`'s `--lane` example; comment lines of 121–124 columns | "left as found"; no place |
| OP 5 | a | the hook's load time doubled (152.5 → 333.4 ms) | "a seat question … not measured here"; no seat step |
| OP 6 | a gate | `ticket commit` of a hand-made `active/` folder gives no `started:` (= R3 n3) | "left as found" (D-092) |
| OP 7 | a gate | the start after a hand move has no race test (= R3 n2) | "No ticket rewrites this part; left as found (D-092)" |
| OP 8 | b | A-099 twice in round 2 (R2 n1) | D-221 (1): R-161's data |

R-066 (review: 2 rounds, 7 notes: 4 fixed, 2 onward, 1 rejected)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | b | until R-165 land merges a job's edit of `spec/build.md` | R-165 (done, `BRANCH_CHANGES_BOARD`) |
| OP 2 | b | the header's "`ticket check` refuses a file that differs" holds from R-165 | R-165 (done, `BOARD_DIFFERS`) |
| OP 3 | b | until R-167 Picture's `readBoard` finds no entry | R-167's row (stage 8) and D-224 (5); no note names `readBoard` |
| OP 4 | b | keeper files describe the prose board | R-165 (done) deleted them |
| OP 5 | a | the job lines under Now in `limen board` are not bounded to 100 characters | no destination |
| OP 6 | c | fix round 1's `fails-before.mjs` | done (the main session's run) |
| R2 n1 | b | `migrate`'s tickets step writes the board with no `boardRefusal` | R-164 `ticket.md` → Decision (5) (done) |
| R2 n2 | b | the citation `hook/communication.ts:54-60` one line off | `evidence/seat-check-citations/ticket.md` (in progress); Next 2 |

R-068 (review: 3 rounds, 8 notes: 5 fixed, 1 resolved by the main session's run, 2 onward; OPs unnumbered, numbered by order)

| # | M | Point | Source's destination / where placed |
|---|---|---|---|
| OP 1 | c | round 1 made the alternative the mechanism | "Deviation 1 lists what remains" |
| OP 2 | a | the wrapper reads the record up to 900 times a job; a failed read goes to the log | no destination |
| OP 3 | b | the printed block → chat entry, `decide --answers`, question counts, `needs-adam` migration | rows R-073, R-072, R-076, R-075 (stage 7) |
| OP 4 | a | `copiedText` (`src/project/published-copy.ts:379`) follows symlinks, so `answer`, `--rule` and criteria could read outside the copy (= R1 n5) | "rejected for this ticket … `outcome.md` → Open points"; no place |
| R2 n2 | c | `runInternalJob` keeps two `biome-ignore` | kept by the ratchet convention (`## Stages`, line 3182) |

Summary of (a): 55 points, of which 15 "(a) gate" (R-140 OP 3, R-142 OP 1, R-062 OP 6, R-152 OP 7, R-155 OP 5, R-156
OP 1, R-157 OP 3, R-160 OP 3 and 9, R-164 OP 1 and 4, R-166 OP 1, R-064 OP 6, R-065 OP 6 and 7: 4 sets of words, 3
pending confirmations, 8 D-092 or "for gate 5.6" gaps) and 40 needing a place. Of these 40, 20 name a destination
that holds no line for them: R-061 OP 3 (R-080); R-142 OP 7 (the next ticket of the seat's units); R-063 OP 2 and
R-064 OP 2 (R-081); R-156 OP 2 (the ticket rewriting the manual's passages) and OP 4 (D-215 (3)'s seat check); R-157
OP 1 (R-071's note), 6 and 7 ("the next change"); R-159 OP 8; R-160 OP 10 and 11; R-164 OP 3 (the day's `Tools:`
change), 6 and 7 ("the next change of the step"); R-165 OP 1 (a lint-config change) and OP 2–4 (R-071); R-162 OP 3
("for the day"). The other 20 name none: R-061 OP 5; R-140 OP 2, 5, 6; R-152 OP 6; R-153's one point; R-155 OP 1;
R-160 OP 8; R-161 OP 2; R-162 OP 2; R-164 OP 5; R-166 OP 3; R-064 OP 3, 4, 5; R-065 OP 4, 5; R-066 OP 5; R-068 OP 2,
4. Distinct review notes sent onward and not an OP: 16 (R-061 n1, n2,
n4, n5, n8, n9, n10; R-152 R1 n4; R-064 R1 n4; R-066 R2 n1, n2: (b) 11; R-063 R1 n3, R-159 R1 n6, R-166 R1 n6, R-064
R1 n8, R-068 R2 n2: (c) 5).

## 4. Unmeasured (`outcome.md` → `## Unmeasured`, every item)

| Ticket | Item | Points at |
|---|---|---|
| R-139 | the wider refusal and the 120 s bound after a here-string in a real Pi session | no M-NN ("no M-NN … covers the timer guard or the bound"); 5.19 and 5.21 named as exercising the paths; "adds no seat step" |
| R-061 | "None of M-01–M-13 measures this change"; the seat's ticket shapes show in R-140's dry run | no M-NN; 6.2 |
| R-140 | the seat projects' ticket shapes (Risk 1) | no M-NN; 6.2 (dry run) |
| R-140 | the owner channel publishing the migration's commit on the seat | no M-NN; no seat step |
| R-141 | the real npm layout, the hard link of the 420 MB binary, `--version` as the agents' account with no hand link | no M-NN; 5.3, block `engine` |
| R-142 | `/usr/bin/node …/coordinator.ts start` starts; the account's `node` exits 4 `ENGINE_UNSAFE` | no M-NN; 5.4 (`LOOK` line) |
| R-144 | "Nothing" | — |
| R-062 | the job limit keeps two jobs of one project from hitting the window together (A-014) | M-11, M-09; 9.1 |
| R-062 | whether the coordinator relays an ignored entry to the owner | no M-NN; no seat step |
| R-152 | the coordinator's message smaller by the removed manual sections | M-01, M-13; no seat step |
| R-152 | the seat's start of each coordinator from its copy's routes file, and a spawn | no M-NN; "`## Deployment` 6.x" |
| R-153 | real `getfacl`/`setfacl` | no M-NN; 6.1 |
| R-154 | "None" | — |
| R-155 | the register's size in a real project's context | M-01 (`--project` on the seat); no step number |
| R-155 | each role's message budget at the end of the rebuild | M-13 (R-086) |
| R-155 | how often coordinator tickets hit the rules, and the owner touchpoints after | M-08 |
| R-156 | whether the coordinator stops committing by hand and the `next` teaches it | M-05 |
| R-156 | the hook's cost on every ref transaction | M-10 |
| R-156 | the hook in the seat's projects: hand commit and amend refused, `ticket commit` passing, `publish:diverged` on the phone | no M-NN; "the seat check of D-215 (3)", no step yet |
| R-157 | a survey ticket's lead time | M-06 |
| R-157 | the coordinator's use of survey tickets for inline searches | M-05 |
| R-157 | "M-13: measured here by T-09's budget test" | M-13 (listed, stated as measured) |
| R-158 | "None" | — |
| R-063 | how many open seat tickets 6.2's report names, and their typing by hand | no M-NN; 6.2 |
| R-063 | the specs register line adds 3 bytes to two roles' fixed context | M-01, M-13 ("at the stage's close") |
| R-159 | the runs' times as the "checks" part of lead time | M-06 (R-076) |
| R-159 | a failed run is a round only from R-069 | M-11 |
| R-159 | the worker's message one sentence shorter, the manual one clause | M-01, M-13 |
| R-159 | a scope's end on real systemd reaching a `setsid` child; `is-active` of a collected scope; `limen show` on a scratch job | no M-NN; 6.5 |
| R-160 | the marks add nothing to a role's fixed context on the seat | M-01 (M-13's budget tests pass); no step |
| R-161 | "Nothing of the change"; the bound's margin under the seat's load | M-11 (counts `launch` failures); no step |
| R-162 | the time a review waits for the run; a held wake | M-06 |
| R-162 | the reviewer's message one sentence shorter | M-13 ("R-086 sets the final values") |
| R-163 | Claude Code reaches `platform.claude.com` and `claude.ai` through the proxy; the login survives a refresh | no M-NN; 6.6 |
| R-164 | "None"; the printout on the two projects is read at 6.4 | — (6.4) |
| R-165 | the coordinator and worker without the Spec keeper section and the worker's ticket contract | M-05, M-13 |
| R-166 | the coordinator's use of the refusal's fix on the seat | M-05 |
| R-168 | "Nothing" | — |
| R-064 | the model's adherence to the reply's form | no M-NN ("`## Measurement` has no M-NN for it"); 6.3 |
| R-064 | the reviewer's and coordinator's fixed context | M-01, M-13 ("when it closes the stage") |
| R-065 | the coordinator's use of the commands; the share of spawns refused while waiting for publication | M-05, M-06 ("on the seat"); no step |
| R-065 | context message sizes ("the coordinator's reference +378 bytes here") | M-01, M-13 (at the stage's close; Fix round 2 item 2 says "now 473 bytes over `HEAD`'s (378 after fix round 1)") |
| R-066 | the coordinator's message 806 bytes smaller | M-01 |
| R-066 | the digest's effect on cache writes after a land | M-04 |
| R-068 | a real worker ending with `limen ask`; a coordinator answering or leaving it | M-08, M-05 |
| R-068 | the coordinator writing its `limen ask` parts in the owner's language | M-05 |

41 items in 23 tickets; none in R-144, R-154, R-158, R-164 (its text names 6.4), R-168. No M-NN: 14 (R-139, R-061,
R-140 ×2, R-141, R-142, R-062 item 2, R-152 item 2, R-153, R-156 item 3, R-063 item 1, R-159 item 4, R-163, R-064 item
1); of these, no seat step either: R-140 item 2, R-062 item 2 (R-156 item 3 names a seat check no step holds yet).
M-NN named: M-01 (R-152, R-155, R-063, R-159, R-160, R-064, R-065, R-066), M-04 (R-066), M-05 (R-156, R-157, R-165,
R-166, R-065, R-068), M-06 (R-157, R-159, R-162, R-065), M-08 (R-155, R-068), M-09 (R-062), M-10 (R-156), M-11 (R-062,
R-159, R-161), M-13 (R-152, R-155, R-157, R-063, R-159, R-162, R-165, R-064, R-065). Seat steps named: 5.3, 5.4, 6.1,
6.2, 6.3, 6.5, 6.6, 9.1. Items measured "at the stage's close" by the main session (M-01, M-13): R-063, R-064, R-065,
and `## State` → Next 1's "fixed context before and after".

## 5. New codes and wordings listed for the gate

Texts named for the gate (the session's words; D-104 and D-145 kept such lists) and their state at `HEAD`:

| Ticket | Source | Code or wording | State |
|---|---|---|---|
| R-065 | Change 13; Decision 2; `outcome.md` → What was done 3, Deviations 4, 14 (D-104) | `NO_TICKET`, `TICKET_CLOSED`, `NOT_A_REPOSITORY`, `OUTCOME_EXISTS`, `TICKET_NOT_ACTIVE`, `BAD_NOTE`, `NOTE_WITHOUT_CLOSE`, `TICKET_MOVED` with their words (e.g. `land --note takes 1 to 120 words for the closed ticket's outcome.md, and this note has <n> words; shorten it`); success lines `started <folder> in <commit>; NOW and PROVEN regenerated`, `dropped …`, `committed …`, `F002 is started already: <folder>`, `nothing to commit: <folder> is as HEAD holds it`; `land: no active ticket for this job; nothing closed`; the generated `outcome.md` lines `Landed:`, `Commits:`, `Note:`, `Dropped:`, `Why:` (D-214's form); the summaries of `ticket new`/`start`/`drop`/`commit`; `REMOVED` for `ticket new --lane`; the migrate `outcome:` line; `templates/manual.md:28` | as written; unconfirmed |
| R-156 | Change 1, Decision 2, OP 1 | `refused: main moves only through a Limen command, and this <coordinator\|job> session ran none, so the owner channel would never publish it; your files and the index are kept`; `refused: this would take <old sha12> off main, which moves only forward outside the seat sweep's hold step; your files and the index are kept`; the `next:` lines (`limen ticket commit FNNN`, `limen land <id>`, the owner-file branch, `limen status`, `limen ticket new "<what becomes true>"`) (`src/project/main-guard.ts:31`, `:36`); OP 1: "your files and the index are kept" is untrue after `reset --hard` or a rebase | as written; unconfirmed |
| R-157 | Change 2, Change 4, OP 3 | the success's second line `write the survey's questions in its Outcome, then limen ticket commit FNNN` (`src/spec/ticket-folders.ts:99`), `next` `limen ticket commit FNNN`; `- AC-1 Check: \`test -s spec/features/*/FNNN-*/notes.md\``, `- AC-2 Judgment: The notes answer the ticket's questions.`; the `--survey` about text; the reason `AC-gate not run: the change touches only spec/`; the template and manual sentences | as written; unconfirmed ("with R-085") |
| R-164 | Decision 2, Decision 6, OP 4 | `old section <name>, as held by <sha12>:`; `spec/build.md: generated (<n> lines); the old prose above stays in <sha12>`; `… would be generated …`; `spec/build.md: already generated`; `… generated in place (<n> lines); no commit holds the old prose above, so this output is its only copy`; the commit `Board: generated, old prose printed by limen migrate`; `TICKETS_UNCOMMITTED`'s `spec/build.md has an uncommitted edit of the old board; commit it, so that limen migrate prints it with the commit that holds it, or restore it …` (`src/spec/lanes.ts:136`); OP 4: `migrate`'s help summary names no board | as written; Decision 6 pending |
| R-165 | `outcome.md` → `## Texts for gate 5.6` | "`spec/build.md differs from the board generated from spec/features/ at <sha12>`; `the job's branch changes spec/build.md, which only Limen's commands write`; `limen continue <id> 'Restore spec/build.md as it was at your base'`; `fix: limen continue <job> "Fix the tickets limen ticket check names"`; `limen keeper was removed with the spec keeper (R-165); limen spec fix commits spec/build.md generated from the ticket folders` (and the `role keeper …` line); `keeper route in .agents/limen/routes.json: no longer read; remove it through the owner channel`; the help summary of `ticket check`; the sentence of `docs/groups.md`" | as written; unconfirmed |
| R-166 | OP 1 | "`FNNN is now FMMM: <folder> in <commit>; the board regenerated`, `FNNN is FMMM already: <folder>`, `FNNN has that number already: <folder>`, the refusals of `TICKET_STARTED` and `NUMBER_TAKEN`, the two fix lines of the duplicate refusal, and the summary "give a planned ticket a free number, in one commit"" (at `HEAD`: `ticket <code> is in <path>, and a job finds its ticket by its folder's name; only a planned ticket takes a new number`; `<FMMM> is taken by <holder>; a renumber takes a number nothing names`; fix lines `limen ticket renumber <code> <next>`, `limen continue <job> "Move <code> to <next>: its folder name and its title line"`) | as written; unconfirmed |
| R-066 | Change 9, Decision 3, `outcome.md` → Done 9, Deviations 7, 10 | `BOARD_NOT_GENERATED`: `spec/build.md holds no header of the generated board, so it is an older board written by hand, and no command writes over its prose; limen migrate converts it`; the board's header and headings (`## Milestone`, `## Now`, `## Next`, `## Proven`, `## Dropped`, `- none`, `- N earlier landed ticket(s)`); `spec fix`'s lines (`spec/build.md: regenerated from spec/features/ at <sha12>`, `… already matches …`, `… in place …`), its group header and summary; `ticket.title: "<40>…"; the title is N characters, over 78; fix: …`; the two `TICKETS_UNCOMMITTED` messages; `REMOVED` for `board --write`; `templates/manual.md:4` and the new `## Board` | as written; Decisions 6–8 pending |
| R-068 | `## Stages` cost row 6 ("the question blocks (R-068)"); the ticket's files list none | the block labels `Q-007 (decision): …`, `Per <path#anchor> you decide.`, `What I know:`, `Options: …`, `I recommend <x>, because …`, `Committed:`, `Blocked:`, `Q-008 (request)`, `I need:`, `Without it I do now:`; `Question Q-001 is recorded. End your turn; the job waits for the answer.`; `Open questions (N):` | as written; D-214 settled 68.1–68.3 |
| R-153 | `## Stages` cost row 6 ("the `limen init` values (6.1)") | `created .agents/limen/limits.json (maxJobs 1, every module off)`; `created .agents/limen/routes.json (…)` (its keeper part gone since R-165, not re-checked); `kept …`; the new `next` | values D-214's; words unconfirmed |

New error codes in the code, `a0.5.0` (`841ffb40`) → `HEAD`: quoted `UPPER_SNAKE` strings in `src`, `hook`, `seat`,
`bin` were 350 at `a0.5.0` and 426 at `HEAD` (77 new, 5 gone); of the new ones, 41 are error codes (first argument of
`refused`, `usageError` or `environmentError`), the rest constants, registry places and test knobs (`TIMER_OPTION`,
`LIMEN_NODE_TOP`, `LIMEN_CRITERIA_MINUTE_MS`, `LIMEN_SESSION`, `LIMEN_MAIN_BY`, `CHECKS_ASK`, `JUDGMENTS_ASK`, …).

| Code | Ticket (first commit) | Class | Named in |
|---|---|---|---|
| `MAX_JOBS` | R-062 (`1137dc41`) | refused, `next` `limen status` (`src/job/job-slots.ts:31`) | R-062 `outcome.md` |
| `LIMITS_FIELD` | R-062 (`1137dc41`) | environment, exit 4 (`src/project/limits.ts:159`) | R-062 `outcome.md` |
| `MIGRATE_TICKETS_BLOCKED` | R-140 (`9ed11735`) | refused, `next` `limen migrate --dry-run` (`src/spec/ticket-migration.ts:361`) | R-140 What was done 1, 9 |
| `ROUTE_MISSING` | R-152 (`da5ee74f`) | environment, exit 4 (`src/project/routes.ts:99`) | R-152 `outcome.md` |
| `COORDINATOR_ROUTE` | R-152 (`da5ee74f`) as a quoted code | environment, exit 4 (`src/project/routes.ts:137`); a seat-tool line code before (step 5.3 at a0.5.0) | R-152 `outcome.md` |
| `REGISTRY_ACL` | R-153 (`431f11a1`) | environment, exit 4 (`src/project/seat.ts:52`); no registry entry | R-153 Deviation 1 |
| `MAIN_HOOK_FOREIGN`, `MAIN_HOOK_IN_TREE` | R-156 | refused, `next` `limen init`/`limen migrate` (`src/project/main-guard.ts:270`, `:276`) | R-156 Deviation 3 |
| `SEVERAL_TICKETS`, `TICKET_NOT_PUBLISHED`, `ACCEPTANCE_INVALID` | R-063 | refused, exit 1 (`src/job/criteria.ts:65`, `:98`, `:276`) | R-063 What was done 3 |
| `CRITERIA_TIP`, `RUNNER_UNREAD` | R-159 (`80af0033`) | environment (`src/job/criteria-runs.ts:115`, `:500`) | in no R-159 `ticket.md` or `outcome.md` section read (the extract found "No new error code") |
| `CRITERIA_FAILED`, `CRITERIA_PENDING`, `CRITERIA_NOT_RUN` | R-162 | refused (`src/job/criteria.ts:180`, `:187`, `:194`) | R-162 Decision 2 |
| `NO_TICKET`, `TICKET_CLOSED`, `NOT_A_REPOSITORY`, `OUTCOME_EXISTS`, `TICKET_NOT_ACTIVE`, `BAD_NOTE`, `NOTE_WITHOUT_CLOSE`, `TICKET_MOVED` | R-065 | refused (`src/spec/ticket-moves.ts:180`, `:327`, `:419`, `:593`; `src/spec/ticket-outcome.ts:76`; `src/job/landing.ts:255`, `:271`, `:626`) | R-065 What was done 3 (listed for gate 5.6) |
| `BOARD_NOT_GENERATED` | R-066 (`70f8b7ec`) | refused, `next` `limen migrate` (`src/spec/lanes.ts:102`) | R-066 Deviation 7 |
| `BOARD_DIFFERS`, `BRANCH_CHANGES_BOARD` | R-165 | refused, exit 1 (`src/spec/ticket-check.ts:110`; `src/job/landing.ts:813`) | R-165 Texts for gate 5.6 |
| `TICKET_STARTED`, `NUMBER_TAKEN` | R-166 (`d25e82bd`) | refused (`src/spec/ticket-moves.ts:712`, `:737`) | R-166 Decision 5, OP 1 |
| `QUESTION_PARTS`, `ASK_KIND`, `ASK_NOT_WORKER`, `QUESTION_ASKED`, `RULE_NOT_FOUND`, `QUESTION_NOT_FOUND`, `QUESTION_CLOSED`, `SOURCE_NOT_FOUND`, `QUOTE_NOT_FOUND`, `MAX_OPEN_DECISIONS` | R-068 | refused (`src/owner/question-changes.ts:236`, `:215`, `:177`, `:193`, `:283`, `:368`, `:375`, `:406`, `:414`; `src/owner/questions.ts:205`) | R-068 Deviation 4 |
| `BAD_QUESTION_ID`, `BAD_SOURCE` | R-068 | usage (`src/owner/question-changes.ts:320`, `:352`) | R-068 Deviation 4 |

By class: refused 33, environment 6 (`LIMITS_FIELD`, `ROUTE_MISSING`, `COORDINATOR_ROUTE`, `REGISTRY_ACL`,
`CRITERIA_TIP`, `RUNNER_UNREAD`), usage 2. Gone from the code: `ENGINE_MISMATCH` and `GROUP_ROUTE` (R-152), and the
constants `BOARD_ADVISORY_LINES` (R-066's 120-line advisory), `EXCERPT_BYTES` (R-160) and `ON_CALENDAR` (R-139,
replaced by `TIMER_OPTION`). Rule IDs printed in diagnostics, not exit codes: R-155's eight `ticket.status-line`,
`ticket.meta-line`, `ticket.bare-number`, `ticket.progress-marker`, `ticket.branch-name`, `ticket.too-long`,
`ticket.title`, `ticket.item-count` (under `TICKET_CHECK_FAILED`); R-063's `ticket.acceptance-missing`, `-empty`,
`-untyped`, `-duplicate-id`, `-bad-command`, `-bad-timeout`, `-bad-path`; R-066 adds the title-length refusal under
R-155's `ticket.title` and the new `ticket.milestone` (16 distinct IDs). Seat tools: R-141's exit-4 `SeatFailure` with no named code; R-142's start-tool step `checkNode`.
Existing codes with new words: `WRAPPER_NOT_READY` (R-161: `detached wrapper did not start (<cause>); inspect the job
record`), `ENGINE_UNSAFE`/`ENGINE_MISSING` (R-142: `… Start Limen with root's Node, /usr/bin/node, by its absolute
path.`), `TICKETS_UNCOMMITTED` (R-065, R-066, R-164), `TICKET_CHECK_FAILED` (R-061, R-065, R-066, R-166),
`TEST_LINE_CAP` (R-062), `REMOVED` (R-152's 23 `OLD_FLAGS` lines, R-065, R-066, R-165), `GROUP_TIMEOUT_SHORT`
(R-160: "above 1m" → "above 60s").

Other new user-visible texts, not listed for the gate (for reference): R-139 `batch` and every `systemd-run --on-…` or
`--timer-property` newly refused (the refusal's words unchanged); R-061 the narrow parser's `ticket.bad-field`
shapes; R-140 the migrate lines (`ticket <path>: would …`, `tickets: <n> changed in commit <short>`), the commit
`Migrate tickets to the narrow front matter`, trailer `Limen-Command: migrate tickets`; R-141 `placed Claude Code's
native binary … by a hard link`; R-142 `COORDINATOR_START` = `/usr/bin/node /opt/limen/seat/coordinator.ts start`;
R-062 the context part `## Ignored limits (.agents/limen/limits.json)` and the migrate `maxJobs:`/`testLineCap:`
lines; R-152 `## Ignored routes (.agents/limen/routes.json)`, the group packet line; R-063 the `continue` line
`criteria of <ticket> changed since job <parent>: …`, the `show` block, the migrate `acceptance:` line; R-159 the
steer `commit your work now; Limen runs the checks.`, the `criteria-runs` show block, `AC-gate not run: <file> sets no
gateCommand; …`; R-160 the generated `### Limit registry` table; R-162 the wake lines `Criteria at <sha12>: passed (<n>
of <n>)` / `failed (…)` / `not run; limen show <id> prints why.` / `pending`, the steer `write your verdict and the
judgments now.`; R-064 the nine verdict reasons, `Verdict: PASS <sha12>` / `FAIL <sha12> (<b> blocking)` / `none
(<reason>)`, the task tail `Candidate commit: <sha>.`, the fixed judgments `AC-tests`, `AC-docs`, the reviewer
template's last paragraph (Decision 11); R-068's wake, toast, status and alert texts (`escalation`); R-163 the
egress list's two hosts (no message).

## 6. Findings closed (`plan.md` → `## Tickets` → Sources)

| Ticket | A-NNN | Other sources | `audit.md` (Status; Decision) |
|---|---|---|---|
| R-139 | — | T-42, T-34, D-153, D-092, D-196 | — |
| R-061 | A-048 | T-12, D-198 | A-048: known; fix (tickets and board a core spec module) |
| R-140 | A-048 | T-12, D-198 | as R-061 |
| R-141 | — | D-178, D-199 | — |
| R-142 | A-025 | D-201 | A-025: new; fix (code agents run from root-owned directories) |
| R-144 | — | D-203, D-202, D-205, D-055 | — |
| R-062 | A-014 | T-11, T-03, D-210 | A-014: known; fix (`maxJobs` in `limits.json`) |
| R-152 | A-030, A-059 | T-03, D-210 | A-030: known; fix (routes file). A-059: new; fix (limits, timeouts per role in `routes.json`) |
| R-153 | A-014, A-030 | T-03, T-19, D-210, D-214 | A-014, A-030 as above (their "`limen init` asks" amended by D-214 1 (b)) |
| R-154 | A-097 | D-211 | A-097: new; "fix — R-154 (D-211)" |
| R-155 | — | T-22, D-215 | — |
| R-156 | — | T-22, T-34, D-182, D-214, D-215 | — |
| R-157 | — | T-34, D-214, D-215 | — |
| R-158 | A-098 | D-216 | A-098: new (critical); "fix — R-158 (D-216)" |
| R-063 | A-031 | T-06, T-12, D-217 | A-031: known; fix ((1)–(8): typed acceptance, runs, review spawn) |
| R-159 | A-031, A-059, A-015 | T-03, D-121, D-217 | A-031, A-059 as above; A-015: known; fix (L1–L3, review-round limit) |
| R-160 | — | T-10, D-217 | — |
| R-161 | A-099 | D-218 | A-099: new; "fix — R-161 (D-218)" |
| R-162 | A-031, A-059 | D-121, D-219 | as above |
| R-163 | — | D-175, D-223 | — |
| R-164 | A-045 | T-23, T-38, D-224 | A-045: new; fix (`limen spec fix`, `ticket renumber`) |
| R-165 | A-072, A-045 | T-23, T-18, D-224 | A-072: new; fix (`ticket check` checks the board line). A-045 as above |
| R-166 | A-045 | D-224 | as above |
| R-168 | A-100 | D-225 | A-100: new; "fix — R-168 (D-225)" |
| R-064 | A-013 | T-08, G4 | A-013: new; fix (V1 verdict parsed; V2, V3 land) |
| R-065 | A-070 | T-22, D-214, D-215 | A-070: new; fix (`ticket start`/`drop`, land refuses) |
| R-066 | A-045, A-072 | T-23, T-18, T-10, §6, D-224 | as above |
| R-068 | — | T-05, T-15, D-214 | — |

Distinct: A-013, A-014, A-015, A-025, A-030, A-031, A-045, A-048, A-059, A-070, A-072, A-097, A-098, A-099, A-100
(15), in 26 references; 9 tickets cite none (R-139, R-141, R-144, R-155, R-156, R-157, R-160, R-163, R-068). Shared
within stage 6: A-045 (R-164, R-165, R-166, R-066), A-031 (R-063, R-159, R-162), A-059 (R-152, R-159, R-162), A-014
(R-062, R-153), A-030 (R-152, R-153), A-048 (R-061, R-140), A-072 (R-165, R-066). Found during stage 6 and fixed in it:
A-097 (D-211; `audit.md` calls it "Added in rebuild stage 5 (2026-12-04, in the night)", while D-211 counts R-154 in
stage 6), A-098 (D-216), A-099 (D-218), A-100 (D-225).

Also cited by rows outside stage 6 (`## Tickets`, Sources column): A-015 by R-069 (stage 7, planned); A-045 by R-077
and R-167 (stage 8, planned); A-048 by R-007 (stage 1, done) and R-080 (stage 8, planned); A-072 by R-167 (stage 8,
planned); A-025 by R-048–R-050, R-127, R-128, R-130, R-147 (stage 5, done); A-059 by R-036, R-042, R-108 (done). So by
the rows, A-013, A-014, A-030, A-031, A-070, A-097, A-098, A-099 and A-100 have no ticket after stage 6, while A-015,
A-045, A-048 and A-072 do. A-013's Decision (V2, V3: review required for land, land merges the reviewed candidate) and
A-031's land parts are land conditions, which `## Stages` → Stage 6 leaves to stage 7 ("Land itself stays as at
`rebuild-base` until stage 7"); no stage-7 row cites A-013 or A-031 in its Sources (R-071's row: A-012, A-032, G3,
T-40, §7; `## Tickets` → Notes of D-224 cite "A-013 V2" for R-071). This is read from the rows only; no finding is
marked closed anywhere.

Audit status: `audit.md` has no `Final` field at `HEAD` (`grep -n '^- Final' audit.md` finds nothing), though its
Definitions say "stage 6 adds `Final`" and its Polish summary ends "pole Final dojdzie w etapie 6". Every finding
above keeps `Status:` from pass 2 (`new` or `known`) and `Decision: fix …`. A-097–A-100 have their sections (lines
1914, 1941, 1971, 1998) and no row in the `## Findings` table, which ends at A-091 (as A-092–A-096 before them).

## 7. Deployment steps of stage 6 (`plan.md` → `## Deployment` → After stage 6 (a0.6.0))

| Step | Title (one line) | Tickets named |
|---|---|---|
| 6.0 | Before the deployment each project's `routes.json` (seven roles) and `limits.json`'s `maxJobs` reach its published copy by `land-owner`; then deploy a0.6.0 by 0.1–0.3 with the full SHA from gate 5.6 | R-152, R-062 |
| 6.1 | `limen migrate --dry-run` names a missing `maxJobs`, routes file or role entry and an old cap sentence; `limen init` asks nothing (`kept` in each project, `created` in a scratch checkout, no `keeper`; the registry's ACL kept); the gate command set by Adrian through the owner channel; coordinators start on the copy's route; root removes `/etc/limen/coordinator-route.json`; `LIMEN_WORKER_MODEL`, `LIMEN_REVIEWER_MODEL` leave | R-062, R-152, R-153 (D-214), R-165, R-159 (D-217), R-069 (stage 7) |
| 6.2 | The front-matter migration of R-140 with `--dry-run`, then for real; open tickets get a typed `## Acceptance` at their next spawn | R-140, R-063 |
| 6.3 | A review job's final message starts `PASS <sha>`/`FAIL <sha>`; its record holds the verdict and one answer per criterion | R-064 |
| 6.4 | The board migration (D-224): `limen migrate` prints each old prose section of `spec/build.md` with its commit, then commits the generated board; a rerun says `spec/build.md: already generated`; the `git show …^:spec/build.md` recovery (R-164 review round 1, note 1); the report names a `keeper` key Adrian removes | R-164, R-165 |
| 6.5 | In the scratch project a worker job on a ticket with a `Check` reaches `done`; Limen runs the `Check` and the gate command in scopes of their own; `limen show <id>` lists each ID's exit code | R-159 (D-217) |
| 6.6 | After 6.1–6.5, a0.5.0's 5.16 and 5.11 (moved by D-223): the proxy, `egress.ts install`, the profile and `~/.m2/settings.xml`, `limen seat sweep --install`, the coordinators restarted (5.23's open `LOOK`), block `egress`, the reboot and block `reboot`; R-163's two hosts; a further refused host is a PATCH a0.6.1 | R-163 (D-223) |

Named by a 6.x step: 10 stage-6 tickets (R-062, R-152, R-153, R-165, R-159, R-140, R-063, R-064, R-164, R-163) and
R-069 of stage 7. Named by a step of After stage 5 for their a0.6.0 behaviour: R-141 (5.3: "from a0.6.0 the install
prints one `placed Claude Code's native binary …` line and needs no hand link") and R-142 (5.4: "from a0.6.0 a start,
spawn or continuation on any other Node exits 4 with `ENGINE_UNSAFE`"). Not in any step: R-139, R-061, R-144, R-154,
R-155, R-156, R-157, R-158, R-160, R-161, R-162, R-166, R-168, R-065, R-066, R-068 (16). R-156's hook on `main` has no
step yet: its seat check is "a block `publish` line of `seat-check.mjs` and a step after stage 6, by a `Tools:` change"
(`## Tickets` → Notes of D-215, R-156) and `## State` → Next 2 plans that change by day; step 5.15 still says "the hook
on `main` comes with R-065 (D-182 (1))", which D-215 moved to R-156.

Seat column against the steps: R-062's and R-152's rows say 6.1 but 6.0 names them too; R-165's row says `—`, while
6.1 ("no `keeper` since R-165") and 6.4 ("no code reads since R-165") name it; R-063's row says 6.2 (named there);
R-141's 5.3, R-142's 5.4, R-140's 6.2, R-153's 6.1, R-159's 6.1 and 6.5, R-163's 6.6, R-164's 6.4, R-064's 6.3 match.
`## Stages` → Cost and effect per stage, row 6, says "Seat steps 5", while After stage 6 holds 7 (6.0–6.6), and
"27: 9 / 12 / 6" tickets, while `## Tickets` holds 28 stage-6 rows (10 S, 12 M, 6 L; R-168 of D-225 not counted).
`## Stages` → Stage 6's ticket list names R-168 but not R-163 (D-223) nor R-164–R-166 (D-224).

## 8. Night questions (`adrian-rebuild/.night/questions.md`)

The file exists (untracked, 1,952 lines, modified 2026-12-05 15:49). 48 questions (Q-1–Q-13, Q-42, Q-43, Q-91,
Q-104, Q-105, Q-122, Q-123, Q-129–Q-156); none without a resolution: 44 carry `Status: resolved`; Q-11, Q-12, Q-13
keep `Status: open` in their first line and end with "Resolved: `plan.md` → D-065" (as the earlier inventories noted);
Q-156 has no `Status:` line and ends "Answer: 1 (\"usunąłem, przyjmuję rekomendacje\", 2026-12-05, by day); the file is
gone, moved to R-159's `ticket.md` → Decision 16. Resolved."

Stage 6's one question in the file:
- Q-156 (R-159; night of 2026-12-04/05): who removes the untracked `src/commands/criteria.ts` that R-159's implementer
  left (it kept the gate red) → resolved 2026-12-05, D-222 (1) (Adrian removed it himself, option 1).

Asked by day in the conversation, not in the file, each with its decision: Q-157 (`limen-rebuild-81`, `EGRESS_HOSTS`
lacks `platform.claude.com`) → D-223; Q-158 (R-163's voided implementer run) → D-224 (7); the night question N1 of
2026-12-05 → D-224 (8); R-153's, R-065's and R-068's variants sheets → D-214; R-156's, R-157's and R-066's → D-224 (1)–
(5); R-144's `npm pack` consent (twice denied by the classifier, then Adrian's allow-list line, `state-log.md`,
`limen-rebuild-75` and `-77`). After Q-156 no question went to the file: the night of 2026-12-05/06 ended with "No
question went to `.night/questions.md`: each stop was settled by its sources (D-183, D-186) and listed below for
Adrian" (`state-log.md`, its entry); its list is section 2's.

## Counts

| Category | Total |
|---|---|
| 1. Settled points and night defaults | 142 numbered `## Decisions` entries labelled settled by the session or a night under D-183 (or D-183 and D-186) in 27 tickets (R-158's section is empty); 9 of them "sheet" entries confirmed by D-214 (R-153, R-065, R-068) or D-224 (6) (R-156, R-157, R-164, R-165, R-166, R-066); 133 unconfirmed; none overturned. Night defaults: 21 items in 12 tickets: 1 confirmed by Adrian (R-155 Decision 5 (1), D-222 (2)), 2 settled by the session's D-222 (3) (R-153 7, R-159 15 (a)), 3 of the nights of 2026-12-04 with no record of being sent or answered (R-152 7, 8; R-154 2), 15 of the night of 2026-12-05/06 sent and pending (`## State` → Next 3). Plan level: 27 settled decisions or parts in D-196–D-228; D-196 confirmed by D-197, D-215 by D-214 in its own words |
| 2. Items for gate 5.6 or Adrian | 21 tickets with an item in the table; "gate 5.6" written in the files of 10 tickets (R-140, R-142, R-152, R-156, R-157, R-164, R-165, R-166, R-065, R-066), "the stage's gate" in R-062, D-092's gate destination in R-155, R-064, R-065; the session's words for the gate in 7 tickets (R-065, R-156, R-157, R-164, R-165, R-166, R-066), plus R-068 and R-153 by the cost row; (A) 0; State lists: 8 entries route items to gate 5.6 or Adrian, and leave out R-155 OP 5, R-064 OP 6, R-065 OP 6–7, R-164 OP 4, R-140 OP 2 |
| 3. Open points | 142 in 27 `outcome.md` (R-144 has no section): (a) 55 (15 gate, 20 with a named destination that holds no line, 20 naming none), (b) 40, (c) 47; besides, 16 review notes sent onward that are no open point ((b) 11, (c) 5) |
| 4. Unmeasured | 41 items in 23 tickets (R-144, R-154, R-158, R-164, R-168 none); 14 name no M-NN, 2 of them no seat step (R-140 item 2, R-062 item 2); M-01, M-13 at the stage's close for R-063, R-064, R-065 |
| 5. New codes and wordings | 9 sets of texts for the gate (7 named in the tickets, R-068 and R-153 by the cost row), none confirmed; 41 new error codes (refused 33, environment 6, usage 2; `CRITERIA_TIP` and `RUNNER_UNREAD` named in no R-159 text read); 2 codes gone (`ENGINE_MISMATCH`, `GROUP_ROUTE`); 16 rule IDs, not exit codes |
| 6. Findings (A-NNN) | 26 references, 15 distinct; 9 tickets cite none; A-097, A-098, A-099, A-100 found and fixed in stage 6; `audit.md` has no `Final` field ("pole Final dojdzie w etapie 6") |
| 7. Deployment steps | 7 (6.0–6.6), each naming tickets; 10 stage-6 tickets named (and R-069 of stage 7); R-141 and R-142 named by 5.3 and 5.4; 16 tickets in no step; the cost table says 5 steps and 27 tickets (28 rows) |
| 8. Open night questions | 0 of 48 (stage 6: Q-156, resolved by D-222 (1); Q-157 and Q-158 asked by day, D-223 and D-224 (7)) |

Side effect of the gathering, outside the repository: the inventory's scratchpad
(`/tmp/claude-1000/s/854186394764/scratchpad/`) also holds `codes-a0.5.0.txt` and `codes-5b0317d3.txt` (the quoted
strings compared in section 5) and a subagent's `r160.txt` and `head.txt`; nothing in the repository was written.
