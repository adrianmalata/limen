<!-- PL: Rozmieszczenie 16 otwartych punktów (b) etapu 8 przebudowy Limena i 28 pozycji `unmeasured` bez M-NN z
inwentarza bramki 5.8, przy `HEAD` `b892fe32`, w formie `evidence/gate-5.7-placement.md`. Każdy punkt ma jedno
miejsce: 12 notatek dla pięciu planowanych ticketów etapu 9 (R-081, R-082, R-083, R-084, R-221), zdanie kroku 9.0
o zegarze runnera badań przy wdrożeniu, jeden punkt bez zmiany i dwa w sekcji Doubtful (wybór: notatka R-086 oraz bez
zmiany); uwaga recenzenta R-206, oznaczona (b) poza szesnastką, idzie do R-084. Z 28 pozycji wdrożenie a0.8.0
zmierzyło 14 w całości i 6 częściowo, a reszta nie wymaga metryki; trzy (trzymanie joba zespołu, steer do trzymanego
joba, `structuredContent`) odczyta krok 9.2, któremu zdanie daje slot dla workera; bez nowej metryki, nowego R-NNN i
pytań do Adriana. Stan: wersja końcowa; agent kontrolny sprawdził 46 wierszy, sesja główna rozstrzygnęła jego
rozbieżności D1–D9 pod D-183 (sekcja na końcu) i naniosła notatki oraz zdania kroków 9.0 i 9.2 do `plan.md`. -->

# Gate 5.8 placement (stage 8's open points marked (b))

Final: a draft at `HEAD` `b892fe32` (branch `adrian-rebuild`, 2026-12-14) for the session that starts stage 9
(`## State` → Next 3), checked by `evidence/gate-5.8-placement-check.md` and settled by the main session (the last
section); the rows and texts below carry the settled form. While it was written the main session added D-268 and the rows R-222–R-224 to `plan.md`,
committed as `eaf63503` (`audit.md`, `plan.md` and `state-log.md` only, so every code line cited here holds there too);
code facts are `git show` and `git grep` of `b892fe32`. Input:
`evidence/gate-5.8-inventory.md` (read at `675a35f9`) → section 4, the 16 points marked `· b ·` (counted again: 16,
as its list at lines 653–658 says, and a 17th mark on a review note, line 635), and section 5, the 28 `unmeasured`
items that name no M-NN (counted again: 38 items in 27 tickets, 28 with no M-NN); each point read
again in its own `outcome.md`, `review.md` and `ticket.md` (`adrian-rebuild/R-NNN-<slug>/`); `plan.md` → `## Tickets`
(the rows of stage 9, R-081–R-086, R-146 and R-219–R-221, and every notes block under the table), `## Deployment` →
Every tag, After stage 8 and After stage 9, `## Measurement` (M-01–M-15), `## Decisions` (D-092, D-186, D-196, D-204,
D-246, D-247, D-266, D-267, and D-268 of `eaf63503`); the record of a0.8.0's deployment, the entry of
`limen-rebuild-114` (in `plan.md` → `## State` at `b892fe32`, moved to `state-log.md` by `log-previous` since), with
the runbook `.night/seat-a0.8.0-runbook.md` (untracked) for what each step read. Rules: D-092 (a note that needs code
or tests goes to the notes of the ticket that rewrites that part, or stays in the outcome's open points when none
does); D-196 (3) (R-082 widened by T-25 (1)); D-267 (5) and (7) (R-221's hold; R-086's budgets past the context
message); D-186 (the session settles everything whose answer does not turn on what only Adrian knows or values);
D-104 (the final texts are R-085's). "OP n" is `outcome.md` → `## Open points` item n (unnumbered bullets by order);
"Rk nn" is `review.md` → Round k, note nn. No new R-NNN ID is proposed.

For the gate as a whole (not placed here):
- Sections 1 and 2 of the inventory (the points settled in stage 8's tickets, 16 night defaults, Q-173's 19 choices)
  are confirmed in bulk by D-267 (6).
- The (a) and (c) points need no place; of the ten review notes outside the open points, nine are (a), and the
  tenth, (b), is placed below with R-084, apart from the 16.
- Section 6's codes and wordings stand as listed; the final texts stay R-085's (D-104).
- Section 8's steps 8.0–8.5 ran on 2026-12-13/14 as the runbook's steps 1–23, each passing (`limen-rebuild-114`); its
  problems are D-268's findings A-115–A-117 and tickets R-222–R-224 (`eaf63503`).

## Placed since the inventory

None of the 16. D-266, D-267 and D-268 came after the inventory and placed other points (M-15, R-219–R-224, R-086's
packet and continuation budgets), none of these.

## Notes for planned tickets

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-197 OP 1 (no review note) | `docs/remote.md` says "Node 24" in its two lists of what the seat holds (lines 56 and 171; the outcome's 176) and stages Herdr 0.9.1 for Alice (line 100) while phase 4 installs Node 26.15.0's tree and Herdr 0.9.3 | note R-081 | R-193 OP 2 sent them to R-197, which left them as no doorbell sentence of its fact 6; R-081's row: "Docs from the code with generated sections"; gate 5.7 placed a docs gap there (R-071 OP 1), and R-081's note of R-193 holds the same `npm link` contradiction for `docs/seat/README.md`, which line 171 repeats |
| R-080 OP 1 (= R1 n4, R2 n1) | `docs/jobs.md:41` gives `ticket.no-touches` with no condition; the ticket template's note (line 7) tells a copier to write today's date by hand | note R-081 | the source: "For R-081 (Decision 7 (7), review note 4)"; R-080 Decision 7 (7): both "are `outcome.md` → Open points for R-081"; no note of R-081 holds them (inventory) |
| R-212 OP 3 (= R1 n1) | the knob's read failure is a catch-all `() => undefined` (`src/runtime/queue-reading.ts:181`) | note R-082 | the source: "the ticket that next rewrites `readLoad`", which no stage-9 row names; R-082's row: "Lint debt, casts and swallowed errors reach zero" (T-01); the plan's note of R-013: the T-01 catch scan is a ratchet "until R-082" |
| R-197 OP 5 (= R1 n2) | the doctor's poller-state test fails under a default `/tmp` (mode 1777), at R-197's parent too | note R-083 | the source: "for R-083, which renames and tidies tests"; R-083 holds the test-environment notes (`waitJob`, gate 5.6); the walk the test meets, `safeParents`, is the one R-082's note of D-196 (3) folds |
| R-208 OP 7 (= R3 n2) | `test/job/finalize.test.ts:315` and `:340` and `test/u11-live-activity.test.ts:132` call a team's job "a team's coordinator" (T-18) | note R-083 | the source: "the ticket that next changes either file", none named; R-083 renames `test/u11-live-activity.test.ts` (T-29 (1), (6): no `test/u<N>-` files) and owns test names (T-29 (2)); R-208 renamed the same words in `test/cli/spawn.test.ts` (its Decision 10 (5)) |
| R-210 OP 7 (a) (= R2 n2) | three tests combine mechanisms | note R-083 | the source: "no ticket takes them yet" while the course check put research's future to Adrian, which D-260 (1) settled (Q-168 (a): research is finished and stays); R-083's row (T-29 (3): "tests that combine several mechanisms are split"); gate 5.7 placed R-169 OP 5 there |
| R-079 OP 6 (= R3 n1) | the `QUALITY_ROLE_TASK` test checks two inputs (`test/cli/spawn.test.ts:338`) | note R-083 | the source: "the ticket that next rewrites spawn's tests"; six tickets changed that file since (R-198, R-203, R-206, R-208, R-215, R-077) without the split; T-29 (3) |
| R-080 OP 3 (= R1 n6) | the `inlineText` test stays in `test/u6-frontmatter.test.ts` | note R-083 | the source: "a name after its subject (T-29 (1), (6)) is R-083's renaming of the test files" |
| R-194 OP 5 (= R1 n1) | the header of `src/runtime/coordinator-session.ts` breaks at line 10, "// the coordinator's" | note R-084 | the source names "R-086, which makes comments resolve"; R-084 is "Comments resolve and name no person" (the inventory's "Outside the outcomes"); a fix of a code file gets a round (D-053 (2)); R-084's notes of gates 5.4 and 5.6 take such comment fixes |
| R-195 OP 2 (= R1 n1, its code part) | `markerLines`' doc comment says `limen status` for `limen status --all` (`src/job/migration.ts:1035`) | note R-084 | as R-194 OP 5: the source names R-086 for "comments resolve"; the docs half was fixed by the main session |
| R-203 OP 5 (= R1 n1) | the comment in `resolveJob` (`src/job/reference.ts:63–65`) leaves out abandon | note R-084 | the source: "the ticket that next rewrites `resolveJob`", none in stage 9; the comment is true but incomplete, as R-084's note of gate 5.6 on `COMMANDS` (`src/project/coverage-rule.ts`), whose comment named one step of two |
| R-207 OP 4 (= R2 n3) | the test "the hold waits for a worker of its team that ends while it holds" may pass without the hold's loop | note R-221 | the source: "the ticket that next changes the hold"; R-213, next, changed that test file and the hold's comment, not its code (`a863e9c6`: "The group hook's code does not change"); R-221 changes what the hold delivers at a team job's end (D-267 (5)) |

Outside the 16:

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-206 R3, the reviewer's T-30 answer (`review.md:66–67`; the inventory's 17th `· b ·`) | the doc comments of `groupHeader` and of the module restate Decisions 6, 7 and 10–12 case by case | note R-084 | the review: "it goes with note 1 to whichever ticket next rewrites that header"; note 1 went to R-208 (the run reader), and R-217 (`b498dba8`) then added A-113's case to the comment without cutting it; T-30 (1) ("it does not copy the content of a decision", A-085) is R-084's |

The note text, added under `## Tickets` after the last note before `## Deployment` (at `eaf63503` the note of R-081 from D-268 (2)), with R-086's note of the Doubtful section after R-084's:

```
- Notes of gate 5.8 (`evidence/gate-5.8-placement.md` → Notes for planned tickets and Doubtful; D-092's destinations of
  stage 8's (b) open points):
  - R-081 (R-197 `outcome.md` → Open point 1; R-080 `outcome.md` → Open point 1; D-092): at `b892fe32`
    `docs/remote.md` says "Node 24" in its two lists of what the seat holds (lines 56 and 171), and line 56 has
    `limen` "linked from a clone of this repo", and it stages Herdr 0.9.1 for Alice as root, with its checksum (lines
    100-101), while root's Node is phase 4's release tree of Node 26.15.0 and
    phase 4 installs Herdr 0.9.3 (`docs/seat/agent-setup.md:110`, `:131`); its line 171 also gives `limen` by `npm
    link` from `~/limen`, against phase 4's "Never `npm link` a worker clone" (`docs/seat/agent-setup.md:109`), as
    R-081's note of R-193 says of `docs/seat/README.md` (R-193 Open point 2 sent the first two to R-197, which left
    them as no doorbell sentence of its fact 6). `docs/jobs.md:41` says "An active ticket without `touches` warns
    (`ticket.no-touches`)" with no condition, while since R-080 only the map's check gives that warning
    (`checkTickets`, `src/picture/picture-model.ts:230`, which `limen ticket check` runs only with a map,
    `src/spec/ticket-check.ts:271`; R-080 Decision 5); and the note of Limen's ticket template
    (`templates/spec/features/_template/ticket.md:7`), which `limen init` copies into a project
    (`src/project/setup.ts:145`), tells a reader who copies the file to replace `YYYY-MM-DD` with today, a date written
    by hand, while `limen ticket new` fills the front matter (R-080 Decision 7 (7), review round 2 note 1). R-081,
    which writes the docs from the final code, gives the seat's Node and Herdr as phase 4 installs them, makes the
    warning Picture's, and decides whether the template's hand-copy sentence stays. `docs/seat/agent-setup.md` →
    Upgrade step 1 also stops `limen-research-run.timer` before `deploy.ts` and starts it after, as it does the
    doorbell's timer (R-210 `outcome.md` → Open point 4; step 9.0 holds it for a1.0.0's deployment).
  - R-082 (R-212 `outcome.md` → Open point 3; R-197 `outcome.md` → Open point 2; D-092): at `b892fe32` the start queue's test knob is read by
    `knobReading` (`src/runtime/queue-reading.ts:178`, which `readLoad` calls) as `readFile(path, "utf8").then(…,
    () => undefined)` (`:179–182`): R-212 Decision 1 reads a missing file and an unparsable body as no value, the gate
    open, but the handler takes every other failure the same way, a permission error or a folder at the path among
    them (R-212 review round 1 note 1). T-01 makes an expected absence an explicit condition, never a catch-all, and
    the T-01 ratchet of `test/structure.test.ts` (`SWALLOWED`, line 180) counts only the literals `catch {` and
    `.catch(() => {})`, so this form escapes it. R-082, which brings swallowed errors to zero, makes the read name
    `ENOENT` as its absence and end on any other failure, and lets its scan see a rejection handler that returns a
    value; and the fold of D-196 (3) takes the doctor's `rootExecutable` (`src/integrations/github-doctor.ts:132`),
    the fourth walk of root ownership (R-197 `outcome.md` → Open point 2; its test knobs stay, by
    `src/platform/root-owned.ts`'s header).
  - R-083 (R-197 `outcome.md` → Open point 5; R-079 `outcome.md` → Open point 6; R-210 `outcome.md` → Open point 7
    (a); R-208 `outcome.md` → Open point 7; R-080 `outcome.md` → Open point 3; D-092): at `b892fe32` the test "the
    private poller state line passes a root of the state at 0710 or 0700 and asks to repair one at 0750"
    (`test/integrations/github-doctor.test.ts:160`) makes the poller's state under the OS temporary folder, and
    `checkPollerState` walks the state's parents (`safeParents`, `src/integrations/github-doctor.ts:103`, called at
    `:483`), so under a default `/tmp` (mode 1777) the test fails, before R-197 too, and passes only under the gate's
    own `TMPDIR` (R-197 review round 1 note 2); R-083 makes it hold whatever the temporary folder's mode, on the walk
    as it stands then (R-082's note of D-196 (3) folds `safeParents` into one walk of root ownership; whichever ticket
    comes second keeps the test independent of the temporary folder's mode). Four tests check more
    than one mechanism (T-29 (3)), and R-083 splits each: "QUALITY_ROLE_TASK: a quality spawn with task words or
    --task-file exits 2, …" (`test/cli/spawn.test.ts:338`, two inputs; R-079 review round 3 note 1); "a run whose
    engine runs past its route's timeout fails, kind timeout, after the 80 % steer with the researcher's text"
    (`test/research/engine-run.test.ts:249`); "an end file of another run, one whose state and failure do not agree,
    and one with a reset time and no quota is no end" (`test/research/runs.test.ts:177`); and "run with no hand-off
    exits 0 and says nothing, and run with words exits 2" (`test/seat/research-account.test.ts:1236`) (the last three
    R-210 review round 2 note 2). A test name and two comments still call a team's job "a team's coordinator" (T-18):
    the doc comment of `groupOf` and the test "finalizeJob of a team's coordinator writes a line …"
    (`test/job/finalize.test.ts:315`, `:340`), and a comment of `test/u11-live-activity.test.ts:132` (R-208 review
    round 3 note 2); R-083 says "team job" there, as R-208 did in `test/cli/spawn.test.ts` (R-208 Decision 10 (5)).
    The test of `inlineText` (`src/picture/markdown.ts`) stays in `test/u6-frontmatter.test.ts:29` (R-080 review round
    1 note 6); R-083's renaming moves it to the file of its subject, as it names `test/u11-live-activity.test.ts` after
    its subject (T-29 (1), (6)).
  - R-084 (R-194 `outcome.md` → Open point 5; R-195 `outcome.md` → Open point 2; R-203 `outcome.md` → Open point 5;
    R-206 `review.md` → Round 3, the reviewer's T-30 answer; D-092): at `b892fe32` the header of
    `src/runtime/coordinator-session.ts` breaks a sentence at line 10, which holds only "// the coordinator's" before
    line 11's "route of the project's published routes file" (R-194 review round 1 note 1); R-084 rewraps it. The doc
    comment of `markerLines` (`src/job/migration.ts:1031–1037`) says a record left without a marker stays in
    `.limen/jobs/`, "where `limen status` lists it", though only `limen status --all` gives a row per job
    (`src/commands/status.ts:6–7`; R-195 review round 1 note 1, whose `docs/jobs.md` half the main session fixed);
    R-084 names `limen status --all`. The comment in `resolveJob` (`src/job/reference.ts:63–65`) names stop, steer,
    continue and watch as the control commands with no state condition and leaves out abandon, which resolves with
    `control` too (`src/job/abandoning.ts:72`) and refuses a member of an open group by its record (`JOB_IN_GROUP`,
    `:136`) (R-203 review round 1 note 1); R-084 names abandon's condition. The doc comment of `groupHeader`
    (`src/project/project-wake.ts:407–422`) and the module's head comment (`:1–34`) restate R-206's Decisions 6, 7 and
    10–12 case by case (R-206 review round 3, the reviewer's T-30 answer); R-084 cuts each to its local reason and a
    pointer (T-30 (1), A-085), as its note of gate 5.6 does for the headers of `src/spec/ticket-check.ts` and
    `src/spec/ticket-rules.ts`.
  - R-221 (R-207 `outcome.md` → Open point 4; D-092): at `b892fe32` the test "the hold waits for a worker of its team
    that ends while it holds, and returns the batch of the worker's end" (`test/hook/group-peer.test.ts:329`) calls the
    `agent_before_settle` handler without awaiting it and then writes the worker's `done`, so the hold's first look may
    already read `done` and the test passes without the hold's loop (R-207 review round 2 note 3; the loop is proven by
    the s8 story and the lock test). R-213 changed that test file since (`a863e9c6`) and the hold's comment, not its
    code. R-221, which changes what the hold delivers at the end of a team job's turn (D-267 (5)), makes that test
    write `done` only after the hold has looked once and seen the worker running, so it fails without the loop.
```

## New fix tickets

None. No (b) point is placed as a fix ticket. R-222–R-224 are D-268's, from the deployment's findings, not from these
points; the 9.2 sentence below bears on R-222's fixture.

## `Tools:` changes

None.

## Seat steps (After stage 9)

| Source | Point | Destination | Line to add |
|---|---|---|---|
| R-210 OP 4 (= R1 n4) | `refuseWhileResearchRuns` asks once, before the fetch, while the runner's timer stays enabled, so a run the timer starts during the checkout or the units step loads two releases; "for the seat steps of 8.2" | step 9.0 | the sentence below |
| R-207, R-213 and R-204 `## Unmeasured` (outside the 16) | 8.1 ran no team worker, so the hold while a worker runs, a steer to a held team job and the tool result's `structuredContent` were not read | step 9.2 | the second sentence below |

R-210 OP 4's step 8.2 is spent: a0.8.0's deployment (runbook steps 1–4) ran before the research account existed
(step 19), so no deployment has met the runner; the research account stays installed (`## State` → Next 2), its
install having enabled both research timers (`seat/research-account.ts:259`), and 9.0 is the first deployment with
them. `deploy.ts`'s research units step only writes the units and
reloads the manager (`refreshUnits` and `placeUnits`, `seat/research-account.ts:267–275`, `:392`), so a timer stopped
before it stays stopped. The sentence appended to 9.0:

```
  The research runner, on the seat since step 8.2 (R-210 OP 4): `deploy.ts` asks once, before its fetch, whether
  `limen-research-run.service` runs (`refuseWhileResearchRuns`, `seat/running-jobs.ts:63`, called at
  `seat/deploy.ts:145`) and leaves `limen-research-run.timer` enabled, so a run the timer starts during the checkout or
  the units step would load two releases. As root, before `deploy.ts`: `systemctl stop limen-research-run.timer`,
  then `systemctl is-active limen-research-run.service` prints `inactive` or `failed` (`activating` is a run under
  way: read it again after the run ends); after `deploy.ts` exits 0, `systemctl start limen-research-run.timer`, and
  `systemctl is-active limen-research-run.timer` prints `active`. A rollback's `deploy.ts` (0.7) takes the same steps.
```

R-222 (its Decision 1, from this draft) makes the fixture set `maxJobs` one above its team count and print
`--workers 1`; the repository of 8.1 keeps the fixture's `maxJobs` 3 (`bin/limen-group-fixture.mjs:57` at `eaf63503`;
R-222 → Out of scope), and at 8.1 the start gave no `--workers`, whose default is 0 (`src/registry.ts:1472`), so no
worker ran (`limen-rebuild-114`: "no workers at `maxJobs` 3"); R-221's own 9.2 check ("a worker's finding reaches its
team job only in a tool result") needs a team's worker too. The sentence appended to 9.2:

```
  The group runs with `--workers 1` and `maxJobs` 4, its team count plus one as R-222's fixture writes it, set through
  the owner channel with 9.3's change of `team-1`'s route: at 8.1 the start gave no `--workers` and no worker ran
  (`limen-rebuild-114`). With a team's worker running, the same run reads in the team job's session and log what 8.1
  could not: its hold while the worker runs and its continuation when the worker's end arrives, with or without a
  `message_end` for the entry (R-207); a `limen steer` to it while it is held, which reaches the model in the turn Pi
  then runs (R-213); and whether its tool result keeps the `structuredContent` of a peer batch (R-204). If no team
  starts a worker, the step records the three as still unmeasured.
```

## For Adrian at gate 5.8

None. No point's place turns on what only Adrian knows or values (D-186): each follows from D-092, D-104, D-196 (3),
D-267, the taste rules the destination rows name, the deployment's record and the code.

## No change

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-080 OP 7 (= R2 n2) | `primaryCheckoutOf` (`src/picture/primary-checkout.ts:11`) takes the parent of the shared Git folder as the primary checkout, so in a submodule or with a separate Git folder it names no checkout and Picture's model shows no request pins without a word | no change | R2 n2 is guessed, and its disposition: "a project is a plain clone, and the reading is HEAD's serve's"; Picture is off on every project (R-080 OP 2), and a module is off unless the published limits file switches it on (`src/project/modules.ts:4–5`); no stage-9 row rewrites `src/picture/`; the guard the source points to, `primaryCheckout` of `src/project/summary.ts:223` (undefined when the shared folder's base name is not `.git`), is another contract by R-080 Decision 7 (5), so no T-25 (1) fold of R-082 takes the lookup (D-092) |

## Doubtful

| Source | Point | Candidates | Why not settled | Pick |
|---|---|---|---|---|
| R-196 OP 1 (= R1 n5) | the check wake's header has no bound; 100 failed runs give about 13 KB, which the hook injects whole | (1) note R-086: the source's "the context-message budgets", which it names as R-085's, are R-086's (the inventory), and D-267 (7) widened R-086 past the context message to a member's packet and a round's continuation; (2) no change: "a project's workflows give a few runs per commit" (the source), the check record holds at most `PAGE`, 100 runs (`src/runtime/checks-step.ts:42`, `:189`), and the header names the commit's checks page (`src/project/project-wake.ts:358`) | no stage-9 row rewrites `checkHeader`; R-086's row (T-09) budgets fixed text by a measurement, while a wake's header is computed per wake, so its bound is a T-10 limit of the registry that R-086 would add beside its budgets; no seat project runs a check while D-113 pauses them, so (2) loses nothing before a1.0.0 | (1), with the note text below |
| R-198 OP 1 (= R1 n1) | `resolveJob` reads only `.limen/jobs/` (`src/job/reference.ts:9`, `:53–58`), while `priorFindings` takes the branch's newest review among live and archived records (`branchReview`, `src/job/prior-findings.ts:117`), so when that review was retired to the archive, FINDINGS_NOT_FILED's `next` `limen file-review <id>` (`:86`) and its message's `limen show <id> --result` exit 2 `JOB_NOT_FOUND`, and the branch's repair and re-review stay refused | (1) no change; (2) note R-082: T-01's "the next command" should run, T-25 (1) lists "reference resolution" among its policies, and R-082's note of gate 5.7 already keeps a refusal's `next` true (R-074 OP 6); (3) note R-224, which reads a landed job's change from its record | no stage-9 row rewrites the job references or `priorFindings`; that an archived job has no reference is the resolver's stated rule (`reference.ts:9`); the case needs a done reviewer that is the branch's newest review, abandoned, `not filed`, and retired 24 h after its marker (`RETIRE_AFTER_MS`, `src/runtime/retiring.ts:23`), since a reviewer gets no `landed` marker (the outcome); it is loud (exit 2 naming `limen status --all`); the fix is a choice of behaviour (an abandoned review skipped, or an archived one filed), not an error's form, so it lies outside R-082's errors; R-224's row and D-268 (1) name a landed job whose branch is gone, not an archived job | (1) |

For R-196 OP 1's pick (1), the note added to the block above, after R-084's:

```
  - R-086 (R-196 `outcome.md` → Open point 1; D-092): at `b892fe32` the check wake's header (`checkHeader`,
    `src/project/project-wake.ts:335`) puts one `gh api repos/<repository>/actions/runs/<id>/jobs --jq …` command per
    failed run of the check record (`:350–353`) into one line with no bound, and the record holds up to `PAGE`, 100
    runs (`src/runtime/checks-step.ts:42`, `:189`), so the header can reach about 13 KB, which the wake hook injects
    whole (R-196 review round 1 note 5, which named R-085 for "the context-message budgets"). R-086, which sets the
    budgets of the fixed text a session receives from the final measurement (T-09; D-267 (7) adds a group member's
    packet and a round's continuation), gives that header a bound of the registry (T-10): the commands of the first
    runs, the count of the rest, and the commit's checks page, which the header already names (`:358`), for the whole.
```

## Unmeasured items with no M-NN

"measured" means a step of a0.8.0's deployment (2026-12-13/14, runbook steps 1–23 for 8.0–8.5) read it, by the
record of `limen-rebuild-114`; "none" means the item is no quantity to compare before and after, with the reason.

Measured at a0.8.0's deployment, whole (14):

| Source | Item | Measure | Evidence |
|---|---|---|---|
| R-194 item 2 | jiti 2.7.0's load of an entry under `tryNative: false` | measured: 8.4 | three coordinators started fresh on a0.8.0 and answered, block `coordinator`'s 5.10 read each hook's step at 0.0–0.4 s (M-14), and F012's worker and reviewer ran; a hook that fails to load stops its start (R-194 → Unmeasured) |
| R-195 | the length of `limen migrate --dry-run`'s report on the seat's projects | measured: 8.0 (steps 3–4) | 10–15 report lines in the three projects (78, 86 and 7 records) against about 340 at a0.7.0, "R-195's measurement"; one-time |
| R-196 | gh 2.46.0's `--jq '… @tsv'` and the failed job's log | measured: 8.5 | "`gh api` 2.46.0's `--jq @tsv` and the failed job's log, exit 0, through the proxy" |
| R-200 item 2 | the spool on the seat, its owner and modes | measured: 8.2 (step 19) | `research-account.ts install` exit 0, "spool mode 1770 with the default ACL" |
| R-201 item 1 | the default ACL with the sticky bit and mode 1770, `ProtectHome=yes` with the published copies readable, `systemd-analyze verify` of the units | measured: 8.2 | the spool as above; "the units verify"; runs 1 and 2 and the judge ran on routes the scan takes from scratch's published copy (R-214's row) |
| R-204 item 1 | how a member and the coordinator read the JSON form | measured: 8.1 | the coordinator's `group share` reached team-2's final job as `[limen-group-delivery:` in its session, and the group's final result read as a synthesis (M-15: 1 of 1); a model's reading is no count beyond M-15 |
| R-205 | a real group's land | measured: 8.1 | `limen group land` → land job at `9316b0c`, criteria 2 of 2, review `PASS`, `limen land` exit 0 (`ee98fa3`) |
| R-206 | one wake per group on the real Pi, with no turn per batch | measured: 8.1 | one group wake ("holds 0 open divergences"), the coordinator quoting it |
| R-208 | a real Pi run of the fixture's group | measured: 8.1 | group `f23dcd3b-…` with `draft,final` in the fixture's repository: team-2 and team-3 finished, team-1 (`openai-codex`) failed for its provider's missing login, which R-222 and R-223 take (D-268) |
| R-209 | the owner change to the research account's uid; its login | measured: 8.2 (step 20) | `engine-setup.ts install --research` exit 0, block `engine` 15/0/1, "the research account's Claude login lies in its `CLAUDE_CONFIG_DIR`" |
| R-210 item 1 | the runner's sandbox and login: every directive, `verify` and `security`, the hidden paths, the login, `cgroup.procs` after a clean run, one question | measured: 8.2 | "the runner's sandbox has every directive of `seat/units.ts` (systemd's exposure 3.1 "OK")"; in the runner's mount space `/home`, `/root`, the spool and the published copies deny the research account; runs 1, 2 and the judge ended `done`, an end the runner makes only when its cgroup holds it alone at the engine's exit (`othersInCgroup`, `src/research/engine-run.ts:459–465`) |
| R-214 | the judge's run: the sources through Pi's `read` under the sandbox, their modes, three runs in the shared Max window | measured: 8.2 | the judge ended `done` and every citation is `proven` (its reads and modes shown by the judge's `done` and its proven citations, not
listed; 15, 18 and 19 lines, none `guessed`); the three Opus runs took about 1 point of the 5-hour window and under 1 of the week's |
| R-215 | the research wake in a live coordinator session and its handling | measured: 8.2 | one wake counted the judgment's 1 `open` line, and the coordinator settled it itself (T-35 (4)) |
| R-218 | a model with no end tool ends its turn with its report | measured: 8.2 | runs 1 and 2 ended `done` and Limen filed `report 1` and `report 2` (`a4b713a`) |

Measured in part; the rest needs no metric (6):

| Source | Item | Measure | Evidence and reason |
|---|---|---|---|
| R-192 | the alert on the seat: ntfy from the alerts account, its read of the real `usage.json`, a real expiry, Claude Code's renewal within the grace, the renewal command | in part: 8.0 (step 6) and 8.3; rest none | step 6's reboot: the usage poll's real `TOKEN_EXPIRED` with its `next` line, the renewal command; 8.3: `seat login TOKEN_REFUSED` and `seat login TOKEN_EXPIRED`, from readings written by hand at the real path while the timer stood (the alerts' read through the passage), reached the phone by ntfy, each once, and the timer's next real reading came back `failure: null`; the record does not say whether that renewal fell within `RENEWAL_GRACE` (5 min, `seat/alerts.ts:110`), and it needs no metric: an expiry work does not renew rings the phone, the alert under test |
| R-193 | phase 4 on a fresh x64 or arm64 box; phases 7 and 10 on a fresh project | in part: 8.1; rest none | phase 7 on a fresh project ran at 8.1 (steps 15–16): root's owner entries, the owner channel and the alerts for the fixture's repository, its copy published at `bdca72d`, then its coordinator; phase 4 on a fresh box and phase 10's smoke ticket are one-time install text with no fresh box or project in the plan, which R-081 writes from the code |
| R-201 item 2 | the journal under systemd: one line per file, exit 4 on a stuck folder | in part: 8.2; rest none | the scan's and the runner's lines were read at step 22 (2 sources fetched per run, 0 failed; `ran run n … done`); no folder stuck, and its exit 4 is a loud failure path, no rate |
| R-202 | the agents' read of `results/` and `refused/` by their modes; one question filed end to end | in part: 8.2; rest none | `report 1`, `report 2` and `judgment` filed on scratch's `main` (`a4b713a`), which the agents' sweep reads from `results/`; no question was refused, so `refused/` was not read: the first refusal shows as its research wake (R-215), a yes-or-no fact |
| R-211 | the fetch: git under the scan unit, a blobless clone over https, Node's `fetch`, the 1,320 s bound | in part: 8.2; rest none | runs 1 and 2 fetched 2 sources each, 0 failed (the runbook's question names a page of nodejs.org and a file of the whatwg/url repository at a commit), and the research account's git and Node fetch reach the open network (step 19); the bound needs a slow host and is the scan unit's `TimeoutStartSec` from the registry (`SCAN_BOUND_SECONDS`, `seat/units.ts:270`) |
| R-216 item 2 | the alerts' read of `.limen/research/` under the seat's umask; the runner's removal of a re-queued run's work folder | in part: 8.2; rest none | "the record modes 775/664 under the agents' umask 002 read by the alerts as other"; a re-queue needs a real 5-hour limit (`## State` → Next 2), and the removal is a one-time file fact shown then, beside R-216's own item 1 (M-11) |

Not measured; none (5):

| Source | Item | Measure | Reason |
|---|---|---|---|
| R-197 | the doorbell's setup and doctor on the seat's layout | none | no project uses the GitHub module while D-113 pauses them (D-248); a yes-or-no install fact that the doctor's row "root-owned Node <NODE_MAJOR> or newer interpreter" (`src/integrations/github-doctor.ts:324`) reports whenever root runs it |
| R-200 item 1 | the entropy rule's false refusals and misses on real questions | none | research runs only in limen-scratch (D-265 (3)) and the projects stay paused until a1.0.0 (D-113), so there is no stream of real questions to count; 8.2's one question passed the scan; a false refusal reaches the coordinator as a research wake naming its code (R-215); a miss cannot be counted without questions known to hold secrets, which the fixtures and samples of R-200 Decision 9 are |
| R-210 item 2 | whether `kendex:rate-limit` fires for the 5-hour limit in a research run (E-9) | none | a yes-or-no engine fact that only a real limit shows, as step 3.4 reads it for jobs at the next real limit (E-9) (8.2's three runs took about 1 point of the window); the first research run a limit stops shows it, with R-216's item 1 (M-11) |
| R-079 | whether the coordinator runs `limen spawn quality` when the wake comes | none | the quality module is off on every project (`src/project/modules.ts:4–5`) and no step of 9.0–9.3 switches it on; once on, each quality wake is a folder `.limen/project-wakes/quality-<key>/` (`src/project/project-wake.ts:3`) and each pass a job of role `quality` (`src/runtime/roles.ts:76`), so the records give the count without a metric |
| R-080 item 2 | a reader of the model file | none | no reader of the feed exists in the repository and Picture is off on every project (the outcome); no quantity to compare |

Not measured; none, read at step 9.2 by the sentence above (3):

| Source | Item | Measure | Reason |
|---|---|---|---|
| R-204 item 2 | whether Pi 1.5.1 keeps a tool result's `structuredContent` | none; 9.2 | a yes-or-no engine fact; 8.1's record names the delivery header in the member's session, not the structured content, which the runbook left to a reading of the session; 9.2 reads a team job's tool results for R-221 |
| R-207 item 1 | the engine side of the hold under the real Pi and the bridge (a long await, the continuation, a `message_end` for the entry) | none; 9.2 | 8.1 ran no worker: three teams held the three slots at `maxJobs` 3; yes-or-no engine facts, which 9.2 reads once a team's worker runs |
| R-213 | the real Pi side of a steer to a held team job | none; 9.2 | 8.1's steer reached team-2's final job while it was `starting`, not held; as R-207's item |

Outside the 28, the items that name an M-NN and a step of the deployment: R-194's M-14 at 8.4 read 2.6–5.9 s from a
coordinator's start to its context message against a0.7.0's 16.4–18.5 s, each hook step 0.0–0.4 s ("below a second",
as R-194 expected), `process → wake` 1.2–1.3 s holding Pi's own start; R-077's and R-078's M-11 items at 8.1 and 8.2
gave M-15's first readings, 1 of 1 and 2 of 2 a synthesis. The others name 9.1, R-086 or no step.

## The inventory, checked

- The (b) count holds: 16 points in section 4's list; the 17th `· b ·` (line 635), R-206's reviewer's T-30 answer,
  is a review note outside the totals, placed here apart with R-084.
- R-194 OP 5 and R-195 OP 2 send comment fixes to R-086 and R-196 OP 1 a budget to R-085; as the inventory's
  "Outside the outcomes" says, the comments are R-084's and the budgets R-086's, and this file places them so.
- R-197 OP 2, marked (a), is held only in part: R-082's note of D-196 (3) folds `safeParents`, `privatePath` and
  `rootOnly`, and names neither `rootExecutable` (`src/integrations/github-doctor.ts:132`) nor the test knobs of
  `src/platform/root-owned.ts`, as the inventory itself says; after the check, R-082's note of this gate takes
  `rootExecutable`, and the knobs stay by that module's header (check D7).
- R-207 OP 4's "the ticket that next changes the hold" was R-213, which changed the hold's comment and its test file,
  not the hold's code, and left the test; R-221 is the first ticket that changes what the hold delivers.
- R-210 OP 4's "seat steps of 8.2" never met the case: the deployment ran before the research account existed; 9.0 is
  the first deployment with the runner installed.
- Line numbers moved since the outcomes: R-210 OP 7 (a)'s tests are at `test/research/engine-run.test.ts:249`,
  `test/seat/research-account.test.ts:1236` and `test/research/runs.test.ts:177` (246, 672 and 171 at R-210's commit
  `763a83e0`); in R-208 OP 7, `test/job/finalize.test.ts:315` is the doc comment of `groupOf` and `:340` the test's
  name. R-079 OP 6's file was changed since by six tickets, not by R-215 alone.
- Section 5: its counts hold (38 items in 27 tickets, 28 with no M-NN, 8 of them with no step). Since the inventory,
  the deployment measured 14 of the 28 whole and 6 in part, R-195's "no step" item among them; the step it names for
  R-207's first item and for R-213's (8.1) did not measure them, since no worker ran at `maxJobs` 3.
- D-267 (6)'s 135 is the inventory's 140 less the five points Q-178–Q-180 asked about, R-078 (1)–(4) and R-207 (1)
  (`.night/sheets/Q-176.md`, the bulk confirmation's paragraph); the counts agree (check D1).

## Counts

A point counts once.

| Section | Points (16) | Detail |
|---|---|---|
| Placed since the inventory | 0 | — |
| Notes for planned tickets | 12 | for 5 tickets: R-081 2, R-082 1, R-083 5, R-084 3, R-221 1 |
| Seat steps (After stage 9) | 1 | R-210 OP 4: 1 sentence, step 9.0 |
| New fix tickets | 0 | — |
| `Tools:` changes | 0 | — |
| For Adrian at gate 5.8 | 0 | — |
| No change | 1 | R-080 OP 7 |
| Doubtful | 2 | R-196 OP 1 (pick: note R-086), R-198 OP 1 (pick: no change) |

Points: 12 + 1 + 1 + 2 = 16. With the picks: notes 13 for 6 tickets (R-086 1), seat step 1, no change 2, doubtful 0.
Outside the 16: R-206's T-30 answer, in R-084's note (which then holds 4 sources), and the 9.2 sentence for three
`unmeasured` items. New R-NNN IDs: none. Questions for Adrian: 0.

Unmeasured, the 28 with no M-NN: measured whole at a0.8.0's deployment 14; measured in part, the rest none 6; not
measured, none 5; not measured, none, read at 9.2 by the sentence above 3. An existing M-NN 0; a new metric 0.

## Settled after the check (`limen-rebuild-115`, under D-183 and D-186)

The check's discrepancies D1–D9, each taken as it proposes: D1 the 135 of D-267 (6) agrees (the checked section); D2
R-192 measured in part (its row and the counts); D3 the 9.2 paragraph and sentence after R-222's Decision 1, the
fixture's `maxJobs` line `:57`, and the step's record when no worker starts; D4 the insertion point after D-268 (2)'s
note of R-081; D5 D-260 (1) for R-210 OP 7 (a); D6 a clause of R-081's note for the docs' Upgrade step 1, beside 9.0's
sentence; D7 a clause of R-082's note for `rootExecutable`; D8 R-083's note independent of R-082's order; D9 the five
wordings. Both Doubtful picks stand as the check confirmed: R-196 OP 1 a note of R-086, R-198 OP 1 no change. R-222's
Decision 1 cites `:57`. The notes, with R-086's after R-084's, went into `plan.md` → `## Tickets` as "Notes of gate
5.8", the two sentences into `## Deployment` → 9.0 and 9.2. No question for Adrian (the check's D-186 answer).
