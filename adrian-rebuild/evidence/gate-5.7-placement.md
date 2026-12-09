<!-- PL: Rozmieszczenie 23 otwartych punktów (b) etapu 7 przebudowy Limena i 20 pozycji `unmeasured` bez M-NN z
inwentarza bramki 5.7, przy `HEAD` `7875dacf`, w formie `evidence/gate-5.6-placement.md`. Każdy punkt ma jedno
miejsce: 16 notatek dla ośmiu planowanych ticketów etapów 8–9 (najwięcej, pięć, dla R-085; R-078 z wyboru sekcji
Doubtful), zdanie kroku 8.0 o kolejności jednostek przy starcie seata, dwa punkty umieszczone już po inwentarzu i
cztery bez zmiany; z pozycji `unmeasured` jedna daje nową metrykę M-14 (czas startu koordynatora i joba), reszta nie
wymaga miary. Stan: wersja końcowa; agent kontrolny sprawdził 46 wierszy, a sesja główna rozstrzygnęła jego
rozbieżności D1–D7 pod D-183 (sekcja na końcu) i naniosła notatki, krok 8.0, M-14 i tabelę kosztów do `plan.md`; bez
nowych ticketów, zmian `Tools:` i pytań do Adriana. -->

# Gate 5.7 placement (stage 7's open points marked (b))

Final, at `HEAD` `7875dacf` (branch `adrian-rebuild`, 2026-12-09): a read-only draft for the session that starts
stage 8 (`## State` → Next 2), checked by `evidence/gate-5.7-placement-check.md` and settled by the main session
(the last section); the rows and texts below carry the settled form. Input: `evidence/gate-5.7-inventory.md` (read at `a8f26f7f`) → section 4, the 23 points marked
`· b ·` (counted again: 23, as its list says), and section 5, the 20 `unmeasured` items that name no M-NN; each point
read again in its own `outcome.md`, `review.md` and `ticket.md` (`adrian-rebuild/R-NNN-<slug>/`); `plan.md` →
`## Tickets` (the rows of stages 8 and 9, R-192–R-196 among them, and every notes block under the table),
`## Deployment` → After stage 7, 8 and 9, `## Measurement`, `## Decisions` (D-092, D-104, D-145, D-186, D-196, D-204,
D-236, D-242, D-243, D-246, D-247) and `## State` (the entry of `limen-rebuild-98`, which records a0.7.0's deployment
after the inventory); `audit.md` A-105, A-108, A-109; code facts by `git show` and `git grep` of `7875dacf`. Rules:
D-092 (a note that needs code or tests goes to the notes of the ticket that rewrites that part, or stays in the
outcome's open points when none does); D-196 (3) (R-082 widened by T-25 (1)); D-186 (the session settles everything
whose answer does not turn on what only Adrian knows or values); D-104 and D-145 (the final texts and help are
R-085's). "OP n" is `outcome.md` → `## Open points` item n (unnumbered bullets by order); "R2 OP 1" is R-069's
`### Open points (round 2)` item 1; "Rk nn" is `review.md` → Round k, note nn; "(n)" is `ticket.md` → `## Decisions`.
No new R-NNN ID is proposed.

For the gate as a whole (not placed here):
- Sections 1 and 2 of the inventory (124 settled points, 33 night defaults) are confirmed in bulk by D-246 (2).
- The (a) and (c) points need no place; the six review notes onward are (a) 5 and (c) 1.
- Section 6's codes and wordings: as D-104 and D-145 did, they stand as listed, and the final texts stay R-085's.
- Section 8's steps 7.0–7.11 ran on 2026-12-09 (`## State`, `limen-rebuild-98`); D-247 moved 7.11's synchronizer
  gate, 7.4's tab names and 7.10's expiry to step 8.0.

## Placed since the inventory

| Source | Point | Place | Record |
|---|---|---|---|
| R-172 OP 2 | step 7.6 could restart `systemd-resolved` once and run block `egress` again, so the root line reads the ACL of the socket that start made | done at step 7.6 | `## State` → `limen-rebuild-98` (`2b7f156e`): "`user:adrian:---` back after a restart of resolved (R-172 OP 2)" |
| R-181 OP 1 (= R1 n1) | the smoke job of `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` (`limen spawn --detached "…"`) exits 2 with `TICKET_ROLE_TASK` | R-193's row | D-247 (1) (`d711cace`): R-193 "The seat's setup docs install root's Node as the seat holds it, and the smoke job runs on a ticket" (A-109, whose Evidence names R-181 Open point 1) |
| outside the outcomes (the inventory's "b, no row or note") | the usage poll's `TOKEN_EXPIRED` while the seat idles | R-192's row; step 8.3 | D-247 (1): R-192 "An expired or refused Claude login of the agents' account rings the owner's phone once" (A-108); `## State` → Next 4: "now R-192's" |

## Notes for planned tickets

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-185 OP 3 (no review note) | `src/job/group-rounds.ts` still ends a group round's result with "…keep what you choose on one branch and land it"; `test/job/wake-text.test.ts`'s A-008 test refuses any word `land`, and holds only because its jobs name no branch | note R-077 (the group line); its test half note R-083 | R-185 `ticket.md` → `## Out of scope`: "Groups' "…land it" (`src/job/group-rounds.ts`): R-077"; R-077's row: "a model-free group land"; the test half: R-083's row (T-29 (3): "does this test fail for exactly one reason?") |
| R-071 OP 1 | "or asks you" stays in `docs/jobs.md:81` ("Neither state is approval"), left for R-185, whose land asks nothing; line 17's "…or a merge" is stale for a job's land, while the owner still lands owner-file branches with `land-owner` (`templates/manual.md:18`), so it narrows rather than goes | note R-081 | R-185 is done, so the source's destination is spent; R-081's row: "Docs from the code with generated sections" (A-084); gate 5.6 placed docs gaps there (R-063 OP 2, R-064 OP 2) |
| R-069 R2 OP 1 (= R2 n3) | a damaged live record that review's or continue's older checks (`newestOnBranch`, `worktreeJobs`) read first ends `BAD_DATA` with its path and no step; a safe step for a live job is "the record reader's (`src/job/record.ts`), outside R-069" | note R-082 | R-082's Sources hold T-25 since D-196 (3), and T-25 (1) names "record reading" among the policies with exactly one module; T-01: an error ends the command with "a message and the next command"; gate 5.6 placed a missing `next` for an unreadable file there (R-152 OP 7) |
| R-074 OP 6 (= R1 n3) | after `CHECKOUT_BEHIND`, `notOpened` says "not committed" and names `limen ticket commit FNNN`, against that error's own message | note R-082 | the review: "D-092: no later ticket rewrites `notOpened` … its fix keeps that error's message and `next`"; T-01: "Limen has one error type: class, code, message, next command"; R-082's note of R-075 wraps another write failure the same way ("R-082, which brings untyped errors to zero") |
| R-169 OP 5 (= R1 n2) | the test "BAD_DATA: copiedText refuses a folder or a FIFO at the path, …" checks two cases and stops at the first | note R-083 | the source: "the next ticket that changes `test/project/published-copy.test.ts` splits it in two"; R-178 (`6dee0215`) changed the file since without it (inventory); R-083's row (T-29 (3): "tests that combine several mechanisms are split") |
| R-074 OP 9 (= R1 n7) | the header comment of `test/cli/answer.test.ts` breaks at line 3 | note R-083 | the source: "for the next ticket that changes that file", unchanged since R-074 (`0ee364e8`); T-29 (5): "A file opens with one line on what it tests"; R-083's note of gate 5.6 does it for three other files |
| R-172 OP 5 (= R2 n1) | seat tool lines over 100 characters: the proxy's install line, its `next:`, uninstall's summary and two more uninstall lines | note R-085 | the source: "to R-085, which sets the final texts, or to a ticket of the seat tools' output width if one is made (D-092)"; no row of stages 8–9 is such a ticket; D-104: R-085 writes the final texts |
| R-173 OP 1 (= R1 n2) | the same install line counts only the names (`… of ${EGRESS_HOSTS.length} hosts`), not the patterns | note R-085 | the line is R-172 OP 5's proxy line, so one rewording settles its width and its count; the source: "Whether to change it is the main session's decision" |
| R-173 OP 4 (= R1 n1) | the proxy's start line is 101 characters | note R-085 | the source: "it goes with R-172's install and uninstall lines over 100 … to R-085 or a ticket of the seat tools' output width (D-092)" |
| R-187 OP 4 (b) (= R2 2b) | `CHECKOUT_BEHIND` says "main of <root>" also for another checked-out target | note R-085 | R2 2b: "words of `src/project/main-move.ts`"; D-104: R-085 writes the final texts; gate 5.6 placed `migrate`'s summary there (R-164 OP 4) |
| R-188 OP 3 (no review note) | land's `next` for a run `not run` suggests a `limen continue`, which cannot help a refused command (nor a missing `gateCommand`) | note R-085 | the source: "land is out of the ticket's change"; R-185, which rewrote land's condition texts, is done; the record holds the run's reason (`criteriaLineWithReason`), so the text can name the step that reason gives; D-104 |
| R-182 OP 1 (= R1 n4) | `templates/worker.md:14` (the task's shape) and `:17` (a spec path that does not exist) are stale | note R-086 | the source: "a ticket that reads the worker's text (T-09) can cut or rewrite them"; R-086's row has T-09 as its source and measures each role's context message, whose role part is `templates/<role>.md` (`src/runtime/context-message.ts`, `Role: <name>`); T-09: "when code already guarantees the source, the sentence leaves" |
| R-183 OP 4 (no review note) | `templates/worker.md:9` says "the findings file if there is one", now `## Prior findings` | note R-086 | the source: "a ticket that reads the worker's text (T-09) can name the section"; the same row and file as R-182 OP 1 |
| R-145 OP 2 (no review note) | the estimate is compared as written, so `24h` is not `1d` | note R-146 | the source: "R-146 converts both forms to elapsed time itself"; R-146's row (planned, stage 9) has no note |
| R-190 OP 1 (= R2 n1) | `queueTime` (`src/job/statistics.ts`) computes the wait itself, a third copy beside `timeWaited` | note R-146 | the source: "for the ticket that next rewrites `src/job/statistics.ts` (D-092)"; R-138, the last ticket of `limen stats`, is done; D-204 (2): R-146 is "a Monte Carlo of past throughput and lead times, with … the owner's waits apart (M-06)", whose parts `limen stats` computes in that file |

The note text, added under `## Tickets` after the block "Notes of R-138" (the last before `## Deployment`), with
R-078's note of the Doubtful section after R-077's:

```
- Notes of gate 5.7 (`evidence/gate-5.7-placement.md` → Notes for planned tickets, Doubtful and Settled after the
  check, checked by `evidence/gate-5.7-placement-check.md`; D-092's destinations of stage 7's (b) open points, placed by
  `limen-rebuild-98` under D-183 and D-186):
  - R-077 (R-185 OP 3): a group round's result (`src/job/group-rounds.ts`, at `7875dacf`) ends "Next: read the
    result, keep what you choose on one branch and land it, then run limen group close <id>.", the "land it" that
    R-185 took out of the job wakes (`DONE_WORDS`, D-243 (3)) and left to R-077 (R-185 `## Out of scope`); R-077, whose
    group land is model-free, makes that line name the group land's own step.
  - R-081 (R-071 OP 1): `docs/jobs.md` at `7875dacf` still says at line 17 "The coordinator asks about product
    ambiguity, a real tradeoff, credentials, or a merge", though from a0.7.0 a job's land asks nothing and needs no
    word of the owner (D-004, R-185), while the owner still lands an owner-file branch with `land-owner`
    (`templates/manual.md`); line 81's "or asks you" (the paragraph "Neither state is approval"), which R-071 left for
    R-185, now reads as the coordinator's own question to the owner (`limen ask`, an escalation at the round limit,
    R-178), which holds. R-081, which writes the docs from the final code, narrows "or a merge" to the owner's
    `land-owner` of an owner-file branch and words "or asks you" as that question.
  - R-082 (R-069 round 2 OP 1; R-074 OP 6): a damaged live record that review's or continue's older checks read first
    (`newestOnBranch` and `worktreeJobs`, `src/job/unlanded.ts`, at `7875dacf`) ends `BAD_DATA` naming the record's
    path and no step, while the round count's `countedRecord` (`src/job/rounds.ts`) adds "move the job folder <dir>
    out of .limen/, then run the command again", a step that for a live job would leave its worktree to the daily
    prune as no job's (R-069 `ticket.md` → Decisions, round 2's `BLOCKED`; `deleteLandedBranches` of
    `src/runtime/pruning.ts` lacks the step too, R-185 OP 4). R-082, which gives record reading one module (T-25 (1))
    and every error its step (T-01), gives the record reader's `BAD_DATA` one step for a damaged record, and a safe one
    for a live job, so that its callers add none of their own. `limen decide --answers` wraps a failure of its
    ticket's `limen ticket commit` in `notOpened` (`src/owner/decision-changes.ts`): "ticket <code>, which records it
    in docs/, is written in <path> but not committed", with `limen ticket commit <code>` in `next`; for
    `CHECKOUT_BEHIND` the commit is made and that error's own message names git's two commands, so the wrapper
    contradicts it (R-074 review round 1 note 3); R-082 makes such a failure keep the error's own message and `next`
    after the decision's words (T-01: one error type, with class, code, message and next command).
  - R-083 (R-169 OP 5; R-074 OP 9; R-185 OP 3, its test): at `7875dacf` the test "BAD_DATA: copiedText refuses a
    folder or a FIFO at the path, which is no regular file" (`test/project/published-copy.test.ts`) checks the folder
    first and stops at its failure, so a fails-before run shows the folder case alone (R-169 review round 1 note 2);
    R-083 splits it in two (T-29 (3)). `test/cli/answer.test.ts` opens with a five-line comment broken after "(T-05
    (2)," in its third line (R-074 review round 1 note 7); R-083 gives it one opening line (T-29 (5)), as its note of
    gate 5.6 does for three other files. The test "no completion wake sends a job to landing or carries its final
    message or its task, whatever its state" (`test/job/wake-text.test.ts`) refuses any word `land` in the wake
    (`/\bland/i`), which holds only because its jobs name no branch, while since R-185 a done writing job's wake states
    land's condition (`Land of job <id>: conditions met`); R-083 makes it check what A-008 names (the sentence "Then
    land the work at the verified commit.", the final message and the task) rather than every word `land`.
  - R-085 (R-172 OP 5; R-173 OP 1 and OP 4; R-187 OP 4 (b); R-188 OP 3): at `7875dacf` these seat tool lines run
    past 100 characters: `seat/egress.ts`'s install line "enabled limen-egress.service: the proxy on
    127.0.0.1:3128 runs as <proxy> and tunnels port 443 of <n> hosts" (111 with `egress-proxy`, 131 with a
    32-character name; its count takes the names alone, not `EGRESS_HOST_PATTERNS`), its `next:` line (149 with
    `agents`, 175 with a 32-character name), uninstall's summary line (177) and its lines "no
    limen-egress-resolver.service was in place, so no entry of it is on …" (110) and "removed …" (216 with the seat's
    five paths), and `seat/egress-proxy.ts`'s start line "listening on 127.0.0.1:3128; tunnels CONNECT to port 443 of
    the listed hosts (names: 10, patterns: 1)" (101); the T-10 test leaves the first two aside (`asAtHead`,
    `test/seat/egress.test.ts`; R-172 round 2's option (c)). R-085, which writes the final texts (D-104), words them
    within 100 characters, the install line counting names and patterns as the start line does, or records why a
    seat tool's progress line is no T-10 view. `CHECKOUT_BEHIND` (`checkoutNotFollowed`, `src/project/main-move.ts`)
    says "main of <root> moved from …" also when land's target is another checked-out branch; R-085 names the target.
    Land's refusal of a run `not run` (`runRefusal`, `src/job/land-conditions.ts`) says "limen continue <id>
    "instruction" ends the job done at its tip, which Limen then runs", which cannot help when the run's reason is a
    refused command (a `Check` or `gateCommand` that names the account's home, R-188) or a project with no
    `gateCommand`; R-085 makes that refusal name the step its reason gives (the ticket's `Check` changed and
    committed, or the owner's `gateCommand` through the owner channel).
  - R-086 (R-182 OP 1; R-183 OP 4): `templates/worker.md` at `7875dacf`, the role part of the worker's context
    message, says at line 14 "Match the shape of the task … A task that names no shape is a slice", though no task
    built by code names a shape now (R-182) and a survey is known from its `## Criteria`; at line 17 that a spec path
    in the task that does not exist is a fault of the task, which spawn now refuses (`TICKET_NOT_AT_BASE`); and at
    line 9 to read "the findings file if there is one", which the task now gives under `## Prior findings` as
    `main:<path>` (R-183). R-086, which sets each role's budget from the final measurement (T-09: a sentence whose
    source code already guarantees leaves), cuts or rewrites lines 14 and 17 and names the section in line 9 before
    it measures the worker's message.
  - R-146 (R-145 OP 2; R-190 OP 1): a ticket's `estimate:` is kept as written (`ESTIMATE`, `src/spec/tickets.ts`, at
    `7875dacf`: `<n>h` or `<n>d`), so `24h` and `1d` are two values to the rule that keeps the first one written
    (`keptEstimate`, `src/spec/ticket-check.ts`; D-204 (1)); R-146, which checks estimates against what happened,
    converts both forms to elapsed time itself and says what a day counts. `queueTime` (`src/job/statistics.ts`)
    computes `leftAt - since` itself, a third copy beside `timeWaited` (`src/job/record.ts`), which `limen show` and
    the wake call since R-190 (Decisions (6)); R-146, which reads the lead-time parts of `limen stats` (M-06, the
    queue among them; D-204 (2)), makes `queueTime` call `timeWaited`, keeping its `elapsed` and its 0 for a job that
    never queued, with no change to `limen stats`' output.
```

## New fix tickets

None. No (b) point is placed as a fix ticket; the one that comes nearest to the bar (a defect that can block work on
a critical path with no planned ticket reaching it) is R-183 OP 1, under Doubtful.

## `Tools:` changes

None. Stage 7's `Tools:` points were settled before this placement (`0df73dd3`, `7875dacf`: seat-check's reading of
the bus's refusal and of the steered job, D-247 (1)).

## Seat steps (After stage 8)

A finding the step shows becomes a fix ticket the session opens (D-186).

| Source | Point | Destination | Line to add |
|---|---|---|---|
| R-172 OP 6 (= R2 n2) | at boot, `Before=systemd-user-sessions.service` holds back logins and `user@<uid>.service`, not a system unit run as the agents' account with no order after it (guessed, none known); "Step 7.6's `systemd-analyze critical-chain` shows the order" | step 8.0 | the sentence below, appended to 8.0 |

The sentence appended to step 8.0 (7.6 read the order with `systemctl show -p Before`, and `## State` →
`limen-rebuild-98`, choice (3), left `critical-chain` "after the next reboot", which no step holds; settled form, D3
below):

```
  The resolver unit's order at boot (R-172 OP 6; `## State`, `limen-rebuild-98`, choice (3)), read after the seat's
  first boot since step 7.6; if the seat has not booted since then before the window, the window reboots it once, as 6.6 did, and
  runs block `reboot`. As root, the boot's journal (`journalctl -b -o short-monotonic -u
  limen-egress-resolver.service -u systemd-user-sessions.service`) and `systemd-analyze critical-chain "user@$(id -u
  adrian).service"` show the resolver unit finished before `systemd-user-sessions.service`, and `getfacl
  /run/systemd/resolve/io.systemd.Resolve` holds `user:adrian:---`; `grep -rlx 'User=adrian' /etc/systemd/system
  /usr/lib/systemd/system` lists each system unit that runs as the agents' account, and `systemctl show -p After
  <unit>` of each names `systemd-user-sessions.service`; a unit whose order does not is a finding.
```

## For Adrian at gate 5.7

None. No point's place turns on what only Adrian knows or values (D-186): each follows from D-092, D-104, D-204,
D-236, D-243, D-247, the taste rules the destination rows name, the deployment's record and the code.

## No change

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-187 OP 4 (a) (= R2 2a) | a land that closes nothing, beside an uncommitted edit of `spec/build.md`, merges, then gives its board commit's `TICKETS_UNCOMMITTED` as `STATE_CHANGED` (exit 3) | no change | R2 2a's disposition: "the message carries the refusal's fix and the land to run after it, so the land is not stuck as F1's was; the class is the one Change 4 asks for a refusal after the merge"; the merge is written, nothing is lost; no row of stages 8–9 rewrites land's close (`closeNothing`, `afterMergeFailure`, `src/job/landing.ts`) (D-092) |
| R-187 OP 4 (c) (= R2 2d) | `limen migrate` and `limen init` write the board and do not refuse inside a job's scope | no change | both write the board only where none is, or an older one written by hand ("a generated board stays as it is", `src/spec/board-migration.ts`; `limen init` makes "each project file that is not there", `src/project/setup.ts`), and a job's worktree is cut from `main`, whose board is generated since step 6.4; a branch that did change the board is refused at land (`BRANCH_CHANGES_BOARD`) with a `next` that repairs it; R2 2d: "accepted: outside Decision (5)'s six commands" |
| R-187 OP 4 (e) (= R2 n3) | a `commit.gpgSign` with no working signer fails the git probe's `commit-tree` and names `merge-tree --write-tree` as missing | no change | R2 n3's disposition: "the probe reports a git that cannot land", since land's `commitMergeTree` would fail the same way; on the seat the start tool runs the requirements first at every coordinator start (`seat/coordinator.ts`, `input.requirements`), and the three coordinators started at 7.8 on 2026-12-09, so the agents' git passed the probe there |

## Doubtful

| Source | Point | Candidates | Why not settled | Pick |
|---|---|---|---|---|
| R-183 OP 1 (= R1 n1) | a review whose filing ended `not filed` (the seat sweep found its runner lost after its second start, `recoverFiling`) blocks its branch for good: a repair's or re-review's spawn refuses `FINDINGS_NOT_FILED` with a null `next` (`src/job/prior-findings.ts`), and `limen file-review` files only a `pending` filing, so the work lands only after `limen abandon` and a new worker on a new branch | (1) note R-078: R-078 extends R-070's filing to a researcher's `report-<n>.md` and `judgment.md` (D-236 (2)), so it is the next ticket that rewrites the filing (`src/job/filing.ts`); (2) note R-082: a refusal with a null `next` where a step exists (T-01) | no row names a retry, and the review says "no ticket of the plan retries a `not filed` filing"; R-078 is off by default (G1.11) and may file reports by a path of its own, while R-082's scope is errors, not a new retry; the case is rare (a runner lost twice) and loud (exit 1 naming the reason and `limen show <id> --result`), so a third reading is no change; the check adds that "runner lost after its second start" also covers two failed tries of a lasting cause (a failed try leaves the filing pending and its runner gone), so "rare" holds less | (1), with the note text below and the check's addition (the note goes with the part of R-078 that rewrites the filing if R-078 is split; its test retries a review with research off) |
| R-187 OP 4 (d) (= R2 2e) | a land killed between `moveHead` and `followCommit` (`src/project/git.ts`, through `moveMain`) leaves HEAD at the merge, the index at the old tree and no `merged` step, so its run again refuses `TARGET_STAGED` ("commit or unstage them first"); the hold step's and the owner step's moves share the window | (1) no change; (2) note R-077: its model-free group land is the next mover of `main` through `moveMain` (D-243 (5): "the one mover of `main`"), so it adds a test of a kill between the two calls and a run again that recognizes HEAD at its own merge | guessed, in a window of two git calls; nothing is lost (`main`'s ref holds the merge) and the refusal is loud; the hook refuses a session's commit on `main` (`NO_COMMAND`, R-156), so no coordinator or job follows the refusal's "commit" into a revert; a person at the seat could, which the open point keeps for the gate's reader; but no planned ticket rewrites `moveMain` itself, and R-077 only calls it | (1) |

For R-183 OP 1's pick (1), the note added to the block above, after R-077's:

```
  - R-078 (R-183 OP 1): a review whose filing ended `not filed` (`recoverFiling`, `src/job/filing.ts`, at `7875dacf`:
    the seat sweep found its runner lost after its second start) blocks its branch for good: a repair's or
    re-review's spawn refuses `FINDINGS_NOT_FILED` with a null `next` (`src/job/prior-findings.ts`), and `limen
    file-review` files only a `pending` filing, so the branch's work lands only after `limen abandon` and a new
    worker on a new branch (R-183 review round 1 note 1). R-078, which extends the filing to a researcher's
    `report-<n>.md` and `judgment.md` (D-236 (2)), lets `limen file-review` try a `not filed` filing again and names
    that try in the refusal's `next`, for a review and a report alike; its test retries a review's `not filed` filing
    with research switched off. If R-078 (L) is split (D-220 (5)), this note goes with the part that rewrites the
    filing.
```

## Unmeasured items with no M-NN

"none" means the item is no quantity to compare before and after; each reason names where the seat showed it.

| Source | Item | Measure | Reason |
|---|---|---|---|
| R-172 item 1 | the bus reads the policy at reload and refuses the agents' `ResolveHostname`; busctl's and resolvectl's words guessed | none | a one-time seat fact, read at 7.6 (2026-12-09): block `egress` 27/1/3, its one FAIL busctl's `Call failed: Access denied`, the bus's refusal in the seat's words, which `Tools:` `0df73dd3` reads |
| R-172 item 2 | which of the bus and the varlink socket the seat's `resolvectl` (systemd 259) uses | none | a one-time fact of the seat's systemd; 7.6's block `egress` line "resolvectl query fails for the agents' account" passed, whichever it took |
| R-172 item 3 | `systemd-analyze verify` and `enable --now`; the unit runs again at each start of resolved; `setfacl` in `/run`; the order before the user sessions | none | 7.6's `egress.ts install` exited 0, and the install verifies its units with `systemd-analyze verify` before it loads them; 7.6 read the entry back after a restart of resolved (R-172 OP 2) and `Before=systemd-user-sessions.service`; the order at boot is the 8.0 sentence above (R-172 OP 6) |
| R-172 item 4 | the agents' connect refused with EACCES; varlinkctl's words; `getent hosts` exits 2 | none | yes-or-no facts, read once at 7.6 by block `egress` (27 PASS, 1 FAIL, the bus line that `0df73dd3` now reads, 3 LOOK) |
| R-172 item 5 | `setfacl -x` of an absent entry exits 0 | none | shown only by `egress.ts uninstall`, which no window runs (a rollback's step); if it fails, uninstall exits 4 naming the command and its error (R-172 OP 3) |
| R-172 item 6 | root's and the proxy's lookups still work; one job and one coordinator turn reach the model | none | read at 7.6, and the steps after it (7.5's F010 and F011, the coordinators' turns) ran through the proxy; a later loss is no rate but a failure of every turn, which M-11's kinds show |
| R-173 item 1 | a coordinator reads a failed check's log, and the proxy's journal holds no refused log host | none | step 7.7 (2026-12-09): `gh run view --log(-failed)` of the seat's gh 2.46.0 printed nothing, `gh api …/actions/jobs/<id>/logs` printed the log through the proxy, the journal held no refused GitHub host; 8.5 (R-196) reads it again by the named form |
| R-173 item 2 | GitHub may serve the logs from other names | none | 7.7's journal named the storage host the proxy allowed (`productionresultssa16.blob.core.windows.net`, a host of `EGRESS_HOST_PATTERNS`) and no refused one; a new name later shows as a refused journal line and a failed read, which a commit adds (R-173 ticket → Risk), not a count |
| R-174 | whether the coordinator stops writing a spawn's task around the guard | none | the behaviour follows a refusal (A-105's Scenario), and R-174's test shows the guard no longer refuses a quoted wait inside a limen call, so a session holds nothing to write around; M-05's `sleep` count sees both forms alike (R-174 `## Unmeasured`) |
| R-175 item 1 | a coordinator in a Herdr tab that is no login shell exits `PROXY_NAMES_MISSING` with `exec bash -l` next | none | step 7.8 (2026-12-09): exit 4 with `PROXY_NAMES_MISSING` and its `next`; the coordinators started from login shells answered |
| R-175 item 2 | whether the agents' account can see `/etc/limen-egress/rules.nft` | none | 7.8's refusal fired, so the account sees the file: one it cannot see reads as absent and the check never fires (R-175 OP 2) |
| R-176 item 1 | the breakdown of a real start on the seat | new metric M-14 | start time recurs as a seat problem (R-065 OP 5 at a0.6.0, A-107, R-194), and nothing measures it at a1.0.0; the row is below, read after a fresh start of each coordinator and one job's first turn as 7.9 and 8.4 read it; step 8.4 names M-14, and 9.1's list reads "M-02–M-09, M-11 and M-14" |
| R-176 item 2 | the cost of the marks themselves | none | inside M-14's times: one `performance.mark` per hook factory and one `appendEntry` per process start, expected far below the 0.1 s 5.10 prints (R-176 `## Unmeasured`); not separable on the seat |
| R-072 item 1 | `PI_SESSION_FILE` under the bridge; a quote of Adrian's last message passes and a wake's is refused | none | step 7.3 (2026-12-09): `limen decide --answers Q-003 --quote …` recorded D-001, a wake's line refused `QUOTE_NOT_FOUND` (in a session with 0 owner messages after a handoff; the unit tests cover a wake's line beside owner messages); the plan's words differ from the code: any owner message of the current session passes, not only the last (`## State`, `limen-rebuild-98`) |
| R-075 item 1 | the `needs-adam` keys before the migration against the requests after it | none | step 7.1 (2026-12-09): no ticket held the key in any project, so `limen migrate --dry-run` printed `tickets: nothing to change`; a one-time migration with nothing left to convert |
| R-067 item 1 | Herdr's real tab names and the coordinator's rename | none | one read at a seat window: 7.4 moved to a0.8.0's window (step 8.0, D-247 (2)), during the trial job in limen-scratch |
| R-187 | whether the agents' git passes the `merge-tree --write-tree` probe | none | the start tool runs the requirements first at every coordinator start (`seat/coordinator.ts`), whose git probe makes two `commit-tree` commits and a `merge-tree --write-tree` (`src/platform/requirements.ts`); the three coordinators started at 7.8 and F010 landed at 7.5, so it passed; a failure ends the start loudly |
| R-188 | synchronizer's gate records `AC-gate not run` from the deployment until 7.11 | none | one-time: 7.11 showed the rule (F011's run, `AC-1 not run: the command names the account's home ($HOME)`), and the run of synchronizer's gate on root's Node 26 moved to step 8.0 (D-247 (2)) |
| R-190 | the start-gate line's width for the seat's live readings | none | a width follows from the line's fixed text and the readings: R-190 `outcome.md` → Gate line width computes it for every reading the seat can give with the default gate and thresholds (114 to 130 characters; a gate file's own values add their length); a line read on the seat adds nothing |
| R-191 item 2 | whether the coordinator's model drops an earlier digest after the one line | none | the line is sent only when a published board lacks both sections, which the generator always writes (R-191 `## Unmeasured`), and the seat's projects hold generated boards since 6.4, so no seat session is expected to get it; a model's use of a stale digest is no count |

The new metric, as a row of `## Measurement`:

```
| M-14 | Start time: seconds from a coordinator's start to its context message and from a job's spawn to its first turn, each read after a fresh start of each coordinator and one job's first turn, with each step's share (A-107) | block `coordinator`'s 5.10 `LOOK` on the seat, as root (`node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator`), which prints each step since R-176 | a0.7.0 at 7.9: 16.4–18.5 s per coordinator (each hook about 2 s, wake → communication 5.7–6.6 s), 12.4 s for a job (`## State`, `limen-rebuild-98`) | 8.4 (R-194), 9.1 | R-176, R-194 |
```

Outside the 20: R-186's item ("the coordinator's use of `--done` and its first call with an old `done:` reason")
says "no metric of `plan.md` → `## Measurement` counts it"; the inventory counts it as naming M-05, whose per-run
counts hold no `--done` use and no `DONE_PREFIX` exit. Measure: none. `limen stats`' line `Done by coordinator, by
role` counts `--done` use on the seat; an old `done:` call exits 2 with `--done` in `next` (`DONE_PREFIX`, D-243
(10)), a loud one-time switch, no rate to compare; M-05's transcripts would show it but count nothing of it.

## Counts

A point counts once. R-185 OP 3 counts under note R-077, with its test half on R-083.

| Section | Points (23) | Detail |
|---|---|---|
| Placed since the inventory | 2 | R-172 OP 2 (done at 7.6); R-181 OP 1 (R-193's row, D-247). Also the outside item, `TOKEN_EXPIRED` (R-192's row, 8.3), no part of the 23 |
| Notes for planned tickets | 15 | for 7 tickets: R-077 1, R-081 1, R-082 2, R-083 2 (and R-185 OP 3's test half), R-085 5, R-086 2, R-146 2; none on R-192–R-196 beyond R-193's row |
| Seat steps (After stage 8) | 1 | R-172 OP 6: 1 sentence, step 8.0 |
| New fix tickets | 0 | — |
| `Tools:` changes | 0 | — |
| For Adrian at gate 5.7 | 0 | — |
| No change | 3 | R-187 OP 4 (a), (c), (e) |
| Doubtful | 2 | R-183 OP 1 (pick: note R-078), R-187 OP 4 (d) (pick: no change) |

Points: 2 + 15 + 1 + 3 + 2 = 23. With the picks: notes 16 for 8 tickets (R-078 1), no change 4, doubtful 0. New
R-NNN IDs: none. Questions for Adrian: 0.

Unmeasured, the 20 with no M-NN: an existing M-NN 0; a new metric 1 (M-14, R-176 item 1); none 19 (each a seat fact
read once at 7.1–7.11, moved to 8.0, or no quantity). R-186, outside the 20: none.

## The inventory, checked

- The (b) count holds: 23 points in section 4's list. The outside item ("the usage poll's `TOKEN_EXPIRED`", marked b)
  is a 24th (b) mark that the totals leave out; R-192 now holds it.
- R-186's `## Unmeasured` item: the inventory quotes "No metric counts it" but leaves it out of the 20 (its four
  items with no step exclude R-186, which has none either); by the source's own words it is a 21st. Given none above.
- R-172 OP 5 and R-173 OP 1 name one line (`seat/egress.ts`'s proxy install line), one for its width and one for its
  count; the inventory lists them apart with no cross-reference.
- R-185 OP 3 holds two facts (the group round's "land it" and the wake-text test); the inventory gives one
  destination, R-077, which reaches only the first.
- After the inventory (`a8f26f7f`), a0.7.0's deployment (`2b7f156e`) did R-172 OP 2 and half of OP 6, and D-247
  (`d711cace`) placed R-181 OP 1 and the outside item; the inventory's `plan.md` line numbers of the notes blocks
  (4858–4914) are now 4888–4944.

## Settled after the check (`limen-rebuild-98`, under D-183 and D-186)

`evidence/gate-5.7-placement-check.md` checked 46 rows against their sources: every place holds, 7 discrepancies
(D1–D7), both Doubtful picks agreed. The main session settled each as follows; the rows and texts above carry it.

| # | Settled |
|---|---|
| D1 | R-085's note: the install line is 111 characters with `egress-proxy` and 131 with a 32-character name at `7875dacf` (R-173 added the tenth host, `9ce59e73`) |
| D2 | R-081's note narrows "or a merge" of `docs/jobs.md` line 17 to the owner's `land-owner` of an owner-file branch instead of dropping it |
| D3 | Step 8.0's sentence: read after the seat's first boot since 7.6, or the window reboots the seat once, as 6.6 did, and runs block `reboot`; it names `systemd-analyze critical-chain "user@$(id -u adrian).service"`, the `User=adrian` grep of the system units and `systemctl show -p After <unit>` |
| D4 | R-172 item 3: the reason cites `egress.ts install` (it verifies the resolver unit, exit 0 at 7.6), not block `deploy` |
| D5 | R-186's item: none (M-05 counts no `--done`) |
| D6 | M-14 is read after a fresh start of each coordinator and one job's first turn; step 8.4 names M-14, and 9.1's list reads "M-02–M-09, M-11 and M-14" |
| D7 | The four wordings as the check gives them: (a) R-176 item 2 "expected far below"; (b) R-190 with the default gate and thresholds; (c) R-072 item 1's session with 0 owner messages; (d) the notes blocks at 4888–4944 |
| Doubtful | R-183 OP 1 → note R-078, with the check's addition (the note goes with the part of R-078 that rewrites the filing if it is split; its test retries a review with research off); R-187 OP 4 (d) → no change, its clause reworded as the check gives it |

Placed in `plan.md`: 16 notes for 8 tickets in `## Tickets` → "Notes of gate 5.7" (R-077 1, R-078 1, R-081 1, R-082
2, R-083 2, R-085 5, R-086 2, R-146 2); R-172 OP 6 in step 8.0; M-14 in `## Measurement`, step 8.4 and 9.1; the cost
table of `## Stages` for stages 7 (33 tickets, 12 seat steps) and 8 (10 tickets, R-195 `pair`, 6 seat steps).
