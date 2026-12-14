<!-- PL: Sprawdziłem szkic rozmieszczenia bramki 5.8 wiersz po wierszu, tylko do odczytu, przy `HEAD` `eaf63503`, wobec
plików ticketów źródłowych, `plan.md`, zapisu `limen-rebuild-114` w `state-log.md`, ticketów R-222–R-224 i kodu: każdy z
16 punktów (b) i każda z 28 pozycji `unmeasured` bez M-NN ma dokładnie jeden wiersz, a fakty kodu się zgadzają.
Rozbieżności D1–D9: liczba 135 w D-267 (6) jest uzgodniona przez arkusz Q-176 (140 minus pięć punktów z pytań), R-192
jest zmierzony tylko częściowo, akapit kroku 9.2 jest nieaktualny wobec Decyzji 1 R-222, miejsce wstawienia notatek
przesunęło się (notatka R-081 z D-268 (2)), zły odnośnik D-267 zamiast D-260 (1), krok 9.0 bez trwałego miejsca w
dokumentacji, niedomknięty R-197 OP 2, zależność R-082/R-083 i drobne sformułowania. Oba wybory Doubtful przyjmuję
(R-196 OP 1 → notatka R-086, R-198 OP 1 → bez zmiany); żaden wiersz nie wymaga decyzji Adriana (D-186). -->

# Check of the gate 5.8 placement draft

I checked `evidence/gate-5.8-placement.md` (untracked, mtime 2026-12-14 01:16) read-only at `HEAD` `eaf63503` (branch
`adrian-rebuild`). `eaf63503` changed only `audit.md`, `plan.md` and `state-log.md` after the draft's `b892fe32`
(`git show --stat`), so every code citation was checked at `HEAD` by `git show HEAD:<path> | sed -n` and `git grep`.
The working tree also holds another agent's R-222 work (`bin/limen-group-fixture.mjs`, `docs/groups.md`, the fixture
test, `plan.md` row R-222 `active`); I read none of those changes as code facts.

Sources: each point's `outcome.md` → `## Open points` and `## Unmeasured`, `review.md` and `ticket.md`; the inventory
§1, §4, §5 and Counts; `state-log.md:10152–10217` (the entry of `limen-rebuild-114`) and the runbook
`.night/seat-a0.8.0-runbook.md` (steps 6 and 11, 15) where the draft quotes it; `plan.md` → `## Tickets` rows
R-081–R-086, R-146, R-219–R-224 (`:4485`, `:4553–4568`) and the notes under the table (`:4569–5671`, the gate 5.5, 5.6
and 5.7 blocks and the single notes after them), `## Deployment` → Every tag and After stage 9 (`:5754–5785`,
`:6388–6403`), `## Decisions` D-092, D-113, D-248, D-260, D-265–D-268, `## State` (`limen-rebuild-115`, Next);
`.night/sheets/Q-176.md:27–35`; `taste.md` T-01, T-09, T-10, T-25, T-29, T-30; R-222–R-224 `ticket.md` (untracked).

Rows checked: 46.
- 16 rows of the (b) points: 12 notes, 1 seat step (9.0), 1 no change, 2 doubtful.
- 2 rows outside the 16: R-206's T-30 answer (R-084) and the 9.2 row for three `unmeasured` items.
- 28 `unmeasured` rows with no M-NN.
Also checked: the note block (5 notes plus R-086's), the 9.0 and 9.2 sentences, the counts, "The inventory, checked",
and the claim on D-267 (6)'s 135 against the inventory's 140.

## Completeness

The inventory's (b) list (`gate-5.8-inventory.md:653–658`) has 16 points, and line 635 marks a 17th `· b ·` on R-206's
reviewer remark, outside the totals (`:660`: "Ten review notes are no open point: (a) 9, (b) 1"). Each of the 16 has
exactly one row in the draft and none is doubled: R-197 OP 1, R-080 OP 1 (R-081); R-212 OP 3 (R-082); R-197 OP 5,
R-208 OP 7, R-210 OP 7 (a), R-079 OP 6, R-080 OP 3 (R-083); R-194 OP 5, R-195 OP 2, R-203 OP 5 (R-084); R-207 OP 4
(R-221); R-210 OP 4 (step 9.0); R-080 OP 7 (no change); R-196 OP 1, R-198 OP 1 (doubtful). R-206's remark has its own row
(R-084). The note block holds each of the 12 and R-206's remark once. Counts reconcile: 12 + 1 + 1 + 2 = 16; R-081 2,
R-082 1, R-083 5, R-084 3, R-221 1 = 12.

Every "= Rk nn" label matches its `review.md` row: R-194 R1 n1 (`review.md:20`), R-195 R1 n1 (`:19`), R-196 R1 n5
(`:23`), R-197 R1 n2 (`:20`), R-198 R1 n1 (`:20`), R-203 R1 n1 (`:21`), R-207 R2 n3 (`:40`), R-210 R1 n4 (`:25`) and R2
n2 (`:43`), R-212 R1 n1 (`:19`), R-080 R1 n4, n6 and R2 n1, n2 (`:29`, `:31`, `:47`, `:48`). R-197 OP 1's "no review
note" holds (its review's notes 1–6 name no line of `docs/remote.md` other than the Node 24.19.0 staging lines).
Unnumbered bullets were counted by order (R-080, R-207, R-210, R-212): each OP number names the right bullet.

Section 5 lists 38 items in 27 tickets; 10 name an M-NN (R-194 item 1, R-198, R-077 ×2, R-207 item 2, R-210 item 3,
R-216 item 1, R-078 ×2, R-080 item 1), so 28 name none. The draft's four tables hold the 28 once each: whole 15 (R-192,
R-194 item 2, R-195, R-196, R-200 item 2, R-201 item 1, R-204 item 1, R-205, R-206, R-208, R-209, R-210 item 1, R-214,
R-215, R-218), in part 5 (R-193, R-201 item 2, R-202, R-211, R-216 item 2), none 5 (R-197, R-200 item 1, R-210 item 2,
R-079, R-080 item 2), 9.2 3 (R-204 item 2, R-207 item 1, R-213). 15 + 5 + 5 + 3 = 28 (but see D2 for R-192's table).

"Placed since the inventory: none" holds: `git diff 675a35f9 HEAD -- plan.md` adds no note naming any of the 16.

## Row by row

Notes for planned tickets:
- R-197 OP 1 → R-081: agree. `docs/remote.md:56` and `:171` say "Node 24"; `:100–101` stage Herdr 0.9.1 with its
  checksum; phase 4 installs Node 26.15.0 and Herdr 0.9.3 (`docs/seat/agent-setup.md:110`, `:131`) and says "Never `npm
  link` a worker clone" (`:109`); R-081's note of R-193 (`plan.md:5612–5616`). Wording item in D9.
- R-080 OP 1 → R-081: agree. `docs/jobs.md:41` as quoted; `checkTickets` `src/picture/picture-model.ts:230`;
  `map.checkTickets` only with a map, `src/spec/ticket-check.ts:271`; the template's line 7; `limen init` copies it,
  `src/project/setup.ts:145`; R-080 Decisions 5 and 7 (7) (`ticket.md:183–206`).
- R-212 OP 3 → R-082: agree. `knobReading` `src/runtime/queue-reading.ts:178`, `() => undefined` at `:181`, called from
  `readLoad` (`:155`); `SWALLOWED` `test/structure.test.ts:180` counts only `catch {` and `.catch(() => {})`; T-01's
  "An expected absence (`ENOENT`, a dead process) is an explicit condition, never a catch-all"; R-212 Decision 1
  (`ticket.md:86`) and review note 1's disposition (a test knob only) fit the note's wording.
- R-197 OP 5 → R-083: agree. The test `test/integrations/github-doctor.test.ts:160`; `safeParents`
  `src/integrations/github-doctor.ts:103`, called at `:483`; R-082's note of D-196 (3) (`plan.md:5225–5231`) folds it.
  Dependency wording in D8.
- R-208 OP 7 → R-083: agree. `test/job/finalize.test.ts:315` (doc comment of `groupOf`), `:340` (test name),
  `test/u11-live-activity.test.ts:132` (comment); T-29 (1), (2), (6).
- R-210 OP 7 (a) → R-083: destination agree; the three names at `test/research/engine-run.test.ts:249`,
  `test/research/runs.test.ts:177`, `test/seat/research-account.test.ts:1236` match the names at `763a83e0:246`,
  `:171`, `:672`. The reason cites the wrong decision (D5).
- R-079 OP 6 → R-083: agree. `test/cli/spawn.test.ts:338`; `git log` shows six commits on that file since R-079's
  `8884c69b` (R-198, R-203, R-206, R-208, R-215, R-077), as the draft says.
- R-080 OP 3 → R-083: agree (`test/u6-frontmatter.test.ts:29`).
- R-194 OP 5, R-195 OP 2 → R-084: agree. The source names R-086 by the function "makes comments resolve", which is
  R-084's row (`plan.md:4566`). `src/runtime/coordinator-session.ts:10–11`; `markerLines`' comment
  `src/job/migration.ts:1031–1037` ("where `limen status` lists it", `:1035`); `src/commands/status.ts:6–7`.
- R-203 OP 5 → R-084: agree. `src/job/reference.ts:63–65`; `resolveJob(…, "control")` `src/job/abandoning.ts:72`;
  `JOB_IN_GROUP` `:136`; R-084's gate 5.6 note on `COMMANDS` (`plan.md:5454–5456`).
- R-207 OP 4 → R-221: agree. The test `test/hook/group-peer.test.ts:329` starts the handler, then writes `done`, then
  awaits; `a863e9c6` (R-213) changed the test file and only the comment of `hook/group-peer.ts`; no commit touched
  either file since. R-221's row (`plan.md:4555`, D-267 (5)) changes what the hold delivers.
- R-206 R3 T-30 answer → R-084 (outside the 16): agree. `review.md:66–67`; `groupHeader`'s comment
  `src/project/project-wake.ts:407–422` and the head `:1–34`; R-217 (`b498dba8`) added A-113's case to both; T-30 (1).

Seat steps:
- R-210 OP 4 → 9.0: destination agree (the source: "for the seat steps of 8.2", which a0.8.0's runbook did not meet,
  since the research account came at step 19, after the deployment at step 2). Code facts hold:
  `refuseWhileResearchRuns` `seat/running-jobs.ts:63`, called at `seat/deploy.ts:145`; the install enables both timers
  (`seat/research-account.ts:258–260`); `refreshUnits` `:268–275` and `placeUnits` `:392` stop or start no timer. The
  lasting part of the point has no place (D6).
- 9.2 row (outside the 16): agree with the step; its paragraph is out of date against R-222's `ticket.md` (D3).
  `--workers` default 0 `src/registry.ts:1472`; 8.1's "no workers at `maxJobs` 3" (`state-log.md:10200`); 9.2's R-221
  check needs a worker (`plan.md:6394–6398`).

No change:
- R-080 OP 7: agree. R2 n2 is `guessed` with the disposition quoted (`review.md:48`); `primaryCheckoutOf`
  `src/picture/primary-checkout.ts:11`; `src/project/modules.ts:4–5`; `primaryCheckout` `src/project/summary.ts:223`
  (undefined unless the base name is `.git`); R-080 Decision 7 (5) "another contract".

Doubtful: see the section below.

Unmeasured items (each claim checked against `state-log.md:10152–10217`):
- R-192: the evidence holds, the table does not (D2).
- R-194 item 2, R-195, R-196, R-200 item 2, R-205, R-206, R-208, R-209, R-215, R-218: agree; each fact is in the record
  (`:10172–10184`, `:10169–10170`, `:10184`, `:10205`, `:10197–10198`, `:10195–10196`, `:10191–10193`, `:10206–10207`,
  `:10213–10215`, `:10210–10212`).
- R-201 item 1: agree. "the units verify" (`:10205`); the published copy's readability is inferred from the runs'
  routes, which the scan takes from the copy (`src/research/requests.ts:742`; R-214's row): a fair inference.
- R-204 item 1, R-210 item 1: agree (`:10193–10194`; `:10205–10211`; `othersInCgroup` `src/research/engine-run.ts:459–465`).
- R-214: agree on the measure; two of its three parts are inferred, not read (D9 (a)).
- R-193, R-201 item 2, R-202, R-211, R-216 item 2 (in part): agree. Phase 7 of `docs/seat/agent-setup.md` is "Owner
  channel and Herdr coordinator" (`:200`), which runbook steps 15–16 ran; `SCAN_BOUND_SECONDS` `seat/units.ts:270`.
- R-197, R-200 item 1, R-079, R-080 item 2 (none): agree (`github-doctor.ts:324`; D-248; D-265 (2)–(3);
  `project-wake.ts:3`; `roles.ts:76`).
- R-210 item 2 (none): agree; one missed pointer (D9 (b)).
- R-204 item 2, R-207 item 1, R-213 (9.2): agree (`state-log.md:10193–10200`: the steer reached team-2's final job
  while `starting`; the record names the delivery header, not `structuredContent`).
- "Outside the 28" paragraph: agree (M-14 `:10179–10181`; M-15 1 of 1 `:10196–10197`, 2 of 2 `:10214`).

## Discrepancies

D1: "The inventory, checked", last bullet (draft lines 302–303) · It leaves D-267 (6)'s 135 against the inventory's 140
"not checked", which reads as an open gap. There is none: gate 5.8's sheet derives 135 from 140 by leaving out the five
points that Q-177–Q-180 put to Adrian, R-078 (1)–(4) (Q-178, Q-180) and R-207 (1) (Q-179), both counted in §1's 140
(R-078 (1)–(8), R-207 (1)–(2)) · `.night/sheets/Q-176.md:29–33` ("135 punktów w ticketach (140 z inwentarza, … bez
pięciu wyłączonych niżej)"; "R-078 (1)–(4) (Q-178, Q-180)"; "trzymanie końca tury z R-207 (1) (Q-179)");
`gate-5.8-inventory.md:144–146`, `:186–194`, `:1111` · Replace the bullet with: "D-267 (6)'s 135 is the inventory's 140
less the five points Q-178–Q-180 asked about, R-078 (1)–(4) and R-207 (1) (`.night/sheets/Q-176.md`, the bulk
confirmation's paragraph); the counts agree."

D2: Unmeasured R-192 (draft line 232) and the counts that follow (lines 228, 248, 299–301, 324–325, PL lines 5–6) · The
row sits in "Measured … whole (15)", but its own evidence says the record does not show Claude Code's renewal within the
grace, one of the five parts of the item, and the renewal command was printed in the poll's `next` line, not run (step 6
said "nic z nią nie rób, start koordynatorów w kroku 7 odnowi token"). By the draft's own tables that is "measured in
part; the rest needs no metric" · R-192 `outcome.md` → Unmeasured (five parts); `state-log.md:10173–10174`, `:10182–10184`;
runbook step 6 (`seat-a0.8.0-runbook.md:208–215`) · Move R-192 to "Measured in part; the rest needs no metric" with
Measure "in part: 8.0 (step 6) and 8.3; rest none" and the reason already written; then whole 14, in part 6 in the
headings, "The inventory, checked" ("14 of the 28 whole and 6 in part"), Counts, and the PL block ("14 w całości i 6
częściowo").

D3: Seat step 9.2, the paragraph and sentence (draft lines 177–190, and line 146–147) · "R-222's draft `ticket.md` in the
working tree leaves `maxJobs` as it is (its Change 2) and keeps three teams" is out of date: R-222's `ticket.md`
(01:20, after the draft's 01:16) now has Change 2 "`maxJobs` to the number of teams plus one; the group start it prints
adds `--workers 1`", settled as its Decision 1 "from the gate 5.8 placement draft", while its Out of scope keeps 8.1's
repository as it is ("9.3 changes its route by the owner channel"). So the fixture part is now R-222's, and 9.2 needs
only the seat's existing repository raised. Also: the fixture's `maxJobs` line is `:57` (`:56` is `...limits,`), and at
8.1 team-1 failed in 3 s, so after it only two teams held slots; the binding cause was `--workers` 0 · R-222
`ticket.md:62–63`, `:80`, `:106–112`; `git show HEAD:bin/limen-group-fixture.mjs | sed -n 55,59p`;
`state-log.md:10191–10193`, `:10200`; 9.3 `plan.md:6399–6402` · Paragraph: "R-222 (Decision 1, from this draft) makes
the fixture set `maxJobs` one above its team count and print `--workers 1`; the repository of 8.1 keeps the fixture's
`maxJobs` 3 (`bin/limen-group-fixture.mjs:57` at `eaf63503`; R-222 → Out of scope), and at 8.1 the start gave no
`--workers` (default 0), so no worker ran." Sentence: "The group runs with `--workers 1` and `maxJobs` 4, its team count
plus one as R-222's fixture writes it, set through the owner channel in 9.3's change of `team-1`'s route: …", and add
"if no team starts a worker, the step records the three items as still unmeasured" (or let R-221's `ticket.md`, which
gives 9.2's commands, make the round's task ask each team for one worker).

D4: Note text's insertion point (draft lines 69–70) · "after the last note before `## Deployment` (at `b892fe32` the
note of R-215 …)": at `HEAD` the last note is D-268 (2)'s R-081 note, which `eaf63503` added after R-215's · `plan.md:5665–5671`
(R-215's note, then "- R-081 (D-268 (2)): the docs of the research module say …") · Write "after the last note before
`## Deployment` (at `eaf63503` the note of R-081 from D-268 (2), `plan.md:5669–5671`)". When inserting, keep a blank line
before `## Deployment` if the block style wants one (at `HEAD` that note is followed directly by the heading).

D5: Note R-083, row R-210 OP 7 (a) (draft line 55) · "the course check put research's future to Adrian, which the gate
settled (D-267 (3), (4))": the 2026-12-11 course check's question on the research module's future (Q-168) was answered
by D-260 (1), "Research is finished in stage 8 as planned … Adrian will switch it on some day"; D-267 (3) and (4) are
R-220 and the research runs' frame · R-210 `review.md:43` ("the course check of 11.12 puts the research module's
future to Adrian"); `plan.md:3688–3694` (D-260 (1)); `:3904–3914` (D-267 (3), (4)) · Write "…, which D-260 (1) settled
(Q-168 (a): research is finished and stays)".

D6: Seat step 9.0, R-210 OP 4 (draft lines 157, 160–175) · The race recurs at every deployment while the research
account stays installed, but the sentence lives only in 9.0 (a1.0.0 and its rollback), the plan's last deployment. The
docs that outlive the plan name the doorbell's timer to disable before `deploy.ts` and not the runner's: the point's
lasting half has no place · `docs/seat/agent-setup.md:279` (Upgrade 1: "with the doorbell, root$ `systemctl disable
--now limen-github.timer` first"); `docs/seat/README.md:179` (only that `deploy.ts` refuses while the runner runs);
`plan.md:6388–6390` · Keep the 9.0 sentence, and add to the R-081 note: "`docs/seat/agent-setup.md` → Upgrade step 1
also stops `limen-research-run.timer` before `deploy.ts` and starts it after, as it does the doorbell's timer (R-210
`outcome.md` → Open point 4)". Alternative: the main session makes that one docs sentence now (D-092's text clause,
D-053 (2)).

D7: "The inventory, checked", R-197 OP 2 (draft lines 287–290) · The draft finds the (a) mark held only in part
(R-082's note of D-196 (3) names `safeParents`, `privatePath`, `rootOnly`, not `rootExecutable`) and then leaves the
unheld part unplaced "being (a)", so a known gap stays with no place while R-082 gets a note from this gate anyway. The
test knobs of `src/platform/root-owned.ts` need no place: they are that module's stated design · `plan.md:5225–5231`;
`src/integrations/github-doctor.ts:132` (`rootExecutable`); `src/platform/root-owned.ts:12–18` (knobs read only in test
mode; T-03, R-128 Decision 4, R-142 Decision 1) · Add one clause to the R-082 note: "and the fold takes the doctor's
`rootExecutable` (`src/integrations/github-doctor.ts:132`), the fourth walk of root ownership (R-197 `outcome.md` → Open
point 2; its test knobs stay, by `src/platform/root-owned.ts`'s header)". Or keep it unplaced and say why.

D8: Note R-083, the doctor test (draft lines 105–106) · "R-083 makes it hold … on the walk R-082 leaves" assumes that
R-082 lands first, but R-083 depends only on R-080 (as does R-082), so either may come first · `plan.md:4564–4565` ·
Write "…makes it hold whatever the temporary folder's mode, on the walk as it stands then (R-082's note of D-196 (3)
folds `safeParents` into one walk of root ownership; whichever ticket comes second keeps the test independent of the
temporary folder's mode)".

D9: Wording, five rows · (a) R-214 (line 244): "the sources through Pi's `read` under the sandbox" and "their modes"
were not read; the evidence (the judge `done`, every citation `proven`) implies them. (b) R-210 item 2 (line 264): step
3.4 already reads the same engine fact, E-9's `rate_limit_event` for the 5-hour limit, at the next real limit, for jobs.
(c) Note R-081 (lines 75–81): `docs/remote.md:56` also says "`limen` linked from a clone of this repo", the `npm link`
that line 171 spells out; and the Herdr checksum is line 101 (`:100` is the URL). (d) Seat step 9.2 (lines 177, 185):
`bin/limen-group-fixture.mjs:57`, not `:56` (R-222 Decision 1 copies `:56`). (e) Header (line 16): it promises
`plan.md` line numbers of `b892fe32`, but the draft cites none · R-214 `outcome.md` → Unmeasured; `plan.md:5878–5882`
(3.4), `:4057` (E-9); `docs/remote.md:56`, `:100–101`; `bin/limen-group-fixture.mjs:55–59` · (a) Add "(its reads and
modes shown by the judge's `done` and its proven citations, not listed)". (b) Add "as step 3.4 reads it for jobs at
the next real limit (E-9)". (c) Add "and line 56 has `limen` 'linked from a clone of this repo'"; "(lines 100–101)".
(d) `:57`. (e) Drop the clause.

## The two Doubtful rows

| Row | Pick | Reason |
|---|---|---|
| R-196 OP 1 | (1) note R-086, as the draft | The source names its place by function, "R-085, which sets the context-message budgets" (`outcome.md:154–155`, `review.md:23`), and the draft follows the function for R-194 OP 5 and R-195 OP 2 (R-084 for "comments resolve"); doing the same here keeps the rows consistent. R-086 is the one stage-9 ticket about the size of text a session receives, D-267 (7) already widened it past the context message, and the fix is one registry limit (T-10, which also asks a cut to say how much was left out and where the whole is) with its test, within its S. Against (2): the header is bounded only implicitly by `PAGE` (100 runs, about 13 KB, `checks-step.ts:42`, `:189`), and a1.0.0 ends the plan's tickets, so "no change" would leave it to no ticket at all once the projects' checks resume. The R-078 OP 2 precedent (kept as OP only though R-086 was "the nearest") differs: there the source itself chose no destination. The draft's note text is right to call the bound "a bound of the registry (T-10)", not a T-09 measurement. |
| R-198 OP 1 | (1) no change, as the draft | The chain is narrow (a done reviewer that is the branch's newest review, filing `not filed`, then `limen abandon` of that reviewer and 24 h, `RETIRE_AFTER_MS`, `retiring.ts:23`), loud (exit 2 `JOB_NOT_FOUND` naming `limen status --all`, `reference.ts:5–6`) and recoverable with nothing lost (the worker's branch can be abandoned and kept under `limen/abandon/<id>`). The fix is a behaviour choice (which reviews `branchReview` counts, `prior-findings.ts:117`, or archived references in `resolveJob`, against its stated rule at `reference.ts:9`), not an error's form, so the R-074 OP 6 and R-152 OP 7 precedents for R-082 (a wrong `next` text) do not carry; R-082 is already L. R-224 (`ticket.md`, Change 1) reads a landed job's change for `limen show`, not job references. |

## D-186 check

No row of the draft, and none of the fixes above, turns on what only Adrian knows or values. Each destination follows
from D-092, D-104, D-196 (3), D-260 (1), D-267 (5) and (7), D-268 and the taste rules the destination rows name
(T-01, T-09, T-10, T-25, T-29, T-30). The two seat sentences add steps to Adrian's own deployment and proof steps, which
the plan already assigns to him ("Adrian's steps on the seat"; `input/zasady-budowy-harnessu.md:130` "The rebuild writes
them; I deploy them"). The 9.2 worker widens the group proof only as D-267 (5)'s R-221 check already requires, within
D-265 (3)'s basic scope. Nothing in `input/gate-2-decisions.md`, `taste.md` or `input/zasady-budowy-harnessu.md` leaves
a weighing open here. R-081's "decides whether the template's hand-copy sentence stays" is left to R-081, a `pair`
ticket, so Adrian sees it there.
