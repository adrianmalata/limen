<!-- PL: Sprawdziłem szkic rozmieszczenia bramki 5.7 wiersz po wierszu, tylko do odczytu, przy `HEAD` `7875dacf`, wobec
plików ticketów źródłowych, `plan.md` i kodu: każdy z 23 punktów (b) ma dokładnie jedno miejsce zgodne z D-092, a M-14
nie dubluje żadnej metryki. Rozbieżności D1–D7: długość linii instalacji proxy (111/131 znaków), „or a merge” w
notatce R-081 do zawężenia (land-owner), zdanie kroku 8.0 bez restartu i bez polecenia dla znaleziska, powód pozycji 3
R-172, R-186 poza M-05, warunki odczytu M-14 i zmiany kroków 8.4 i 9.1 oraz cztery drobne sformułowania; oba wybory
Doubtful przyjmuję (R-183 OP 1 → notatka R-078, R-187 OP 4 (d) → bez zmiany). Stan: wersja końcowa; sesja główna
rozstrzygnęła D1–D7 pod D-183 według tych propozycji i naniosła je w `evidence/gate-5.7-placement.md` oraz `plan.md`. -->

# Check of the gate 5.7 placement draft

I checked `evidence/gate-5.7-placement.md` (untracked) read-only at `HEAD` `7875dacf` (branch `adrian-rebuild`).
Sources: each point's `outcome.md` → `## Open points` and `## Unmeasured`, `review.md` and `ticket.md`; `plan.md` →
`## Tickets` (the rows of stages 8 and 9, lines 3925 and 3965–3980, and every notes block), `## Deployment` → After stage
7, 8 and 9 (lines 5590–5650), `## Measurement` (5651–5686), `## Decisions` D-004, D-092, D-104, D-186, D-196, D-204,
D-236, D-243, D-246, D-247, and `## State` (`limen-rebuild-98`, lines 5894–5950); `audit.md` A-108–A-110; `taste.md`
T-01, T-09, T-25, T-29; the code by `git show HEAD:<path>` and `git grep`. None of the destination tickets (R-077, R-078,
R-081–R-086, R-146, R-192–R-196) has a `ticket.md` yet, so each destination was checked against its row, its notes and
the decisions that scope it.

Rows checked: 46.
- 24 rows of the (b) points: 3 placed since the inventory (2 points and the outside `TOKEN_EXPIRED` item), 15 notes, 1
  seat step, 3 no change, 2 doubtful.
- 21 unmeasured rows (the 20 and R-186).
- 1 metric definition (M-14).

## Completeness

The inventory's (b) list (`gate-5.7-inventory.md:647–661`) has 23 points. Each has exactly one row in the draft, and
none is doubled: R-172 OP 2 and R-181 OP 1 (placed since); R-185 OP 3, R-071 OP 1, R-069 R2 OP 1, R-074 OP 6 and OP 9,
R-169 OP 5, R-172 OP 5, R-173 OP 1 and OP 4, R-187 OP 4 (b), R-188 OP 3, R-182 OP 1, R-183 OP 4, R-145 OP 2, R-190 OP 1
(notes); R-172 OP 6 (seat); R-187 OP 4 (a), (c), (e) (no change); R-183 OP 1, R-187 OP 4 (d) (doubtful). Every
"= Rk nn" label matches its `review.md` row (e.g. R-069 R2 n3 `review.md:46`, R-074 R1 n3 and n7 `:21`, `:25`, R-173
R1 n1 and n2 `:20–21`, R-182 R1 n4 `:23`, R-187 2b `review.md` Round 2, R-190 R2 n1 `:37`); the "no review note"
labels (R-185 OP 3, R-145 OP 2, R-183 OP 4, R-188 OP 3) hold. Counts reconcile: 2 + 15 + 1 + 3 + 2 = 23; notes R-077 1,
R-081 1, R-082 2, R-083 2, R-085 5, R-086 2, R-146 2 = 15. The unmeasured table holds the 20 items of the inventory's
section 5 once each (R-172 ×6, R-173 ×2, R-174, R-175 ×2, R-176 ×2, R-072, R-075, R-067, R-187, R-188, R-190, R-191).

## Row by row

Placed since the inventory:
- R-172 OP 2 → done at 7.6: agree (`plan.md:5918–5919`, "`user:adrian:---` back after a restart of resolved (R-172 OP
  2)").
- R-181 OP 1 → R-193's row: agree (`plan.md:3966`; A-109's Evidence names "R-181 Open point 1", `audit.md:2232–2237`;
  the smoke lines are `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` at `HEAD`).
- Outside item `TOKEN_EXPIRED` → R-192, step 8.3: agree (`plan.md:3965`, `:5633`; Next 4, `:5967`).

Notes for planned tickets:
- R-185 OP 3 → R-077 (test half R-083): agree. R-185 `ticket.md:125` sends groups' "land it" to R-077; the line is
  `src/job/group-rounds.ts:253` at `HEAD`, the last line of the result; R-077's row `plan.md:3970`; the test is
  `test/job/wake-text.test.ts:624–632` (`/\bland/i`), and the done wake's `Land of job … : conditions met` is `:747`.
  T-29 (3) fits loosely (the test is over-broad rather than two mechanisms), but R-083 is the T-29 sweep ticket.
- R-071 OP 1 → R-081: destination agree (gate 5.6's docs precedent, `gate-5.6-placement.md:64–65`); the note text has a
  discrepancy (D2 below). `docs/jobs.md:17` and `:81` read as quoted.
- R-069 R2 OP 1 → R-082: agree. The facts hold (`newestOnBranch`, `worktreeJobs` in `src/job/unlanded.ts:184`, `:213`;
  `countedRecord`'s step `src/job/rounds.ts:133`; `deleteLandedBranches` `src/runtime/pruning.ts:174`, R-185 OP 4).
  R-082's Sources hold T-01 and T-25 (`plan.md:3976`); T-25 (1) names "record reading" (`taste.md:1246–1247`).
- R-074 OP 6 → R-082: agree. The source said "no later ticket rewrites `notOpened`" (`review.md:21`), but R-082 carries
  T-01's next command, and gate 5.6 put a wrong `next` there (R-152 OP 7, `gate-5.6-placement.md:67`). The note's
  facts hold: `notOpened` (`src/owner/decision-changes.ts:556–579`) prefixes "is written in <path> but not committed"
  and sets `next` to `limen ticket commit`; `commitBehind`'s message names git's two commands
  (`src/spec/lanes.ts:840–858`).
- R-169 OP 5 → R-083: agree (`outcome.md` OP 5, `review.md:20`; the test `test/project/published-copy.test.ts:447`;
  `6dee0215` changed the file since).
- R-074 OP 9 → R-083: agree. `test/cli/answer.test.ts` opens with a five-line comment broken after "(T-05 (2)," on line
  3; last changed by `0ee364e8` (R-074); R-083's gate 5.6 note covers three files (`plan.md:4848–4851`).
- R-172 OP 5 → R-085: destination agree (the source names R-085, `outcome.md:271–281`; D-104 gives R-085 the final
  texts); note text discrepancy D1 below.
- R-173 OP 1 → R-085: agree (`outcome.md` OP 1, "Whether to change it is the main session's decision"; same line as
  R-172 OP 5, `seat/egress.ts:452`).
- R-173 OP 4 → R-085: agree (the start line `seat/egress-proxy.ts:414–415` is 101 characters at `HEAD`).
- R-187 OP 4 (b) → R-085: agree (`checkoutNotFollowed`, `src/project/main-move.ts:60–76`, "main of ${root} moved").
- R-188 OP 3 → R-085: agree (`runRefusal`, `src/job/land-conditions.ts:226`, `:241–243`, with
  `criteriaLineWithReason`).
- R-182 OP 1 → R-086: agree (`templates/worker.md:14` and `:17` as quoted; `TICKET_NOT_AT_BASE`
  `src/job/spawning.ts:1098`; the role part `src/runtime/context-message.ts:364–370`; R-086's row T-09,
  `plan.md:3980`).
- R-183 OP 4 → R-086: agree (`templates/worker.md:9`; `PRIOR_FINDINGS` `src/job/prior-findings.ts:23`).
- R-145 OP 2 → R-146: agree (the source names R-146; `ESTIMATE` `src/spec/tickets.ts:37`; `keptEstimate`
  `src/spec/ticket-check.ts`; D-204 (2) "the estimates' error"; R-146 has no note yet).
- R-190 OP 1 → R-146: agree. `queueTime` `src/job/statistics.ts:569–578` computes the wait itself; `timeWaited`
  `src/job/record.ts:1506`; R-146 (D-204 (2), M-06's parts) is the only planned ticket that reads `limen stats`' lead
  times, and no other row touches `statistics.ts`.

Seat steps:
- R-172 OP 6 → step 8.0: destination agree (D-247 (2) moved a0.7.0's leftovers to 8.0, `plan.md:5628–5632`;
  `critical-chain` "waits for the next reboot", `:5919`); the sentence has a discrepancy (D3 below).

No change:
- R-187 OP 4 (a): agree. R2 2a's disposition quoted rightly; `closeNothing` `src/job/landing.ts:593`,
  `afterMergeFailure` `:739`, `:755–756`; no stage 8–9 row rewrites land's close.
- R-187 OP 4 (c): agree. "a generated board stays as it is" (`src/spec/board-migration.ts:7–8`); "each project file that
  is not there" (`src/project/setup.ts:133`); `BRANCH_CHANGES_BOARD` `src/job/landing.ts:1096–1106`; step 6.4
  `plan.md:5548`. R-195 (`plan.md:3968`) rewrites migrate's report, not its scope, so it does not take this.
- R-187 OP 4 (e): agree. The start tool runs `checkRequirements` first (`seat/coordinator.ts:112`, `:357`), whose git
  probe makes two `commit-tree` commits and a `merge-tree --write-tree` (`src/platform/requirements.ts:152–164`); the
  three coordinators started at 7.8 (`plan.md:5923–5924`).

Doubtful: see the section below.

Unmeasured items:
- R-172 item 1: agree (`plan.md:5920–5921`; `Tools:` `0df73dd3`).
- R-172 item 2: agree (one FAIL in block `egress`, busctl's; the 5.16 `resolvectl` line is a `check`,
  `seat-check.mjs:2912`, so it passed).
- R-172 item 3: answer "none" agree; reason has a fact error (D4 below).
- R-172 item 4: agree.
- R-172 item 5: agree (R-172 OP 3).
- R-172 item 6: agree (7.6 ran before 7.5 on 2026-12-09, `plan.md:5918–5930`).
- R-173 item 1: agree (`plan.md:5937–5940`; step 8.5 `:5637`).
- R-173 item 2: agree (`EGRESS_HOST_PATTERNS` `seat/egress.ts:66–72`).
- R-174: agree (R-174 `outcome.md:91–93`: M-05 counts the quoted `sleep` alike before and after).
- R-175 item 1: agree (`plan.md:5923–5924`).
- R-175 item 2: agree (the check fired, so the file was seen; R-175 OP 2).
- R-176 item 1 → M-14: agree with a new metric; the row needs two additions (D6 below).
- R-176 item 2: agree; wording (D7 (a)).
- R-072 item 1: agree; wording (D7 (c)).
- R-075 item 1: agree (`plan.md:5921–5923`: "R-075's migration is unexercised on live data").
- R-067 item 1: agree (D-247 (2); step 8.0).
- R-187: agree (as OP 4 (e)).
- R-188: agree (`plan.md:5931–5933`; D-247 (2)).
- R-190: agree; wording (D7 (b)).
- R-191 item 2: agree (R-191 `## Unmeasured`; boards generated since 6.4).
- R-186 (the 21st): agree that it is a 21st item with no M-NN; the answer M-05 is not supported (D5 below).

M-14: well defined in what, how and where, and it duplicates no metric. M-06 is lead time per ticket, M-09 CPU, memory
and queue waits, and M-10 the gate's run time; none is start time. Its columns match the table's (ID, Metric, Source,
Before, After, Tickets), and its Source is the command that prints 5.10 (`seat-check.mjs:2313–2332`).

## Discrepancies

| # | Row of the draft | What is wrong | Evidence | Proposed fix |
|---|---|---|---|---|
| D1 | Note R-085 (R-172 OP 5, R-173 OP 1), draft line 102 | "110 with `egress-proxy`, 130 with a 32-character name" is R-172's count at 9 hosts. R-173 (`9ce59e73`) added the tenth host after it, so at `7875dacf` the install line is 111 characters, and 131 with a 32-character name. | R-172 `outcome.md:273` ("9 hosts", 110); `seat/egress.ts:44–60` (10 names), `:452`; `plan.md:5918` ("10 hosts"); `git log -S'results-receiver.actions.githubusercontent.com' -- seat/egress.ts` → `9ce59e73` | Write "(111 with `egress-proxy`, 131 with a 32-character name; …)". |
| D2 | Note R-081 (R-071 OP 1), draft lines 71–76 and 47 | "drops 'or a merge'" is too strong. Job lands ask nothing from a0.7.0 (D-004, R-185), but the coordinator still asks the owner about a merge of his own: an owner-file change goes on a branch "for the owner's `land-owner`". At a0.6.1 the coordinator proposed a gate command and Adrian took it through `land-owner`. | `templates/manual.md:18`; `plan.md:4889–4892` (Notes seen on the seat at a0.6.1); `docs/jobs.md:17` | "R-081 … narrows 'or a merge' to the owner's `land-owner` of an owner-file branch (`templates/manual.md`), since a job's land asks nothing". Alternative: D-092's text clause (`docs/` is fixed by the main session, D-053 (2)) lets the main session make this one-line fix now, so the docs are not wrong through a0.8.0. The R-081 note stays the gate 5.6 precedent. |
| D3 | Seat step 8.0 sentence (R-172 OP 6), draft lines 156–163 | (a) It runs only "after the seat's first boot since a0.7.0's 7.6" and says nothing for a window with no boot since. D-113 keeps the seat idle, so no boot may come, and the check would silently not run. (b) Its finding ("a system unit that runs as the agents' account with no order after `systemd-user-sessions.service`") names no command that lists such units. The journal and `critical-chain` show only the resolver's order. | `plan.md:5919` ("`critical-chain` waits for the next reboot"); `plan.md:5628–5632`; D-247 (2) | Add after "as root:": "if the seat has not booted since 2026-12-09, after one reboot in the window, as 6.6 did for 5.11;". Add before "is a finding": "`grep -rlx 'User=<agents>' /etc/systemd/system /usr/lib/systemd/system` lists each unit that runs as the agents' account, and `systemctl show -p After <unit>` of each names `systemd-user-sessions.service`;". |
| D4 | Unmeasured R-172 item 3, draft line 205 | "block `deploy` verifies the units at each tag (0.2)" is wrong for the resolver unit. 0.2's verifications, which block `deploy` reruns, are the sweep units and the egress nft rules. `egress.ts install` verifies its own units with `systemd-analyze verify` before loading them, and that install exited 0 at 7.6. | `seat/deploy.ts:93–96` (`VERIFICATIONS`); `seat-check.mjs:498`; `seat/egress.ts:529–535`; `plan.md:5918` | Reason: "7.6's `egress.ts install` exited 0, and the install verifies its units with `systemd-analyze verify` before it loads them; 7.6 read the entry back after a restart of resolved (R-172 OP 2) and `Before=systemd-user-sessions.service`; the order at boot is the 8.0 sentence above (R-172 OP 6)". |
| D5 | R-186, outside the 20, draft lines 230–233 and 254 | "Measure: M-05 (its per-run counts)": M-05's per-run counts are owner commands, `sleep` calls, repeated `status` reads, Done/In progress/Waiting lines, language and metaphors. There is no `--done` use and no `DONE_PREFIX` exit among them, and the source says "no metric … counts it". | `plan.md:5672` (M-05); R-186 `outcome.md:225–227`; `src/job/statistics.ts:1027–1031` (`Done by coordinator, by role`); `src/job/stopping.ts:186` | Measure "none". Reason: `limen stats`' line `Done by coordinator, by role` counts `--done` use on the seat. An old `done:` call exits 2 with `--done` in `next` (`DONE_PREFIX`, D-243 (10)), a loud one-time switch, no rate to compare; M-05's transcripts would show it but count nothing of it. Counts line: "R-186, outside the 20: none". |
| D6 | M-14 row and its reason, draft lines 214 and 227 | (a) The row does not say under which condition the time is read: a fresh start of each coordinator, the newest job's first turn, and jiti's cache off, as 5.10's own bound states. Without them a later reading after a warm start is not comparable with the Before. (b) The 9.1 edit it implies is only described ("would name M-14 too"), not written, and 8.4 does not name the metric. | `plan.md:5612–5615` (7.9: "after a fresh start of each coordinator and one job that has had its first turn"), `:5635–5636` (8.4), `:5647` (9.1); `seat-check.mjs:2332` | Metric: "… from a job's spawn to its first turn, each read after a fresh start of each coordinator and one job's first turn, with each step's share (A-107)". Give the edits: 9.1 "M-02–M-09, M-11 and M-14"; 8.4 "… (M-14), against a0.7.0's …". |
| D7 | Wording, four rows | (a) R-176 item 2 (line 215): "far below the 0.1 s" states as fact what the source only expects. (b) R-190 (line 221): "for every reading the seat can give (114 to 130 characters)" leaves out the source's condition that this holds with the default gate and thresholds, while a gate file's own values add characters. (c) R-072 item 1 (line 216): the wake's `QUOTE_NOT_FOUND` at 7.3 came in a session with 0 owner messages, so it shows a refusal only when no owner message exists. (d) "The inventory, checked" (line 268): the blocks start at 4888, not 4897. | R-176 `outcome.md:166`; R-190 `outcome.md:203–206`; `plan.md:5927`; `plan.md:4888` | (a) "expected far below". (b) "with the default gate and thresholds (114 to 130 characters; a gate file's own values add their length)". (c) Add "(in a session with 0 owner messages after a handoff; the unit tests cover a wake's line beside owner messages)". (d) "now 4888–4944". |

## The two Doubtful rows

| Row | View | Reason |
|---|---|---|
| R-183 OP 1 → note R-078 | Agree, with two additions. | By D-236 (2), R-078 is the next ticket that rewrites the filing (`src/job/filing.ts`, `limen file-review`), and it is in stage 8. D-247 (2) keeps the projects paused until a1.0.0, so the retry lands before any project can meet a `not filed` review. R-082 cannot give a `next` without a retry, and a fix ticket would duplicate R-078's work on the same module. The case is loud: exit 1 naming the reason and `limen show <id> --result` (`src/job/prior-findings.ts:79–85`). Nothing is lost: the branch is kept under `limen/abandon/<id>`. Additions: (1) the gist "runner lost after its second start" also covers two failed tries of a lasting cause, since a failed try leaves the filing pending and its runner gone (`filing.ts:159–163`, `:345–362`), so "rare" holds less than the draft says; (2) the note should say that it goes with whichever part of R-078 rewrites the filing if R-078 (L) is split (D-220 (5)), and that its test files a review's `not filed` retry with research switched off. |
| R-187 OP 4 (d) → no change | Agree; reword one clause. | The case is guessed, in a window of two git calls. `main`'s ref holds the merge, so nothing is lost, and the refusal is loud. No planned ticket rewrites `moveMain`; R-077 only calls it. The clause "so the refusal's 'commit' cannot revert the merge" holds for a session only. The hook lets a person's shell commit on `main` as before (`src/project/main-guard.ts:1–5`, D-224 (1)), and such a commit of the old index would revert the merge. Write: "the hook refuses a session's commit on `main` (`NO_COMMAND`, R-156), so no coordinator or job follows the refusal's 'commit' into a revert; a person at the seat could, which the open point keeps for the gate's reader". |

## D-186 check

No row of the draft, and none of the fixes above, turns on what only Adrian knows or values. D2's choice, between a
main-session docs fix now and the R-081 note, follows from D-092 and D-053 (2). D3's reboot in a window follows the
precedent of 6.6.
