<!-- PL: Inwentarz do bramki 5.9 (zamknięcie etapu 9 przebudowy Limena, tag a1.0.0 jeszcze nie założony), zebrany
tylko do odczytu przy `HEAD` `2a5a675d` z plików `ticket.md`, `review.md` i `outcome.md` 56 ticketów etapu 9, z
`plan.md` (D-267–D-284, `## Stages`, `## Deployment` → After stage 9, `## Measurement`, `## State`), z `state-log.md` od
2026-12-12 i z `.night/questions.md`; służy sesji głównej do podsumowania bramki dla Adriana i niczego nie rozstrzyga.
Stan: 106 punktów rozstrzygniętych przez sesje i noce w 43 ticketach (żadnego Adrian nie potwierdził ani nie uchylił),
5 domyślnych decyzji nocnych w 4 ticketach bez odpowiedzi, 231 otwarte punkty ((a) 44, (b) 8, (c) 179) i 87 uwag
recenzji poza nimi, 41 pozycji `unmeasured` (25 bez M-NN), 104 nowe kody błędów i 5 usuniętych, 4 znaleziska A-115–A-118
znalezione i naprawione w etapie, kroki 9.0–9.5 z brakami ich tekstów i żadnego otwartego pytania nocnego. -->

# Gate 5.9 inventory (stage 9)

Read at `HEAD` `2a5a675d` (branch `adrian-rebuild`, 2026-12-19), read-only. When the reading began, the working tree
held two untracked files of another session's gate run, `evidence/gate-time-a1.0.0.md` and
`evidence/context-size-a1.0.0.md`. By its end `evidence/course-5.9.md` had appeared as well. None of the three was read
here. `.night/seat-a1.0.0-runbook.md` does not exist.

Sources:
- `adrian-rebuild/R-NNN-<slug>/` (`ticket.md`, `review.md`, `outcome.md`) of the 56 stage-9 tickets: R-146, R-219–R-260,
  R-264–R-266, R-261–R-263, R-267 and R-081–R-086. Six read-only subagents extracted them, about ten tickets each, and
  spot-checked each outcome against the code and `git log`. The main inventory checked the night defaults, the open
  points it marks (a), the codes, the limits and the steps itself.
- `plan.md`:
  - `## Decisions` D-267–D-284 (lines 3895–4038 and on);
  - `## Stages` (Closing a stage, line 4463; the cost table; Stage 9, line 4612);
  - the 56 stage-9 rows of `## Tickets` (lines 4801 and 4869–4927);
  - `## Deployment` 0.1–0.7 and After stage 9, 9.0–9.5 (lines 6977–7018);
  - `## Measurement` (line 7020) and `## State` (`limen-rebuild-130`'s entry and `Next` 0–8, lines 7266–7353).
- `state-log.md` from `limen-rebuild-109`'s entry (2026-12-12, line 9860) to its end (line 12523). Only the entries were
  read, not the copies of `Next`, except where cited.
- `audit.md` → A-115–A-118 (lines 2395–2500) and the summary rows of the findings that the stage-9 rows name.
- `.night/questions.md` (untracked, ignored) and the file list of `.night/sheets/`.

Checked against the code: the codes the error constructors take, compared between `a0.8.0` (`3eca6de4`) and `HEAD`, with
the first commit of each change found by `git log -S`. The constructors are `refused`, `usageError`,
`environmentError`, `new LimenError({ class, code })` and the seat tools' helpers `usage`, `egressUsage` and
`engineUsage`. Also compared at both refs: quoted `UPPER_SNAKE` strings, the limit registry's names, `FAILURE_KINDS`
and the wake kinds.

Not read: the `## Proof` and `## Fails before` sections beyond the subagents' greps; `evidence/inventories/`; the
sheets' contents; `adrian-rebuild/tools/` beyond `pre-push`'s allowed ref.

Shorthand:
- "OP n" is `outcome.md` → `## Open points` item n. Unnumbered bullets are numbered by order. "R2-OP n" is an open
  point of a round-2 section of the outcome.
- "Rk nn" is `review.md` → Round k, note nn.
- "(n)" or "Dn" is `ticket.md` → `## Decisions` item n.
- Session names are shortened to `-NN` for `limen-rebuild-NN`.

## 1. Points settled by sessions and nights (D-183, D-186) that Adrian may overturn

An item of a `ticket.md` → `## Decisions` counts when either holds:
- it is labelled settled by a session or a night under D-183, alone or with D-186, D-092, D-227 (3) or a plan
  decision;
- it is labelled "Adrian's to overturn" by a session or a night (R-265 D1 under D-092, R-266 D2 with no D-NNN).

Not counted:
- Adrian's answers: R-081 D1 (D-282), R-085 D1 (D-279 (1)), with the sheet's settled list D-279 (1) carries;
- the night defaults of section 2;
- review fixes labelled only by their round, finding or protocol step 6, and gate failures labelled protocol step 4 or
  D-220 (4). These are R-146 D4–D6, R-219 D5, R-220 D3, R-226 D2, R-239 D3–D5, R-240 D5, R-247 D4, R-248 D4, R-249 D1,
  R-250 D1, R-253 D1, R-262 D1–D2, R-265 D3, R-081 D2–D3 and R-084 D3–D4. `state-log.md:10714` calls R-226 D2 "settled
  by this run under D-186, Adrian's to overturn", and `:11623–11625` lists R-249 D1 among the night's settlements
  "under D-183 and D-186".

"Listed" names where a source records that the item went to Adrian. "Confirmed" names a later decision of Adrian's
that confirms it.

- R-146 · `-116`, 2026-12-14 · D1–D3, D-183:
  - D1: what a series, a milestone and the project are; days and hours from the run; a fixed seed;
  - D2: the minimum history and the trial count as limits (5 lands, 10,000 trials);
  - D3, on the implementer's `BLOCKED`: `src/job/forecasting.ts`, not `statistics.ts`; its other points stand.
- R-219 · `-117`, 2026-12-14/15 · D1–D4 and D6:
  - D1 (D-183, D-186, "Adrian's to overturn"): work time is `runs` + `review` + `checks`, summed over every land;
  - D2: the form takes `<n>m`;
  - D3: the basis in `## Estimate`, required at the estimate's first commit, and the list of closed tickets only with
    `--estimate`;
  - D4: the estimate stays optional;
  - D6: the list reads `LIMEN_CONTEXT_ROOT` or `limenRoot(cwd)`; the forecast's and stats' root becomes an open point.
- R-220 · `-117`, 2026-12-15 · D1 (D-183, D-186), D2 and D4 (D-183):
  - D1: the fixed text is written to the job's folder and a new hook sends it;
  - D2: a member's fixed text is its packet but the round, plus its round instruction;
  - D4: a continuation carries its parent's `fixed.md` (G2's accepted risk), and the approach note counts as fixed
    text.
- R-221 · `-118`, 2026-12-15 · D1–D2 (D-183, D-186, "Adrian's to overturn") and D3 (D-183):
  - D1: trap 2 excluded by its harm;
  - D2, on the `BLOCKED`: every round but the final one appends unread findings;
  - D3: four choices, among them `findingsForToolResult` and a hold that reads its pending state without the lock.
- R-222 · `-115`, 2026-12-14 · D1–D2 (D-183, D-186, "Adrian's to overturn"): `maxJobs` the team count plus one and
  `--workers 1`; the fixture commits its generated board (option (a) of the `BLOCKED`).
- R-223 · `-115`, 2026-12-14 · D1 (D-183): seat step 9.3's procedure (a)–(e) (section 8).
- R-225 · `-121`, 2026-12-15 · D1–D4 (D-183, D-186, D-269 (4), (5)):
  - D1: one renderer;
  - D2: how a site becomes a Limen error;
  - D3: an unreadable routes file's step is root writing the copy again;
  - D4: Pi's status ranges.
- R-226 · `-121`, 2026-12-15 · D1 (D-183, D-186): the spool's plain errors are `BAD_DATA`, the seat's invariants
  `INTERNAL` with the stack.
- R-227 · `-122` and night run 4 of D-273, 2026-12-16 · D1–D2 (D-183, D-186, "Adrian's to overturn"):
  - D1: the module is `src/git-names.ts`, and `ROOT_NODE` stays;
  - D2: `seat-check.mjs` imports `SHA1_ID`.
  - Listed: D1 told in `state-log.md:11117`.
- R-228 · `-123`, 2026-12-16 · D1 (D-183, D-186, "Adrian's to overturn") and D2 (D-183): one walk with an owner set,
  and the setup keeps `root` and `rootUid`; the doctor's `.then` handler goes. Listed: `Next` 6 (D1).
- R-229 · `-123` · D1 (D-183, "Adrian's to overturn"): `GITHUB_API` new, `BAD_DATA` and `GITHUB_PRIVILEGED`. Listed:
  `Next` 6.
- R-230 · `-124`, 2026-12-16 · D1 (D-183, "Adrian's to overturn") and D2 (D-183): five new codes; the two coverage
  tests. Listed: `Next` 6.
- R-231 · night run 2 of D-273, 2026-12-16 · D1 (D-183, D-186, "Adrian's to overturn"): `STEER_INBOX_FULL` a refusal
  raised in steer's validate.
- R-232 · the same run · D1 (D-183, D-186, "Adrian's to overturn"): `again` is `string | null`, default `null`.
- R-233 · `-121`, 2026-12-15 · D1 (D-183): the parts stay in `hook/wake.ts`, the state one type.
- R-234 · `-122` and `-123`, 2026-12-16 · D1–D6 (D-183, D1 and D3 also D-186; D1–D3 "Adrian's to overturn"):
  - D1: the hooks' sinks;
  - D2: R-234 depends on R-235;
  - D3: `bestEffortSync`, unawaited promises, and `EEXIST` read as a condition;
  - D4–D6, round 1's findings: a hand-over that never loses a patch, `bestEffortSync` for side channels only, and the
    nine `EEXIST` handlers listed.
  - Listed: `Next` 6 (D3–D6).
- R-235 · `-122`, 2026-12-16 · D1 (D-183, D-186, "Adrian's to overturn"): a deadline notice's race ends
  `STATE_CHANGED`.
- R-236 · `-123` and `-124`, 2026-12-16 · D1–D4 (D-183; D1–D3 also D-186 and "Adrian's to overturn"):
  - D1: each caller reports `removeTrash`'s failure;
  - D2: a waiting wrapper reads the queue strictly;
  - D3: the scan reads `EEXIST`/`ENOTEMPTY` as one condition;
  - D4: three trash-sink tests.
  - Listed: `Next` 6 (D3–D4).
- R-239 · `-124` and the night run of D-274, 2026-12-16 · D1–D2 (D-183): the `CODE:` tests are coverage; "whatever
  their code" means the declared codes. Listed: `Next` 6 ("R-239 Decisions 2–5", the night's).
- R-240 · `-120`, 2026-12-15 · D1–D4 (D-183; D3 also D-186, "not asked, since the sources settle it"):
  - D1: the counted handlers;
  - D2: `appendFile` a write;
  - D3: `missingPath` an absence check;
  - D4: count ratchets name no file.
- R-241 · `-118`, 2026-12-15 · D1 (D-183, D-270 (2) (d)): the placement of the s1, s2 and s10 tests.
- R-242 · `-118` · D1–D3 (D-183): the targets; the openings not rewritten; the readers of appended files read only
  whole lines.
- R-243 · `-119`, 2026-12-15 · D1–D2 (D-183): the placement; the shared setup in `test/plant.ts`.
- R-244 · `-119` · D1–D4 (D-183; D4 also D-186, "not asked"):
  - D1–D3: the placement, shared `before` runs, and no 12-second hold;
  - D4, on the `BLOCKED`: a test knob `LIMEN_LOCK_WAITERS` in `src/lock.ts` and `src/config.ts`, a change of `src/`
    in a tests ticket.
- R-245 · `-120`, 2026-12-15 · D1–D3 (D-183; D2 also D-186):
  - D2 keeps both registry contention tests, where D-270 (3)'s open point 3 said R-245 "compares the two tests and
    keeps one";
  - D1 and D3: the placement and one plant per test.
- R-246 · `-125`, 2026-12-16, and the night of D-274, 2026-12-17 · D1–D4 (D-183; D4 also D-186 and D-276):
  - D1–D3: the kept helpers, the lock race, and no exception;
  - D4: the cleanup failure becomes A-118 and R-252.
  - Listed: `Next` 6 (D1–D3, with D-275); `state-log.md:11623–11625` (D4).
- R-247 · `-125` and the night of D-274 · D1–D3 (D-183; D3 also D-186 and D-277):
  - D1: the doctor fixture plan, superseded by D3;
  - D2: `picture serve`'s served answer;
  - D3: `github doctor` stays listed, and R-253 is new.
  - Listed: `Next` 6 (D1–D2); `state-log.md:11623–11625` (D3).
- R-248 · `-125` and the night of D-274 · D1–D3 and D5 (D-183; D5 also D-227 (3), "Adrian's to overturn"):
  - D1–D3: shared `before` runs, and `fails-before.mjs` first run, then not;
  - D5: a third round restores the `GROUP_ALLOWANCE` check.
  - Listed: `Next` 6 (D1–D2); `state-log.md:11623–11625` (D3–D5).
- R-252 · `-126`, 2026-12-17 · D1 (D-183, D-186, D-133's method, "Adrian's to overturn"): a `WRAPPER_NOT_READY`
  measured, not rerun. Listed: `state-log.md:11764–11765` ("nothing of it waits for his answer").
- R-254 · the night of D-279, run 1, 2026-12-17 · D1 (D-183, D-186, "Adrian's to overturn"): the style guide's override
  bullet removed. Listed: planned in the night's `Next` 0 (`state-log.md:11895–11896`); no entry records the sending.
- R-255 · `-127`, 2026-12-17 · D1 (D-183, D-186, "Adrian's to overturn"): two catch-alls narrowed, two kept.
- R-256 · `-127` · D1 (D-183, D-186, "Adrian's to overturn"): the cast scan counts typed returns too.
- R-258 · `-128`, 2026-12-18 · D1 (D-183, D-186, "Adrian's to overturn"): the clock's design (the inventory's A with
  D's shape).
- R-259 · `-127` and the night of D-279, run 2, 2026-12-17/18 · D1 (D-183, D-186) and D3 (D-183, round 1's fixes; both
  "Adrian's to overturn"): the names `test/test-project.ts`, `testProject()` and `TestProject`; round 1's five fixes.
  Listed: `Next` 0 (D3, about 11:00 on 2026-12-18).
- R-260 · `-127`, 2026-12-17 · D1 (D-183, D-186, "Adrian's to overturn"): an older Limen's files read in both forms,
  Picture's map rewritten by `limen migrate`.
- R-264 · `-128`, 2026-12-18 · D1–D6 (D-183; D1–D2 also D-186; D3 also D-092; each "Adrian's to overturn"):
  - D1–D2: the peak CPU share on real time, and the criteria grace moves here;
  - D3: R-258's notes;
  - D4: AC-2's correction;
  - D5: round 1's fixes;
  - D6: a failed grace clock ends the scope.
- R-265 · `-128` and `-129`, 2026-12-18 · D1 (D-092, "Adrian's to overturn") and D2 (D-183, "Adrian's to overturn"):
  the Check grace test on the clock; `settle` takes `"0s"`.
- R-266 · `-129`, 2026-12-18 · D1 (D-183) and D2 (R-265's notes, "Adrian's to overturn"): the scan does not count a
  `"0s"` settle; three fixes.
- R-082 · `-127` and the night of D-279, run 2, 2026-12-17/18 · D1–D5 (D-183; D1 also D-186; D2 "settled as 1"; each
  "Adrian's to overturn"):
  - D1: `SYSTEM_FAILED`;
  - D2: no `check.mjs` line;
  - D3: R-256 OP3 taken, OP1 left;
  - D4: `CHECK_FAILED` for `tar`, the final exception lists, and two git reads left to the gate;
  - D5: round 1's fixes.
  - Listed: `Next` 0 (D3–D5).
- R-083 · `-116`, 2026-12-14 · D1 (D-183, D-270 (3)): a folder of `hook/`, `seat/` or `bin/` is a subject.
- R-084 · `-116`, 2026-12-14 · D1, D2 and D5 (D-183): the scans cover `seat/` and `bin/`; the debt words; fact 5's
  missed sites.
- R-085 · `-127`, 2026-12-18 · D3 (D-183, D-186, "Adrian's to overturn"): a fresh implementer fixes the `tsc` error.
  Listed: `Next` 0.
- R-086 · `-118`, 2026-12-15 · D1–D5 (D-183; D1 and D4 also D-186 and "Adrian's to overturn"):
  - D1: R-151 OP 1 goes to step 9.1;
  - D2: `check-wake-runs` is 5;
  - D3: the group entries count Limen's texts;
  - D4: the source comment `removed by R-086 (T-07)`;
  - D5: three technical choices.
- No entry: R-224, R-237, R-238, R-251, R-257, R-261 and R-263 have empty `## Decisions`; R-267 rests on D-282 (3).
  R-249, R-250, R-253, R-262 and R-081 hold only uncounted items.

Totals: 106 items in 43 tickets. None is confirmed by a later decision of Adrian's, and none is overturned.

Listed to Adrian, as the sources record it, with no answer recorded:
- `Next` 6, "Open, none blocking", at `HEAD`: "his confirmation of":
  - R-227's night defaults;
  - the day's choices "settled under D-183": R-234 D3–D6, R-228 D1, R-229 D1, R-230 D1–D2 and R-236 D3–D4;
  - the night's (R-239 D2–D5);
  - D-275 "with the tickets' own": R-246 D1–D3, R-247 D1–D2 and R-248 D1–D2.
  That makes 18 counted items still waiting.
- `Next` 0: "The night's settlements (R-259 Decisions 2 and 3, R-082 Decisions 3–5, R-260 Decision 2, R-085 Decisions 2
  and 3) were listed to Adrian at about 11:00 on 2026-12-18; he answered nothing yet on them."
- `state-log.md:11623–11625` and `:11764–11765`: the night of D-274's settlements and R-252 D1 were listed; "nothing of
  it waits for his answer".
- No line records a listing for the other day decisions of `-115`–`-121` and `-126`–`-130` (R-146, R-219–R-226, R-233,
  R-240–R-245, R-255–R-258, R-264–R-266, R-083, R-084, R-086, and R-227 D1–D2). Most of them are labelled "Adrian's to
  overturn".

Plan level, not counted above:
- Adrian's own:
  - D-267 (1)–(6) (Q-176–Q-180 and the bulk confirmation of stage 8);
  - D-272 (Q-182, V-6), D-273 (Q-183), D-274, D-279 (1) and (3) (Q-184, Q-185), D-282 (Q-186, Q-187, Q-189) and
    D-283 (Q-191).
- Settled by sessions or nights, each "Adrian's to overturn":
  - D-267 (7) (`-114`), D-268 (`-115`), D-269, D-270 and D-271 (`-116`), D-275 (`-125`), D-276 and D-277 (the night of
    D-274), D-278 and D-280 (`-127`), D-281 (`-128`) and D-284 (`-129`);
  - the session's parts of D-279 (2) (R-259, D-183) and of D-282 (1)–(2) (D-183).
- Confirmed in substance: D-272 accepts V-6's wording, which R-220's `ticket.md` left to Adrian.
- Corrected by a session, not by Adrian: D-280's prose (R-260 before R-085), 2026-12-18.
- No decision confirms stage 9's points in bulk, as D-246 (2) and D-267 (6) did for stages 7 and 8.

## 2. Night defaults (D-054 (2))

Night of D-273 (2026-12-15/16, four runs: R-226, R-233, R-231, R-232, R-235, R-227):
- R-227 D3 and D4, night run 4, "night default, for Adrian to confirm in the morning, D-054 (2) (b)":
  - D3: `seat-check.mjs` imports `PROJECT_NAME` from `src/git-names.ts`;
  - D4: it imports `ROOT_NODE` from `engine-install.ts` and drops its own copy and a stale citation.
  - `ticket.md:160`, `:169` and the PL header say "do potwierdzenia przez Adriana".
  - Listed by `-123` (`state-log.md:11304–11305`) and in `Next` 6. No answer.

Night of D-274 (2026-12-16/17, two runs: R-237, R-239, R-238, R-246, R-247, R-248, R-249): "No night default" in each
entry. The night's choices are labelled D-183 and D-186 (section 1).

Night of D-279 (2026-12-17/18, three runs: R-254, R-257, R-255, R-256, R-259, R-082, R-260, and R-085 cut by the limit):
- R-259 D2 (2026-12-17, run 2), "under D-183 and D-054 (2) (b), an internal mechanism; Adrian's to overturn":
  `role-context.mjs` loads `test/test-project.ts`, with `test/plant.ts` for older refs.
- R-260 D2 (2026-12-18, run 2), "under D-054 (2) (b) and D-183, internal names": `src/project/limen-package.ts` and
  `src/job/group-registry.ts`.
- R-085 D2 (2026-12-18, run 2), "under D-183 and D-054 (2) (b), a test-data choice": the tests' own example values
  take T-18's word; values that stand for older data stay, listed by their constant.
- All three are listed in `Next` 0 (about 11:00 on 2026-12-18). No answer.

Night of D-283 (2026-12-18/19): R-266 only, ended `cannot-wait` with nothing committed. No night default.

Totals: 5 items in 4 tickets (R-227 2, R-259 1, R-260 1, R-085 1). Each is (b) of D-054 (2). All are listed, and none
is answered.

## 3. Items named for gate 5.9 or for Adrian

Named "gate 5.9" in the sources:
- R-223 D1 (`ticket.md:118–119`): "The deployment's runbook at gate 5.9 writes these as paste-ready commands" (9.3's
  (a)–(e)). No runbook exists.
- Step 9.0: "the full SHA from gate 5.9".
- The cost table's row 9 expects four decisions:
  - gate 5.9;
  - the docs and `SECURITY.md` text (R-081), answered by D-282;
  - the final help (R-085), answered by D-279 (1);
  - V-6's new wording (D-267 (3)), answered by D-272.
- D-259: the course check at gates 5.8 and 5.9 and at the close. Closing a stage step 2 sends it to
  `evidence/course-5.9.md`, which now exists, untracked (not read).
- D-282 (3), R-267 and step 9.4: "at the closing gate, after `a1.0.0`, `main` fast-forwards to it, done by the session
  after Adrian's explicit yes at that gate, with a one-time exception of the `pre-push` hook in a `Tools:` commit with
  its test". No such commit exists: `.git/hooks/pre-push` allows only `refs/heads/adrian-rebuild`, line 11.
- No ticket file says "the stage's gate", "texts for the gate" or "the session's words".

For Adrian:
- His seat acts in the steps:
  - 9.5: turn on private vulnerability reporting;
  - 9.0: stop and start the research runner's timer around `deploy.ts`;
  - 9.3 (e): the owner channel's `land-owner` for `team-1`'s route and `maxJobs` 4;
  - 9.4: his yes to the fast-forward of `main`;
  - `Next` 4: repeat `seat-check.mjs reboot`, which waits since a0.8.0's deployment.
- Docs to read: R-263's Risk and outcome say Adrian reads the changed seat docs at the next deployment (phase 4's
  logins, phase 5's `main`, Upgrade's research timer, the GitHub module setup). No step names it.
- The projects' resumption: D-113 keeps them paused until "Adrian's word at a time he picks"; D-268 says "until
  a1.0.0". No step after 9.0 says whether a1.0.0 ends the pause. M-03–M-09 and M-11 of 9.1 need landed work.
- Stray files, `Next` 5 and 1 (the sessions may not `rm`). Checked at the end of this reading:
  - `~/.cache/limen-rebuild-gate/r264-before-01GQPp` exists (2026-12-18). The folder holds 1,030 entries; `Next` 1 says
    the cut gate of 2026-12-18 may have left test projects there and in the system temp folder.
  - `/tmp/r214-round2-fails-before.txt` exists (13,660 bytes, 2026-12-11), as does `/tmp/limen-board-probe-T9rRJX/`
    (2026-12-14).
  - `/tmp/r227-check.txt` (`state-log.md:11189`) is gone.
  - Ignored and harmless by `Next` 5: under `node_modules/.rebuild-review/` the implementers' files of R-226, R-231,
    R-239, R-249, R-252 (`.status-head-0`–`-9`), R-254 (`r254-explore.mjs`) and R-266 (22 `R-266-after-*.ts` and
    `R-266-probe.ts`).
- Still open in `Next` 6:
  - his answer on the Q-NNN numbering;
  - the confirmations of section 1;
  - synchronizer's and ledger's uncommitted deletion of `.pi/extensions/limen.ts`;
  - synchronizer's F026 docs and its Q-001.
- Answered by Adrian during stage 9:
  - D-267 (Q-176–Q-180, about 21:40 on 2026-12-12);
  - Q-181 (a), the research account's name, at a0.8.0's step 8.2 (`state-log.md:10203`; no D-NNN);
  - D-272 (Q-182), D-273 (Q-183), D-274 (the night of 2026-12-16/17), D-279 (Q-184, Q-185), D-282 (Q-186, Q-187, Q-189)
    and D-283 (Q-191);
  - R-219's "zatrzymaj pracę …" and "działaj dalej" (`state-log.md:10383–10384`);
  - R-258's reviewer reply saved with his "tak" after the auto-mode check refused it (R-258 `review.md:16–18`).
- Cost table, row 9: "56: 9 / 46 / 1", pair "2: R-081 and R-085 (night, D-054 (3))", seat steps "4". At `HEAD`:
  - 56 rows, 9 S, 46 M and 1 L (R-260), all `done`;
  - R-081 and R-085 `pair`, `night`;
  - `Mig.` yes: R-260 and R-085;
  - API `pi`: R-220, R-221, R-223;
  - six steps are written (9.0–9.5), not four.
- Row details the outcomes contradict:
  - Seat `—` on R-267 and R-081, though 9.4 and 9.5 name them as their seat proof;
  - Seat `—` on R-146 and R-086, though their outcomes name 9.1;
  - Seat `—` on R-222, R-228 and R-251, though their outcomes name 9.2 or 9.3;
  - Seat `—` on R-260 and R-085, both `Mig.` yes, though their outcomes ask for a `limen migrate` run on the seat.
  - Only R-220, R-221 (9.2) and R-223 (9.3) carry a step.

## 4. Open points

Marks:
- (a) a later fix the code still needs. Stage 9 is the last stage, so it holds every point still true at `HEAD` that
  asks for a change of code, tests, docs or the rebuild's tools and that no done ticket took.
- (b) a seat check: only the seat or a real engine, remote or project can show it.
- (c) a note: closed later (the taker named), accepted with a reason, or informational.

"= Rk nn" marks a review note that is the same point; it is counted once, as the open point. Every (a) below was found
still true at `HEAD` by a subagent's check or by this reading.

R-146 (2 rounds, 7 notes)
- OP1 · c · closed by R-219 (`readJobRecords`) · the forecast priced every transcript.
- OP2 and OP4 · c · settled by D4 and D5 (= R1 n1, n2).
- OP3 · c · a ticket given twice counts once.
- OP5 · a · none (D-092) · `FORECAST_NO_HISTORY` counts only parsed lands and does not name what it could not read
  (= R2 n1).
- OP6 · a · none (D-092) · the forecast drops `readTickets`' diagnostics, so a malformed `milestone:` or `estimate:`
  leaves a ticket out silently (= R2 n2).

R-219 (2 rounds, 8 notes)
- OP1 · c · taken by R-237 · a damaged record made every `ticket new` refuse (= R1 n2).
- OP2 · c · closed by D5 (b) (= R1 n5).
- OP3 · b · seat, no step · the list and the estimates' error on a real history (M-06).
- R2-OP1 · a · none · `limen forecast` and `limen stats` read `limenRoot(cwd)` alone (`src/job/forecasting.ts:92`,
  `src/job/statistics.ts:287`), so in a job's worktree outside a group they read the worktree (= R2 n2).
- R2-OP2 · a · none · a job's project root is spelled three ways; the `??` forms take an empty `LIMEN_CONTEXT_ROOT` as a
  root (= R2 n1).

R-220 (2 rounds, 9 notes)
- OP1 · c · closed by D3 (= R1 n1).
- OP2 · b · 9.2 · after a compaction the bridge also resends the pending request, so the preamble may appear twice
  (= R1 n4).

R-221 (1 round, 4 notes)
- OP1 · c · no template sentence explains `findingsForToolResult` (T-09: a prompt sentence last; 9.2 shows whether
  one is needed).
- OP2 · c · the cost of the lock-free reads.

R-222 and R-223: no `## Open points` section.

R-224 (1 round, 5 notes)
- OP1 · c · a land that moved nothing shows no `diff:` (= n5).
- OP2 · a · none · a `ticket done` marker prints `at <day>T00:00:00.000Z` (cosmetic).
- OP3 · c · a gone workspace repository's class 4, as for every job (= n4).

R-225 (1 round, 5 notes)
- OP1 · c · taken by R-226 and R-249 · `namedRoot` and `checkAccount` ended exit 5.
- OP2 · c · a `WRAPPER_NOT_READY` flake under gate load.

R-226 (2 rounds, 5 notes and the main session's finding)
- OP1 · c · taken by R-249 · `namedRoot`'s second read.
- OP2 · c · `ChannelFailure` kept with R-249's reason.
- OP3 · c · a queued request's slug is left out of journal lines.
- OP4 · c · fixed by R-228 · a doctor test failed under plain `/tmp`.
- OP5 · c · an ignored stray file.

R-227 (1 round, 4 notes)
- OP1 · b · no step · the main watcher against a real SHA-256 remote was never run (= R1 n3).
- OP2 · c · fixed by R-228 (as R-226 OP4).
- OP3 · c · `src/project/git.ts:204`'s `/^commit [0-9a-f]+$/` takes any length.
- OP4 · a · none · `adrian-rebuild/tools/seat-check.mjs` keeps its own SHA-1 patterns and `refs/heads/main`
  (= R1 n2). It is a rebuild tool, not Limen's code.
- OP5 · a · none · `ROOT_NODE`'s doc comment lists its readers (`src/platform/engine-install.ts:91–97`) (= R1 n4).

R-228 (1 round, 7 notes)
- OP1 · b · 9.2 · a doctor read failing with `EACCES` now ends the run (= R1 n7).
- OP2 · b · 9.2 · the release line walks `/opt/limen/.git` and `node_modules`.

R-229 (1 round, 4 notes)
- OP1 · c · closed by R-230.

R-230 (1 round, 4 notes)
- OP1 · a · none · `validateClaimJob` keeps its own `BAD_CLAIM`, `BAD_ROOT` and `GITHUB_CLAIM_MISMATCH` sites
  (`src/integrations/github-claims.ts:370–387`).
- OP2 · c · a stale handoff gate still makes `resolve` refuse (older behaviour).
- OP3 · a · none · disconnect takes no lock; the test comment "as a disconnect removes it" claims too much
  (`test/integrations/github-claims.test.ts:176`) (= R1 n2).
- OP4 · a · none · the limit `github-answer-characters` names `recordNoJobAnswer`, where the check sits in
  `validateNoJobAnswer` (`src/limit-registry.ts:309`) (= R1 n4).

R-231 (2 rounds, 6 notes)
- OP1 · c · closed by R-082 · the `as GroupRun` cast (= R1 n2).
- OP2 · c · closed by R-235 (= R2 n1).
- OP3 · c · closed · the docs name the new codes.
- OP4 · c · a share waits for the launch lock (= R1 n3).
- OP5 · c · ignored stray files.
- OP6 · c · no environmental failure.

R-232 (2 rounds, 4 notes)
- OP1 · c · an empty `.limen/` after `STATE_CHANGED` (= R1 n4).
- OP2 · a · none · `installMainGuard` reads the hook's place again after apply's re-check, so a foreign hook then gives
  `REFUSED_AFTER_VALIDATE` after writes.
- OP3 · a · none · `renumberOperation` builds the ticket-number lock path by hand (`src/spec/ticket-moves.ts:729`).
- OP4 · a · R-081 for the docs · the codes are named now, but `docs/seat/agent-setup.md:149` still cites
  `src/project/setup.ts:39,91`.
- OP5 · c · no environmental failure.

R-233 (1 round, 4 notes)
- OP1 · c · closed by the review's word diff.
- OP2 · c · closed by R-234.

R-234 (2 rounds, 8 notes)
- OP1 · c · `observeAdvisories` never observes with the registration read (= R1 n2).
- OP2 · c · D1's Revisit-when · one refusal entry per process.
- OP3 · c · closed by R-251 · log first, then the record (= R2 n1, n2).

R-235 (1 round, 4 notes)
- OP1 · c · closed by R-251 · the last `throw new Error(`.
- OP2 · c · the N4 record loses the read's own text (= R1 n1).
- OP3 · c · closed by R-237.
- OP4 · c · the research run's notice is unchanged.

R-236 (2 rounds, 5 notes)
- OP1 · c · a criteria run's late trash failure reaches only the log.
- OP2 · a · "the next ticket that edits `src/runtime/reap.ts`" (R-251 and R-264 edited it without taking it) · the
  claim release in reap's `finally` can replace the reap's own error (`src/runtime/reap.ts:170`) (= R1 n2).
- OP3 · c · closed by R-237 (= R2 n1).

R-237 (1 round, 8 notes)
- OP1 · b · no step · whether the poller's account can read every file of a worker's job folder, now that
  `readJobFile` throws `EACCES`.
- OP2 · c · the step's git read per damaged record (= R1 n5).
- OP3 · c · closed by R-238 (`REPO_MISSING`) (= R1 n1).
- OP4 · c · closed by R-251 (= R1 n6).

R-238 (1 round, 7 notes)
- OP1 and OP2 · c · closed by R-082.
- OP3 · c · `commandName` gives "" when `ps` fails (accepted).
- OP4 and OP5 · c · notes.
- OP6 · a · none ("No ticket of the plan rewrites the closer") · the detached closer's rejecting sink ends it before
  its retry, and the comment "after its close" is false for that path (`src/integrations/herdr.ts:64–66`) (= R1 n2).
- OP7 · c · closed by R-255 (= R1 n1).

R-239 (2 rounds, 11 notes)
- OP1 and R2-OP2 · c · ignored stray files.
- OP2 · c · 37 tests and 6 plants added.
- R2-OP1 · c · closed by R-256.

R-240 (2 rounds, 8 notes)
- OP1, OP2 and OP4 · c · notes on the scan's reach and the map.
- OP3 · c · closed by R-082.

R-241 (1 round, 6 notes)
- OP1 · c · closed by R-246 (its remainder is R-246 OP5) (= R1 n3).
- OP2 · c · shadowed names (= n5).
- OP3 · c · `taste.md` and `audit.md` point to deleted files (= n6).
- OP4 · c · for `fails-before`.

R-242 (1 round, 5 notes)
- OP1, OP2 and R2-OP1 · c · closed by R-246.
- OP3 · c · a temp folder possibly left in the gate's private `TMPDIR`.
- OP4 · c · for `fails-before`.

R-243 (1 round, 5 notes)
- OP1 · c · closed by R-246.
- OP2 · c · `communication.test.ts`'s opening line (= n3).
- OP3 · a · "R-248's", which did not take it · the steer test still asserts delivery and the late-steer refusal
  together (`test/cli/steer.test.ts:160`).
- OP4 · c · for `fails-before`.

R-244 (1 round, 4 notes)
- OP1–OP3 and OP5 · c · notes.
- OP4 · c · closed by R-246 (= n4).

R-245 (1 round, 3 notes)
- OP1 and OP2 · c · closed by R-246 (= n1).
- OP3–OP6 · c · notes.

R-246 (1 round, 9 notes; each carried here or to R-082)
- OP1 · c · taken by R-258.
- OP2 and OP3 · c · taken by R-257 (= R1 n7, n6).
- OP4 · c · a 1 s idle tail (= R1 n2).
- OP5 · a · none · `test/cli/github.test.ts:734` and `:1094` keep two shell fakes of Herdr's `agent prompt` (T-25). The
  names part is c.
- OP6, OP7 and OP9–OP11 · c · notes (= R1 n3–n5, n8, n9).
- OP8 · c · overtaken by R-264 (= R1 n1).

R-247 (2 rounds, 10 notes)
- OP1 · c · closed by R-253.
- OP2–OP4 · c · notes (= R1 n4).
- OP5 · a · "the main session decides", with no decision recorded · a third copy of the live stand-in child
  (`test/job/steer-delivery.test.ts:41`) (= R2 n2).

R-248 (3 rounds, 10 notes)
- OP1 · a · "the main session decides", with no decision recorded · the group run still checks
  `GROUP_EXTENSIONS_PARENT`'s words inline (`test/cli/group.test.ts:2405`). The `GROUP_ALLOWANCE` half stays by D5.
- OP2 · c · the bite runs restored `src/`.

R-249 (2 rounds, 12 notes)
- OP1–OP4 · c · closed or reasoned (OP3 by R-255).
- OP5 · a · "R-082", which did not take it · the sweep units' check and the proxy start wrap every non-Limen error as
  `STEP_FAILED`, a defect included (`seat/sweep-units.ts:87–95`, `seat/egress-proxy.ts:441–465`) (= R1 n5).
- OP6 · a · none · `orWatchFailure`'s comment claims its type forces a read (`seat/main-watch.ts:172`) (= R2 n1).
- OP7 · a · none · `seat/registries.ts`'s header omits the skipped closed registry (= R2 n2).

R-250 (2 rounds, 8 notes)
- OP1, OP2, OP4 and OP6 · c · notes.
- OP3 · a · "R-082", which did not take it · `typedRefusal` returns any failure as `BAD_DATA`, a defect included
  (`src/integrations/coordinator-refusals.ts:186–192`).
- OP5 · c · closed by R-255.
- OP7 · a · none · `ownedText` returns any open failure as `GITHUB_SETTINGS`
  (`src/integrations/github-settings.ts:83–89`).

R-251 (1 round, 6 notes)
- OP1, OP4 and OP5 · c · notes.
- OP2 · b · no step (`migrate --dry-run` names it) · a seat run file that lacks a field now fails as `GROUP_RECORD`.
- OP3 · c · closed by R-255.
- OP6 · a · none · `entryText` stats and then reads, so a removed entry fails `limen stats --signals`
  (`src/job/steer-inbox.ts:162–165`) (= R1 n4).

R-252 (1 round, 3 notes)
- OP1 · c · closed by R-257 (= R1 n3).
- OP2 · c · the steering hook's sweep is unchanged.

R-253 (1 round, 3 notes)
- OP1–OP3 and the closing paragraph · c · the fixture's ACL, uid 0, two FIX texts, and the mutation evidence
  (= n1, n2).

R-254 (1 round, 5 notes)
- OP1 and OP2 · c · notes.
- OP3 · a · none · `src/picture/frontmatter.ts`'s header names only `picture-model.ts` as its caller;
  `picture-check.ts` and `ticket-map.ts` also call it.
- OP4 · c · the stray `r254-explore.mjs` (= n5).

R-255 (1 round, 5 notes)
- OP1 · a · none · four git reads of `src/project/git.ts` still turn a failed read into "no answer": `gitCommonDir`
  `:109`, `mergeBase` `:619`, `firstParent` `:982`, `commitDiffstat` `:1180`; `headRef` is the fifth, "nothing open".
- OP2 · a · none (D-092) · the git runner's throw for a missing repository folder escapes `branchLandSync` (= R1 n1).
- OP3–OP5 · c · notes (`CRITERIA_TIP` named by no test or doc, borderline).

R-256 (1 round, 2 notes)
- OP1 · c · accepted by R-082 with its reason (= R1 n1).
- OP2 · c · a note.
- OP3 · c · closed by R-082 (= R1 n2).

R-257 (1 round, 5 notes)
- OP1 · a · none (D-092) · the research runner still decodes with `setEncoding("utf8")`
  (`src/research/engine-run.ts:569`) (= R1 n5).
- OP2 · c · 4-byte letters.

R-258 (1 round, 4 notes)
- OP1–OP2 · c · notes (= R1 n3).
- OP3 · c · closed by R-264–R-266.

R-259 (2 rounds, 9 notes)
- OP1 · c · closed by R-085.
- OP2 · c · two `heldProject` copies in tests.

R-260 (1 round, 7 notes)
- OP1 and OP2 · c · closed by R-081's docs and R-085 (= R1 n5).
- OP3 · b · no step · each project whose Picture map an older Limen wrote must run `limen migrate` once; until then
  `picture build --strict` and `ticket new --touches` refuse `node.older-kind`.
- OP4 · c · the schema stays `architecture-map/1`.
- OP5 · a · none · `node.older-kind` names `limen migrate`, which never rewrites a map read by `picture build --dir`
  (= R1 n3).
- OP6 · a · none, guessed · with Picture off, `limen migrate` still reads `.limen/picture`, so an unreadable map folder
  stops the whole migration (= R1 n4).

R-261 (1 round, 5 notes)
- OP1–OP7 · c:
  - OP1: `templates/registers/specs.md:10`'s hand copy of the grammar, which no staleness test covers;
  - OP3 and OP4: closed by R-262 D1 and R-081;
  - OP7: the unmeasured item.

R-262 (2 rounds, 7 notes)
- OP1 · c · closed by R-081 D3 (= R2 n1).
- OP2–OP4 · c · notes (OP4 = R1 n4).

R-263 (1 round, 3 notes)
- OP1 · c · the old-word fixture test checks three things (= R1 n1).

R-264 (2 rounds, 11 notes)
- OP1–OP8 · c, tests only or closed (OP7 by R-265):
  - OP2, borderline: group members' `LIMEN_TIMEOUT_MS` and `group start`'s deadline still come from `Date.now()`
    (`src/job/group-control.ts:471`);
  - OP8: a reap whose test clock fails sends no KILL (= R2 n5).

R-265 (1 round, 4 notes)
- OP1–OP4 · c (OP3 closed by R-266):
  - OP1 and OP2, borderline: `limen status`'s "waiting …", the footer's "queued …" and `queuedLine` still read
    `Date.now()` (test-only skew).

R-266 (1 round, 5 notes)
- OP1–OP8 · c:
  - OP1: the 22 `child_process` `timeout` sites;
  - OP7: ignored stray files;
  - OP8: = R1 n1–n3.

R-267 (1 round, 2 notes)
- OP1 · a · none ("no ticket of stage 9 rewrites `seat/deploy.ts`") · `seat/deploy.ts:288`'s usage error still says "the
  full SHA from the stage's gate summary", and `:125` points at `adrian-rebuild/plan.md`, `## Deployment`, step 0.3,
  material of the rebuild branch (= R1 n1).

R-081 (1 round, 4 notes)
- OP1 · c · `SECURITY.md`'s links into `adrian-rebuild/audit.md` do not resolve in a package (the package is private).
- OP2 · c · AC-6 met.
- OP3 · c · A-061 named without a link (= n1).
- OP4 · a · none · `CONTRIBUTING.md:33` leaves `coordinator-refusals.ts` (and `secret-scan.ts`) out of
  `src/integrations/` (= n2).

R-082 (2 rounds, 18 notes)
- OP1 · a · "left for the gate's placement (D-092)" by D4 (c) · `src/job/landing.ts:1254` reads `git grep -c`'s stdout
  with no status check, so a failed grep counts 0.
- OP2 · a · the same · `src/spec/series.ts:146` reads `for-each-ref`'s stdout unchecked.
- OP3 · c · `ABORT_ERR` would end `SYSTEM_FAILED` (observed, no path; borderline).
- OP4 · c · a non-Error throw with a code (= R1 n12).
- OP5 · a · none · `seat/tool-outcome.ts`'s `failureOutcome` maps a Node system error to `INTERNAL` (exit 5), where
  `limen` gives `SYSTEM_FAILED` (exit 4) (`:59–66`).
- OP6 · a · none · a failed `id` call is `GITHUB_PRIVILEGED`, a refusal, not the environment
  (`src/integrations/github-coordinator.ts:17–22`, `github-poller.ts:1482–1483`).

R-083 (1 round, 4 notes)
- OP1 · c · closed by R-084 (= R1 n2).
- OP2 and OP3 · c · notes (the `u1-`, `u4-` and `limen-u10-` temp prefixes stay).

R-084 (2 rounds, 9 notes)
- OP1 · a · none · the comment scan reads only `.ts` and `.mjs`, so the extensionless `bin/limen` is not scanned
  though the test's name claims `bin/` (`test/structure.test.ts:4583`).
- OP2 · c · closed later (`biome.jsonc` and `package.json` name no one).
- OP3, OP6 and OP7 · c · notes.
- OP4 · a · none · the heads of `src/job/spawning.ts` (24 lines) and `src/runtime/coordinator-session.ts` (12 lines)
  exceed "one or two sentences".
- OP5 · a · "R-242's split can change" it, which it did not · the regression lines stand inside the test bodies, not
  above them (`test/hook/wake.test.ts:1989`, `:2113`; T-29 (4)).

R-085 (1 round, 7 notes)
- OP1 · a · "R-081", which kept `docs/` out of scope · `docs/setup.md:469` (and `:466`) still says flags "exit 2 with
  `REMOVED`", a code `src` no longer has, and `docs/commands.md` → "Migrate a project" does not describe the `removed
  name:` lines (= n3; `docs/groups.md` was fixed by R-262).
- OP2 · c · a `not run` reason is read back by its words.
- OP3 · a · none · `/limen <removed command>` in the owner's session toggles the wake display (= n5).
- OP4 · a · none (proven) · a removed flag's pattern can span two commands on one line, so `limen migrate` can name a
  flag of the wrong command (= n2).
- OP5 · a · none, guessed · a git failure in `apply`'s second read, after the migration's writes, ends `GIT_FAILED`
  (= n6).

R-086 (1 round, 3 notes)
- OP1 · c · the literal kept as an independent check. Its cited place `test/s8-groups.test.ts:393` moved with R-244
  to `test/cli/group.test.ts:2215`.

Totals: 231 open points in 54 outcomes; R-222 and R-223 have no section. Marks: (a) 44, (b) 8, (c) 179.

The (a) points, by ticket:

| Ticket | (a) points | Count |
|---|---|---|
| R-146 | OP5, OP6 | 2 |
| R-219 | R2-OP1, R2-OP2 | 2 |
| R-224 | OP2 | 1 |
| R-227 | OP4, OP5 | 2 |
| R-230 | OP1, OP3, OP4 | 3 |
| R-232 | OP2, OP3, OP4 | 3 |
| R-236 | OP2 | 1 |
| R-238 | OP6 | 1 |
| R-243 | OP3 | 1 |
| R-246 | OP5 | 1 |
| R-247 | OP5 | 1 |
| R-248 | OP1 | 1 |
| R-249 | OP5, OP6, OP7 | 3 |
| R-250 | OP3, OP7 | 2 |
| R-251 | OP6 | 1 |
| R-254 | OP3 | 1 |
| R-255 | OP1, OP2 | 2 |
| R-257 | OP1 | 1 |
| R-260 | OP5, OP6 | 2 |
| R-267 | OP1 | 1 |
| R-081 | OP4 | 1 |
| R-082 | OP1, OP2, OP5, OP6 | 4 |
| R-084 | OP1, OP4, OP5 | 3 |
| R-085 | OP1, OP3, OP4, OP5 | 4 |

Of the (a) points:
- outside Limen's runtime code, 16:
  - comments 5 (R-227 OP5, R-249 OP6, OP7, R-254 OP3, R-084 OP4);
  - docs 3 (R-232 OP4, R-081 OP4, R-085 OP1, the last a sentence false at `HEAD`);
  - tests 7 (R-230 OP3, R-243 OP3, R-246 OP5, R-247 OP5, R-248 OP1, R-084 OP1, OP5);
  - a rebuild tool 1 (R-227 OP4);
- in the runtime code of `src/`, `hook/` and `seat/`: 28;
- named for "the main session decides" with no decision: 2 (R-247 OP5, R-248 OP1);
- named for "the gate's placement": 2 (R-082 OP1, OP2);
- guessed: 2 (R-260 OP6, R-085 OP5).

The (b) points: R-219 OP3, R-220 OP2, R-227 OP1, R-228 OP1 and OP2, R-237 OP1, R-251 OP2, R-260 OP3. Three of them name
9.2; five name no step.

Review notes left open (neither fixed nor carried into an open point; confirmations not counted): 87 in 45 tickets.
- None blocking, each kept "unchanged with a reason", rejected, or recorded as a deviation.
- R-084 has the most (5: R1 n5, n6, R2 n1–n3); then R-220, R-225 and R-250 (4 each).
- Some of them change behaviour without a `## Change` line:
  - R-226 R1 n1: `scanFailure` exits 5 for a typed refusal where every scan failure was 4;
  - R-229 n2: a damaged binding now exits 4, where it exited 1;
  - R-229 n3: cursor files written with milliseconds;
  - R-250 R2 n1 (guessed): a defect in `answerData` is called a network failure;
  - R-082 R1 n11: `gitText` drops a git warning on success.
- One is a seat check: R-223 n4 (guessed), where an earlier stderr line makes the end fall back to `exit`. It is left
  to 9.3.
- R-239 R1 n5 went to a note of R-248, not to an open point.

Inconsistencies inside the files (c, no destination):
- R-220 and R-221 → Unmeasured say "no M-NN", while their `## Measurement` names M-02 for the same item.
- R-265's outcome cites "Decision 7" and open points 1–6 of its `BLOCKED` reply, not its own D1–D3 and OP1–OP4.
- R-229's and R-252's reviews count more implementer open points than their outcomes hold.
- R-230's codes table leaves out `GITHUB_NO_CLAIM`; R-232's Deviation 2 leaves out `BAD_TITLE`.
- The PL headers of R-237 and R-238 still say `ready`, and R-082's says `active`.

## 5. Unmeasured

"No M-NN" means the item names no metric of `## Measurement`.
- R-146: two items:
  - the forecast on a real project's history: M-06, 9.1;
  - 10,000 trials' run time on a real history: no M-NN, no step.
- R-219: the list and the estimates' error on a real history (`a1.0.0` starts with no basis): M-06, no step.
- R-220: two items:
  - whether the bridge carries `limen-fixed-text` into the resumed Claude Code session for every trigger: 9.2,
    "no M-NN" in Unmeasured and M-02 in `## Measurement`;
  - a real Pi job whose `fixed.md` does not read exits 1 at its start (read from Pi's source): no M-NN, no step.
- R-221: whether a team model given a count-only message calls a tool: 9.2, "no M-NN" and M-02, as R-220.
- R-222: a new fixture on a seat with only the Max login runs every team, a worker, and the land: no M-NN (M-15
  "does not measure this change"), 9.2 and 9.3.
- R-223: the real Pi 1.5.1's no-login line first on stderr, so the job ends `launch`: M-11, 9.3.
- R-224: `limen show` of scratch's landed F012 on the seat: no M-NN, no step ("`## Deployment` has no step for R-224").
- R-227: two items, no M-NN, no step:
  - the units' text after a deployment;
  - the main watcher against a real SHA-256 remote.
- R-228: two items (OP1, OP2), no M-NN, 9.2: the doctor's `EACCES` read; the release walk.
- R-229: real GitHub answers against the validators: no M-NN, "the seat's `github poll` timer", no step.
- R-234, R-236, R-237, R-249, R-250: how often the failures that now surface happen on the seat: no M-NN, no step.
- R-238: two items, no M-NN, no step:
  - the same frequency;
  - whether the seat's `/proc` denies reads now that `processInfo` throws.
- R-251: the same frequency, a run file that lacks a field among them: no M-NN, 9.2 and 9.3.
- R-252: two items, no M-NN, no step:
  - whether A-118's failure stops in gate runs;
  - how much longer a coordinator's session end waits.
- R-246, R-247, R-258, R-264, R-265, R-266: the gate's run time or the waiting removed: M-10, laptop (R-258's
  `WRAPPER_NOT_READY` under load, "nearest").
- R-248: three items, M-10, laptop: the gate's run time, and the CLI calls per team in rounds 2 and 3.
- R-261 (OP7): what a project's agent does with the new template comment: no M-NN, no step.
- R-263: the seat steps the docs now describe, which "Adrian reads … at the next deployment": no M-NN (M-01 and M-13
  measured the pointer's tokens), no step.
- R-267: a deployment of a commit of `main` that fetches and checks it out: no M-NN, 9.4.
- R-081: the `## Reporting` path, once private vulnerability reporting is on: no M-NN, 9.5.
- R-085: what `limen migrate` reports on the seat's real projects: no M-NN, no step.
- R-086: three items:
  - whether removing the two worker sentences changes how a worker opens a task: M-05, 9.1;
  - how often a real check record has more than 5 failed runs: no M-NN, no step;
  - whether Claude Code loads `AGENTS.md` a second time under the bridge (D1): M-02, 9.1.
- None: R-225, R-226, R-230–R-233, R-235, R-239–R-245, R-253–R-257, R-259, R-260, R-262, R-082, R-083 and R-084.

Totals: 41 items in 31 tickets.
- 16 name an M-NN: M-10 9, M-02 3, M-06 2, M-05 1 and M-11 1.
- 25 name none; 19 of those name no seat step either.
- Seat steps named: 9.1 (3 items), 9.2 (6), 9.3 (3), 9.4 (1) and 9.5 (1). None names 9.0.
- M-15 is named by none and is not in 9.1's list, though 9.2 runs a group.
- `Next` 4 keeps 8.1's and 8.2's leftovers unmeasured until 9.2 and 9.3: R-207's hold, R-213's steer, R-204's
  `structuredContent`, R-223's real end, R-216's re-queue after a real 5-hour limit, and R-228's doctor.

## 6. Error codes added and removed

Method: the codes the constructors take at `a0.8.0` and `HEAD` (289 and 390 distinct codes), plus the two codes passed
as values (`SPOOL_MISSING`, `SYSTEM_FAILED`). Quoted `UPPER_SNAKE` strings: 448 at `a0.8.0`, 550 at `HEAD`.

New codes, 104, by the ticket of their first commit:
- R-225, 36, all in `seat/`:
  - refused: `ACCOUNT_MISSING`, `BRIDGE_MISMATCH`, `CHECKOUT_DIRTY`, `JOBS_RUNNING`, `KEY_IN_WORKER_HOME`,
    `KEY_SOURCE_UNSAFE`, `NOT_ON_BRANCH`, `NOT_REAL_PATH`, `NOT_ROOT`, `PIN_NOT_REGISTERED`, `POLLER_ENTRY_UNSAFE`,
    `REGISTRY_MISSING`, `RESEARCH_RUNNING`, `ROOT_FILE_UNSAFE`, `WATCH_FOLDER_INVALID`, `WORKER_HAS_SUDO`,
    `WORKER_NOT_OWN_ACCOUNT`;
  - environment: `COORDINATOR_ACCOUNT`, `COORDINATOR_AGENT_FOLDER`, `NO_PROJECT_REGISTRY`, `NO_REGISTERED_PROJECT`,
    `PATH_UNREADABLE`, `PI_SIGNALLED`, `POLLER_ACCOUNT_MISSING`, `PROXY_NAMES_MISSING`, `RELEASE_UNSAFE`,
    `SERVICE_ACCOUNT_MISSING`, `SUDO_POLICY_INVALID`, `USAGE_UNWRITTEN`, `VERIFICATION_FAILED`;
  - usage: `BAD_ACCOUNT_NAME`, `BAD_APP_ID`, `BAD_KEY_PATH`, `BAD_PROJECT_ROOT`, `BAD_REPOSITORY`;
  - transient: `FETCH_FAILED`.
  - Six of them were only words at the start of a `SeatFailure` message at `a0.8.0`, which took a numeric exit code and
    no code: `BAD_PROJECT_ROOT`, `COORDINATOR_ACCOUNT`, `COORDINATOR_AGENT_FOLDER`, `PI_SIGNALLED`,
    `PROXY_NAMES_MISSING` and `USAGE_UNWRITTEN`. R-225's outcome counts the other 30 as new; `state-log.md:10645` says
    "30 new codes and 7 of `src/` reused".
- R-226, 32, all in `seat/`:
  - refused: `ACCOUNT_NOT_OWN`, `CLONE_MISSING`, `COMMIT_ID_FORM`, `COMMIT_NOT_BLOCKING`, `COMMIT_NOT_FOUND`,
    `ENTRIES_INVALID`, `LOGIN_SHELL_REFUSES`, `MAIN_DIVERGED`, `NO_GIT_FOLDER`, `NO_PROJECT_TO_READ`, `NOTHING_TO_HOLD`,
    `OWNER_CHANGE_INVALID`, `PROJECT_AMBIGUOUS`, `PROJECT_NOT_FOUND`, `PROJECT_OUTSIDE_HOMES`, `QUESTION_ID_FORM`;
  - environment: `ACCOUNT_NO_UID`, `CLAUDE_CODE_LAYOUT`, `CLONE_INVALID`, `CREDENTIAL_INVALID`, `INTEGRITY_MISMATCH`,
    `LOCK_HELD`, `NOT_IN_SERVICE`, `NPM_PAIR_MISSING`, `RESOLVER_UID_UNKNOWN`, `RULES_INVALID`, `RUN_INCOMPLETE`,
    `SPOOL_MISSING`, `STORES_FOLDER_INVALID`, `STORES_FOLDER_UNSAFE`, `SWAP_FAILED`;
  - transient: `ALERT_UNSENT`.
- R-238, 8:
  - usage: `BAD_PORT`;
  - environment: `PACKAGE_ROOT_INVALID`, `PORT_IN_USE`, `REPO_MISSING`, `SCOPE_START_FAILED`, `UNIT_DIRECTIVE_INVALID`;
  - internal: `CONFIG_NAME_UNKNOWN`, `UNIT_HEADER_INVALID`.
- R-231, 6:
  - refused: `GROUP_MEMBER_UNCOMMITTED`, `JOB_NOT_RUNNING`, `STEER_INBOX_FULL`, `STEER_NOT_READY`;
  - usage: `SHARE_LENGTH`, `STEER_EMPTY`.
- R-232, 6:
  - refused: `LEGACY_CONTROL_PATH`, `TEMPLATE_NO_OUTCOME`, `WORKSPACE_IN_GIT`;
  - usage: `BAD_TITLE`, `BAD_TOUCHES`, `BRANCH_IS_TARGET`.
- R-230, 5:
  - usage: `BAD_ANSWER`, `BAD_NONCE`;
  - refused: `GITHUB_BOUND`;
  - environment: `GITHUB_DOCTOR_FAILED`, `GITHUB_GROUP`.
- R-146, 3:
  - refused: `FORECAST_NO_HISTORY`, `FORECAST_NO_MILESTONE`;
  - usage: `FORECAST_TICKETS_AND_MILESTONE`.
- R-237, 2, internal: `JOB_FIELD_EMPTY`, `JOB_STATE_UNKNOWN`.
- One each:
  - R-220: `FIXED_TEXT_UNREADABLE` (environment, `hook/fixed-text.ts`);
  - R-229: `GITHUB_API` (environment);
  - R-251: `TRANSPORT_MISSING` (internal);
  - R-260: `SPAWN_COORDINATOR_ROLE` (refused, the rename of `SPAWN_LEAD_ROLE`);
  - R-261: `DOC_SECTION_MISSING` (internal, not in the registry);
  - R-082: `SYSTEM_FAILED` (environment, a Node system error, in `failureOf`).

By class: refused 44, environment 38, usage 14, internal 6, transient 2. By place: `seat/` 68, `src/` 35, `hook/` 1.

Removed codes, 5:
- R-229: `GITHUB_BINDING` (a damaged binding now exits 4).
- R-082: `UNTYPED`, Limen's code for an untyped throw, replaced by `SYSTEM_FAILED` (exit 4) and `INTERNAL` (exit 5).
- R-082: `BAD_PRIORITY`, unreachable (R-239's `UNREACHED`).
- R-085: `REMOVED` (usage, the table of old names). A removed command now ends `UNKNOWN_COMMAND` (exit 2, `next`
  `limen --help`), a removed flag `BAD_ARGUMENT`, a removed engine `ENGINE_UNKNOWN` and a removed role `ROLE_UNKNOWN`.
- R-260: `SPAWN_LEAD_ROLE`, renamed.
- Also gone: the type `SeatFailure` (R-226), the internal `REFUSED_AFTER_VALIDATE` path of a steer race (R-235: now
  `STATE_CHANGED`), the lists `OUTSIDE_RUNNER`, `WITHOUT_CODE_TEST`, `WITHOUT_SNAPSHOT`, `UNREACHED`, `SWALLOWED`,
  `ERRNO_TYPED`, `UNPLACED`, `NUMBERED` and `MANY_IDENTIFIERS`, and `src/old-names.ts`.

Existing codes whose class, exit or text changed:
- `STEER_INBOX_FULL`: transient in R-231's round 1, then refused.
- `GITHUB_PRIVILEGED`: was `UNTYPED`, now refused (R-229).
- `NOT_ON_BRANCH`'s text and branch now name `origin/main` (R-267).
- `CHECKOUT_BEHIND` names the target branch; `RUN_NOT_PASSED` for a `not run` run names its step (R-085).
- `BAD_ESTIMATE`'s form takes `<n>m` (R-219).
- `GROUP_RECORD` covers every field of the typed run (R-251).
- `WRAPPER_NOT_READY` says "within 10 s" from `HANDSHAKE_MS` on the clock (R-258).
- R-255: `NOTHING_TO_LAND`, `HELD_BRANCH_MISSING` and `NOTHING_LANDED` become `GIT_FAILED` on a failed branch read.
- R-082: `CHECK_FAILED` for `tar`; land names `GIT_FAILED` where it named `CHECK_FAILED`.
- R-225–R-230: exit changes in the seat tools and the GitHub commands, each listed in its outcome (for example, Pi's
  status 126–255 → 4, and a bad claim 1 → 2).

Limits: 109 registry entries at `a0.8.0`, 114 at `HEAD`, 5 new and none gone:
- `forecast-lands` and `forecast-trials` (R-146);
- `estimate-tickets` (R-219);
- `engine-line-characters` (R-223);
- `check-wake-runs` (R-086).

Knobs:
- new test knobs: `LIMEN_LOCK_WAITERS` (R-244), `LIMEN_GITHUB_SEAT` and `LIMEN_WORKER_UID` (R-253), and `LIMEN_CLOCK`
  (R-258);
- turned `removed`: `LIMEN_STOP_GRACE_MS` (R-264), `LIMEN_CRITERIA_MINUTE_MS` (R-265), and `LIMEN_LOCK_WAIT_MS` and
  `LIMEN_LEFTOVER_TABS_MS` (R-266).

Kinds:
- Failure kinds: unchanged (`FAILURE_KINDS` and the question kinds). R-223 ends a no-login exit as `launch`, where it
  was `exit`.
- Wake kinds: unchanged (hold, check, escalation, quality, group, research).
- New: the command `limen forecast` (R-146), the hook `fixed-text` with the message type `limen-fixed-text` (R-220),
  and Picture's diagnostics `project.*`, `edge.project` and `node.older-kind` (R-260, replacing `plant.*` and
  `edge.plant`).

## 7. Findings A-NNN found or closed

Found in stage 9, 4, each `Status: new`, `Decision: fix`, and fixed by the ticket named:

| Finding | Severity | Source | Fixed by |
|---|---|---|---|
| A-115, the group proof fixture's ticket, owner files and routes | low | a0.8.0's step 8.1 (D-268) | R-222 |
| A-116, a provider with no login fails as a bare exit code | medium | step 8.1 (D-268) | R-223 |
| A-117, `limen show` of a landed job prints git's `fatal` | low | step 8.0's trial route (D-268) | R-224 |
| A-118, a wake test's cleanup met a refusal file after shutdown | medium | the night of D-274, R-246 (D-276) | R-252 |

`audit.md`'s summary table holds no rows for A-115–A-118; only their sections and the PL header (lines 31–34) name
them.

Worked on by the stage, from the rows' Sources. `audit.md` keeps each `new | fix`, has no `Final` field, and no outcome
calls a finding "closed".
- A-086 (critical): R-220 sends the fixed text again after a compaction. D-267 (4) records that A-086's wording is not
  met for the two research roles.
- A-069 (low): R-221 applies D-267 (5).
- A-084 (low, docs drift): R-261 (generated sections), R-262, R-263 and R-081.
- A-050 (medium): R-081's `SECURITY.md`.

Cited only (no ticket found or closed them): A-001, A-004, A-006, A-008, A-012, A-016, A-018, A-019, A-022, A-025,
A-026, A-028, A-029, A-030, A-031, A-033, A-034, A-035, A-037, A-038, A-039, A-041, A-044, A-045, A-048, A-051, A-055,
A-059, A-061, A-063, A-064, A-066, A-067, A-077, A-079, A-085, A-087, A-088, A-089, A-092 and A-099. `SECURITY.md`
names A-006, A-008, A-025, A-028, A-029, A-034, A-061 and A-067 as accepted risks.

## 8. Seat steps 9.0–9.5 and what each text lacks to be run as written

The steps assume a1.0.0 (full SHA from gate 5.9), and the runbook R-223 D1 expects does not exist.

- **9.0** Deploy a1.0.0 by 0.1–0.3, with the research runner's timer stopped around `deploy.ts`.
  - The cited lines `seat/running-jobs.ts` 63 and `seat/deploy.ts` 145 are `a0.8.0`'s. They are right, since a0.8.0's
    script runs; at `HEAD` they are 64 and 154.
  - Not in the text:
    - the SHA (the tag is not made);
    - a `limen migrate --dry-run`, then a real run, in each project whose Picture map an older Limen wrote (R-260 OP3).
      Until it runs, `picture build --strict` and `ticket new --touches` refuse `node.older-kind`;
    - R-085's `removed name:` report on the seat's projects;
    - R-251 OP2's group run file that lacks a field, which `migrate --dry-run` names. 0.4 runs a migration "where the
      step says so", and 9.0 says so for none, though R-260 and R-085 are `Mig.` yes;
    - R-263's changed seat docs, which "Adrian reads at the next deployment";
    - `Next` 4's repeat of `seat-check.mjs reboot`;
    - whether a1.0.0 ends D-113's pause of the projects.
  - Its rollback sentence, "A rollback's `deploy.ts` (0.7) takes the same steps", does not hold once a1.0.0 is
    installed. The script that then runs is a1.0.0's, which fetches `origin main` and refuses with `NOT_ON_BRANCH` any
    commit `origin/main` lacks. `origin/main` is `3b5edd7c` (2026-11-16) and holds neither `a0.8.0` nor `a1.0.0`, so
    0.7's `deploy.ts <previous sha>` refuses until 9.4's fast-forward. `origin/main` is an ancestor of `HEAD`, so that
    fast-forward is possible. 0.2's text ("fetches `origin adrian-rebuild`") is also stale for every deployment after
    a1.0.0.
- **9.1** M-02–M-09, M-11 and M-14 after the rebuild, M-05 by E2, and M-02's `AGENTS.md` read.
  - E2 does not exist. D-159 (2) has the main session write it "before step 9.1", and the course check of 2026-12-11
    says "E2 not written".
  - The text gives no command per metric: the same-task runner's call and its candidate, the `limen stats` reads, and
    M-14's `seat-check.mjs coordinator`.
  - M-03 reads "the next ten landed tickets", and M-03, M-04 and M-06–M-09 and M-11 read `limen stats` of landed work,
    so the projects must run work, which D-113 keeps paused.
  - M-15 (A-113) is not listed, though 9.2 runs a group.
  - R-146's forecast (M-06) and R-086's worker sentences (M-05) name 9.1 and are not in its text; R-219's M-06 item
    names no step.
- **9.2** R-220 and R-221 in the group proof repository and in limen-scratch with research; the group with
  `--workers 1` and `maxJobs` 4; R-207, R-213 and R-204.
  - "The exact commands come from the two tickets' `ticket.md`", but R-220's and R-221's `ticket.md` hold none; each
    says only "unmeasured until seat step 9.2".
  - Not said:
    - how to give `/compact` to a team job's session and to a research run, which runs unattended under the runner;
    - in which process's environment `CLAUDE_BRIDGE_DEBUG=1` goes, and where its log lands;
    - which command reads a held team job's hold, continuation and steer;
    - what makes a team start a worker.
  - Not in its text, though their outcomes name 9.2: R-228's doctor runs (`limen github doctor` on a release with
    `EACCES` and the release's `.git`), R-222's fixture, R-249's tools (Risk) and R-251's failures. 9.2's projects do
    not include the GitHub module.
- **9.3** R-223 in the group proof repository before 9.2. Its commands are R-223 D1's (a)–(e), which "the
  deployment's runbook at gate 5.9 writes … as paste-ready commands"; no runbook exists.
  - (a) needs an owner message to the coordinator that writes F002.
  - (c) needs `team-1`'s job id, read by a `limen group status` the step does not name.
  - (e) gives no exact `routes.json` and `limits.json` for `land-owner`.
  - The text assumes the published `routes.json` still routes `team-1` to `openai-codex`, which the seat has not been
    checked for since 8.1.
- **9.4** a1.0.0 deployed by a0.8.0's script; from then on `deploy.ts` takes commits of `main`, so the next release
  needs the closing gate's fast-forward.
  - Not in the text:
    - how the fast-forward is pushed: D-282 (3)'s one-time `pre-push` exception in a `Tools:` commit with its test does
      not exist, and `.git/hooks/pre-push` allows only `adrian-rebuild`;
    - which remote `/opt/limen`'s clone fetches `main` from.
  - It has no SHA to run, since a release after a1.0.0 does not exist, so R-267's seat proof cannot run at gate 5.9.
  - `seat/deploy.ts:288` still tells the user to take "the full SHA from the stage's gate summary" (R-267 OP1).
- **9.5** Adrian turns on private vulnerability reporting; check `gh api
  repos/adrianmalata/limen/private-vulnerability-reporting` → `{"enabled":true}`. Runnable as written. It does not say
  where the check runs or with whose `gh` login; the seat's agents' account holds only a read-only token (gate 2 §2).

Tickets named by a step: R-086 (9.1), R-220, R-221 (9.2), R-223 (9.3), R-267 (9.4) and R-081 (9.5), plus R-204, R-207,
R-213 (stage 8) in 9.2.
- Named by their own outcomes only: R-146 (9.1), R-222, R-228, R-249, R-251 (9.2 or 9.3).
- Every row whose API is not `—` (R-220, R-221, R-223) has its step.
- `## Stages`' cost table says 4 seat steps; 6 are written.

## 9. Night questions

`adrian-rebuild/.night/questions.md` exists, untracked, with 1,952 lines and 48 questions (`## Q-` headings), the last
Q-156 (R-159, stage 6). It was last modified on 2026-12-05 at 15:49. Three of its questions say `Status: open`, all of
2026-11-21 (lines 381, 412 and 446, the autopilot of D-063 (4)), none of stage 9.

Stage 9 wrote no question to the file:
- the night of D-273: "No question in `.night/questions.md` from this run" (`state-log.md:10731`, `:10871`, `:11190`);
- the night of D-274: "No question in `.night/questions.md`" (`:11622–11623`);
- the night of D-279: the same (`:11889`);
- the night of D-283: ended `cannot-wait`, no question.

Each `BLOCKED` was settled without the file:
- by day, under D-183: R-146, R-221, R-222, R-234, R-236, R-240, R-244, R-264, R-265 and R-086;
- by night: R-247 (D-277) and R-082 D4, under D-183; R-248 D5 (3), under D-227 (3); and R-227's two fix runs, by the
  night defaults D3 and D4.

Asked by day in the conversation. `.night/sheets/` holds `Q-176.md`, `Q-181.md`–`Q-184.md`, `Q-186.md` and `Q-191.md`:
- Q-176–Q-180: gate 5.8's sheet, D-267;
- Q-181: the research account's name, at step 8.2;
- Q-182: V-6, D-272;
- Q-183: the night of 2026-12-15/16, D-273;
- Q-184 and Q-185: R-085's help and the night, D-279;
- Q-186, Q-187 and Q-189: R-081's sheet, D-282. Q-188 and Q-190 were settled in the sheet and not asked;
- Q-191: the night of 2026-12-18/19, D-283.

Without a Q-NNN: D-274 (the night of 2026-12-16/17, Adrian's own words). Unanswered: none of these. `Next` 6 still waits
for "Adrian's answer on the Q-NNN numbering".

## Counts

1. Settled points: 106 `## Decisions` items labelled D-183 (or "Adrian's to overturn") in 43 tickets. None is confirmed
   or overturned.
   - 18 are listed as waiting in `Next` 6, 5 more in `Next` 0, and those of the night of D-274 in `state-log.md`.
   - Plan level: D-267 (7), D-268–D-271, D-275–D-278, D-280, D-281 and D-284 are settled by sessions or nights. No bulk
     confirmation exists for stage 9.
2. Night defaults: 5 items in 4 tickets (R-227 D3, D4; R-259 D2; R-260 D2; R-085 D2), all D-054 (2) (b). All are
   listed (`Next` 6 and 0); none is answered.
3. Items for gate 5.9 or Adrian:
   - "gate 5.9" is named by R-223 D1 (its runbook), step 9.0, the cost table, D-259 and D-282 (3) (the fast-forward of
     `main` after his yes);
   - Adrian's acts: 9.0's timer, 9.3 (e)'s owner change, 9.4's yes and 9.5's GitHub setting; reading the seat docs
     (R-263); the reboot check; three stray files or folders still present, and about 1,030 entries in
     `~/.cache/limen-rebuild-gate/`.
4. Open points: 231 in 54 outcomes: (a) 44, (b) 8, (c) 179. Also 87 review notes are left open, none blocking.
5. Unmeasured: 41 items in 31 tickets.
   - 16 name an M-NN (M-10 9) and 25 none, 19 of those with no step either.
   - Seat steps named: 9.1–9.5, none 9.0. M-15 appears in no item and no step.
6. Codes: 104 new (refused 44, environment 38, usage 14, internal 6, transient 2; R-225 36 and R-226 32 in `seat/`) and
   5 removed (`GITHUB_BINDING`, `UNTYPED`, `BAD_PRIORITY`, `REMOVED`, `SPAWN_LEAD_ROLE`).
   - Limits: 5 new and none gone. Knobs: 4 new test knobs and 4 turned `removed`.
   - No failure or wake kind added.
7. Findings: A-115–A-118 found in the stage and fixed by R-222, R-223, R-224 and R-252. A-086, A-069, A-084 and A-050
   were worked on. `audit.md` closes none (no `Final` field).
8. Seat steps: 6 (9.0–9.5); the cost table says 4. Gaps:
   - 9.0 names no migration (R-260, R-085) and has a rollback that a1.0.0's own script refuses until `main` moves;
   - 9.1's E2 is not written;
   - 9.2's "exact commands" are in no `ticket.md`;
   - 9.3 waits for a runbook that does not exist;
   - 9.4 lacks the `pre-push` exception and a SHA;
   - 9.5 is runnable.
9. Night questions of stage 9: 0. The file is unchanged since 2026-12-05. Asked by day: Q-176–Q-187, Q-189 and Q-191,
   all answered; Q-188 and Q-190 were settled in the sheet.

Side effect, outside the repository: the scratchpad `/tmp/claude-1000/s/026937396669/scratchpad/` holds the two
extracted trees (`old/`, `new/`), the code lists (`codes-*.txt`, `ctor-*.txt`, `q-*.txt`, `lim-*.txt`,
`code-tickets.txt`), the scripts (`codes.pl`, `fn.pl`) and `entries.txt`.
