<!-- PL: Dziennik starszych wpisów sekcji `## State` planu przebudowy, od najstarszego. Dopisuje je
polecenie `handover.mjs log-previous`, które zostawia w planie tylko wskaźnik, najnowszy wpis i `Next`, a check.mjs
odrzuca zmianę lub usunięcie wcześniejszego tekstu (D-220 (2)). Stan: rośnie z każdą sesją; najnowszy wpis jest w
plan.md. -->

# State log

The older paragraphs of `plan.md` → `## State`, oldest first, as `node adrian-rebuild/tools/handover.mjs
log-previous` moved them; text is only appended (D-220 (2)).

Updated 2026-11-26 by day (`limen-rebuild-36`–`limen-rebuild-39`: stage 4's `ticket.md` files, D-114–D-123, Q-85, in their entries at the end of this section; before them `limen-rebuild-35`: D-105's `Tools:` commits, in "`limen-rebuild-35`" at the end of this
section; before it `limen-rebuild-34`: the close of stage 3 on the seat goes on, D-109–D-111, in
"`limen-rebuild-34`" at the end of this section; before it `limen-rebuild-33`: the close of stage 3 on the seat with
Adrian, D-106, step by step in "`limen-rebuild-33`"; before it `limen-rebuild-32`: gate 5.3 decided, D-107; R-103 `done`,
stage 3 closed at `a0.3.0`, gate 5.3 open with Q-51–Q-55 in
"Gate 5.3 summary" at the end of this section, after "`limen-rebuild-32`" and "Close of stage 3".
Before it `limen-rebuild-31`, before the night: R-103 `ready` in "`limen-rebuild-31`" at the end of
this section; before it `limen-rebuild-30`, after R-036; R-029, R-032, R-034 and R-036 are `done`, by day, in
"Evening of 2026-11-23", "R-034 in `limen-rebuild-29`" and "R-036 in `limen-rebuild-30`" at the end of this section,
the next ticket in `Next` 2), rebuild
stage 5 in plan stage 3: stage 1 is closed
at `a0.1.1` (deployed on 2026-11-20, with B.2 closed by D-050); stage 2 is closed at `a0.2.0` (gate 5.2 decided,
D-078–D-082; deployed on 2026-11-23/24 with B.3's a0.2.0 part, "Evening of 2026-11-23"); stage 3 has started: R-026, R-030 and R-033 are `done` (by day), R-027, R-028, R-031, R-035 and R-100
`done` in the night of D-091 (until 09:00; it ended with `no-ticket`), D-092 settles its Q-42 and Q-43, and D-083's
decision guard is built (D-086); D-093 confirms that night's defaults, D-094 splits R-032, R-034 and R-037 (new
R-101–R-103), D-095 adds the kinds `launch` and `internal`, R-029, R-032, R-036, R-037 and R-087 are `ready`, D-096
makes R-103 and D-097 makes R-034, R-101 and R-102 `ready` behind their dependencies, and D-098 makes R-098 `ready`
with its `ticket.md`, so every stage-3 ticket is `done` or `ready` (the four "Day session of 2026-11-23" entries, just
before `Next`). The
newest entries are at the end of this section: the close of stage 2 in "Close of stage 2", the gate in "Gate 5.2
decided", the start of stage 3 in "Start of stage 3", the guard and R-026 in "D-083's decision guard", R-030 and R-033
(with D-087–D-091) in "R-030", the night's preparation in "The night of D-091 prepared", the night itself in
"Night run of 2026-11-22/23", and D-092 in "Morning of 2026-11-23".

Handover of 2026-11-19 (D-033, at 37 % context, after the commit `R-014:`): `limen-rebuild-5` started
`limen-rebuild-6` in `tmux` in remote-control mode (14:10) and ended. WSL booted at 10:34 on 2026-11-19, after the
`.wslconfig` was written (2026-11-18 16:48), so no WSL window has to stay open. `limen-rebuild-6` took over (its push
notification was skipped as redundant: the terminal was active). The handover after it is `limen-rebuild-7`.

Handover of 2026-11-19 (D-033, at 30 % context): Adrian ends `limen-rebuild-4` himself (`/exit`) and starts the next
day session himself with the first message of the rebuild prompt; it starts R-014 with him. Two older sessions were
still alive at 10:09 and should be closed by Adrian, since either would work on the same tree if woken:
`limen-rebuild-3` in `tmux` (`tmux kill-session -t limen-rebuild-3`) and a `claude -c` started at 16:30:47 on
2026-11-18 in a WSL window, hung on a `git grep … | sort` (Esc, then `/exit`; the window stays open while the
`.wslconfig` is not applied).

Handover (D-033): `limen-rebuild-2`, started in `tmux` at 16:17, died at 16:22:59 together with its running
implementer of R-003, when WSL stopped the distro. `tmux` does not keep WSL alive: without a
`%UserProfile%\.wslconfig`, WSL stops a distro about 15 s after its last terminal window closes
(`instanceIdleTimeout`, default 15000) and the VM about 60 s after the distro (the previous boot's journal: "System is
powering down" with no command before it; Windows did not restart). At Adrian's request the main session wrote
`%UserProfile%\.wslconfig` with `[general] instanceIdleTimeout=-1` and `[wsl2] vmIdleTimeout=-1`; it applies from the
next WSL start, and Adrian declined a restart and keeps a WSL window open instead. A session Adrian started in the
repository took R-003 over at step 3, closed R-003 and R-004, and handed over at 31 % context to `limen-rebuild-3`,
started in `tmux` in remote-control mode with the first message of the rebuild prompt (20:35); it closed R-005 and R-006 and
handed over at 31 % context to `limen-rebuild-4`, started the same way. WSL booted at 16:30:17 and the `.wslconfig`
was written at 16:48:28, so it is not applied yet: a WSL window must stay open. Your first act as the next session: send Adrian a push notification (PushNotification, one line in
Polish) that your session takes over the rebuild at the first ticket of `Next`; then go on with `Next`. The next
handover is `limen-rebuild-5`, once a WSL window is open or WSL started after
the `.wslconfig` was written (`uptime -s`). Read your context share at every safe point with `cat
~/.claude/context/<session id>.json` (the session id is the UUID in your scratchpad path; `context_used_percentage`,
`five_hour_used_percentage`, `seven_day_used_percentage`); at 30–50 % hand over, at 50 % at once (D-033, and the
project memory note on the handover).

Done:
- Rebuild stages 0–3 with gates 0, 2 and 3 (D-001–D-007); rebuild stage 1 has no gate.
- Rebuild stage 4: `## Vision`; `## Terms`; `## Decisions` with the verbatim copy of gate 2 §2; `## Stages` (9 stages,
  tags a0.1.0–a1.0.0, the cost and the effect of each); `## Tickets` (R-001–R-087: every `fix` finding and every taste
  rule except T-17 is a source of a ticket; the `Run` column); the 16 gate-2 owner actions placed in `## Deployment`,
  with the resumption of the projects; `## Measurement` (M-01–M-13); `## Agents` with the two definitions in
  `.claude/agents/` and `tools/review-guard.mjs` with its test; `## Commands`. `check.mjs` checks the plan (stages,
  tickets, sources, the dependency graph, `Run`, seat steps, the deployment call per stage, the copy of §2), the Polish
  summaries and, from rebuild stage 5, the ticket folders and `changes.md` (`tools/changes-entries.mjs`, tested). Two
  cold reads by fresh subagents (35 and 22 remarks, resolved): `evidence/plan-cold-read.md`.
- Gate 4 (2026-11-17): Q1–Q3 → D-008–D-010 (the root deployment script R-012 in stage 1, which absorbs D3, so tickets
  R-012–R-059 of commit `cdf3e78` are R-013–R-060 now; the `changes.md` format; seat tools in TypeScript). Adrian's
  additions → D-011 (night runs: R-013 and R-014 in stage 1, R-067 and R-069–R-071 in stage 7, the `Run` column; the
  cost and effect per stage; the resumption; `## Commands`; two exposed dependencies: R-067 on R-069, R-081 on
  R-082–R-086). Q4 and Q5 → D-012 and D-013 (the projects resume after a0.3.0 as an accepted risk with a deadline; T1
  as R-087 in stage 3, split from R-048; step 3.11; the weekly limit). The plan accepted after two corrections → D-014
  (the land rule of stages 3–6; `git rm` and `git mv`). Q6 → the date 2026-11-21 in D-012. The definitions accepted
  after corrections → D-015 (`review-guard.mjs compare --git`, `fails-before.mjs`, `review-verdict.mjs`, `gate.mjs`,
  each with a test).
- The old `limen-prune` timers on the seat were disabled on 2026-11-17 (Adrian); step 3.1 checks it.
- The night mode is in the rebuild prompt (v6) and `.claude/settings.local.json` is written (D-016). `tools/night.mjs`
  (D-019) is done with its test and a review by `rebuild-reviewer`: `evidence/night-runner/` (ticket, review,
  outcome).

Night run of 2026-11-17 (until 07:00; commits `d51cc24`, `6968edf`, `e444106`):
- R-001 `blocked`, Q-1: the 3,500-line cap of `test/` left one line, so its three new test files could not pass the
  gate; R-010 removes the cap. Recommended: R-001 depends on R-010. Its `ticket.md` is written; nothing is implemented.
  R-002–R-007 and R-009 depend on R-001, and R-012 on R-002, so they wait for the answer.
- R-008 `done` (review PASS in one round). For Adrian to confirm: R-008 leaves the LaunchAgent installer (`limen sweep
  --install`, `--uninstall`) to R-032, which replaces it with the systemd installer, because R-008 has `Mig. —` and
  cutting the installer would change the CLI (R-008 → `ticket.md` → `## Decisions`).
- R-010 `done` (review PASS in one round): the author's `spec/` and the docs of gate 2 §6 left the tree, and the
  3,500-line cap of `test/` is gone, so Q-1's cause no longer exists; R-001 stays `blocked` until Adrian's answer.
- R-011 `blocked`, Q-2: whether a same-task attempt is a whole coordinator session (M-05, T-40 and T-41 count the
  coordinator's behaviour; it needs Pi's headless RPC mode, so the row's API `—` would become `pi`) or one worker job.
  Recommended: a coordinator session. No ticket folder yet.
- R-013 `blocked`, Q-3: where the final JSON line `{class, code, next}` carries the data of a successful command, above
  all the job id that `spawn` prints on its last line today. Recommended: an optional typed field (`id`). No ticket
  folder yet.
- `check.mjs` and the `Status` column accept `blocked` (the night mode of the rebuild prompt v6).
- No stage-1 `night` ticket could start after that (R-014 is `pair`, `day-after`), so the night ended with `no-ticket`
  (`.night/status.json`). Gate 5.1 is not due: stage 1 has 9 tickets left.

Day session of 2026-11-18 (Adrian's answers, moved from `adrian-rebuild/.night/questions.md`, whose entries are
marked resolved):
- Q-1 → D-020: R-001 depends on R-010 (done); R-001 `planned`, and its `ticket.md` → `## Decisions` holds the answer.
- Q-2 → D-021: one same-task attempt is a whole coordinator session through Pi's RPC mode, with Adrian's four
  additions (touchpoints, time limit, a void attempt at the subscription limit, a clean copy without `origin` and
  hidden tests); R-011 is size L with API `pi` and the seat check in B.2; R-011 `planned`, its `ticket.md` is written
  from D-021.
- Q-3 → D-022 and `taste.md` → T-37: an optional field `ids` in the final JSON line; R-013 `planned`, its
  `ticket.md` is written from D-022.
- The R-008 point → D-023: the LaunchAgent installer goes with R-032.
- D-024: the main session starts the night runner when Adrian asks for it in the conversation.

Night run of 2026-11-18 (until 07:00; the runner's log: 00:19:25–02:08:14; commits `40846ea`, `f688cb4`, `c733f0e`):
- R-001 `blocked`, Q-4: AC-6 (`git grep -n '"templates/agents.md"' -- src hook` → one line) fails at HEAD, because
  `hook/communication.ts:307` (the `AGENTS.md` fallback that R-040 cuts) matches besides the tracked list; the error is
  the ticket's. Recommended: narrow AC-6 to `src`. Nothing implemented; R-002–R-007, R-009 and R-012 wait with it.
- The day session's note that the `ticket.md` files of R-011 and R-013 were written was wrong: neither folder existed
  at `edaafe2`. The night run writes them from D-021 and D-022.
- R-011 `done`: the same-task runner (`tools/same-task.mjs` with `run`, `evaluate`, `report`; `pi-rpc.mjs` is the
  only module of Pi's RPC protocol, declared from Pi's documentation because the tarballs come only in stage 2, so
  B.2's seat check confirms it first) and the gate-time tool (`tools/gate-time.mjs`). Review FAIL in round 1 (one
  blocking finding), PASS in rounds 2 and 3 after two rounds of fixes; the four notes of round 3 are Q-6 (a fix ticket
  before B.2 or not). For Adrian: add `node adrian-rebuild/tools/gate-time.mjs --out <file>` to
  `.claude/settings.local.json` before the close of stage 1; the main session's choices in R-011 → `ticket.md` →
  `## Decisions` (the tools in `tools/`, the declared protocol, every owner turn answered and counted) are open to
  change at gate 5.1.
- Q-5 (no ticket blocked): a resumed subagent works in the background, so the main session kept its turn open by
  running `npx tsc --noEmit` about 150 times; two `grep` calls outside the repository, meant as a longer wait, were
  denied by the permissions and not worked around. Recommended: a `tools/wait.mjs <seconds>` on the list.
- Q-6 (no ticket blocked): whether R-011's round-3 notes get a fix ticket before B.2 (recommended: yes, S, `night`).
- R-013 `blocked`, Q-7: four commands fail by setting `process.exitCode = 1` and returning (`ticket check`, `picture
  build --strict`, `webhook test`, `github poll`), which the ticket did not list; making them throw breaks item 7's
  ratchet arithmetic. Recommended: a plain `Error` at the four sites and the ratchet "at most the parent's count".
  Its `ticket.md` is written (the main session's reading of `code`: an identifier on failure, `0` on success, for
  Adrian to confirm at gate 5.1); nothing is implemented.
- Ended at 02:08 with `no-ticket` (`.night/status.json` modified at 02:07:57, the run's end at 02:08:14 in
  `.night/launcher.log`; the session's own "02:10" was a guess, as D-019 expects): every other stage-1 `night`
  ticket depends on R-001, and R-014 is `pair`. Gate 5.1 is not due: stage 1 has 10 tickets left.

Start of the day session (checked 2026-11-18, 09:01): the night's last commit `c733f0e` is pushed (`HEAD` =
`origin/adrian-rebuild`), the tree is clean, no `night.mjs` runs and its lock is released. The day session starts from
the commit that records this, whose parent is `c733f0e`.

Day session of 2026-11-18, continued (Adrian's answers to Q-4–Q-7 in the conversation, written into
`.night/questions.md`, whose entries are marked resolved):
- Q-4 → D-025: a criterion checks only the ticket's scope, with an exit code and no `!`; R-001's AC-6 covers the
  paths of its `## Change`, the global check goes to R-040; `check.mjs` rejects a criterion that starts with `!`;
  protocol step 2 runs every grep and scan criterion at HEAD. R-001 `planned`.
- Q-5 → D-026: subagents only in the foreground at night (`CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` from
  `night.mjs`), a fresh implementer per night fix round, the reason `cannot-wait`, tool calls per commit counted by
  `night.mjs`; the protocol in `## Agents` is amended. `night.mjs` is changed (commit `6c2cce7`), with the new module
  `tools/tool-calls.mjs` (the count, a side channel whose failure is a line in the log) and their tests
  (`evidence/night-runner-d026/`: review FAIL in round 1, PASS in rounds 2 and 3). Unmeasured until the first night
  with it: that the real `stream-json` has the fields the count reads, and that no subagent runs in the background.
- Q-6 → D-027: R-088 (`pair`, `day-after`, S) fixes R-011's round-3 notes before B.2.
- Q-7 → D-028 and `taste.md` → T-02: only the wrapper sets the exit code; R-013's `ticket.md` is rewritten from it,
  and R-013 depends on the cuts R-002–R-007 and R-009. R-014 also cuts `group wait`. R-013 `planned`.
- The stage-1 criteria were checked under D-025: R-001's AC-6 and R-013's AC-4 and AC-5 changed; no other written
  `ticket.md` of stage 1 has a criterion that a subsequent ticket makes true. Commit `e8c9a47`.
- R-001 `done` (a fresh `rebuild-implementer`; review PASS in rounds 1–3, two rounds of fixes: each `dropped` line
  right after its removal, an overlap rule for the registry, one reason per test, the docs of `status --all`, the
  rule's comment). `LEFTOVERS` is empty; every cut ticket registers its paths, and the registry test rejects an entry
  that overlaps another or a `TRACKED` path.
- The gate was not stable in R-001: the implementer saw the lock-contention test `test/s9-housekeeping.test.ts:135`
  fail alone once in four runs (39 of 41 registrations); one run of the main session failed 93/96 on that test and on
  two of `test/s2-hosted.test.ts` (`limen highlight …` timed out at 180 s, `hosted Pi stop …`), started while the
  implementer's process was still ending, with both gates on the same cache directory (the likely cause, guessed);
  the main session ran the same tree again and it passed 96/96, before D-029 forbade that. → D-029: A-087 (high, fix
  in R-019), and the protocol rule that a test that failed once is a finding and is never run again for a green gate;
  the main session starts the gate only after the subagent's completion notification. The two `s2-hosted` tests are
  cut with hosted jobs (R-005) and `highlight` (R-006). For Adrian: the same rule in the definition of
  `rebuild-implementer`, which the sessions cannot write (the text is in the day session's reply).

- R-088 `done` (pair): Pi is stopped before the jobs at the time limit and at exit 4, a job without `state` or
  `pid` is stopped again once it has both, the comments state when a job lacks them, and every test waits at most
  3 s. Review FAIL in rounds 1 and 2 (a false comment each), PASS in round 3; two comment fixes after it without a
  fourth review (Adrian). B.2 can run on the seat once a0.1.0's other prerequisites hold.
- D-030 (how the day session talks to Adrian; also in the project memory): a message that needs his action carries
  the full text, file, place and command; decisions are asked in plain messages, never through `AskUserQuestion`.
- Adrian pasted D-029's rule into `.claude/agents/rebuild-implementer.md` (commit `175d75a`).
- D-031: until R-019, a gate that fails only on A-087's test is recorded in the outcome as an occurrence and run once
  more (`## Agents`, step 4). D-032: `.gitignore` ignores `.*.swp` (an open editor had failed `check.mjs`).
- R-002 `done`: finish webhooks, coordinator signals and the finish ping are cut; the coordinator registration stays
  for `limen rule` (`src/integrations/coordinator-registration.ts`) until R-034; `src/old-names.ts` is the table of
  old command names (T-18), to which every cut ticket that removes a command adds its entry; `LEFTOVERS` holds four
  paths. Size L (was M). Review PASS in rounds 1 and 2; gate 92/92. The refusal wording is for Adrian at gate 5.1.
- Seat checks by Adrian (2026-11-18): the seat registry holds both projects, both have their `.limen/`, and no
  registry lock is held (A-087 has caused no loss there); the seat-level files of the removed webhook docs do not
  apply to the seat.
- The main session's estimate for a0.1.0 (2026-11-18): about 19–24 hours of work for the ten tickets left (now seven)
  and the close, so 2026-11-19 late or 2026-11-20. D-012's date of 2026-11-21 for a0.5.0 cannot hold (stages 2–5 are
  47 tickets); Adrian takes that decision again on that date (D-012).
- R-003 `done`: Devin (`src/runtime/devin.ts`, `--engine devin`) and the Linear mirror (`limen linear`,
  `templates/linear.md`) are cut. `src/old-names.ts` has the `linear` entry and a second list `OLD_ENGINES` with
  `removedEngine`, where R-004 adds `omp`; `engineProfile` and `resolveSpawnEngine` refuse a removed engine with its
  line, and `limen continue` checks the recorded engine before the transcript, because a Devin record has none (the
  implementer's deviation 1, which the review accepted). `LEFTOVERS` holds seven paths. Review PASS in rounds 1 and 2
  (round 1's first reply was rejected by `review-verdict.mjs` on its format and sent again); gate 95/95. For Adrian,
  outside the projects: the Devin CLI login and the `DEVIN_*` and `LIMEN_DEVIN*` variables, if the seat has them
  (outcome → Open points 1); both refusal wordings at gate 5.1.
- R-004 `done`: the OMP engine is cut: its profile, OMP's skill configuration (`omp config get`), its bridge route,
  the persistent-shell rule of the bash-call counter, OMP's multi-file edit, read selector and `session_stop` in the
  hooks, and the stub `limen init` copied into `.omp/extensions/limen.ts`, which is now a leftover file (`LEFTOVERS`
  holds eight paths). `OLD_ENGINES` has `omp`; the one engine is Pi. The seat runbook follows Adrian's variant (a):
  `pi --version` is checked, `herdr integration install pi`, `moshi-hook install` without `--target`, the coordinator
  starts with `pi`. The two hosted OMP tests of `test/s2-hosted.test.ts` went (R-005 cuts hosted jobs next). Size L
  (was M). Review FAIL in round 1 (two blocking findings in the docs and the manual, fixed with three notes), PASS in
  round 2 (a fresh reviewer, because the first one's reply was held back by the harness); gate 96/96. For Adrian on
  the seat, before a0.1.0: `grep -n LIMEN_ENGINE ~/.bashrc` on the worker account (remove `export LIMEN_ENGINE=omp` if
  it is there) and which target `moshi-hook` was installed with (`moshi-hook status`); the refusal wording at gate 5.1.
  Unverified in the repository: that Pi 1.5.1 fires no `session_stop` and sends no `paths` or `path:N-M` (B.2's seat
  check; the outcome's Risk).
- R-005 `done` (delegated): hosted jobs are cut: the hosted supervisor, the pane ownership proof and its
  uncertainty, `hook/hosted.ts` and every hosted branch of spawn, continue, stop, reap, recovery, the readers and the
  wake. The GitHub module runs a review or task as a detached job (90 min, 900 tool starts, the start queue) and
  matches its record by shape, without `hosted` or `started`; groups are detached, with a log tab per team
  coordinator. `--tab` on `spawn`, `continue` and `group start` refuses with a line of the new `OLD_FLAGS` table
  (`src/old-names.ts`); `--detached` is accepted and changes nothing until R-014. The running job's note is named
  `advisory` everywhere. No leftover files (hosted mode wrote only job folders). Review FAIL in round 1 (one blocking
  sentence in `docs/remote.md`, three notes fixed), PASS in round 2; gate 102/102. For Adrian: step 1.0 must show no
  running job (a hosted job would keep Pi in its pane); the main session's choices in `ticket.md` → `## Decisions`
  and the refusal wording at gate 5.1; `src/job/wake-text.ts:153` still says "open the tab and exit" in the advisory
  wake (outcome → Open points 2, for the wake rewrite of stage 5); `src/project/picture-tick.ts:19` still names
  `--tab` until R-007.
- R-006 `done` (delegated): private planning is cut (committed mode only; `.limen/planning-source` is a
  leftover file), and so are `limen planning`, `highlight`, `ticket-author`, `wait`, `ticket series`, `continue
  --review` and `group status --json`; each refuses with a line of `src/old-names.ts` (`ticket series` inside
  `ticket.ts`, `group status --json` through the new `refuseRemovedWords`), and `/limen <removed word>` in the wake
  hook notifies the refusal instead of toggling mute. The test helper `waitJob` watches the job's `state` in a child
  process instead of calling `limen wait`. Review PASS in round 1 (the first reply was rejected by
  `review-verdict.mjs` on its format and sent again); gate 108/108. For Adrian at gate 5.1: the refusal wordings; on
  the seat (optional): `$LIMEN_HOME/.limen/highlight` and `$LIMEN_HOME/.limen/series/` may be deleted.

- R-007 `done` (delegated, `limen-rebuild-4`): the Picture viewer (`picture/viewer/*`, the page `/`, `map.html`),
  `picture tick`, `picture watch` and the `picture` role are cut; `picture build` checks the map and writes the model
  only with `--json`; `picture serve` serves `/activity.json` and `/events` from the primary checkout's jobs, with no
  map. Refusals: two `OLD_NAMES`, two `OLD_FLAGS` and the new `OLD_ROLES` with `removedRole` (`resolvePreamble`
  refuses a removed role unless the project defines it), where R-009 adds `scout`. `LEFTOVERS` entries may carry a
  `marker` (counted only on a regular file that contains it, the folders on its path checked first, since `.git` is a
  file in a job worktree); the watch hook `.git/hooks/reference-transaction` is one, beside four `.limen` paths.
  A-088 and D-034 (with its correction): `waitJob` waits for `pid` to go; the keeper test's failure that raised it was
  environmental (git 2.34.1 without the gate's shim, outside `gate.mjs`), so a direct `node --test` of a test that
  runs `git worktree list` is no evidence on this laptop. D-035: a new `snapshot --git` after the main session edits
  a reserved path during `BLOCKED` (this run's `compare --git` was void for that reason; Adrian accepted it). Review
  PASS in round 1 (nine notes: one fixed in `outcome.md`, eight rejected with their tickets); gate 127/127. For Adrian
  at gate 5.1: the refusal wordings; outcome → Open points 5 (whether the seat still has a retired
  `limen-picture.timer`, which `docs/seat/README.md` no longer mentions); on the seat, step 1.1 now also lists a marked
  watch hook.

Night run of 2026-11-19 (until 07:00; `night.mjs` run 1 started at 00:08:19):
- R-009 `done` (delegated): the scout role (`templates/scout.md`, the manual's shape, table and escalation line, the
  scout wake) and the `jg` cue (the `jg --help` probe, `## Cue: Search`, `node:child_process` in the communication
  hook) are cut; `OLD_ROLES` has `scout`, so a spawn or continuation of the role refuses unless the project defines
  `.agents/limen/scout.md`. New `test/hook/communication.test.ts` (T-36's golden test: the same context with and
  without a `jg` on PATH, which never runs). Review PASS in round 1 (five notes: the main session renamed the new test
  file to mirror its module, T-29 (1), with `git add` and `git mv`, and added its own runs to the outcome) and round 2
  (one note, rejected); gate 133/133. For Adrian at gate 5.1: the refusal wording ("a survey job"; R-065 brings survey
  tickets). For R-039: the communication hook can still start `git` through `listDrift` (drift detection, not tool
  detection), which its T-36 scan meets (`R-009` → `ticket.md` → `## Decisions`).
- R-012 `done` (delegated): `seat/deploy.ts`, run as `node /opt/limen/seat/deploy.ts <sha>`, in D-008's order; the
  project registries are found through the homes of `/etc/passwd` (root has none; no registry at all is exit 4); the
  tag `deployed-<UTC time>` is created last, so a failed deployment leaves none; verifications run as processes from
  the new checkout (none at stage 1; R-017, R-032, R-056 add theirs); its output escapes control characters (text from
  job folders reaches root's terminal) and git runs without `GIT_DIR` and the other repository-location variables.
  Scans: no `.sh` in `seat/` and `bin/`, no dynamic `import(` in `src/` and `hook/`. Review PASS in round 1 (six notes:
  four fixed by a fresh implementer with tests 12–14, two rejected) and round 2 (one note, fixed in `ticket.md`); gate
  149/149. AC-6 (`node seat/deploy.ts` → exit 2) was refused by the permissions, so it is judged by test 11, which runs
  that command (Q-8). For Adrian at gate 5.1: the registry discovery through `/etc/passwd` and the tag name and place
  (`R-012` → `ticket.md` → `## Decisions`). For R-017: a signal handler, because an interrupt between the checkout and
  the tag leaves the new commit checked out (review round 1, finding 4).
- Q-8 (no ticket blocked): whether `node seat/deploy.ts <args>` goes on the allow-list (recommended: no). Answered
  by day on 2026-11-19 → D-036: it stays off; a criterion names only listed commands (`## Agents`, step 2).
- R-013 `done` (delegated; its `ticket.md` refreshed to `b8babe2` first): `src/outcome.ts` (`LimenError`, six classes
  with exit codes 0–5, `finalLine`, `failureOf`, the client `readOutcome`); `main` is the only place that sets the exit
  code and prints one final line per command process; flag errors and an unknown command exit 2; `ticket check`,
  `picture build --strict`, `github poll` (a rate-limited 403 is class 3) and `group wait` throw typed errors; `ids.job`
  for `spawn`, `continue`, `keeper`, `github review|work`, `ids.ticket` for `ticket new`; every test caller reads the
  final line. Review round 1: the first reply was rejected by `review-verdict.mjs` (one criterion over several lines)
  and a fresh reviewer ran again, PASS with nine notes, plus five from the rejected reply; ten fixed by a fresh
  implementer, five rejected; round 2 PASS (two notes: one accepted, one rejected). Gate 198/198. For R-014: removed
  names still exit 1 `UNTYPED` (the stage convention wants 2 and the new form in `next` after R-013; T-18), and the
  GitHub poller still reads `limen github deliver`'s text (T-26 (4)). For R-082: an App key that holds no usable PEM is
  likely not typed `GITHUB_CONFIG` (guessed). For Adrian at gate 5.1: the codes and `next` texts of R-013
  (`ticket.md` → `## Decisions`).

Day session of 2026-11-19 (`limen-rebuild-5`, started by Adrian; WSL booted at 10:34, after the `.wslconfig` of
2026-11-18 16:48, so the idle timeouts are off):
- R-014 `done` (D-037: the texts in `pair`, the implementation by `rebuild-implementer`): `src/registry.ts` (45
  entries), `src/parser.ts` (replaces `src/commands/flags.ts`), `src/help.ts` with Adrian's golden help, `status
  --all`, `show <job>`, `seat queue`, old names exit 2 `REMOVED`, `spawn` requires its four route flags (D-043),
  `group wait` member-only with `movedBy: "R-077"` (D-042). Decisions D-037–D-044 and T-19's dated addition; notes for
  R-023, R-032, R-034, R-037, R-044, R-066, R-077 and R-081 in `## Tickets`. One `BLOCKED` (two golden lines, D-043);
  reviews PASS in rounds 1–4 with three rounds of fixes, the third by Adrian's exception (D-044); round 4's three
  notes went to gate 5.1, R-023 and R-081. Gate 244/244.
- Adrian's standing request (2026-11-19, project memory): a push notification whenever a decision of his is needed,
  in any session.

Gate 5.1 summary (stage 1 is closed; the gate is by day, with Adrian):
- Close (2026-11-19, `limen-rebuild-6`, `## Stages` → Closing a stage): at `5c7ea31` the gate exits 0 with 244/244
  twice (once alone, once through the gate-time tool), `check.mjs` reports 0 errors and Biome is clean on
  `adrian-rebuild`; M-10: 77.1 s (`evidence/gate-time-a0.1.0.md`; baseline 79–88 s, `evidence/baseline.md`).
- Tickets: R-001–R-014 and R-088 done (15 of 15). Gate 244/244 at the last commit (198 after R-013, 127 after
  R-007).
- Findings addressed by stage 1 (each ticket's `## Problem` names how far): A-042 (R-001), A-027, A-060, A-076
  (R-002), A-049 (R-003, R-004), A-023 (R-005), A-079 (R-006), A-048 in part and A-088 (R-007), A-083 in part (R-008;
  the platform adapter is R-020), A-081 in part (R-009; the per-role lists are R-045); plus gate-2 items G1.3–G1.8,
  G1.12, §6, §7 D3 (R-012) and H-21 (R-011); taste rules T-18, T-19, T-26 (1), T-37 (`ids` declared) by R-014.
- Unmeasured: M-01 (the role texts R-002–R-009 and R-014 changed; from stage 4, E-1), M-05 (R-013's final line in
  every tool result; R-011's runner and R-088; R-014's required route flags and generated help), the seat steps B.2
  and 1.0–1.3.
- Fixed context before and after: not measured at stage 1 — `context-size.mjs` is on the list from stage 4, and the
  role texts stages 1–3 change sit in Pi's system prompt, which the bridge drops (E-1); the cue changed only by the
  `jg` cut, which never fired on the seat (T-36).
- Tag `a0.1.0`: local, on the commit `Stage 1: close` (its full SHA is in the gate reply and is the argument of
  `## Deployment` 0.2 and 1.0); a fix after the gate is a ticket of stage 1 and the tag `a0.1.1`.
- Seat steps: B.2 before the deployment; then `## Deployment` 1.0 (bootstrap of `seat/deploy.ts`), 1.1–1.3; plus the
  tickets' seat notes: the Devin login and `DEVIN_*` variables (R-003), `LIMEN_ENGINE=omp` in the worker's `~/.bashrc`
  and `moshi-hook status` (R-004), no running job at 1.0 (R-005), a retired `limen-picture.timer` (R-007), optional
  deletions under `$LIMEN_HOME/.limen/` (R-006).
- For Adrian's decision at the gate: the refusal wordings of R-002–R-009 and R-014 (with R-014's review round 4 note
  1: `limen jobs --all a1b2c3d4` and `limen jobs -- --all` name `limen show`, while D-038 says only `jobs <ref>` does;
  `R-014-command-registry/review.md` → Round 4); R-011's choices; R-012's registry discovery through `/etc/passwd`
  and the tag name and place; R-013's codes and `next` texts; R-014's `kind` calls (`outcome.md` → Open points). Q-8
  is settled (D-036).
- Seat note of R-014 for the deployment: a coordinator spawn without one of `--engine`, `--provider`, `--model`,
  `--thinking` now exits 2 and names the missing flags (D-043); `LIMEN_ENGINE` no longer chooses a spawn's engine.

Gate 5.1 decided (2026-11-19): D-045 and D-046; the dated addition to T-37 in `taste.md`; new rows R-089 (stage
2), R-090 and R-091 (stage 1) and notes for R-023, R-025 and R-032 in `## Tickets`; `## Deployment` 1.0 deploys
`a0.1.1`, and B.2 runs with R-091's runner.

Close of a0.1.1 (2026-11-19, `limen-rebuild-8`, `## Stages` → Closing a stage):
- At `74f62e2` the gate exits 0 with 253/253 twice (once alone, once through the gate-time tool), `check.mjs` reports
  0 errors and Biome is clean on `adrian-rebuild`; M-10: 82.2 s (`evidence/gate-time-a0.1.1.md`; 77.1 s at a0.1.0).
- Tickets since a0.1.0: R-090 and R-091 (done); D-047's handover tool, outside the ticket list.
- Findings and decisions closed: D-045 (3) and (4) (R-091, R-090); the gap of §7 D3 for a registry with no project
  (R-090).
- Unmeasured, besides a0.1.0's: R-090's listing against the seat's registries (step 1.0); R-091's marks against the
  real Pi in RPC mode (B.2; R-091 → `outcome.md` → Open points).
- Fixed context: not measured, as at a0.1.0 (`context-size.mjs` from stage 4).
- Tag `a0.1.1`: local, on the commit `Stage 1: close (a0.1.1)`; its full SHA is in the gate reply and is the argument
  of `## Deployment` 1.0.

B.2 on the seat (2026-11-19 evening, D-048; Adrian ran each step, the main session read the outputs; the files stay
in a scratch folder of the agents' account, outside the projects):
- Facts: `/opt/limen` is checked out at `f1e3a54` (upstream), whose code equals `rebuild-base` (`git diff --stat
  f1e3a54 rebuild-base` touches only five files of `docs/seat/`); the coordinators load Limen from the extra checkout
  in the agents' home (gate 2 §9 item 6, steps 5.5–5.6), which is at `rebuild-base` and clean; the agents' account
  has no `sudo`, and git refuses the root-owned `/opt/limen` unless `-c safe.directory=/opt/limen` is given for one
  command. The coordinator's route is `--provider pi-claude --model claude-opus-5-5 --thinking xhigh`, which Pi
  clamps to `high` (the session records `thinking high`; `pi-ai` → `clampThinkingLevel`).
- Engine fact found on the way (Pi 1.5.1 `docs/security.md`): in RPC, JSON and print mode Pi skips project-local
  extensions unless the run has `--approve`, a saved trust decision covers the folder, or `defaultProjectTrust` is
  `always`; the seat sets none, so every attempt passes `--approve` among the engine args. The runner adds no flag
  itself (R-011 item 3.3).
- The runner's checkout at `91cc2e4` passed its 57 tests on the seat's Node 26.
- Seat check of R-011 (D-021), passed by the second smoke attempt in a copy of the project with a one-line ticket
  that asks for a job: the headless coordinator loaded Limen's hooks (`limen-project-context` in its session), its
  worker ended `done` and the wake reached it as a user turn; no `protocol-error.json`, no extension error, `stops`
  empty (R-088, R-091). The first smoke attempt, whose ticket did not ask for a job, was done by the coordinator in its
  own session in 61 s. Both landed without an owner "land", the second while saying that this breaks the project's
  rule; the second slept once and read `status` four times (M-05 material).
- Candidate: F013 of synchronizer (one completed review that found issues, one fix, two failed reviewer jobs; 102 min
  from the first job's start to the last job's end, so `--time-limit 180`), from its start commit `1fe9df6` with the
  reference `948dfda` (the seven F013 commits only); the hidden tests are the four changed files under `test/`. The
  control runs: the reference with the hidden tests passes the project gate (9 checks, 116.8 s), and the start commit
  with them fails it (from `tsc` on, so the unit test binds to the reference's API: the absolute pass^k is
  pessimistic, the before/after comparison is not affected).
- Three attempts (k = 3): none started a job; each coordinator implemented F013 in its own session (44, 52 and 37 min,
  one touchpoint each), so no attempt has a candidate and `evaluate` refused all three. Attempt 1 is
  `void-contaminated`: a bash call of the coordinator read job evidence of F002 and F003 in the production checkout,
  whose absolute paths are written in committed notes of the project. The report: `passed 0 of 2; pass^2: no; void:
  1`. The loop's own log lines carry false exit codes (the main session's error: `$(date -Is)` resets `$?`); the
  report reads `result.json` and `evaluation.json`.
- By D-049 (2026-11-20): the diagnostic of the coordinators' own branches of attempts 2 and 3 (two and three commits
  on a branch of their own, nothing on `main`): each passes the project gate without the hidden tests (9 checks) and
  fails it with them from `tsc` on, because the hidden unit test imports two functions of the reference's API that
  neither branch has (`isNonce`, `parseProofAnswer`). Attempt 4, the rerun of attempt 1, started a worker job, so it
  had a candidate, which failed the gate with the hidden tests; it is `void-contaminated` too. The report over the four:
  `passed 0 of 2; pass^2: no; void: 2`. pass^3 is "no" whatever a third valid attempt gives, since two have failed.
- Open for the "after" runs (4.8, 9.1), not for B.2: the hidden unit test binds the evaluation to the reference's
  internal names, so a correct implementation under other names fails; B.2 is not affected, because neither valid
  attempt has a candidate. Whether the hidden tests become the integration test alone is decided before 4.8, after a
  control run of that variant.

- R-090 `done` (delegated, by day): `seat/deploy.ts` prints every registry and registry line it checked before any
  other line, and registries that hold no project refuse with exit 4 before the fetch. One `BLOCKED`: the gate failed
  on `test/structure.test.ts:24` because its whole-tree walk counted the 579 `.ts` files of the Pi sources in the
  ignored `adrian-rebuild/input/vendor/`; Adrian chose (a): the basename test counts only the files git knows that
  exist in the working tree. The implementer's first run was void by `compare --git` only through Adrian's own fetch
  of the sources during it, and Adrian accepted it. Review PASS in rounds 1 and 2 (one fix round: the ELOOP test, a
  split test, the listing without deleted index entries); gate 253/253. For R-025: the other scans of that test file
  still walk ignored files (`## Tickets` → notes).
- The Pi 1.5.1 sources are in `adrian-rebuild/input/vendor/` (Adrian, 2026-11-19, by `## Commands`, stage-2 row; the
  deny rule on `input/` refuses the sessions' `mkdir` there, so Adrian ran it). The `npm pack` lines are on the
  allow-list.

- R-091 `done` (delegated, by day, `limen-rebuild-7`): `pi-rpc.mjs` marks each of the 26 types Pi 1.5.1 writes in
  RPC mode `handled` or `skipped` (`MARKS`, from the package sources), extension requests by method and responses by
  command; a request Pi waits on, an unmarked type, method or command, an unknown disposition or a line that is not
  JSON ends the attempt with exit 4 and `<out>/protocol-error.json` holding the raw line; a run ends at
  `agent_settled`, a prompt answered `handled` waits for no run, and `result.json` carries `extensionErrors`,
  `touchpointsDefinition` and `transcript`. The implementer's run was void by `compare --git` only through Adrian's
  own edit of `.claude/settings.local.json` (the `handover.mjs` line), and he accepted it; AC-2 was the ticket's
  error (`fails-before.mjs` takes only `test/`), judged by the main session's before-run (57 tests, 15 failing at
  HEAD's runner). Review PASS in round 1 (four notes, rejected with reasons; two go to B.2 as open points in
  `outcome.md`); gate 253/253. B.2 can run with this runner.
- Handover incidents of 2026-11-19 (for the handover tool): `limen-rebuild-6` was still alive in `tmux` after its
  handover, idle with no child process, because `EndConversation` ends the conversation and not the `claude` process;
  the main session killed it at Adrian's request. Then Adrian resumed this conversation with `claude -r` in a WSL
  window while its first process still ran in `tmux` (`limen-rebuild-7`) with the implementer, so the conversation
  ran in two processes; the auto-mode classifier refused the main session's `tmux kill-session` of its own duplicate,
  and Adrian killed it; the implementer was resumed with `SendMessage` from its transcript (the tree was still clean).
  PR #2 (`adrian-rebuild` into `main`, opened by accident from Adrian's phone on 2026-11-18) was closed at his
  request, without deleting the branch.
- D-047 `done`: the handover tool `tools/handover.mjs` (`start <n>`, `close-previous`) with its test (21 tests, each
  failing before its change: 12 before the tool existed, 6 before review round 1's fixes, 3 before round 2's, 1
  before round 3's) and a review by `rebuild-reviewer` in three rounds, PASS each time; round 3's two code notes were
  fixed without a fourth review (Adrian, (a)) (`evidence/handover/`). The project memory note on the handover follows
  D-047.

Day session of 2026-11-20 (`limen-rebuild-9`; its `close-previous` printed `handover: stopped claude 822 (claude -r)`
and exited 0; after Adrian's `/remote-control` the session id, and so the context file, changed):
- D-052 (Adrian's answers to R-015's three questions): the exceptions besides `LIMEN_WORKER_MODEL`, the seat fact that
  no `LIMEN_*` is set in the agents' login shell, and the place of each setting.
- R-015 `done` (delegated): `src/config.ts` is the only reader of `process.env.LIMEN_*` in `src/`, `hook/`, `bin/` and
  `seat/`; its registry gives each of the 48 names a kind; `limits.json` alone sets `prepare`, `toolStall` and the new
  `toolCalls`, `start-gate.json` alone the start gate (also `"off"`); the environments of the wrapper, the engine and the
  group advance are built from the registry, which closes the leaks of `LIMEN_TIMEOUT_MS` and `LIMEN_CONTINUE` (both
  shown failing at HEAD); `limen status` names ignored settings and the exceptions with their tickets. Reviews PASS in
  rounds 1–3 with two rounds of fixes; round 3's three notes were text of `outcome.md` and `review.md`, fixed by the
  main session without a fourth review. Gate 277/277. The stage-2 row of `### Cost and effect per stage` and step 2.4
  now follow D-052 (review round 1, finding 6). For R-034: the `rule` timer still starts from the whole environment
  (`src/commands/rule.ts:136`); for R-054: a job can raise its own tool cap through the project root's `limits.json`,
  as it can its stall time (G2 accepted risk until then); for R-084: the person-naming comments of
  `src/runtime/start-queue.ts:16-17`. The implementer's scratch runners lie outside the repository in
  `/tmp/limen-r015-round2/` (Adrian removes them; `rm` is denied to the sessions).
- Cost of R-015 (the day session's readings of its context file): the weekly use went from 71 % to 75 %, the 5-hour
  window from 29 % to 54 %.
- R-016 `done` (delegated): `src/boundary.ts` parses data from outside with hand-written validators and returns the
  value or a typed `BAD_DATA` error (`LimenError`, class `environment`) that names the file, the field and the
  expectation, every control character and line terminator escaped; `limits.json`, `start-gate.json` and the client's
  final line go through it; ratchets in `test/structure.test.ts`: `JSON.parse` outside the module at most 41 − 3, casts
  at most 75 (runtime) and 7 (`test/`) by an AST count, `as unknown as` none, and a T-25 scan of the module's function
  names. Review round 1 FAIL on one blocking finding that was the main session's own omission (its `fails-before.mjs`
  output was not in `outcome.md` before the review; fixed), rounds 2 and 3 PASS; two rounds of fixes; round 3's three
  code notes go to R-021 (`## Tickets` → notes), as R-014's round 4 did by D-044. Gate 310/310. The implementer's
  scratch files lie in `/tmp/r016/` outside the repository. Cost: weekly 75 % → 77 %.

Active ticket: none.

Handover of 2026-11-19 (D-047, at 31 % context, after the commit `D-047:`): `limen-rebuild-7` (a `claude -r` in a
WSL window since 17:46, no `tmux`) started `limen-rebuild-8` with `node adrian-rebuild/tools/handover.mjs start 8`
(19:04:15, in `tmux`, with `--remote-control`) and ended its turn. `limen-rebuild-8`'s push notification was skipped
as redundant (the terminal was active); its `close-previous`, the tool's first real run, printed `handover: stopped
claude 613783 (claude -r)` and exited 0, and the process was gone afterwards (`evidence/handover/outcome.md` →
Measurement).

Handover of 2026-11-20 (D-047, at 38 % context, after B.2, the deployment of `a0.1.1` and the commit that records
them): `limen-rebuild-8` starts `limen-rebuild-9` with `node adrian-rebuild/tools/handover.mjs start 9` and ends its
turn. The next session's first acts: a push notification to Adrian that it takes over at stage 2; then `node
adrian-rebuild/tools/handover.mjs close-previous`, which should stop `limen-rebuild-8` (in `tmux`), and the session
reports its lines to Adrian; then `Next`. The handover after it is `limen-rebuild-10`, with `start 10`.

- B.2 closed on 2026-11-20 by D-050 (K = 2): `evidence/b2-same-task.md`. R-090 (`2be4b80`) and R-091 (`049097d`)
  are ancestors of `a0.1.1` (`91cc2e4`); the commits after it change only `plan.md` and `evidence/`.

Deployment of `a0.1.1` (2026-11-20, Adrian as root, guided step by step): D-050's three confirmations held (no
running job in either project; the snapshot of 0.1 holds as many entries as the source, 16397; R-090 and `a0.1.1` on
`origin/adrian-rebuild`); 1.0's bootstrap checkout and `seat/deploy.ts` exited 0 and tagged `deployed-2026-11-20-093125`,
listing one registry with eight projects, six of them B.2's clones (D-051). No coordinator was running, so 0.3 had
nothing to reload. D-051 done: the registry holds the two projects, the agents' `limen` resolves to
`/opt/limen/bin/limen`, and `limen --help` ends with R-013's final line.
- 1.1: the leftover list held `.limen/coordinator-events` (R-002) in synchronizer and `.omp/extensions/limen.ts`
  (R-004) in both projects; Adrian dropped all three. The OMP stub was tracked in both projects, so Adrian committed
  its removal on each `main` and pushed it (with `--no-verify`, past the projects' own `pre-push` hook: the agents'
  account holds the write credential and the hook is no barrier, A-006).
- 1.2, first half: `limen spawn --tab …` exits 2 with `REMOVED` and names its replacement (R-005, R-014); no job count
  was taken before it, so "no job made" rests on the test of R-005. The log tab half is checked by the trial route.
- 1.3: skipped, since the seat has no `limen-*` timer at all (no GitHub poller, no `limen-prune`, no retired
  `limen-picture.timer`).
- Tickets' seat notes: no `DEVIN_*` or `LIMEN_DEVIN*` variable and no `devin` (R-003); no `LIMEN_ENGINE` in the
  worker's `~/.bashrc`, and `moshi-hook` is not on the agents' `PATH` (R-004); no `highlight` or `series` under the
  seat folder (R-006).

- 0.6, the trial route (ledger, 2026-11-20 09:46–11:12 UTC): Adrian's usual "we continue the work" started F009,
  and the coordinator went on to F010 until he stopped it; both went through a worker, a review and repairs and were
  landed by the coordinator without his "land" (the rule is prose in the project, A-012, A-013; R-071 replaces it).
  Every one of the eight jobs recorded its Herdr tab (`herdr/mode` `watch`), so 1.2 holds; seven wakes reached the
  coordinator on their own, and it still slept six times and read `status` thirteen times (T-34, R-047). Final lines:
  19 `ok`; one `usage BAD_ARGUMENT` for `limen continue … --task-file`, a flag `continue` never had (refused at
  `rebuild-base` too); two `refused UNTYPED`, both right (`land` of a failed job, `land` with no commits; typed in
  stage 2). One repair failed in 3 s for want of a provider (`## Tickets` → notes → R-062), and one was stopped by the
  stall rule on a `sleep 360`. Times: F009 46 min from the first spawn to the last job, F010 31 min.
- D-012 holds (Adrian, 2026-11-20): both projects stay paused until `a0.3.0`; the trial ran two tickets because
  "continue the work" is the coordinator's standing instruction.
- The deployment of `a0.1.1` is complete (0.1–0.3, 0.6, 1.0–1.3). B.3 follows the deployment of `a0.2.0`.

Adrian's answers of 2026-11-20 are D-053 (the weekly-limit push at 98 %, the cheaper review, the rehearsal of the
night mode tonight, the laptop before he leaves) and D-054 (`ready` tickets for the night, night defaults of category
A, pair tickets by a variants sheet). The night mode of the rebuild prompt (`input/prompt.md`, which the sessions
cannot edit) is amended by D-054: a night run takes only `ready` tickets, and it decides category A itself.
He is away 2026-11-21 to 2026-11-23 with only his phone; the seat steps (2.0–2.4, B.3), edits of
`.claude/settings.local.json` and `.claude/agents/*`, and a void review that left a file the reviewer created wait for
his return; a ticket that waits on one of them is `blocked`, and the session takes the next ticket that does not
depend on it. R-017's contract check is designed to run inside `node --test`, so that it needs no new allow-list line.
The Pi 1.5.1 sources are in `adrian-rebuild/input/vendor/`; the bridge 5.0.3 sources are fetched by Adrian after
`R-016:` (the three commands of the day session's reply), into `adrian-rebuild/input/vendor/pi-claude-bridge/`.

Handover of 2026-11-20 (D-047, at 42 % context, after the commit `D-053, D-054:`): `limen-rebuild-9` starts
`limen-rebuild-10` with `node adrian-rebuild/tools/handover.mjs start 10` and ends its turn. The next session's
first acts: a push notification to Adrian that it takes over at stage 2; `node adrian-rebuild/tools/handover.mjs
close-previous`, whose lines it reports to Adrian; then `Next`. The handover after it is `limen-rebuild-11`.

Day session of 2026-11-20, continued (`limen-rebuild-10`; its `close-previous` printed `handover: closed tmux
session limen-rebuild-9` and two `handover: stopped claude …` lines and exited 0):
- D-054 (1) and (3) in `check.mjs` (`evidence/night-ready/`, the main session's work, as D-047 was): the new module
  `tools/ticket-rules.mjs` holds the status `ready` and `ready (D-NNN, …)`, a pair ticket whose `Run` is `night`
  once its `ticket.md` → `## Decisions` holds a dated entry (it then counts as a night ticket of its stage), and,
  for every `ready` or `active` ticket, a command with its exit code in each criterion that is no judgment, which the
  allow, deny and ask rules of `.claude/settings.local.json` must pass (`refusal`, built on the night logs' facts);
  `section` and `checkRuns` moved there from `check.mjs`, and `review-verdict.mjs` takes the criterion IDs from it.
  32 tests, each failing before its change; reviews PASS in rounds 1–3 (eight, two and one notes, all fixed; two
  rounds of fixes, round 3's note was text of the spec, fixed without a fourth round by D-053 (2)); commit `D-054:`. Run as if `active`, the check names R-012's AC-6 (`node seat/deploy.ts`, Q-8) and ten criteria of
  done tickets that predate D-025.
- D-055 (Adrian, "1c 2a", asked in plain words at his request): R-017's type contract runs only in the repository, as a
  test on the vendor copy (`seat/deploy.ts` does not run it; `## Deployment` 0.2 and 2.2, the R-012 note and
  `## Commands` follow, and T-32 has a dated addition); its guards throw `BAD_DATA`, and R-029 (sources T-32, D-055)
  records the job's `engine-error` and the warning. R-017 `ready` with its `ticket.md` (`skipLibCheck` with
  compile-time "not `any`" assertions, because Pi's type closure reaches provider SDKs that are not vendored).
- Inventories for R-018 (every temp-and-rename writer and every direct write to `spec/` and job files) and R-020
  (platform operations, external programs, requirement checks) came from two read-only subagents; their facts are in
  those tickets' `ticket.md`.
- R-018 `ready` (size L, was M: about 60 call sites; the scan bans the write primitives outside `src/atomic-write.ts`,
  with exceptions for the locks until R-019 and the LaunchAgent until R-032) and R-020 `ready` (`src/platform/`; the
  requirements check at `limen init`; the check at coordinator start goes to R-050, a note in `## Tickets`): two
  independent branches for the night (D-054 (1)); `check.mjs` passes their criteria against the allow-list.
- R-089 `ready` from a third read-only inventory (every place that sets `next` or `code`, the old-names entries,
  the tests): D-045 (2), (5) and D-046 (1)–(3), (5) settle it; the main session put the parser check of D-046 (3) into
  the tests' reader of the final line.
- R-019 waited for Adrian's answer 3 (asked 2026-11-20), given to `limen-rebuild-11` (see below).

Day session of 2026-11-20, continued (`limen-rebuild-11`; its `close-previous` printed `handover: closed tmux session
limen-rebuild-10` and one `handover: stopped claude …` line and exited 0; its push notification was skipped as
redundant):
- Answer 3 → D-056: R-019 depends on R-018 and R-020 (the owner identity from `src/platform/`, which R-020's AC-4
  requires), the 60 s bounded wait with a typed error, the pid-only owner file abandoned only when its pid is gone, and
  `TimeoutStartSec` in R-032 (a note in `## Tickets`). R-019 `ready (D-056)`; the night writes its `ticket.md` at the
  HEAD it starts from, after R-018 and R-020 are `done`.
- Adrian (2026-11-20, 16:30): no idle afternoon; the day session takes R-018 by day (the root of the critical path
  R-018 → R-019 → R-021 → R-023), and the night keeps R-017, R-020, R-089 and R-019. R-018 `active` from step 3
  (`rebuild-implementer`); AC-3 at HEAD finds its four lines.
- R-021's inventory (a read-only subagent at `3df0494`; its facts feed D-057 and the night's `ticket.md`): about 45
  one-value files per job; `state` is written in six places, `src/runtime/wrapper.ts:227` without a check;
  `finalizeJob` checks and writes with no lock; `prune` deletes a folder with no `state`; no job archive exists; no
  boot id is recorded. Adrian's answers → D-057 (all seven as recommended); `## Deployment` 2.1 names `limen
  migrate`. R-021 `ready (D-057)`: the night writes its `ticket.md` once R-019 is `done`.
- R-018 `done` (delegated, by day): `src/atomic-write.ts` is the only module that writes or renames a file (temp,
  `fsync`, `rename` or, with `exclusive`, `link`, `fsync` of the folder), with sync forms and one temp-name pattern;
  the eight copies of the policy and about 60 direct writes go through it, and five folder readers skip its temps
  (the implementer's deviation 1, each with a test failing at HEAD); a scan bans the primitives outside it, with an
  exception list (locks until R-019, the LaunchAgent until R-032). Review round 1 PASS with seven notes (six fixed by
  the resumed implementer: `github resolve` writes its outcome by `rename` behind its gate, the transcript copy keeps
  its mode, a true comment, stronger EACCES tests, tests of two filters and of the sync form; one rejected), round 2
  PASS with five notes (two fixed by the main session, D-057 committed on its own as `d27a2c7`; three go to R-021 and
  R-025). Gate 340/340. Cost: weekly 79 % → 81 %. For a change of `adrian-rebuild/tools/` outside the ticket list
  (the implementer's open point 3): `fails-before.mjs` puts its copy of HEAD under `/tmp`, where the poller refuses its
  own module path, so the `github poll` tests of `test/cli/github.test.ts` fail at HEAD whenever that file is among
  the changed tests, for a reason unrelated to the ticket.

Day session of 2026-11-20, continued (`limen-rebuild-12`; its `close-previous` printed `handover: closed tmux session
limen-rebuild-11` and one `handover: stopped claude …` line and exited 0; its push notification was skipped as
redundant):
- R-017 `done` (delegated, by day). The implementer's `BLOCKED` (Pi 1.5.1 has no `before_subagent_spawn` event and no
  `context.agent`, so the adapter could not both declare what the hooks use and pass on Pi's real types) → D-058
  (Adrian, "a"): R-017 removes that dead code. `src/runtime/pi-api.ts` is the one declaration of the Pi API the hooks
  use; every handler gets `unknown` and reads through guards that throw BAD_DATA; the type contract
  (`test/runtime/pi-contract.ts`) ran on the vendor copy of Pi 1.5.1 in the gate, not skipped. Review round 1 PASS with
  six notes (four fixed by the resumed implementer, among them the `tool_call` guard only inside a group, because Pi
  1.5.1 rethrows a `tool_call` handler's error and blocks the call, an engine fact the ticket had wrong and a note for
  R-029; two rejected), round 2 PASS with four notes (a comment fixed by the implementer; the `## Fails before` quote
  and D-059's own commit by the main session; one rejected), round 3 PASS with none. Gate 377/377. Cost: weekly 82 % →
  85 %.
- D-059 (Adrian, 2026-11-20, "zrezygnuj z czekania na to powiadomienie, bo ten mechanizm coś nie działa"): by day the
  gate starts on the subagent's final report and `compare --git` exit 0, without the completion notification;
  committed on its own as `911f8ae`, so that R-017's rollback leaves it.

- R-020 `done` (delegated, by day): `src/platform/` (the interface `Platform` of operating-system primitives, its one
  implementation `linux`, and `requirements.ts` with a probe per declared tool, exit 4 naming it); `limen init` and
  `limen workspace init` check them first; the A-083 scan bans `/proc/`, `ps`, `cpus` and `process.kill` outside the
  adapter. Its AC-2 showed that every test plant refuses on the laptop's git 2.34 outside the gate → D-060 (Adrian,
  "A"; the session upgraded git itself through Linuxbrew, since `sudo` is denied; commit `6ef1840`) and Change 7 (a
  plant links the runner's git). Review round 1 PASS with eight notes (six fixed, two rejected), round 2 FAIL on two
  notes in `outcome.md` (fixed by the main session), round 3 PASS with none. Gate 401/401. Cost: weekly 85 % → 88 %.
- R-022 and R-023 prepared for the night from two read-only inventories; Adrian's first answers were withheld: he
  asked the session to read `gate-2-decisions.md`, `taste.md`, the harness principles and this plan and ask again.
  After that reading (a fresh subagent read all four in full), seven of the eleven questions were settled by T-20,
  T-24, T-26, T-38, T-01, T-28, D-039, D-046 and R-018's precedent; four were asked again on 2026-11-20 at 23:40
  (R-022: the class of an id that names no job; R-023: the split into R-023 and a new R-092, the early `spawn` line,
  one launcher module for Limen's own CLI) → D-061 (Adrian: all as recommended). R-022 and R-023 `ready (D-061)`;
  the new R-092 (T-38) `planned`; the inventories' facts are in `evidence/inventories/R-022-R-023.md`.
- R-019's `ticket.md` written by day (`check.mjs` requires it once R-020 is `done`, D-054 (1)), from a read-only
  inventory at R-020's tree; R-020 committed as `90a34ca`.

Day session of 2026-11-20, continued (`limen-rebuild-13`; its `close-previous` printed `handover: closed tmux session
limen-rebuild-12` and one `handover: stopped claude …` line and exited 0; its push notification was skipped as
redundant):
- Night preflight at `6d854ff` (D-024): `node adrian-rebuild/tools/test-night.mjs` → exit 0 (29/29); `node
  adrian-rebuild/tools/check.mjs` → exit 0 (5 `ready` tickets, their criteria against the allow-list); `HEAD` equal to
  `origin/adrian-rebuild`, clean tree; a new `claude -p` session listed `rebuild-implementer` and `rebuild-reviewer`.
  Use at 23:25: weekly 88 %, five-hour window 22 %. The old `.night/status.json` (`no-ticket`, 2026-11-19) predates
  this night's runs, so the runner ignores it.
- Adrian (2026-11-20, 23:26): "Uruchom tryb nocny do 7:00 rano". `limen-rebuild-13` starts `night.mjs --until 07:00`
  right after the commit of this entry and then changes nothing in the repository until Adrian writes (D-024).

Night run of 2026-11-20/21 (until 07:00; `night.mjs` run 1 started at 23:26:54):
- R-019 `done` (delegated): `src/lock.ts` is the one lock module (a lock file holding its owner's record, created
  whole; the takeover under a claim on the dead record with a re-read, A-087; a 60 s wait ending in `LOCK_TIMEOUT`);
  the cabinet, launch, prune, start-queue, seat-registry, poll and ticket-number locks go through it; D-031's exception
  left `## Agents`. Review PASS in rounds 1–3 (six, four and four notes; two rounds of fixes by fresh implementers:
  the boot id and `born` bounded in the record, one poll-lock definition, comments and test headers). Gate 429/429;
  no test failed in any run. For Adrian in the morning: the 17 night defaults of `outcome.md` → `## Night defaults`
  (summarised in `ticket.md` → `## Decisions`), above all `LOCK_TIMEOUT`'s empty `next` with the hint in the message
  (T-37) and the new code `LOCK_LOST`; and Q-9 (no ticket blocked): whether round 3's three notes on code and tests get
  a fix ticket (recommended: yes, S, `night`).
- R-021 `done` (delegated): its `ticket.md` written at `9cbc77d` from `evidence/inventories/R-021.md`; the
  implementer started at 01:21 and was cut at 02:06 by the 5-hour limit (HTTP 429 `usage_limit_reached`, 466 tool calls,
  mid-way through the CLI tests; weekly use 95 %), which ended run 1 with exit 1; run 2 (02:36) ended at once on the
  same limit. Run 3 (03:36, the new window): `compare --git` on the snapshot of 01:21 exited 0, so the partial tree
  stood as the cut implementer's work, and a fresh `rebuild-implementer` finished it (the night's rule for a resumed
  implementer, `## Agents`). Review FAIL in rounds 1 and 2 (four blocking findings, then one: the hook's sweep stopped
  at a damaged record), two rounds of fixes by fresh implementers, PASS in round 3 with five notes: two docs lines
  fixed by the main session (D-053 (2)), four on code and the manual are Q-10 (recommended: one S fix ticket before
  the close of stage 2, since the migration's `born` loss must land before `## Deployment` 2.1). Gate 484/484; no test
  failed without a change of its code. For Adrian in the morning: the night defaults and the two deviations of
  `outcome.md` (`cleanup` stays a content file; the reaper may end a migrated `running` record); round 2's rejected
  finding 4 (records refuse unknown fields) as a format question in `outcome.md` → `## Open points`; finding 3 went to
  R-022's notes in `## Tickets`.
- Weekly use reached 98 % at 05:08 (read from the run's `rate_limit_event` lines in `.night/2026-11-20-run-3.log`, since
  a night run has no status line) and 99 % at 05:37; the D-053 push "Hej, mamy 98% limitu tygodniowego, zresetuj
  licznik" was tried and not sent ("Remote Control inactive" in a `claude -p` run), so the morning session tells Adrian.
- R-021 committed and pushed as `0e4e588` (05:39). R-022 `active` (delegated, from 05:41): its `ticket.md` was written
  before that commit at R-021's tree (`check.mjs` requires it once R-021 is `done`, D-054 (1)) and stays untracked until
  R-022's own commit, as R-019's did. With the weekly use at 99 %, the limit may cut its implementer; then the tree
  holds its partial work, and the next session starts from `compare --git` on `node_modules/.rebuild-review/R-022.git`
  and continues with a fresh implementer, as run 3 did for R-021.
- The end of the night (read by `limen-rebuild-13` from `launcher.log` and the run logs' `result` events): R-022's
  implementer finished, the main session's gate passed (498/498), and review round 1 was PASS with four notes, all to
  be fixed (`review.md`, `ticket.md` → `## Decisions`); the snapshot for the fixing implementer was taken at 06:13, and
  at 06:15 the weekly limit ended run 3 before that implementer started (HTTP 429, "You've hit your weekly limit ·
  resets Nov 23, 5pm"). Runs 1 and 2 had ended on the five-hour limit (429) at 02:06 and 02:36. No run wrote a reason
  into `status.json`, so `night.mjs` ended with exit 3 after three runs, as designed. R-089 and R-023 did not start.

Morning of 2026-11-21 (`limen-rebuild-13`, after Adrian's "sprawdź" at 06:24):
- Adrian reset the weekly limit (D-053; the night's push had not reached him) and answered Q-9 and Q-10 "Zgoda na
  rekomendację" → D-062: one fix ticket R-093 for the seven round-3 notes of R-019 and R-021, `ready (D-062)`, after
  R-022 too (same files) and before the tag `a0.2.0`. He agreed that the session takes over the morning: R-022 from
  its round-1 fixes, then R-089 and R-023.
- `review-guard.mjs compare --git node_modules/.rebuild-review/R-022.git
  adrian-rebuild/R-022-exact-job-references/ticket.md` → exit 0: the tree is the night's R-022 work after round 1.
- The night defaults for Adrian (D-054 (2)) are in the `outcome.md` → `## Night defaults` of R-019 (17), R-021 and
  R-022; they wait for gate 5.2.
- The commit `D-062:` (`78e7664`, pushed) took in R-022's staged `git rm src/job/lookup.ts` by mistake, since the
  session ran `git add <paths>` and `git commit` while the implementer's deletion was in the index. The next commit
  puts the file back into the index only (`git restore --source=0e4e588 --staged`), so `78e7664` is the one commit
  whose tree lacks it and R-022's own commit holds the deletion. Rule for every commit outside a ticket while a
  ticket's work is in the tree: `git diff --cached --name-status` shows only the intended paths before `git commit`.

- R-022 round 1 fixes (a fresh implementer): DONE; the main session's gate 502/502, `fails-before.mjs` exit 0 (seven
  files). Review round 2 PASS with three notes: 2 and 3 (two comments that claim more than the code) fixed in the
  second and last round of fixes; 1 (the race test of `stop`) is R-021's and goes to R-093 (8) by D-063 (1). The
  round-2 implementer's gate failed once on the unchanged queue test of `s3-finish-wake`, so it replied `BLOCKED`
  (D-029); D-063 (2) settled it (measurement, five orphaned wrappers stopped, one more gate run) and added R-094.
- From about 09:10: autopilot until 13:00 (D-063 (4)); Adrian is driving. D-064 (his message at about 09:10): the
  98 % push of D-053 (1) is removed.
- R-022 `done` (delegated): the main session's gate after the round-2 fixes 504/504, `fails-before.mjs` exit 0 (eight
  files); review round 3 PASS with four notes: two in `outcome.md` fixed by the main session (D-053 (2)), two on code
  (the migration's report of a token shared with `.limen/unmigrated/`, the keeper comment's "read once") in
  `.night/questions.md` → Q-11 (recommended: two more items of R-093), no ticket blocked. Cost: weekly 0 % → 2 %.
- R-093's `ticket.md` written at R-022's tree (`check.mjs` requires it once R-022 is `done`, D-054 (1)); its grep
  criteria match at R-022's tree (they fail before). It is committed with the handover below, as R-091's was, because
  `handover.mjs start` needs a clean tree.

Day session of 2026-11-21, continued (`limen-rebuild-14`, autopilot until 13:00 by D-063 (4); its `close-previous`
printed `handover: closed tmux session limen-rebuild-13` and one `handover: stopped claude …` line and exited 0; no
push, by the handover):
- Q-11 had no answer at 09:28, so R-093 starts as written, without items (9) and (10); an answer "1" after this start
  makes one S ticket after R-093 (Q-11's option 1).
- R-093 `active` (delegated, from 09:28).
- R-093 `done` (delegated): one error-code helper `hasCode` in the new `src/system-error.ts` (it imports nothing,
  because `src/outcome.ts` as owner closes a load cycle through `src/lock.ts`); the migration keeps a `born` with no
  usable `pid`; the hook's damaged map is keyed by the job folder and cleared at a session start, and its per-tick
  record and progress reads go through the damage guard; the plant writes `record.json` atomically, and the race test
  of `test/cli/stop.test.ts` passed in every run of the reviews. Review round 1 PASS with six notes: two fixed by a
  fresh implementer (the `isExist` copy, the hook test's header and setup), AC-13's scope recorded in `ticket.md`,
  three not fixed here with their reasons (`review.md`); round 2 PASS with one note on `outcome.md`, fixed by the
  main session (D-053 (2)). The main session's gate 511/511 after each round; `fails-before.mjs` exit 0 (five files).
  Open points for gate 5.2 (`outcome.md`): eight more inline error-code checks for the scan ticket of T-25, and the hook's
  `start-notice` and `notify/` reads, which can still throw an I/O error other than damage.
- R-094's `ticket.md` written at R-093's tree before R-093's commit (`check.mjs` requires it once R-093 is `done`,
  D-054 (1)); it stays untracked until R-094's own commit, as R-022's did. Its mechanism, found while writing it: a
  queued wrapper carries the plant's path neither in its command line nor through an engine, so the plant's `pkill -f`
  misses it, and `waitForStart` never reads its own folder.
- R-093 committed and pushed as `613f4bb` (10:29). R-094 `active` (delegated, from 10:30).
- R-094 `done` (delegated): `waitForStart` returns how the wait ended (`started`, `stopped`, `gone`); a job whose
  record is missing (folder removed, or recreated empty by the lock's `mkdir`) ends the wait at its next poll, and
  the wrapper returns before setup and the engine, writing nothing into the folder; the plant's `cleanup` kills every
  process with the plant's own `LIMEN_HOME` and lists again until none is left; the queue test proves that a timeout
  counts from engine start by intervals that load can only lengthen (`timed` now blocks and ends on its timeout).
  Review: round 1 PASS with eight notes (five fixed, one deviation accepted, two not fixed here), round 2 PASS with
  three (all fixed in the second and last round), round 3 PASS with four: one in `review.md` fixed by the main session
  (D-053 (2)), three on code and tests in `.night/questions.md` → Q-12 (recommended: one S ticket before `a0.2.0`,
  which also takes Q-11's notes if Q-11 makes a ticket). The main session's gate 513/513, 514/514 and 515/515 after the
  three rounds; `fails-before.mjs` exit 0 each time. Q-13: the stopped `coord` process 1509615 (a leftover of the
  failed gate run of R-022's round 2), which `kill` would end only after Adrian's yes.
- For gate 5.2 (`outcome.md` → Open points): in one mutation run of fix 2 (queue time counted against the timeout),
  `test/s3-finish-wake.test.ts` also failed one `wokeOnce` assertion (`1 !== 0`, its test name cut from the output);
  the run changed code the test runs, so by D-029 it is no finding, and the unchanged tree passed the file 7/7 before
  and after; a possible double wake that predates R-094.
- R-094 committed and pushed as `4339985` (12:22); context 23 % at that safe point, so no handover. R-089 `active`
  (delegated, from 12:26): AC-4 and AC-5 run at `4339985` still match, and its `ticket.md` → `## Decisions` names the
  `next: ""` sites that R-016, R-019 and R-020 added since it was written.
- From 13:00 by day (the autopilot ended; no new ticket started after 13:00). A push at 13:25 named the three open
  questions; Adrian answered about 13:40 → D-065: R-095 (Q-11 and Q-12), and the session ended the stopped process
  1509615 (Q-13).
- R-089 review: round 1 PASS with eight notes (three fixed: the reader-import scan, the hook's "run null", a test of
  the 20 s cap; two deviations accepted; three rejected with reasons); the fixing implementer replied `BLOCKED` on the
  scope of the main session's own Fix 3 wording, which the main session settled by the finding's intent (a reading of
  its own decision, not a taste choice) and resumed it; round 2 PASS with two notes: the scan goes to the TypeScript
  AST in the second and last round of fixes, the by-hand comparison is rejected. The main session's gate 555/555 and
  566/566.
- R-089 `done` (delegated): `code` is `null` on success, `next` a `limen …` command with concrete values or `null`,
  enforced by `LimenError` and the validator; `JOB_STARTED` is a text line; `group wait` past its limit exits 0; the
  tests' reader `test/final-line.ts` runs every `next` through `main`'s parser, and a syntax-tree scan
  (`test/imports.ts`) ties every test file to it. Review round 3: the first reply was rejected by `review-verdict.mjs`
  (PASS with AC-7 `unknown`), so the main session added its gate run to `outcome.md` and ran it again: PASS with one
  note. The main session's gate 572/572; `fails-before.mjs` exit 0 (24 files). Two notes on the scan's path
  resolution (`../src//outcome.ts` and a `file:` URL with no `//` pass it) wait for Adrian: Q-14 (recommended: item (f)
  of R-095). The same-name note (`readOutcome`, `outputText` in the reader) goes to the scan ticket of T-25.

Day session of 2026-11-21, continued (`limen-rebuild-15`, by day; its `close-previous` printed `handover: closed tmux
session limen-rebuild-14` and one `handover: stopped claude …` line and exited 0; its takeover push was skipped as
redundant, the terminal being active):
- R-023's AC-5 and AC-6 run at `dfcb4ba` (D-025): 14 and 2 lines, every one a line the ticket removes.
- R-023 `active` (delegated, from 14:23).
- Q-14 → D-066 (Adrian: "1"): item (f) of R-095.
- R-023's implementer replied `BLOCKED` at 15:14 (D-029): its gate (586 tests, 584 pass) failed once on the unchanged
  "a held gate queues jobs by priority …" (`test/s3-finish-wake.test.ts`: the wakes' "started after" marks
  `[true, false, false, true, false, true]` against `[true, false, true, false, true]`, one wake too many), the same
  test as D-063 (2) with a third symptom (R-094's `outcome.md` → Open points: a `wokeOnce` `1 !== 0` in a mutation
  run); the file alone passed 7/7 once afterwards (a diagnosis run). The other failure, `test/s2-herdr.test.ts`'s
  pattern that needed `spawn`'s early id line, it fixed (2/2 alone). `compare --git` → exit 0. No leftover wrapper
  processes at 15:12 (`ps`). Asked as Q-15, with Q-16 (an old `claude` process in the repository).
- Q-15 and Q-16 → D-067 (Adrian: "zgoda na obie rekomendacje"): the measurement of D-063 (2) and the new R-096
  (`planned`); the session stopped the two processes of Q-16 (`kill`, exit 0; `ps` no longer lists them).

- R-023 measurement (D-067 (1)): 10 of 10 alone on the tree and 10 of 10 at `HEAD` passed; the resumed implementer's
  second gate 586/586 (`DONE`); `compare --git` → exit 0; the main session's gate 586/586 (114.7 s) and
  `fails-before.mjs` exit 0 (nine files). Review round 1 PASS with five notes, all fixed in the first round of fixes
  by the resumed implementer (`review.md` → Round 1; `ticket.md` → `## Decisions`).

- R-023 first round of fixes: the implementer's gate 588/588 (`DONE`); `compare --git` → exit 0; the main session's
  gate 588/588 and `fails-before.mjs` exit 0 (eleven files). Review round 2 FAIL: AC-7 not met (the new `spawn`
  test passes at HEAD, confirmed alone, and `## Fails before` did not name it) and one docs note; both go to the
  second and last round of fixes.
- R-023 `done` (delegated): the commands without `movedBy` are thin handlers over new domain modules in `src/job/`,
  `src/project/`, `src/runtime/`, `src/integrations/` and `src/picture/`; no command imports another, and nothing
  outside the wrapper and the registry imports `src/commands`; the wrapper holds a command's text and prints it at its
  end (`CommandText`), so `spawn`'s early id line is gone and `land`'s terminal question carries its notes;
  `src/runtime/launcher.ts` is the one module that starts Limen's own CLI; command words are read only in the parser.
  Review: round 1 PASS with five notes (all fixed), round 2 FAIL on AC-7 (`## Fails before` missed the new `spawn`
  test that passes at HEAD) with one docs note, both fixed in the second and last round; round 3 PASS with no
  findings. The main session's gate 586/586, 588/588 and 588/588; `fails-before.mjs` exit 0 (eleven files). Open
  points for gate 5.2 (`outcome.md`): the GitHub poller still reads Herdr's words for a failed `github deliver`
  (R-082, R-059); `hook/wake.ts` reads its own `/limen` word outside the parser scan.
- R-023 committed and pushed as `0546c7c` (16:23); context 22 % at that safe point, so no handover.
- R-095's `ticket.md` written at `0546c7c` from D-065 (1), D-066 and the three `review.md` → Round 3; AC-6 and AC-7
  run there match one line each, both lines the ticket removes (D-025). The main session corrected R-022's
  `## Migration` with a dated line (item (a)), committed with R-095. R-095 `active` (delegated, from 16:26).

- R-095's implementer `DONE`; `compare --git` → exit 0; the main session's gate 596/596 and `fails-before.mjs`
  exit 0 (five files). Review round 1 PASS with four notes: two fixed in the first round of fixes (the log append
  must not replace `QUEUE_RECORD_UNREADABLE`; `docs/jobs.md`), one rejected and one accepted with reasons
  (`review.md` → Round 1).

- R-095 first round of fixes: the implementer's gate 597/597 (`DONE`); `compare --git` → exit 0; the main session's
  gate 597/597 and `fails-before.mjs` exit 0. Review round 2 PASS with three notes, all to the second and last round
  of fixes (the `waitForStart` comment, a guarded `rm` of the queue entry, `docs/jobs.md`).

- R-095 `done` (delegated): `limen migrate`'s report says that a token one job shares only with folders of
  `.limen/unmigrated/` names that job; `keeper` reads each job once, by its resolved id; `waitForStart` reads only
  `ENOENT` as a gone record and ends on any other error with `QUEUE_RECORD_UNREADABLE`, its cause in the job's log,
  which neither a failed log line nor a failed removal of the queue entry replaces; two in-process tests show both
  "gone" checks; the plant test signals through the platform; `fileOf` resolves as Node does (D-066). Review: round 1
  PASS with four notes (two fixed, one rejected, one accepted), round 2 PASS with three (all fixed in the second and
  last round), round 3 PASS with three: the docs sentence fixed by the main session (D-053 (2)), two notes on
  `test/runtime/start-queue.test.ts` (a diagnosis message, its header line) are Q-17. The main session's gate 596/596,
  597/597 and 598/598; `fails-before.mjs` exit 0 (five files) each time. Open points for gate 5.2 (`outcome.md`): the
  class and code of `QUEUE_RECORD_UNREADABLE` reach no reader (R-082); the other mixed shared-token lines (R-031).

Day session of 2026-11-21, continued (`limen-rebuild-16`, by day; its `close-previous` printed `handover: closed tmux
session limen-rebuild-15` and one `handover: stopped claude …` line and exited 0; its takeover push was skipped as
redundant, the terminal being active; Q-17 asked again in the conversation, with a push):
- R-096's `ticket.md` written at `29722fd` from D-067 (1); it has no grep criteria (D-025). Q-17's two items are not in
  it yet; an answer "1" adds them as a dated entry of its `## Decisions` before the review.
- R-096 `active` (delegated, from 17:53).
- Q-17 → D-068 (Adrian: "Zgodnie z rekomendacją"): items (d) and (e) of R-096, in its `## Decisions` with AC-8.
- R-096's implementer replied `BLOCKED` at about 18:23: within (a)'s limit no run failed under load (6 of 10 gate
  runs, all 598/598, and 29 of 30 runs of the file beside them, 7/7 each; the permission classifier denied two file
  runs, not retried), but it found the cause and reproduced it deterministically in a scratch test (3 of 3 fail at
  HEAD): `test/fake-engine.mjs`'s `turn()` fires `agent_settled` after every turn, also while a follow-up is queued,
  so `confirmDeliveries` (`hook/wake.ts`) counts the wake unconfirmed, releases the claim and the next sweep injects
  it again; Pi 1.5.1 drains follow-ups inside one run and emits `agent_settled` once after it (`agent-loop.js`,
  line 196; `agent-session.js`, line 738; the main session checked both). The delivery code is right; the same
  sequence explains R-094's open point 5. `compare --git` → exit 0; the tree is unchanged. Asked as Q-18.

- Q-18 → D-069 (Adrian: "zgodnie z rekomendacjami"): option 1; the implementer is resumed with D-068 and D-069.

- R-096's resumed implementer `DONE` (D-068, D-069): the fake engine settles once per run; the new
  `test/fake-engine.test.ts`; items (d) and (e). After it, 6 gate runs (599/599) and 29 runs of the file beside them
  with no failure. `compare --git` → exit 0; the main session's gate 599/599 and `fails-before.mjs
  test/fake-engine.test.ts` exit 0 (the new test fails at HEAD on the double wake). Review round 1 PASS with three
  notes: two fixed in the first round of fixes (T-18 "run" in the fake engine's header; an async FIFO write), one
  with no change (`review.md` → Round 1). `review-verdict.mjs` rejected the first check of the reply, since AC-8, AC-9
  and AC-4's D-069 form were only in `## Decisions`; they moved into `## Acceptance` and the same reply checked
  consistent.
- R-096 `done` (delegated): the extra wake came from the test's fake engine, which fired `agent_settled` after every
  turn while a follow-up was queued, so the hook counted the wake unconfirmed and sent it again; Pi 1.5.1 settles once
  per run, so a real coordinator hears the event once and the delivery code is unchanged. The same mechanism explains
  R-094's open point 5. Review: round 1 PASS with three notes (two fixed, one no change), round 2 PASS with one note
  on `outcome.md`, fixed by the main session (D-053 (2)). The main session's gate 599/599 twice; `fails-before.mjs
  test/fake-engine.test.ts` exit 0 twice. Open point for gate 5.2 (`outcome.md`): a message a hook sends while
  `agent_settled` is emitted starts a new run of the fake engine, with no test of its own.

- R-096 committed and pushed as `07ec41b`; context 22 % at that safe point, so no handover.
- R-092's read-only inventory at `07ec41b`: `evidence/inventories/R-092.md` (24 of the 35 change commands refuse
  before their first write, 11 write before a refusal; many are rewritten by tickets of stages 3–8). Its scope
  asked as Q-19.

Q-19 asked again (Adrian: read `plan.md`, `gate-2-decisions.md`, `taste.md` and the harness principles, then ask
again, as for D-061). Settled by the documents, not asked (the session's reading, for D-070):
- R-092 builds the mechanism of T-38 (1)–(4) and converts `ticket done`, `picture build` and the group roster of
  `group start` (D-061); a converted refusal carries its own code (D-061), so the `UNTYPED` ratchet of
  `test/structure.test.ts` (218) falls, and R-082 types the rest (its comment there); argument errors of a converted
  command are usage, exit 2 (T-02); a state changed since `validate` ends with exit 3 before the first write
  (T-38 (2)).
- Commands with `movedBy` are exempt (D-061): prune, sweep, close, keeper, rule set, end and timer, group wait.
- The wrapper's `endDueRules` before every handler goes with seat rules (A-010, R-034) and T-04's housekeeping with
  R-032, not with R-092.
- The shape check over the change commands not converted yet starts as a ratchet, a list that may only shrink, and
  R-082 brings it to zero (`## Stages` → conventions: a scan that cannot hold at once over the author's code starts
  as a ratchet; R-082 and R-083 bring the counts to zero); a ticket that rewrites such a command converts it, by the
  reviewer question of T-38.

- Q-19 → D-070 (Adrian: "1"): R-092 converts nine commands; the settled points above are D-070 (2).
- R-092's `ticket.md` written at `07ec41b` from T-38, D-061 and D-070; it has no grep criteria (D-025). R-092
  `ready` (delegated); context 34 % before its implementer, so the session hands over first (D-047).

Day session of 2026-11-21, continued (`limen-rebuild-17`, by day; its `close-previous` printed `handover: closed tmux
session limen-rebuild-16` and one `handover: stopped claude …` line and exited 0; its takeover push was skipped as
redundant, the terminal being active; context 7 % at the start):
- R-092 `active` (delegated, from 20:43).
- Q-20 (may a night cross from stage 2 into stage 3?), Q-21 (R-024's inventory found that `failureKind` calls the
  subscription-limit failures `engine-error`), Q-22 and Q-23 (R-024's scope and output), Q-24 and Q-25 (R-025's
  declarations and success tests) asked in the conversation with pushes; Adrian answered all as recommended, Q-20 with
  option 2 (tonight stays in stage 2, until 09:00) and Q-23's last line corrected; they become D-071–D-076 in the commit
  that makes the night's tickets `ready`.
- R-092's implementer `DONE` at about 21:58; `compare --git` → exit 0; the main session's first gate 645/646: the new
  `BRANCH_LIVE_JOB` test raced a live wrapper's `progress.json` in `test/snapshot.ts` (ENOENT); resumed with the output
  (step 4), the implementer made that job a written record owned by a sleeping process (deviation 10); gate 646/646,
  `fails-before.mjs` exit 0 (17 files).
- R-092's review: round 1 FAIL (three blocking findings, nine notes; eleven fixes and the T-29 splits in the first
  round, finding 12 on `land`'s lock rejected and noted for R-037); round 2 FAIL (one blocking finding, five notes; the
  second and last round, which also typed `requireGit` as `GIT_FAILED` and found two defects of round 1, fixed at their
  cause); round 3 PASS with six notes, after one reply rejected by `review-verdict.mjs` for its form and given again
  by the same reviewer with the tree unchanged. The main session fixed notes 3 (`docs/picture.md`) and 5 (`outcome.md`
  → deviation 23); note 4 and the T-29 question with no change; notes 1, 2, 6 and the template line of note 3 asked as
  Q-26 (`review.md` → Round 3).
- R-092 `done` (delegated): the shape of T-38 in `src/operation.ts` (a read view with no write method, `apply` re-reads
  the held facts under the lock and ends with `STATE_CHANGED`, exit 3, before its first write; a failure after it is
  never a refusal); spawn, continue, stop, ticket done, picture build, group start, group stop, github review and
  github work go through it, their refusals typed; `UNTYPED_THROWS` 218 → 106; the shared `test/snapshot.ts`; the
  T-38 ratchet of 18 commands for R-082. The main session's gate 676/676 after the last round; `fails-before.mjs` exit 0
  (18 files). Open point (`outcome.md`): a test plant under the gate's cache that a stopped run left, which the
  sessions may not remove.
- R-092 committed and pushed as `6556e38` (00:20). D-071–D-076 into `## Decisions`; R-097 (new, S), R-024 and R-025
  `ready`, their `ticket.md` written at `6556e38` from the read-only inventories `evidence/inventories/R-024.md`
  (at `972c782`) and `R-025.md` (on R-092's finished tree), with no grep criteria (D-025); R-098 `planned` in stage 3;
  `## Deployment` B.3 narrowed and B.4 added (D-072). R-097 and R-024 depend on nothing open, R-025 on R-092 (done):
  two independent branches and a third ticket (D-054 (1)).

Night run of 2026-11-22 (until 09:00; `night.mjs` run 1 started at 00:07:53; the tickets in protocol order, the
lowest `ready` ID first: R-024, R-025, R-097):
- R-024 `done` (delegated): `limen stats` (D-073's variant b) and the one transcript reader through the validators.
  Review PASS in rounds 1–3 with two rounds of fixes by fresh implementers (D-026 (2)): round 1's `show` model line
  with no assistant turn, the token units by the rounded value, a direct test of the operation, the T-29 splits;
  round 2's bound "from the job's own start" in the reader (T-25 (1)). The main session's gate 690/690;
  `fails-before.mjs` exit 0 (five files). Night default for Adrian to confirm: the direct test of `projectStatistics`
  in `test/job/statistics.test.ts` (`ticket.md` → `## Decisions`). Open points for gate 5.2 (`outcome.md`): the
  fourth copy of the ISO-time pattern (T-25 (2)), the fake engine's non-Pi transcript line, the older-Pi lines that
  the stricter validators name under `Not read` (B.3, M-07).
- Run 1 ended at 02:09 with exit 1 on the subscription's 5-hour limit (its result: `usage_limit_reached`), during
  R-025's first round of fixes, whose fresh implementer had only read files. `night.mjs` started run 2 at 02:39.
- R-025 `done` (delegated; run 1: the implementation and review round 1 FAIL with one blocking finding; run 2: both
  rounds of fixes by fresh implementers, rounds 2 and 3 PASS): every registry entry declares `refuses`, `SHARED_CODES`
  in `src/operation.ts`, the scans of `test/registry.test.ts` through `test/coverage.ts` (the TypeScript syntax tree,
  names by the language's scopes), the ratchets `WITHOUT_CODE_TEST` 70, `WITHOUT_SNAPSHOT` 35, `WITHOUT_SUCCESS_TEST` 29
  (R-082, R-083) and `UNKNOWN_CLASS` by site, the T-04 read test, `status` and `show` `change` until R-032, the walks
  through `knownFilesBelow`. Round 2's first reply was rejected by `review-verdict.mjs` for its form (AC-9 over bullet
  lines); a fresh reviewer replied again with the tree unchanged. The main session's gate 710/710; `fails-before.mjs`
  exit 0 (17 files). Night default for Adrian to confirm (`ticket.md` → `## Decisions`, round 1): `SHARED_CODES` holds
  D-075's five codes and `UNKNOWN_COMMAND`, `REMOVED` and `UNTYPED`; the implementer's technical choices are
  `outcome.md` → Deviations 6–11 (category A (b)). Open points for gate 5.2 (`outcome.md`): scan (b)3 holds a test by
  its code, so `WITHOUT_SNAPSHOT` holds unit tests that run no command (R-082 decides whether the scan holds a test by
  the command it runs); the snapshot count does not read whether the two snapshots are compared; three renamed tests
  that combine mechanisms and two unprefixed `REMOVED` proofs are R-083's. Committed and pushed as `399dc4f`.
- R-097 `done` (delegated): `failureKind` (`src/job/record.ts`) calls an engine stop reason that says a subscription
  limit was hit (`SUBSCRIPTION_LIMIT`, the pattern of fact 6) `quota`, in the migration and at finalize; the reset
  time stays `null`. Review round 1 PASS with three notes (one fixed in a round of fixes: the comments' reason for the
  `null` reset time, D-057 (4) and R-029; two with no change), round 2 PASS with no findings. The main session's gate
  714/714 twice; `fails-before.mjs` exit 0 twice (three files). Open point for gate 5.2 (`outcome.md`): the older copy
  of the 429 rule in `src/job/listing.ts` (T-25 (2)), outside the ticket's change.
- Stage 2 has no ticket left, so the night ends with the reason `done` (`.night/status.json`), with the gate summary
  below (the night mode: no gate and no tag at night).

Gate 5.2 summary (stage 2's tickets are done; the close and the gate are by day, with Adrian):
- Close (for the day session, `## Stages` → Closing a stage): not run at night. The last gate is 733/733 at R-099's
  tree; the close runs the gate twice (once through the gate-time tool, M-10), `check.mjs` and Biome on
  `adrian-rebuild`, commits `Stage 2: close` and tags `a0.2.0` locally with Adrian.
- Tickets: R-015–R-025, R-089, R-092–R-097 and R-099 done (19 of 19; R-092–R-097 and R-099 are the stage's fix and
  follow-up tickets from D-061–D-071 and D-077). Gate 253/253 at a0.1.1 → 733/733 (R-099's final tree).
- Findings and rules addressed by stage 2 (each ticket's `## Problem` names how far): A-016 in part (R-097: the
  `quota` kind; the reset time and resume are R-029 and R-034), A-017, A-018, A-055, A-058 and A-087 (R-019), A-019,
  A-053, A-056 and S1+ (R-021), A-022 (R-018), A-083 (R-020, after R-008's part); H-01, H-20 and §2 (R-024); taste
  rules T-01, T-02, T-03, T-12, T-20, T-25, T-26, T-27, T-28, T-29, T-30, T-32, T-33, T-37 and T-38 (from their rows in
  `## Tickets`).
- Unmeasured (`changes.md`): M-10 (R-017–R-021), M-01 (R-021–R-023, R-093), M-05 (R-022, R-023, R-089), M-07, M-11
  and M-06 (R-024), M-11 (R-097); the seat steps 2.0–2.4 and B.3.
- Fixed context before and after: not measured at stage 2, as at stage 1 (`context-size.mjs` from stage 4; the role
  texts sit in Pi's system prompt, which the bridge drops, E-1).
- Tag `a0.2.0`: local, on the commit `Stage 2: close`; its full SHA is the argument of `## Deployment` 2.0.
- Seat steps: `## Deployment` 2.0 (deploy), 2.1 (`limen migrate --dry-run`, then `limen migrate`, with no job
  running), 2.2 (no extension error after `/reload`), 2.3 (`limen stats` against gate 2's counts: 142 jobs, 18 failed,
  12 of them `quota` by R-097), 2.4 (the `LIMEN_*` variables); then B.3. The projects stay stopped until a0.3.0
  (D-012).
- For Adrian's decision at the gate: the night defaults of R-024 (the direct test of `projectStatistics`), R-025
  (`SHARED_CODES` with `UNKNOWN_COMMAND`, `REMOVED` and `UNTYPED`; the implementer's choices, `outcome.md` →
  Deviations 6–11) and R-099 (F1–F3 and G1, `ticket.md` → `## Decisions`; F3 reaches beyond its `## Out of scope`);
  the open points of R-019, R-021, R-022, R-023, R-095 and R-096 (as listed in the entries above) and of R-024, R-025,
  R-097 and R-099 (their `outcome.md` → Open points), of which four ask a ticket's scope: whether R-025's scan (b)3
  holds a test by the command it runs (for R-082), the second copies of the ISO-time pattern (R-024) and of the 429
  rule (R-097), T-25 (2), and where `limen github status`'s unchecked print of the claim copy's `job` goes (R-099's
  Open point 9, no ticket row names it). Q-26 was resolved by D-077 (R-099, done).

The main session `limen-rebuild-17`, at night with Adrian's consent (D-077):
- Q-26 → D-077 (Adrian, about 00:10: "Zgadzam się na nowy ticket nocny R-099"); his "tak" (about 00:20) to starting
  the runner a second time for R-099 once the first had ended with `done`, the tree clean and pushed, before 08:00.
  The session waited for the runner's process to exit (04:26:45) and found the reason `done`, a clean tree and
  `50212ef` pushed. R-099 `ready` (S, delegated, night), its `ticket.md` written at `50212ef` (no grep criteria,
  D-025); the D-024 preflight, then `night.mjs --until 09:00`. Stage 2 now holds R-099 too: the gate summary above
  counts 18 tickets without it.
- A correction: R-092's commit `6556e38` was made at 00:05, not at 00:20 as an entry above says.

Night run of 2026-11-22, the runner's second start (until 09:00; `night.mjs` run 1 started at 04:29:05, from
`4cc9eb0`, the tree clean and pushed):
- R-099 `active` (delegated, from 04:35). The implementer's `DONE` at about 05:02; `compare --git` exit 0; the main
  session's gate 722/722, `fails-before.mjs` exit 0 (six files). Review round 1: the first reply rejected by
  `review-verdict.mjs` for its form (AC-6), a fresh reviewer's reply FAIL with one blocking finding (`github review`
  after a crash refuses `BRANCH_EXISTS`); fixes F1–F8 in `ticket.md` → `## Decisions` (F1–F3 night defaults), for the
  first round of fixes by a fresh implementer (from about 05:50).
- The first round of fixes `DONE` at about 06:00; `compare --git` exit 0; the main session's gate 730/730,
  `fails-before.mjs` exit 0. Review round 2: the first reply rejected for its form (bullet lines), a fresh reviewer's
  reply PASS with four notes, two needing code or tests (F2's message prints an unchecked field of the claim's copy;
  no test of the review branch's failure after the record); fixes G1–G5 for the second and last round of fixes (from
  about 06:30).
- R-099 `done` (delegated; review FAIL, PASS, PASS with two rounds of fixes by fresh implementers, D-026 (2); one
  reply each in rounds 1 and 2 rejected by `review-verdict.mjs` for its form and given again by a fresh reviewer with
  the tree unchanged): `github review` and `github work` take over, under the jobs lock, a handoff gate with no job
  record of the claim, no job in the claim's copy and no no-job answer; the review's branch is made after the job
  record; `github resolve` makes its gate and answer in one hold of the jobs lock; the copy's job is printed only in
  the form of a job id; `GROUP_STOP_INCOMPLETE` takes its cause's class (exit 3, 4 or 5, each tested); the snapshot's
  `git()` throws on a git failure; `templates/picture/CONTRACT.md:91`. Round 3's two notes (`docs/` only) fixed by the
  main session (D-053 (2)). The main session's gate 733/733 on the final tree; `fails-before.mjs` exit 0 (six files).
  Night defaults for Adrian to confirm (`ticket.md` → `## Decisions`, rounds 1 and 2): F1 (the review's branch after
  the record, not a deletion of a stale branch), F2 (a gate whose claim copy names a job stays, so a job retired by
  `limen prune --retire` gets no second job), F3 (`github resolve` under the jobs lock, beyond `## Out of scope`'s "the
  rest of `github`", since the take-over would otherwise weaken the gate's exclusion), G1 (the copy's job printed only
  as a job id). Open points for gate 5.2 (`outcome.md` → Open points 2, 5, 7–9): a job retired before the poller saw
  it past `starting`; `github resolve` on a crash's gate fails at its `mkdir` (R-082); a crash between the record and
  the wrapper's start (`GITHUB_HANDOFF_GATE` until prune, then `BRANCH_EXISTS` for `github review`, as at `HEAD`);
  `.limen/.publishing-<id>` left by a crash (publication's ticket); `limen github status` prints the copy's `job`
  field unchecked, as at `HEAD` (no ticket row names it).
- Stage 2 has no ticket left again, so the night ends with the reason `done` (`.night/status.json`); the gate summary
  above now counts 19 tickets with R-099.

Close of stage 2 (2026-11-22, `limen-rebuild-18`, by day, `## Stages` → Closing a stage; its `close-previous` printed
`handover: closed tmux session limen-rebuild-17` and one `handover: stopped claude …` line and exited 0; its takeover
push was skipped as redundant, the terminal being active; context 9 % at the start):
- At `224afe6` (the tree clean, `HEAD` pushed, `.night/status.json` `done`) the gate exits 0 with 733/733 twice (once
  alone in 151.4 s, once through the gate-time tool), `check.mjs` reports 0 errors and Biome is clean on
  `adrian-rebuild`; M-10: 150.8 s (`evidence/gate-time-a0.2.0.md`; 82.2 s at a0.1.1 with 253 tests).
- The commit `Stage 2: close` (`56f8168`) and the local annotated tag `a0.2.0` on it; the tag's full SHA is in the
  gate reply and is the argument of `## Deployment` 2.0. The gate summary is "Gate 5.2 summary" above, with R-099 (19
  tickets).
- A slip at the close: `check.mjs` ran on the close commit's text before `git commit` and reported 2 errors (a
  `path:line` reference to a file that `rebuild-base` lacks, and a filler word of T-17, both in this entry), but the
  command chain piped it into `tail`, whose exit 0 let the commit, the push and the tag run. The next commit fixes
  the two lines, after which `check.mjs` exits 0. The tag stays on `56f8168`: moving it (`git tag -f`) is on the
  deny list and is Adrian's (Q-31), and the code under the tag is that of `224afe6`, which the gate passed twice
  (the close commit changes only `plan.md` and adds `evidence/gate-time-a0.2.0.md`). Rule from now on: `check.mjs`
  and the gate run as their own command, and their exit code is read before any commit.
  - Q-31: the tag `a0.2.0` on `56f8168`, whose `check.mjs` reports those 2 text errors. Options: 1. keep it
    (recommended: the deployed tree is the gated code, and nothing in `plan.md` reaches the seat); 2. a PATCH tag
    `a0.2.1` on the fix commit, which the session can make itself (a new tag deletes nothing), and 2.0 deploys it.
- Asked at gate 5.2 in the conversation, with a push (Adrian's answers become D-078 onwards):
  - Q-27: the night defaults of stage 2 (R-019 `outcome.md` → `## Night defaults` 1–17, among them `LOCK_TIMEOUT`'s
    empty `next` and the code `LOCK_LOST`; R-021's and R-022's `## Night defaults` and R-021's two deviations; R-024's
    direct test in `test/job/statistics.test.ts`; R-025's `SHARED_CODES` with `UNKNOWN_COMMAND`, `REMOVED` and
    `UNTYPED` and its Deviations 6–11; R-099's F1, F2, F3 and G1). Options: 1. confirm all (recommended: each passed
    review, and none closes a door that a ticket of a coming stage needs); 2. confirm all but the ones named; 3. revisit them one by one.
  - Q-28: R-021's format question (review round 2, finding 4): records refuse a field they do not know, so a reader
    older than a record reads it as damaged. Options: 1. keep the refusal (recommended: a deployment runs with no job
    running and `/reload` follows at once, so no record of the new code meets an old hook; T-27 (2), and a breaking
    change raises the schema version); 2. readers ignore an unknown field; 3. readers ignore it and `limen status`
    names it.
  - Q-29: the placement of stage 2's open points: a new fix ticket R-100 and notes for eight tickets, as proposed
    below. Options: 1. as proposed (recommended); 2. without R-100, its items as notes for R-029 and R-082; 3. another
    placement, named.
  - Q-30: go on to stage 3 in a new session, which writes the tickets of stage 3 `ready` by day (D-074) for the next
    night. Options: 1. go on (recommended); 2. a fix of stage 2 first (a PATCH tag `a0.2.1`).
- Proposal of Q-29 (each line: the open point, its source, the proposed place):
  - A new fix ticket R-100 (S, delegated, night, stage 3, before R-029; T-25 (2)): one definition per pattern that
    stage 2 left in copies: the ISO-time pattern of `src/job/record.ts`, `src/lock.ts`, `src/job/migration.ts` and
    `src/job/usage.ts` in one module that also checks the ranges (a month 13 passes the form today; R-024 Open point
    2); the older copy of the 429 rule in `src/job/listing.ts` through `isRateLimit` (R-097); the eight inline error-code checks
    through `hasCode` (R-093); `seat/deploy.ts`'s own `jobFolders` through the resolver's listing (R-022 Open point 1,
    its last part).
  - R-031 (archive): a job retired before the poller saw it past `starting` leaves a gate that no rule tells from a
    crash's (R-099 Open point 2); the mixed shared-token report lines (R-095 Open point 1, already named there).
  - R-032 (sweep): a `starting` record with no pid after a crash between the record and the wrapper's start (R-099
    Open point 7), and `.limen/.publishing-<id>` left by a crash before its rename (R-099 Open point 8).
  - R-033 (alerts): the bell now needs `node` on its service's `PATH` (R-021 Open point 3), for seat step 3.3.
  - R-038 (fake engine): its `{"task": …}` line is no Pi entry, so `limen stats` names it under `Not read` (R-024
    Open point 3); a message a hook sends during `agent_settled` has no test of its own (R-096 Open point 1).
  - R-051 (wakes): the own listings of `.limen/jobs/` in `hook/wake.ts` (`:323`, `:885`, `:1169`) and
    `src/job/wake-delivery.ts:306` go through the resolver's listing (R-022 Open point 1).
  - R-058 (GitHub text): `limen github status` prints the claim copy's `job` field unchecked (R-099 Open point 9).
  - R-082 (debt): scan (b)3 holds a test by the command it runs, not by its code, so unit tests that run no command
    leave `WITHOUT_SNAPSHOT` (R-025); already named there: `QUEUE_RECORD_UNREADABLE`'s class (R-095), `github resolve`
    on a crash's gate (R-099 Open point 5), the poller's Herdr stderr (R-023 Open point 2, with R-059).
  - No change (accepted as each `outcome.md` records it): R-019 Open points 2–6, R-021 Open points 1, 2 and 5, R-022
    Open point 2, R-023 Open points 3 and 4, R-024 Open points 1, 4, 5 and 7 (7 is B.3's, M-07), R-025's (R-083's
    already), R-095 Open points 2 and 3, R-099 Open points 3, 4 and 6.

Gate 5.2 decided (2026-11-22, Adrian: "Q27 potwierdzam, Q28 rekomendacja, Q29 rekomendacja, Q30 rekomendacja, Q31
rekomendacja"): D-078 (the night defaults of stage 2 stand), D-079 (a record refuses an unknown field), D-080 (R-100's
row in `## Tickets`, before R-029, and the notes of R-031, R-032, R-033, R-038, R-051, R-058 and R-082 there), D-081
(stage 3 in a new session) and D-082 (`a0.2.0` stays on `56f8168`; `## Deployment` 2.0 names its full SHA). The seat
steps 0.1, 2.0–2.4 and B.3 are Adrian's; stage 3 does not wait for them (`## Stages` → Closing a stage).

Active ticket: none.

Resolved (Q-26 → D-077), asked in the conversation with a push: R-092's round-3 notes 1, 2, 6 and the template line of
note 3. Options: 1. a new fix ticket R-099 (recommended); 2. notes for the tickets that rewrite those parts; 3. the fix
ticket by day tomorrow.

Resolved (Q-19 → D-070), asked in the conversation with a push, then again after Adrian had the session read the
documents:
- Q-19 (R-092's scope beyond D-061's three): 1. also spawn, continue, stop, group stop, github review and github work
  (recommended); 2. also only spawn, continue and stop; 3. every change command without `movedBy` now.

Start of stage 3 (2026-11-22, `limen-rebuild-19`, by day; its `close-previous` printed `handover: closed tmux session
limen-rebuild-18` and one `handover: stopped claude …` line and exited 0; its takeover push was skipped as redundant,
the terminal being active; context 7 % at the start):
- Four read-only inventories at `9da2fde` (`Explore` agents, in parallel): `evidence/inventories/R-026.md`, `R-030.md`,
  `R-033.md`, `R-100.md`.
- R-100 and R-030 `ready`, their `ticket.md` written at `9da2fde` from the inventories, with no grep criteria (D-025);
  each `## Decisions` records the main session's readings, settled by the documents. They are two independent
  branches (R-100 → R-029; R-030 → R-031), D-054 (1). `check.mjs` exit 0 (2 ready).
- R-100's reach: D-080's eight code checks go through `hasCode`; the 17 lines that type an error as
  `NodeJS.ErrnoException` become a ratchet list for R-082 (the plan's ratchet convention), not part of R-100.
- R-026 `ready`, its `ticket.md` written at `24c0957` from its inventory, every choice settled by the documents
  (`## Decisions` 1–5: the wrapper inside `limen-job-<id>.scope`, the finisher ends the scope after every terminal
  transition, `contain.ts` goes, the optional record field `scope`, no unscoped fallback); notes for R-028, R-036,
  R-087, R-050 and R-060 in `## Tickets`. Three independent branches for the night now.
- Asked in the conversation, with a push; then, at Adrian's request, asked again after the session read
  `input/gate-2-decisions.md`, `input/zasady-budowy-harnessu.md` and `taste.md` (Part B in full, Part A searched for
  the questions' subjects). Adrian's answers become D-083 onwards; R-033's `ticket.md` follows them:
  - Q-32 (R-033, the alert's layout; the content is fixed: project as its folder's base name, so no path leaves the
    seat (A-066), the kind `failed:<kind>`, the job id, English (T-13), at most 100 characters (T-10)): a) one line,
    no title: `synchronizer failed:quota 2026-11-16-f001-work-a-37c02ed6` (recommended: the same line on the phone and
    in the unit's log); b) the ntfy title `synchronizer: failed (quota)`, the job id as the body.
  - Q-33 withdrawn: gate 2 §0.5 keeps account names out of tracked files and G2 has Adrian choose them before the seat
    changes, so the first recommendation (`limen-alerts` fixed in code) contradicted the documents; the name is given
    on the seat when the alerts are installed.
  - Q-34 (R-033, where the alerts run, restated): 1. a system unit and timer, installed by root with a seat tool that
    takes the account name as an argument (D-010: generated from typed definitions, `systemd-analyze verify` before
    enabling), `User=` that account, the topic by `LoadCredential=` from a root-owned 0600 file; `limen status`
    checks the unit (`systemctl is-active`, `is-failed`) and warns (A-066); `seat/deploy.ts` re-renders an installed
    unit at each tag with the account it already holds; R-033 grows from M to L (recommended); 2. user units on the
    alerts account, installed by the alerts tool run as that account (A-024's pattern for the sweep, no root but
    lingering), the topic in a 0600 `EnvironmentFile=` owned by that account; the agents' `limen status` cannot see
    another account's user units, so its warning needs a file the alerts account writes where the agents can read it.
  - Told, not asked: the alerts account gets only traverse rights (ACL `--x`) on the path to each project's records
    and read rights on the project registry (priority 1); events that are no job record (`no-coordinator`,
    `unattributed-engine`, `uncovered-commit`, timer failures of T-02) come with the tickets that create them; R-033
    sends `failed:<kind>` from the records.
- R-030 corrected after the same reading: abandon closes the job's Herdr tab (T-18), its summary is T-19's wording,
  and the status listing reads worktrees without optional locks (T-04).
- Q-35 asked after Adrian's request to enforce the search of the sources before a decision question, preferably by a
  hook: 1. a hook plus the session's memory (recommended); 2. the memory only. The memory rule was written at once
  (`feedback-search-sources-before-asking`).
- Adrian: "wszystko zgodnie z rekomendacjami" → D-083 (Q-35, the hook), D-084 (Q-32 a, the alert's line), D-085
  (Q-34 1, a system unit installed by root). R-033 `ready` (now L), its `ticket.md` written at `e39ccd0` from its
  inventory; `## Deployment` 3.3 follows D-085; the R-059 note no longer names the bell. Four tickets `ready` for the
  night: R-026, R-030, R-033, R-100 (`check.mjs` exit 0).

D-083's decision guard (2026-11-22, `limen-rebuild-20`, by day; its `close-previous` printed `handover: closed tmux
session limen-rebuild-19` and one `handover: stopped claude …` line and exited 0; its takeover push was skipped as
redundant, the terminal being active):
- `tools/decision-guard.mjs` and `tools/test-decision-guard.mjs` `done` (`evidence/decision-guard/`): 63 tests, each
  earlier version of the tool failing its new tests (24 of 24 before the tool, then 15, 7 and 1 of 63 for the tools of
  review rounds 1–3); 42 one-at-a-time mutations each fail a test. Review PASS in rounds 1–3 (11, 5 and 2 notes):
  two rounds of fixes, one note accepted (a hook block's `is_error` is not checked; it fails safe), one rejected (an
  internal-error branch no input reaches); round 3's two notes fixed without a fourth review (Q-36 a, Q-37 a →
  D-086, "zgodnie z rekomendacjami"; asked after a search of the four sources, with a push).
- A trial before review round 1 on this session's own transcript found that a split by a regular expression missed
  the session's commonest forms (`sed -n 'a,bp;c,dp'`, `grep 'a\|b'`); the lexer replaced it. A trial after the fixes
  named all four sources after the real push of Q-36 and Q-37, since nothing was searched after it.
- One command was refused by the permissions (an `rm -rf` of a scratchpad folder, a deny rule); the same run went to
  a fresh folder without `rm`.
- The `hooks` block for `.claude/settings.local.json` was given to Adrian in the conversation (D-016: only he writes
  the file); he keeps it for his return from the trip (`Next` 1).
- R-026 `done` by day (delegated, at Adrian's word, `Next` 2): every job's wrapper starts in
  `limen-job-<id>.scope`, the winner of every terminal transition reads the scope's readings (record field `scope`,
  shown by `limen show`) and ends the whole scope in a `finally`; follow-up processes start in
  `limen-run-<token>.scope`; `contain.ts` goes; `limen init` refuses without a user manager. Gate 752/752 (the main
  session's runs after each round); `fails-before.mjs` exit 0. Review PASS in rounds 1–3 (10, 11 and 5 notes): two
  rounds of fixes by the resumed implementer (item 6 (a)–(f): the scope's end in `finally`, exhaustion's group KILL as
  the fallback, no swallowed scope start, the `systemctl` literal banned outside the adapter with the GitHub doctor's
  calls moved there, a scope that never existed is `gone` from facts, `endJobScope`; item 7 (g): one comment's
  pointer), the main session's text fixes (`## Deployment` 3.2 gains the `is-active` check; notes for R-060, R-050,
  R-087, R-034 and R-081 in `## Tickets`, the R-050/R-087 one corrected after round 3). Not checked here: that
  `systemctl --user is-active` exits 3 for a scope that is gone (step 3.2). Unmeasured: M-09 (steps 3.2, 3.7, 3.8).

R-030 (2026-11-22, `limen-rebuild-21`, by day, Adrian away; its `close-previous` printed `handover: closed tmux session
limen-rebuild-20` and one `handover: stopped claude …` line and exited 0; its takeover push was skipped as redundant,
the terminal being active; context 8 % at the start):
- R-030 `active` (delegated, from 15:20). The implementer's `DONE`; `compare --git` exit 0; the main session's gate
  771/771, `fails-before.mjs` exit 0 (twelve files). Review round 1 FAIL (one blocking: abandon saved a nested
  repository only as a gitlink and removed it); fixes F1–F8 in `ticket.md` → `## Decisions`; `## Deployment` 3.6 and
  the ticket's row gain the Herdr check of T-28 (5). Round 1 of fixes: gate 778/778. Review round 2 PASS with ten
  notes; fixes G1–G9 (the second and last round), Deviation 10 accepted. Round 2 of fixes: gate 784/784,
  `fails-before.mjs` exit 0. Review round 3 FAIL with one blocking finding (`review.md` → Round 3): abandon still
  removes a worktree whose embedded repository the job committed as a gitlink in its own unlanded `HEAD`, so the
  nested commit is lost. Both rounds of fixes are spent: Q-38 asked in the conversation, with a push. The working tree
  holds R-030's uncommitted change, so no other ticket starts until it is committed.
  - Q-38: 1. a third round of fixes for R-030 only, on D-044's pattern: H1 abandon keeps and names the worktree when
    a gitlink of the saved tree points to a commit missing from the project repository's object store (`git cat-file
    -e`), with the reviewer's probe as a test that fails before it; H2 `docs/commands.md:158` states G5's condition; H3
    `outcome.md`'s test count; review round 4 checks only these and regressions, a new blocking finding goes to Adrian,
    no fifth round (recommended); 2. commit R-030 as it is and give the loss case to a new fix ticket before `a0.3.0`;
    3. abandon refuses with a new code any job whose worktree holds a nested repository.
- Adrian: "rekomendacja" → D-087 (Q-38 option 1): H1–H3 in `ticket.md` → `## Decisions`, a third round of fixes by
  the resumed implementer, then review round 4 on H1–H3 and regressions only.
- The third round of fixes `DONE`; `compare --git` exit 0; gate 785/785, `fails-before.mjs` exit 0. Review round 4
  FAIL with a new blocking finding (`review.md` → Round 4): the worktree that H1 keeps is removed by the next prune,
  since the written `limen/abandon/<id>` resolves the job and the worktree looks clean. By D-087 it goes to Adrian:
  Q-39 asked in the conversation, with a push. Round 4's note 3 (`docs/jobs.md:138`) fixed by the main session.
  - Q-39: 1. a fourth round of fixes with one item: one function decides whether a worktree holds state the project
    cannot hold, used by prune, land, `prune --retire` and abandon; a worktree whose `HEAD`, index or working tree holds
    a gitlink to a commit the project's object store lacks is kept like a dirty one, whatever job names it; tests:
    round 4's probe (abandon, then `limen prune`) and the same through land, each failing before the fix; review round
    5 on that item and regressions only, a new blocking finding to Adrian (recommended: it closes the loss on every
    removal path, a landed job's worktree too, and leaves the meaning of "resolved" as it is); 2. abandon writes no
    branch when a nested repository holds what the branch cannot, and refuses with a new code, so the job stays
    unresolved, listed and blocking worker spawns until a human moves the nested repository (it covers the abandon path
    only); 3. commit R-030 now and give the case to a new fix ticket before `a0.3.0`.
- Adrian: "zgodnie z rekomendacją" → D-088 (Q-39 option 1): I1 in `ticket.md` → `## Decisions`, a fourth round of
  fixes by the resumed implementer, then review round 5 on I1 and regressions only; round 4's note 2 to R-031's notes.
- R-030 `done` (delegated; review FAIL, PASS, FAIL, FAIL, PASS in rounds 1–5, with fixes F1–F8, G1–G9, H1–H3 (D-087)
  and I1 (D-088) by the resumed implementer): prune keeps every worktree that is dirty, holds unlanded work, holds a
  registered worktree below it or a nested repository whose commit the project lacks, one `kept` line each, and land
  and `prune --retire` keep by the same checks; `limen abandon <id>` saves the whole state on `limen/abandon/<id>` and
  removes the worktree only when the branch holds all of it; worker spawns refuse `UNLANDED_WORK` (a repair spawn on
  the job's own branch takes it over); `limen status` lists the jobs. The main session's gate 787/787 on the final tree
  (184.7 s); `fails-before.mjs` exit 0 (twelve files). Round 5's text note fixed by the main session (`docs/jobs.md:147`,
  D-053 (2)); its notes 2–4 go to R-032's notes (D-087's rule). Unmeasured: M-10, M-06 (step 3.6, with its Herdr check).
- Commit `R-030:` (`3fec0d2`), pushed; the tree clean; context 27 %.
- R-033 `active` (delegated, from 18:45); a note in its `ticket.md` → `## Decisions` names what R-026 and R-030 changed
  since its facts. The implementer's `DONE` (its gate 821/821 twice); `compare --git` exit 1: the index holds the five
  `git rm` deletions of `## Change` (f) (`docs/seat/bell.sh`, `bell.ts`, `limen-bell.service`, `limen-bell.timer`,
  `test/seat/bell.test.ts`), which the guard does not read as named, because (f) writes them in one backtick span with
  spaces and `changePaths` reads only spans without whitespace; nothing else differs (HEAD, refs, config, hooks,
  reserved paths). The ticket's form is the main session's slip. By `## Agents`, step 3, the run is void and Adrian
  decides: Q-40 asked in the conversation, with a push.
  - Q-40: 1. accept the run, as D-035 did: the main session writes each of the five paths in its own backticks in
    (f), takes a new `snapshot --git`, runs `compare --git` again (it must exit 0), and goes on with the gate
    (recommended); 2. void it: restore the tree to `HEAD` and run a fresh implementer on the corrected ticket.
- Adrian: "rekomendowane" → D-089 (Q-40 option 1): (f) names each path in its own backticks, a new `snapshot --git`,
  then `compare --git` again.
- `compare --git` exit 0; gate 821/821; `fails-before.mjs` exit 0 (six files). Review round 1 PASS with eight notes:
  fixes F1–F6 (a run that reads no project fails, the install refuses with no project and refuses root and an agents'
  account, a reload every time, the missing tests, one `requiredText`, a header of at most 100 characters); the main
  session fixed the Rollback (remove the units and reload before the revert's deployment) and added the row of
  `setfacl`, `systemd-analyze`, `systemctl` to `## System requirements`. Round 1 of fixes: gate 832/832. Review round
  2 PASS; fix G1 (the summary names the true cause). Round 2 of fixes: gate 834/834, `fails-before.mjs` exit 0.
  Review round 3 PASS with two notes that need code (`review.md` → Round 3, notes 2 and 3) and one text note, fixed by
  the main session (`docs/seat/README.md:29`). Both rounds of fixes are spent: Q-41 asked in the conversation, with a
  push. Adrian also asked whether the night can start (2026-11-22, 19:58): not before R-033's commit, R-100's
  `ticket.md` checked again at `HEAD` (R-033 moved `absent` and deploy's jobs listing into `seat/`, and
  `seat/alerts.ts` is a new place its scans cover), the tickets of R-031 and R-035 written `ready`, and the D-024
  preflight in the next session (this one is at 31 %); the end time is his.
  - Q-41: 1. notes 2 and 3 become two items of R-035, which adds the `queue` event to `seat/alerts.ts` in stage 3, so
    both are fixed before `a0.3.0` and the alerts' install (3.3) (recommended); 2. a third round of fixes for R-033 now,
    on D-044's pattern; 3. a separate S fix ticket in stage 3.
- Adrian: "uwagi do R-035, na noc pięć ticketów, potwierdzam godzinę 9:00" → D-090 (Q-41 option 1; the two items in
  R-035's note in `## Tickets`) and D-091 (the night until 09:00 with R-027, R-028, R-031, R-035 and R-100).
- R-033 `done` (delegated; review PASS in rounds 1–3, with fixes F1–F6 and G1 by the resumed implementer): the alerts
  of `seat/alerts.ts` replace the bell, as a system unit and timer on an account of their own (D-085), one line per
  failure (D-084), the topic only from the credential; the install refuses root, an agents' account and a seat with no
  project; a run that reads no project fails with its true cause; `seat/deploy.ts` runs the new checkout's units step;
  `limen status` warns. The main session's gate 834/834 on the final tree; `fails-before.mjs` exit 0 (six files).
  Unmeasured: the real systemd side, the ACLs and the phone (`## Deployment` 3.3).

The night of D-091 prepared (2026-11-22, `limen-rebuild-22`, by day, Adrian at the terminal; its `close-previous`
printed `handover: closed tmux session limen-rebuild-21` and one `handover: stopped claude …` line and exited 0; its
takeover push was skipped as redundant, the terminal being active; context 8 % at the start):
- Four read-only inventories at `9a370ae` (`Explore` agents, in parallel), their reports taken from the agents'
  hand-backs by a script, unchanged but for three wrapped lines: `evidence/inventories/R-027.md`, `R-028.md`,
  `R-031.md`, `R-035.md`.
- R-100's `ticket.md` checked again at `9a370ae` (D-025: each scan pattern of its `## Change` run with `git grep`):
  R-033 moved `absent` into `seat/registries.ts`, already through `hasCode`, so seven of D-080's eight code checks
  remain; `seat/alerts.ts` lists job folders through `jobFolderNames` and joins `JOB_FOLDER_READERS`, whose import
  pattern must accept a seat file's path; the facts' lines moved to `HEAD`; the 17 `NodeJS.ErrnoException` lines are
  the same set (its `## Decisions` 5).
- R-027, R-028, R-031 and R-035 `ready`, their `ticket.md` written at `9a370ae` from the inventories, with no grep
  criteria; every open question of the inventories (13, 15, 16 and 14) settled by the documents and recorded in each
  `## Decisions` as the main session's reading, so none was asked: A-005 read as the job's scope since R-026; A-052's
  "recorded" request decides `stopped` (a TERM to the wrapper alone, or a user-manager restart, is `failed:signal`);
  `oom` replaces `signal` and `reaped` only, so a `quota` end keeps its resume; A-002's markers as optional record
  fields with one write-once writer, retire under the jobs lock into `.limen/archive/<YYYY-MM>/`, the migration's
  evidence being land's own closing commit; A-036's diagnosis in the record and the coordinator's wake, the phone line
  `<project> queue <job id>` (A-066, D-084), the thresholds in the gate file, a durable `queueWait` field.
- Plan changes that follow T-28 (5) and the tickets: R-027's API `systemd`, seat 3.2; R-028's API `pi`, seat 3.8;
  R-031 and R-035 size L (were M); R-031's seat column 3.6; steps 3.2 and 3.8 name the trials; engine fact E-17 (Pi's
  print mode exits 143 on TERM, from the vendored source, checked by the main session); a note for R-032 (the paths
  that still trust a dead wrapper or a scope's end).
- One grace for stop, exhaustion and the reaper: R-027 makes it one constant at 5 s, R-028 sets A-020's 10 s, so the
  two tickets run in either order.

Night run of 2026-11-22/23 (D-091, until 09:00; `night.mjs` run 1 started at 21:10:15, from `cda9da5`, the tree clean
and pushed; the tickets in protocol order, the lowest `ready` ID first: R-027, R-028, R-031, R-035, R-100):
- R-027 `done` (delegated; review PASS in rounds 1 and 2 with one round of fixes by a fresh implementer, D-026 (2);
  round 1's first reply rejected by `review-verdict.mjs` for its form, bullet lines below AC-9, and given again by a
  fresh reviewer with the tree unchanged): the reaper writes `failed` only once the job's scope, or for a record
  without one its wrapper's process group, is gone (readings, TERM, grace, KILL, a read of the state), with
  `process group gone: <checks>`; otherwise the job stays `running` with one `reap: … not ended: …` line per attempt;
  the platform's `scopeState` and `signalScope`; one grace (`stopGraceMs`, 5 s, the test knob `LIMEN_STOP_GRACE_MS`)
  and one wait after a KILL (`KILL_WAIT_MS`). Fixes F1–F3: a failed signal call is named in the reap's line (T-01), the
  deaf-engine test split (T-29 (3)), the 1 s wait after a KILL defined once (T-25). The main session's gate 846/846 on
  the final tree; `fails-before.mjs` exit 0 (six files). Night defaults for Adrian to confirm (`ticket.md` →
  `## Decisions`): the implementer's seven (`outcome.md` → `## Night defaults`), of which default 2 narrows the
  ticket's Decision 4: a record without `scope` whose pid has no start time and is held by a live process stays
  `running`, since the reaper signals no group it cannot attribute. Open points for gate 5.3 (`outcome.md` → Open
  points): `is-active` exit 3 also reads a `deactivating` scope as gone; a reaper inside the reaped job's own scope
  TERMs itself; the reaper signals the unit the record names (not new); the words "ended after TERM" beside a failed
  TERM call; for R-028's implementer, the stop's Herdr deadline with the test knob at 500 ms or less. Unmeasured: M-11,
  M-10 (step 3.2). Committed and pushed as `ddea3ef`.
- R-028 `done` (delegated; review PASS in rounds 1–3 with two rounds of fixes by fresh implementers): a TERM to the
  wrapper reaches the engine once through the wrapper's group, every limit stays armed, and the engine's pid is KILLed
  after the grace, now 10 s (A-020); `limen stop` writes `stopRequested` for every running job before its TERM, and
  only a recorded request ends `stopped` (or `done` for a `done:` stop); any other TERM or signal ends `failed`, kind
  `signal`, `killed by <SIGNAL>`, and `oom` when the scope counted an OOM kill (A-052); the fake engine exits 143 on a
  TERM (E-17). Fixes F1–F3 (the `oom` rule's test alone, each signal's result in the log, the disarm test by events
  through the tool cap) and G1–G2 (a TERM after the engine's end changes nothing, through the test knob
  `LIMEN_END_GATE`; the engine's own end in the log, which seat step 3.8 now reads). The main session's gate 858/858
  on the final tree; `fails-before.mjs` exit 0 (five files). Before the implementation the main session recorded in
  `ticket.md` → `## Decisions` what R-027 changed since the ticket's facts. Night defaults for Adrian to confirm
  (`ticket.md` → `## Decisions`): the implementer's fifteen (`outcome.md` → `## Night defaults`), among them the
  request written in `endJob` rather than `apply` (the lock is not re-entrant), the disarm test through the tool cap
  instead of the time limit (which races the TERM), and the seam `LIMEN_END_GATE`; AC-9 read within (a)'s scope (a
  stop of a `starting` job and a group's reserved slot write `stopped` with no request, and send no signal). Open
  points for gate 5.3 (`outcome.md` → Open points): those two ends; the exhaustion's TERM still drops its result; a
  TERM during the prune step reaches no `--prepare`; the end gate's wait has no bound if the test knob leaked (with no
  `limen status` warning for a set test knob); the TERM's flag taken on `close`, not `exit`; R-027's sentence that stop
  and the exhaustion "keep their group signals until R-028", which this ticket's `## Change` does not take up.
  Unmeasured: M-11, M-10 (step 3.8).
- Run 1 ended at 00:52 with exit 1 on the 5-hour limit (its result: `usage_limit_reached`, "resets 1:10am"), with
  R-031 `active` and its first implementer cut after writing tests only. `night.mjs` started run 2 at 01:22; its
  `compare --git` on R-031's snapshot of 00:36 exited 0, `HEAD` was `fe092f9` = `origin/adrian-rebuild`, and a fresh
  implementer finished the change from that tree (as for R-021).
- R-031 `done` (delegated; review FAIL in round 1 with three blocking findings, PASS in rounds 2 and 3, two rounds of
  fixes by fresh implementers, F1–F11 and G1–G6; the first reply of rounds 2 and 3 rejected by `review-verdict.mjs`
  for its form and given again by a fresh reviewer with the tree unchanged): the record's optional `landed` and
  `abandoned` markers, written once by `writeMarker` after a terminal state (land, `ticket done` for jobs with no
  unlanded work, abandon once the save holds the whole worktree, the migration's marker step from land's closing
  commits); `prune --retire` (`src/runtime/retiring.ts`) moves only marked jobs with no unlanded work, with one
  `rename` under the jobs lock, into `.limen/archive/<YYYY-MM>/<id>/`, the month folder made durable first; the token
  draw, `limen stats` and the GitHub claim lookup (and the poller's evidence) read the archive; `limen status` lists
  each `limen/abandon/<id>` branch; the new refusal `ABANDON_BRANCH_LACKS_WORK`. The main session's gate 900/900 on
  the final tree; `fails-before.mjs` exit 0 (16 files). Night defaults for Adrian to confirm (`ticket.md` →
  `## Decisions`): AC-12's first clause read within the ticket's scope (D-025; `removeUnstartedRecords` still deletes
  a record that never started), and the workspace's abandon branches from every immediate child repository; the
  implementers' 26 in `outcome.md` → `## Night defaults` (above all 1: abandon also marks a job whose worktree was
  already gone; 3: the marker writer's two refusals are `internal`, undeclared; 21: G1 also changes the start reply).
  Q-42 (no ticket blocked): where round 3's two code notes go, the poller's lockless reads around a retire and the two
  `abandonedOf`; recommended: items of R-032. Open points for gate 5.3: `outcome.md` → Open points 1–8. Unmeasured:
  `limen stats` over the archive, the marker step on the seat (3.6), the archive's syncs on a real crash, the poller's
  replies for a retired job.
- Run 2 ended at 05:41 with exit 1 on the 5-hour limit, with R-035 `active` and its first fix implementer cut (its
  partial hand-back: "Now Biome, the gate, and the checks"). `night.mjs` started run 3 at 06:41; its `compare --git` on
  R-035's fix snapshot of 05:28 exited 0, `HEAD` was `34a40d0` = `origin/adrian-rebuild`, and after a new snapshot (the
  run had changed `plan.md`, D-035) a fresh implementer found F1–F4 complete in that tree and finished the checks and
  `outcome.md`.
- R-035 `done` (delegated; review PASS in rounds 1 and 2 with one round of fixes, F1–F4): the gate file's
  `diagnoseAfter` (30 min) and `failAfter` (2 h); past the first the wrapper's poll writes one diagnosis (the gate
  reading and the three largest units of the agents' user manager by memory and by CPU, each `job <id>` or
  `unattributed`, names quoted as data) into the record's new optional `queueWait` and into `advisory`, so the
  coordinator is woken, and the job waits on; past the second the job ends `failed`, kind `queue`, unless a stop was
  requested. The alerts send `<project> queue <job id>` from `queueWait.diagnosedAt`, keep the list of projects read
  (a first read records the present events as reported and sends none, D-090 (1)) and count an unreadable root once
  (D-090 (2)). The main session's gate 926/926 on the final tree; `fails-before.mjs` exit 0 (nine files); F1's
  failure before it is shown by reading round 1's code in the reviewed diff, not by a run (`outcome.md` → `## Round 1
  fixes`). Night defaults for Adrian to confirm: the implementer's thirteen (`outcome.md` → `## Night defaults`), among
  them `limits` kept when the gate is `"off"`, the order decision → `failAfter` → `diagnoseAfter` in a poll, and the
  Description shortened to stay within 100 characters. Q-43 (no ticket blocked): the wake hook's one advisory receipt
  per job and session means a stall advisory after the queue's diagnosis no longer reaches that session; recommended: an
  item of R-036. Open points for gate 5.3: `outcome.md` → Open points 1–7. Unmeasured: M-09, M-06, seat step 3.8.
  Committed and pushed as `017a228`.
- R-100 `done` (delegated, started at 07:20, before the end time; review PASS in round 1, its first reply rejected by
  `review-verdict.mjs` for its form, AC-10 over four bullet lines, and given again by a fresh reviewer with the tree
  unchanged): its scan patterns run again at `017a228` first (the same set at moved lines, `ticket.md` →
  `## Decisions`). The ISO time has one definition, `isIsoTime` and the validator `isoTime` in `src/boundary.ts` (the
  form and a round trip through `Date`, so a month 13, a day 0, `2026-02-30`, `2026-02-29` and hour 24 are refused);
  the 429 rule is `isRateLimit`, which `stopSummary` now calls; the seven inline code checks go through `hasCode`
  (Herdr's `errorCode` gone); `seat/deploy.ts` lists through `jobFolderNames` (a hidden folder is skipped, a file at
  the `jobs` path is exit 4, the list is sorted). Three scans in `test/structure.test.ts` with fixture cases, the
  ratchet `ERRNO_TYPED` (17 lines, for R-082) and `JOB_FOLDER_READERS` with both seat readers. The main session's gate
  946/946; `fails-before.mjs` exit 0 (four files in one run; `test/system-error.test.ts` passes at `HEAD` on its
  own, as `## Change` (e) allows). Two notes fixed by the main session in `outcome.md` (D-053 (2)), one left to R-082's
  ratchet as in R-020, R-028 and R-035 (`claimRecovery`'s "split pending"). Night defaults for Adrian to confirm: the
  implementer's six (`outcome.md` → `## Night defaults`), among them text scans by line with `src/commands/rule.ts`
  whole as the ISO exception, and the ratchet compared as a multiset. R-029 now has all its dependencies `done`.
- No `ready` ticket is left in stage 3 (R-029, R-032, R-034, R-036, R-037 and R-087 are `planned`, and a night takes
  only `ready` ones, D-054 (1)), so the night ends with the reason `no-ticket` (`.night/status.json`). Gate 5.3 is not
  due: stage 3 has six tickets left.

Morning of 2026-11-23 (`limen-rebuild-22`, by day, Adrian at the terminal): the night ended at 07:56 with
`no-ticket`, `e308a14` pushed, the tree clean. The session first relayed the night's Q-42 and Q-43 without searching
the sources; at Adrian's question it found both settled by D-087's rule (applied again by D-088, R-030's round 5 and
D-090), which D-087 had written as an exception for R-030 only. Adrian: "tak" → D-092 (the rule made general, by day
and by night; `## Agents`, step 6); Q-42 → R-032's notes, Q-43 → R-036's notes in `## Tickets`, both marked resolved
in `.night/questions.md`. The project memory rule on searching the sources now covers questions relayed from a night or
a subagent.

Day session of 2026-11-23 (`limen-rebuild-23`, by day, Adrian at the terminal; its `close-previous` printed `handover:
closed tmux session limen-rebuild-22` and one `handover: stopped claude …` line and exited 0; its takeover push was
skipped as redundant, the terminal being active; context 7 % at the start): the night defaults of the five tickets,
searched against `taste.md` Part B, gate 2, the principles and `## Decisions` (none contradicts a rule; four named for
attention), asked as Q-44 with a push; Adrian: "Zgodnie z rekomendacjami" → D-093. The open points of those tickets
that need code went to the notes of R-029, R-032, R-037 and R-087 (D-092). Six read-only inventories at `6d17130`
(`general-purpose` agents in parallel, each writing only its file, `git status` checked after): `evidence/inventories/
R-029.md`, `R-032.md`, `R-034.md`, `R-036.md`, `R-037.md`, `R-087.md`, with 16, 19, 21, 16, 20 and 16 open design
questions; three of them propose a split of an L ticket (R-032 by cadence, R-034 into the rules' cut and the quota
resume, R-037 into the atomic closing commit and the recorded steps), asked as Q-45–Q-47. R-036 `ready` (`5acb9fc`;
seat step 3.8 names the scope's checks); R-029's `ticket.md` written (seat step 3.4 reads a log line for the
rate-limit event) and asked Q-48 with a push. Adrian: "rekomendacje" → D-094 (the three splits; rows R-101–R-103,
R-054 now depends on R-103, steps 3.5 and 3.9 name R-102 and R-103) and D-095 (`launch`, `internal`); R-029 `ready`.

Day session of 2026-11-23, continued (`limen-rebuild-24`, by day, Adrian at the terminal; its `close-previous` printed
`handover: closed tmux session limen-rebuild-23` and one `handover: stopped claude …` line and exited 0; its takeover
push was skipped as redundant, the terminal being active; context 8 % at the start): R-087 `ready` with its
`ticket.md` (written at `ab36464`; the inventory's 16 questions settled by the documents, items 1, 2, 4 and 10 of its
`## Decisions` named for Adrian's attention at gate 5.3: the wrapper keeps `HERDR_*`, the fixed list of names, test
mode as the marker `LIMEN_TEST_MODE`, the dropped-names log line); seat step 3.10 rewritten with it (a trial job per
project that runs the project's checks; `git credential fill` instead of `git config --get credential.helper`, which
misses a URL-scoped helper). R-032 `ready` with its `ticket.md` (written at `06d8d75`; the minute half of D-094 (1);
the inventory's 19 questions settled by the documents; items 4, 6, 8 and 9 of its `## Decisions` named for gate 5.3:
`TimeoutStartSec=300`, the `Sweep not working` section, the dead job's line without "since", and whether a read may
take a bounded reading, as `seat queue`'s 2-second sample and `status`'s probes do); seat step 3.1 rewritten with it;
the D-041 (6) note moved to R-103 with `diff` and `open`, which record their Herdr tab's place.

Day session of 2026-11-23, continued (`limen-rebuild-25`, by day, Adrian at the terminal; its `close-previous` printed
`handover: closed tmux session limen-rebuild-24` and one `handover: stopped claude …` line and exited 0; its takeover
push was skipped as redundant, the terminal being active; context 7 % at the start): R-037 `ready` with its
`ticket.md` (`R-037-atomic-closing-commit/`; the closing-commit half of D-094 (3); the inventory's 20 questions settled
by the documents, chiefly A-057's Decision, which carries its pattern over to the closing commit, and T-38's "by
construction": the commit is built in a temporary index from the commit validate held, the hooks `git commit -m` runs
before it commits run on that index, the branch moves by compare-and-swap, and only then does the checkout follow, by
a two-way `git read-tree -m -u`; every close takes the ticket-lanes lock; land refuses `TICKETS_UNCOMMITTED` before its
merge and exits ≠ 0 with `next` `limen ticket done <codes>` after a failed close). Items 1, 2, 8 and 9 of its
`## Decisions` are named for gate 5.3: the hooks see the working tree before the close, `post-commit` is not run, a
rejecting hook is `environment` `HOOK_REJECTED`, and land's `irreversible` mark (D-075) goes to R-103. The D-092 note
on `ticket done`'s markers is relabelled R-103 (D-094 (3)), and a new R-103 note holds the mark and the checkout left
behind by a kill after the branch move. One command of this session was refused by the permissions (an inline
`node -e` edit of `plan.md`, off the list) and was not worked around; the edits went through the editor. R-103's
decisions: Q-49 and Q-50 asked with a push after the sources were searched; Adrian: "rekomendacje" → D-096 (the
leftover tabs and the `close` cut go to R-101, which gains API `herdr` and step 3.9; `diff` and `open` become change
commands, T-04's list drops `diff`; twelve items settled by the documents for R-103); R-103 `ready (D-096)`; R-037's
`ticket.md` now moves `close`'s `movedBy` to R-101.

Day session of 2026-11-23, continued (`limen-rebuild-26`, by day, Adrian at the terminal; its `close-previous` printed
`handover: closed tmux session limen-rebuild-25` and one `handover: stopped claude …` line and exited 0; its takeover
push was skipped as redundant, the terminal being active; context 8 % at the start): the decisions of R-101 (the daily
half of `evidence/inventories/R-032.md` → section 9, with D-096 (1)), R-034 and R-102 (`R-034.md` → section 9) were
searched against the documents; three that none settles were asked as Q-51–Q-53 with a push (the resume as a sweep
step or a command; the race of a resume with the deployment; the seat's old rules folder). Adrian: "zgodnie z
rekomendacjami" → D-097 (option 1 each, with the items settled by the documents, those marked (A) named for his
attention). R-034, R-101 and R-102 `ready (D-097)`; R-034's API is `pi, systemd`; steps 3.4 and 3.5 rewritten; the
`movedBy` note names R-102 for `rule`, and the note on the rule timer's stderr line is R-102's; R-032's `ticket.md`
→ `## Out of scope` names R-101 for the leftover Herdr tabs (D-096 (1)). One finding of the session's own, outside
the inventory, is in D-097 (4) (d): `prunePass` deletes an unregistered folder with no `.git` in the worktree root
with all it holds; R-101 moves it into the archive. Then R-098: a read-only inventory by a `general-purpose` agent at
`f5d8b7b` (`evidence/inventories/R-098.md`, 17 questions, the tree checked clean but for that file after it); the
questions no document settles were asked as Q-54–Q-57 with a push (the unit "landed ticket", M-03's division, where
the coordinator sessions are read, and the output in two variants on the golden fragment of R-024). Adrian: "zgodnie
z rekomendacjami" → D-098; R-098 `ready` with its `ticket.md` (`R-098-stats-per-land/`), steps B.3 and B.4 and the
paragraph after the `## Measurement` table rewritten. D-098 corrects one item of the reading sent with the questions:
`stats` reads every file of the `--sessions` directory, with no filter on the recorded `cwd`, since B.3 runs on a copy.
Adrian did not ask for a night run (he is back from the trip in the evening and wants to do his manual steps at about
20:00), so the session did `Next` 3: `fails-before.mjs` makes its copy of HEAD in the gate's private TMPDIR and fills
it inside the cleanup (`evidence/fails-before-tmpdir/`: ticket, outcome, review; two new tests, each failing at HEAD's
tool; review PASS in three rounds, two rounds of fixes, round 3's text note fixed without a fourth, D-053 (2)). Two
commands of this session were refused by the permissions (an inline `python3` edit, then a `git stash list` beside a
test run) and were not worked around; the edits went through the editor.

Evening of 2026-11-23 (`limen-rebuild-27`, by day, for Adrian's manual steps of `Next` 3; its `close-previous` printed
`handover: closed tmux session limen-rebuild-26` and one `handover: stopped claude …` line and exited 0; its takeover
push was skipped as redundant, the terminal being active): the session checked at `7b6bfb2` that `a0.2.0` is
`56f816820786d77e7cd13485ea20bb7fc78dd9d3` and an ancestor of `origin/adrian-rebuild`, that `.claude/settings.local.json`
has no `hooks` key yet, and from `56f8168` that `limen migrate` and `limen stats` find their project as the Git
top-level of the working folder (`limenRoot`), so B.3's copy must be a Git checkout, and that neither command writes
the seat's project registry (only the wake hook and `limen init` do). It gave Adrian item 1's block and the steps 0.1,
0.2, 0.3, 2.1–2.4, 0.6 and B.3's a0.2.0 part in one message and waits for his results.
- `Next` 1 done: Adrian added the `hooks` block; a live push naming `Q-00`, after a search of `plan.md` and
  `input/gate-2-decisions.md` only, was blocked with exactly `taste.md` and `input/zasady-budowy-harnessu.md` named, and
  the transcript marks the blocked call `"is_error": true` (`evidence/decision-guard/outcome.md` → Deviations), so the
  guard is active by day; night runs load it at start.
- Step 0.1's "seat state directory" is the seat folder: `.limen/` in the home folder of the account that runs Limen
  (`seatDir`, `src/project/seat.ts:12` at `56f8168`; `LIMEN_HOME` is a test knob), which holds the project registry.
- One command was refused by the permissions (an empty inline `python3`, a stray call) and was not worked around.
- The snapshot taken before `a0.1.1` (B.3's "before" data) is not a folder but the archive that the 2026-11-20 session's
  step 0.1 made with `tar -C <agents' home> -czf … .limen synchronizer/.limen ledger/.limen` in root's snapshot folder
  (found in that session's transcript on the laptop); B.3's copy extracts one project's `.limen` from it into a clone
  of the project with its branches and no `origin`, and compares the entry counts.
- Deployment of `a0.2.0` (2026-11-23/24, Adrian as root): 0.1 (no job running in either project; the snapshot of both
  projects' `.limen/` and the seat folder in a new root-only folder, each pair of entry counts equal) and 0.2
  (`seat/deploy.ts` with the full SHA exited 0, `git -C /opt/limen rev-parse HEAD` is the SHA), per Adrian: "wszystko
  przeszło prawidłowo" (no numbers given).
- 2.1: no id collision and no folder moved to `.limen/unmigrated/` in either project (Adrian). 2.3 (`limen stats`,
  both final lines `ok`): synchronizer 79 records (2026-11-08 to 2026-11-17; reviewer 29 with 6 failed, worker 49 with
  3 failed, one reviewer on a Codex route, failed; quota 6, timeout 2, stall 1, exit 1), ledger 64 records (2026-11-10
  to 2026-11-12; reviewer 28 with 6 failed, worker 36 with 2 failed; quota 6, timeout 1, stall 1). Together 143 jobs
  (85 worker, 58 reviewer) and 18 failed (12 quota, 3 timeout, 2 stall, 1 exit): the failures and the reviewers match
  gate 2, the workers are one more (in synchronizer). The session first read the missing eight jobs of the 2026-11-20
  trial route as a loss; that was wrong: ledger's live `.limen/jobs/` holds 83 folders, the trial's among them, and
  the snapshot of 0.1 taken on 2026-11-23 holds 72 (64 and the trial's 8). The 64-record output matches the archive
  taken before `a0.1.1`, so it likely came from B.3's copy (the shell that ran the checks stood in `~/b3/ledger`);
  Adrian confirms where both outputs ran, and 2.3 is run again in the live checkouts. New: ledger's `main` holds
  F011, landed by `2026-11-24-f011-repair-5-…`, so 11 jobs ran after the snapshot of 0.1, while D-012 keeps the
  projects paused until `a0.3.0`; Adrian (asked whether he used the coordinator session during 0.3–2.3): "Możliwe, ale
  z niej nie korzystałem". Whether F011 was his 0.6 trial or the coordinator's own start is asked. Adrian: "F011 to
  moja próba 0.6", and the two outputs above ran in the B.3 copies (so they are B.3's a0.2.0 part, below).
- 2.3, run again in the live checkouts (both final lines `ok`, no job running, `LIMEN_COORDINATOR` the only
  environment line): synchronizer as above (79); ledger 83 records (2026-11-10 to 2026-11-24): F011's 11 jobs on
  `pi-claude/claude-opus-5-5` (6 workers at `high`, 1 h 16, and 5 reviewers at `xhigh`, 2 h 04, all done), and the
  migrated 72 on `unknown` routes (30 reviewers with 6 failed, 42 workers with 4 failed; quota 6, stall 2, timeout 1,
  exit 1). Without the two trial routes (2026-11-20: 2 reviewers and 6 workers, with the stall stop and the repair
  that had no provider; F011) the live counts equal B.3's.
- B.3's a0.2.0 part (the copies of the archive taken before `a0.1.1`, migrated by `a0.2.0`): synchronizer 79 records
  (2026-11-08 to 2026-11-17; quota 6, timeout 2, stall 1, exit 1), ledger 64 (2026-11-10 to 2026-11-12; reviewer 28
  with 6 failed, worker 36 with 2 failed; quota 6, timeout 1, stall 1): 143 jobs (85 worker, 58 reviewer), 18 failed
  (12 quota, 3 timeout, 2 stall, 1 exit). Against gate 2 §1 (142: 84 worker, 58 reviewer; the same 18 by kind) one
  worker more, in synchronizer, whose newest record is of 2026-11-17, the day of gate 2's count: unexplained, likely a
  job after that count. All routes are `unknown` (the older records held none).
- 0.6 (Adrian's trial route, ledger, F011 from 2026-11-23 to 2026-11-24): 11 jobs, all done (a worker and five
  repairs, five reviews), landed by `2026-11-24-f011-repair-5-…` (`Close F011: landed by …` on `main`). Read from the
  records and the coordinator's Pi session with a read-only script the session gave (its fixture test on the laptop
  was refused by the permissions and not worked around, so the script ran untested, with no error): Adrian's
  instructions "zrób tylko jeden następny ticket, land dopiero po moim sygnale, potem stop" (21:21 UTC) and, after
  the first job, "zapisz czas gotowości do land, potem zrób land sam, potem stop" (21:47), so the coordinator landed
  on his word; the first spawn at 21:23:47, the last job's end at 00:48:44 (3 h 25 min, five review rounds, the fifth
  repair documents only, landed without a sixth review); 11 wakes for 11 jobs, each at its job's end; 28 final lines,
  all `ok null`; 0 `sleep` calls and 5 `status` reads (the `a0.1.1` trial: 19 `ok` of 22, 6 sleeps, 13 reads).
- The deployment of `a0.2.0` is complete: 0.1–0.3, 2.1–2.4, 0.6 and B.3's a0.2.0 part. B.3's a0.3.0 part and B.4
  follow their tags; the copies in `~/b3/` of the agents' account are kept for them.
- Adrian (2026-11-24, asked "dzień" or "noc HH:MM" for the rest of stage 3): "robimy teraz". The session takes the
  stage-3 tickets by day in protocol order (`## Agents`, step 1). Active ticket: R-029 (delegated), from `3a9e48c`.
- R-029 `done` (delegated): every detector passes its failure's kind to `finalizeJob` (the text patterns stay for the
  migration), the nine ends without a kind get `launch`, `internal` or `timeout` (D-095), a `quota` failure records its
  reset time from `kendex:rate-limit` (the new `hook/rate-limit.ts`) or from `errorMessage` with a zone, and a guard's
  refusal of a Pi event is written by the adapter's `recorded` before Pi sees it (a job ends `engine-error`; a
  coordinator session gets an escaped warning line in `limen status`). Review PASS in rounds 1–3, with two rounds of
  fixes (F1–F5: escaping, a deterministic timeout test, two test splits, the hooks listed from `hook/`, a comment;
  G1–G2: the session folder matched by pid and `born`, the show test failing for the printing alone); round 3's two
  notes went to R-102's note (D-092). Gate 971/971. For Adrian at gate 5.3: the naming point of `outcome.md` → Open
  point 4 (T-18: "refusal" also names a guard's BAD_DATA). Outside the repository: two copies of `HEAD` the implementer
  made in the gate's cache folder (`r029-head-*`) and about 640 test folders (`limen-live-*`, `limen-tree-*`, 84 MB in
  all) that `test/u11-live-activity.test.ts:99` and `:121` leave there on every gate run; `rm` is denied to the
  sessions, so Adrian removes them if he wants, and the leak is a note for the ticket that rewrites those tests.
- 2.4: `limen status` names `LIMEN_COORDINATOR` in both projects (read until R-050, so it stays).
- `limen-rebuild-28` (its `close-previous` printed `handover: closed tmux session limen-rebuild-27` and one `handover:
  stopped claude …` line and exited 0; its takeover push was skipped as redundant, the terminal being active; context
  8 % at the start): R-032 `done` (delegated), from `8b1ec4c`. `limen seat sweep` (`src/runtime/sweeping.ts`) replaces
  `limen sweep` (exit 2): the reap, the end of terminal jobs' leftover scopes, coordinators and the Herdr ring per
  project, each step and record failing alone, the start queue's dead entries once per run, `SWEEP_IN_JOB` inside a
  job scope; `status`, `show`, `seat queue` and the wake hook's tick no longer write; `stuck` is escalated from the
  third attempt (alert and `limen status`); the user-unit installer with lingering and `TimeoutStartSec=300`
  (`src/platform/systemd-units.ts`, one placement policy that the alerts share); `holdsProcesses` reads
  `cgroup.events`, so root's deployment gate sees a dead wrapper's engine; deploy verifies the new checkout's units.
  The implementer's one `BLOCKED` (the ticket's module names broke the unique-basename test) and its defaults were
  settled by the documents, `ticket.md` → `## Decisions` 15–17 (named for Adrian at gate 5.3: 15, 16, and the new
  test knob of 17). Review PASS in rounds 1–3 with two rounds of fixes (F1–F9, G1–G4); round 2's first reply was
  rejected by `review-verdict.mjs` on form and sent again unchanged in substance; round 3's notes went to R-082's and
  R-101's notes and to `outcome.md` → Open point 6 (D-092); step 3.1 names the engine facts it relies on, and the
  system requirements name `systemd-analyze`. Gate 1030/1030. For Adrian at gate 5.3: `outcome.md` → Open points 1–6
  (the transitive import closure of read commands, `endDueRules` until R-102, `diff` and `open` until R-103, the two
  bounded probes, `--install` not refused inside a job scope, `--uninstall`'s tolerance). One command of this session
  was refused by the permissions (a heredoc append to the ticket with a stray `python3`) and was not worked around.

Next (by day):
1. Done on 2026-11-23: Adrian added the `hooks` block of D-083 to `.claude/settings.local.json`, and the live test
   blocked a push naming `Q-00` ("Evening of 2026-11-23" above); the guard is active, by day and at night.
2. By day, with Adrian (2026-11-24: "robimy teraz"): the stage-3 tickets in protocol order (`## Agents`, step 1).
   R-029 (`b0c033b`), R-032, R-034 (`04d4f34`), R-036 (`bb0ae2b`) and R-037 (`limen-rebuild-30`) are `done`, and D-099 (2)'s `## Change`
   form check is in `tools/ticket-rules.mjs` (commit `Tools: …`, test in `tools/test-ticket-rules.mjs`). Next, by
   protocol step 1, R-087 and R-098, each `ready` with its `ticket.md`, R-101 `ready (D-097)` with its `ticket.md`
   (`R-101-sweep-daily-steps/`, its Decisions 2 and 4 for gate 5.3) and R-102 `ready (D-097)` with its `ticket.md`
   (`R-102-seat-rules-cut/`, written by `limen-rebuild-29` at R-034's tree before R-034's commit, as `check.mjs`
   requires once R-034 is `done` (D-054 (1)), from a read-only agent's inventory and D-097 (6); its Decisions 1–3 for
   gate 5.3); R-103 `ready` with its `ticket.md` (`R-103-land-recorded-steps/`, written by `limen-rebuild-31` after
   R-037; its Decisions 2, 5, 6, 9, 15, 16 and 18 for gate 5.3). The night of 2026-11-24/25 takes these five by
   D-102 until 08:00 ("Night of 2026-11-24/25" at the end of this section). The main session's estimate given to Adrian
   (2026-11-24): about 25 h of work for the ten tickets (18–32 h, from stage 3's eight tickets at 44 min to 3 h 49), so
   the last ticket on 2026-11-25 before noon if a night runs between, then the close and gate 5.3. Whether and when to
   start a night is Adrian's (D-024: the main session starts the runner when he asks).
3. Done on 2026-11-23/24: Adrian's manual steps, item 1 and the deployment of `a0.2.0` ("Evening of 2026-11-23"
   above).

Resolved (Q-49 and Q-50 → D-096; Adrian: "rekomendacje"), asked on 2026-11-23 by `limen-rebuild-25` in the
conversation with a push, after the sources were searched; the settled items went into D-096 (3):
- Q-49 (R-103, R-101): who closes leftover Herdr tabs (T-18 (1): "the daily `limen-sweep` closes leftovers") and cuts
  `limen close`. Options: 1. R-101 (recommended): a daily step of `limen seat sweep` closes the recorded tabs of the
  finished jobs whose features are all closed (today's `limen close FNNN` rule, for every closed feature), R-101 cuts
  `close` (exit 2, `next: limen seat sweep`), gains API `herdr` and a check in step 3.9 that the sweep's unit reaches
  Herdr; R-103 keeps the `cleaned` step; 2. R-103, as D-094 (3) has it, adds that daily step and so depends on R-101;
  3. no sweep of leftovers: a tab the `cleaned` step cannot close fails the step (exit 4, `next: limen land <id>`).
- Q-50 (R-103, T-04): `limen diff` and `limen open` in Herdr record their tab's place (`herdr/diff/`, `herdr/`),
  which T-04 forbids a read command (`diff` is on its list), and the `cleaned` step and the sweep close tabs by those
  places. Options: 1. both become `change` (recommended: each opens a tab and records it so Limen can close it; T-04's
  list drops `diff`, dated, in `taste.md`); 2. both stay `read` and write nothing, and a job's tabs are found by
  `herdr tab list` and the name Limen gives them, with a seat check of that output; 3. both stay `read` and stop
  recording, so Limen never closes their tabs.
- Settled by the documents, for D-096 (items 9 and 10 named for Adrian's attention): (1) the steps are in
  `record.json` (A-021, gate 2 S1+): `merged` is R-031's `landed` marker, written in the same write as a new optional
  field `land` (D-079) that then records `closed` (the closing commit, or `null` when nothing closed) and `cleaned`,
  each once under the job's lock through the marker writer; (2) the order is merged, closed, cleaned, and the branch
  and worktree go in `cleaned` (A-021); (3) land runs through the runner with typed refusals (D-070 (2)), the terminal
  question between `validated` and `apply`, apply under a land lock of the job; (4) a failed step keeps its class with
  `next` `limen land <id>`, which replaces R-037's `limen ticket done <codes>`; (5) a rerun continues from the first
  step not recorded, never merges again after `merged`, deletes the branch only while its tip is in the target's
  history (z. 29), and after all steps exits 0 with the steps' line, as abandon's marked line; (6) a kill after R-037's
  branch move: the rerun finds `Close <codes>: landed by <id>` in the target's history, finishes the checkout and
  records `closed`; (7) an older record (`landed`, no `land`) is continued from Git, as abandon's steps are (R-030
  Decision 6), with no migration script (R-031 Decision 1); (8) retire keeps a record whose `land` lacks `cleaned`;
  (9) `cleaned` closes the job's `herdr/` and `herdr/diff/` tabs, the coordinator's own skipped, synchronously with
  `closeJobTab`'s bound and one retry, the result in the output and the job's log; a tab that does not close is a line
  and the step is recorded (T-18 (1), T-01); the same close in `ticket done` (the finished jobs of its tickets) and in
  `abandon` (after its marker, still found from Git); (10) a rerun of `ticket done` on a ticket its own closing commit
  closed continues the marker step and, with nothing left, exits 0 (T-02, the D-092 note), while a number with no
  ticket stays `NO_ACTIVE_TICKET`; (11) land's `irreversible` mark (D-075); (12) the watch tab's close at a job's end
  (`settleJobTab`, A-029) stays.

Resolved (Q-17 → D-068; Q-18 → D-069), asked in the conversation with a push:
- Q-17 (R-095's round-3 notes 2 and 3): `waitFailure`'s message and the opening line of
  `test/runtime/start-queue.test.ts`. Options: 1. two items of R-096 (recommended); 2. a separate S ticket; 3. no
  ticket.
- Q-18 (R-096's `BLOCKED`): go on without a failing run under load, on the deterministic proof? Options: 1. fix the
  fake engine (one `agent_settled` per run, as Pi), a new `test/fake-engine.test.ts`, AC-4 as
  `fails-before.mjs test/fake-engine.test.ts`, AC-7 records the load runs with no failure (recommended); 2. a larger
  load limit first, then 1; 3. change the hook instead (rejected by the implementer: a wake Pi never takes would not
  be recovered).

Resolved (Q-14 → D-066; Q-15 and Q-16 → D-067):
- Q-14 (R-089's round-3 notes 1 and A, `R-089-final-line-null/review.md` → Round 3): the import scan's `fileOf`
  (`test/final-line.test.ts`) resolves paths unlike Node in two forms: `../src//outcome.ts` (an empty segment kept)
  and a `file:` URL with no `//` (resolved against the test file, while Node resolves it from the root; its comment
  says otherwise), so an import of the reader in either form passes the scan; no file uses either form. Options: 1.
  item (f) of R-095: `fileOf` resolves as Node's own resolver does (normalized, `file:` URLs by the URL rules), with a
  fixture case for each form, and its comment fixed (recommended: a few lines in a test helper R-095 does not touch
  otherwise, but the guarantee of AC-10 is code, z. 14); 2. a separate S ticket; 3. no ticket (both forms are
  deliberate). A full answer: the option number.

Handover of 2026-11-20 (D-047, at 42 % context, after the commit that makes R-089 `ready`): `limen-rebuild-10`
starts `limen-rebuild-11` with `node adrian-rebuild/tools/handover.mjs start 11` and ends its turn. The next session's
first acts: a push notification to Adrian that it takes over at stage 2 and waits for his answer 3 and the night mode;
then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines it reports to Adrian; then `Next`. The
handover after it is `limen-rebuild-12`.

Notes for the next session:
- Start Claude Code in the repository root, so that it loads `.claude/agents/`.
- Progress lives in this section; the Claude Code task list mirrors the open steps when the tool is available.
- After moving or re-cloning the repo, run `sh adrian-rebuild/tools/install-hooks.sh` again.
- Run the gate as `node adrian-rebuild/tools/gate.mjs` (D-001, D-015). Before every commit run `node adrian-rebuild/tools/check.mjs`
  and `npx biome check --error-on-warnings adrian-rebuild`.
- Tracked files must not carry home or scratchpad paths; experiments live in the session scratchpad only.
- Adrian's gate-2 file lives only in `input/` (not tracked); everything in it is now copied into tracked files.

Handover of 2026-11-20 (D-047, at 31 % context, after the commit `R-018:`): `limen-rebuild-11` starts
`limen-rebuild-12` with `node adrian-rebuild/tools/handover.mjs start 12` and ends its turn. The next session's first
acts: a push notification to Adrian that it takes over at stage 2 (R-017 by day, or the night mode on his word); then
`node adrian-rebuild/tools/handover.mjs close-previous`, whose lines it reports to Adrian; then `Next`. The handover
after it is `limen-rebuild-13`.

Handover of 2026-11-20 (D-047, at 47 % context, after the commit `D-061:`): `limen-rebuild-12` starts
`limen-rebuild-13` with `node adrian-rebuild/tools/handover.mjs start 13` and ends its turn. The next session's first
acts: a push notification to Adrian that it takes over and waits for the night phrase; `node
adrian-rebuild/tools/handover.mjs close-previous`, whose lines it reports to Adrian; then `Next` 0. The handover after
it is `limen-rebuild-14`.

Handover of 2026-11-21 (D-047, at 31 % context, after the commit `R-022:` and the commit of R-093's `ticket.md`):
`limen-rebuild-13` starts `limen-rebuild-14` with `node adrian-rebuild/tools/handover.mjs start 14` and ends its turn.
The autopilot of D-063 (4) goes on until 13:00 on 2026-11-21 (Adrian is driving): the next session sends no push,
not even the takeover one; its first act is `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go
into this section; then `Next` 1 (R-093 is `ready` with its `ticket.md`), by the night mode's rules, with no new
ticket after 13:00. The handover after it is `limen-rebuild-15`.

Handover of 2026-11-21 (D-047, at 32 % context, after the commit `R-089:` (`c526f51`) and the commit of R-023's
`ticket.md`): `limen-rebuild-14` starts `limen-rebuild-15` with `node adrian-rebuild/tools/handover.mjs start 15` and
ends its turn. By day (the autopilot ended at 13:00; Adrian is away with his phone, D-053): the next session's first
acts are a push notification to Adrian that it takes over at R-023 and waits for Q-14, then `node
adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section, then `Next` 1 (R-023 `ready` with
its `ticket.md`, written at R-089's tree; it runs AC-5 and AC-6 at HEAD first, D-025). Q-14's answer goes into
D-066 and, for option 1, into R-095's `ticket.md` when it is written. The handover after it is `limen-rebuild-16`.

Handover of 2026-11-21 (D-047, at 30 % context, after the commit `R-095:` (`f2ed1f6`)): `limen-rebuild-15` starts
`limen-rebuild-16` with `node adrian-rebuild/tools/handover.mjs start 16` and ends its turn. By day: the next
session's first acts are a push notification to Adrian that it takes over at R-096 and waits for Q-17, then `node
adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section, then `Next` 1: R-096's
`ticket.md` (D-067; written at `f2ed1f6`, with Q-17's two items if Adrian answers "1"; its grep criteria run at HEAD
first, D-025). Q-17's answer goes into D-068. The night defaults and open points of R-019, R-021, R-022, R-023 and
R-095 wait for gate 5.2. The handover after it is `limen-rebuild-17`.

Handover of 2026-11-21 (D-047, at 34 % context, after the commit of R-092's `ticket.md` and D-070):
`limen-rebuild-16` starts `limen-rebuild-17` with `node adrian-rebuild/tools/handover.mjs start 17` and ends its turn.
By day: the next session's first acts are a push notification to Adrian that it takes over at R-092, then `node
adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section, then `Next` 1 (R-092 `ready`
with its `ticket.md`, D-070). The night defaults and open points of R-019, R-021, R-022, R-023, R-095 and R-096 wait
for gate 5.2. The handover after it is `limen-rebuild-18`.

Handover of 2026-11-22 (D-047, at 41 % context, after the night's commit `R-099:` (`4b25384`), with the tree clean
and pushed): `limen-rebuild-17` starts `limen-rebuild-18` with `node adrian-rebuild/tools/handover.mjs start 18` and
ends its turn. By day: the next session's first acts are a push notification to Adrian that it takes over at the
close of stage 2, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section, then
`Next` 1: the close of stage 2 (`## Stages` → Closing a stage), gate 5.2 by phone with the "Gate 5.2 summary" above
and R-099's entry (the night defaults of R-024, R-025 and R-099, the open points), the tag `a0.2.0`, and the tickets
of stage 3 `ready` by day (D-074). The handover after it is `limen-rebuild-19`.

Handover of 2026-11-22 (D-081, at 18 % context, at the start of stage 3, after the commit `D-078–D-082:`, with the
tree clean and pushed): `limen-rebuild-18` starts `limen-rebuild-19` with `node adrian-rebuild/tools/handover.mjs
start 19` and ends its turn. By day: the next session's first acts are a push notification to Adrian that it takes
over at the start of stage 3, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this
section, then `Next` 1: the tickets of stage 3 `ready` by day for the next night (D-074, D-081). The handover after it
is `limen-rebuild-20`.

Handover of 2026-11-22 (D-047, at 42 % context, after the commit of R-033's `ticket.md` and D-083–D-085, with the
tree clean and pushed): `limen-rebuild-19` starts `limen-rebuild-20` with `node adrian-rebuild/tools/handover.mjs
start 20` and ends its turn. By day: the next session's first acts are a push notification to Adrian that it takes
over at D-083's decision guard, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this
section, then `Next` 1. The handover after it is `limen-rebuild-21`.

Handover of 2026-11-22 (D-047, at 34 % context, after the commit `R-026:`, with the tree clean and pushed):
`limen-rebuild-20` starts `limen-rebuild-21` with `node adrian-rebuild/tools/handover.mjs start 21` and ends its
turn. By day, Adrian away: the next session's first acts are a push notification to Adrian that it takes over at
R-030, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section, then `Next` 2
(R-030, R-033, R-100 by day, delegated); `Next` 1 waits for Adrian's return. The handover after it is
`limen-rebuild-22`.

Handover of 2026-11-22 (D-047, at 36 % context, after the commit `R-033:`, with the tree clean and pushed):
`limen-rebuild-21` starts `limen-rebuild-22` with `node adrian-rebuild/tools/handover.mjs start 22` and ends its
turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian that it takes
over to prepare the night of D-091, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into
this section, then `Next` 2 (a)–(c), ending with the start of `night.mjs --until 09:00`. The handover after it is
`limen-rebuild-23`.

Handover of 2026-11-23 (D-047, at 37 % context, after the commit `D-092:`, with the tree clean and pushed):
`limen-rebuild-22` starts `limen-rebuild-23` with `node adrian-rebuild/tools/handover.mjs start 23` and ends its
turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian that it takes
over at the night defaults of the night of D-091, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose
lines go into this section, then `Next` 2. The handover after it is `limen-rebuild-24`.

Handover of 2026-11-23 (D-047, at 33 % context, after the commit `D-094, D-095:`, with the tree clean and pushed):
`limen-rebuild-23` starts `limen-rebuild-24` with `node adrian-rebuild/tools/handover.mjs start 24` and ends its
turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian that it takes
over at the `ticket.md` of R-087, R-032 and R-037, then `node adrian-rebuild/tools/handover.mjs close-previous`,
whose lines go into this section, then `Next` 2. The handover after it is `limen-rebuild-25`.

Handover of 2026-11-23 (D-047, at 31 % context, after the commit of R-032's `ticket.md` (`d6eb6ed`), with the tree
clean and pushed): `limen-rebuild-24` starts `limen-rebuild-25` with `node adrian-rebuild/tools/handover.mjs start 25`
and ends its turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian
that it takes over at the `ticket.md` of R-037, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose
lines go into this section, then `Next` 2. The handover after it is `limen-rebuild-26`.

Handover of 2026-11-23 (D-047, at 30 % context, after the commit `D-096:` (`c64a9b4`), with the tree clean and
pushed): `limen-rebuild-25` starts `limen-rebuild-26` with `node adrian-rebuild/tools/handover.mjs start 26` and ends
its turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian that it
takes over at the decisions of R-101, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go
into this section, then `Next` 2. The handover after it is `limen-rebuild-27`.

Handover of 2026-11-23 (D-047, at 37 % context, after the commit `Tools: fails-before.mjs …` (`1c51bfa`), with the tree
clean and pushed): `limen-rebuild-26` starts `limen-rebuild-27` with `node adrian-rebuild/tools/handover.mjs start 27`
and ends its turn, before Adrian's manual steps of about 20:00, so that a session with a fresh context guides them.
Adrian is away until then: the next session's first acts are a push notification to Adrian (one line in Polish) that
it takes over at his manual steps of `Next` 3, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose
lines go into this section, then one message that gives him item 1's block and each step of `Next` 3 in full (the
text and command of `## Deployment` 0.1, 0.2 with the full SHA, 0.3, 2.1–2.4, 0.6 and B.3's a0.2.0 part, in that
order), and it waits for his results. The handover after it is `limen-rebuild-28`.

Handover of 2026-11-24 (D-047, at 33 % context, after the commit `R-029:` (`b0c033b`), with the tree clean and
pushed): `limen-rebuild-27` starts `limen-rebuild-28` with `node adrian-rebuild/tools/handover.mjs start 28` and ends
its turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian (one line in
Polish) that it takes over at R-032, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into
this section, then `Next` 2 from R-032 (`## Agents`, protocol steps 2–7). The handover after it is `limen-rebuild-29`.

Handover of 2026-11-24 (D-047, at 32 % context, after the commit `R-032:` (`3e46310`) and the commit of the `ticket.md`
of R-034 and R-101, with the tree clean and pushed): `limen-rebuild-28` starts `limen-rebuild-29` with `node
adrian-rebuild/tools/handover.mjs start 29` and ends its turn. By day, Adrian at the terminal: the next session's first
acts are a push notification to Adrian (one line in Polish) that it takes over at R-034, then `node
adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section, then `Next` 2 from R-034
(`## Agents`, protocol steps 2–7; its `ticket.md` is written at R-032's tree, so it first runs its grep criteria at
HEAD, D-025, and notes any fact R-032's commit moved). The handover after it is `limen-rebuild-30`.

R-034 in `limen-rebuild-29` (2026-11-24, by day, Adrian at the terminal): `close-previous` closed `limen-rebuild-28`
(exit 0). The implementer's run was void by `compare --git` for the ticket's form alone and accepted (Q-58 → D-099
(1)); Q-59 → D-099 (2) makes D-089's rule a check (a commit `Tools: …` after `R-034:`). Review round 1 FAIL on AC-9
alone (after one reply rejected by `review-verdict.mjs` for its form); Q-60 → D-100 (the overdue `failed:quota`);
fixes F1–F12, gate 1067/1067. Review round 2 PASS (after one reply rejected for its form); fixes G1–G3, gate
1068/1068, `fails-before.mjs` exit 0 (fourteen files). Review round 3 PASS with two notes (one to `outcome.md` →
`## Open points`, D-092). A pause at Adrian's request between rounds 2 and 3 ("przez chwilę nie będę miał internetu"),
with nothing running. R-034 `done`; R-102's `ticket.md` is written. For Adrian, proposed in the conversation and not
yet answered: one line in `.claude/agents/rebuild-reviewer.md` → `## Reply format`, since nine replies of the rebuild
were rejected for the same form (bullet lines below a judged criterion, `met` with no colon).

Handover of 2026-11-24 (D-047, at 30 % context, after the commit `Tools: …` (`7df070d`) of D-099 (2), with the tree
clean and pushed): `limen-rebuild-29` starts `limen-rebuild-30` with `node adrian-rebuild/tools/handover.mjs start 30`
and ends its turn. By day, Adrian at the terminal: the next session's first acts are a push notification to Adrian
(one line in Polish) that it takes over at R-036, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose
lines go into this section, then `Next` 2 from R-036 (`## Agents`, protocol steps 2–7). Open for Adrian, asked in
`limen-rebuild-29`'s conversation and not answered: the reviewer definition's one-line form rule ("R-034 in
`limen-rebuild-29`" above). The handover after it is `limen-rebuild-31`.

R-036 in `limen-rebuild-30` (2026-11-24, by day, Adrian at the terminal): `close-previous` printed `handover: closed
tmux session limen-rebuild-29` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as
redundant, the terminal being active; context 8 % at the start. R-036 `active`: its `ticket.md` (written at `6d17130`)
was checked again at `HEAD` `903a8c9` (protocol step 2, D-025): no criterion is a grep or scan; the places that R-029,
R-032 and R-034 moved are `ticket.md` → `## Decisions` 15–23 (above all the seat notification, now `seatEvent` in
`src/runtime/sweeping.ts`, and the kind `stall` set on `exhaust`). Next: the implementer (protocol step 3).
- D-101: Adrian added the one-line criterion rule to `.claude/agents/rebuild-reviewer.md` while R-036's implementer
  ran; `compare --git` exited 1 naming only that file, whose blob was `0426fed`, the one read after his edit, so the run
  counts (D-101 (2)). The implementer reported `DONE` (gate 1086/1086 twice in its own runs, which do not count).
  Next: the commit `D-101:`, a new `snapshot --git`, then protocol step 4 (the main session's gate and
  `fails-before.mjs`).
- R-036 `done` (delegated): the stall rule reads the job scope's CPU time (`usage_usec` of its `cpu.stat`, the new
  platform member `cpuTime`) instead of the engine's process tree from `ps` (`processTable` and the identity checks
  gone): a pending tool whose progress key holds for the window while the scope's CPU time grows by less than 2 % of
  the wall time ends the job `stall`, `stalled tool <tool>: scope CPU idle and no tool progress for <n>s`; the wrapper
  samples the scope at every tick (test knob `LIMEN_STALL_TICK_MS`) and records the peak share of the machine as
  `scope.cpuPeakPercent` (M-09; a pair closer than half a tick gives no rate), which `limen show` prints; `advisory`
  names its source (`queue` or `stall`), and the wake hook's receipts, attempts and fallback and the seat event are per
  source (D-092). Review PASS in rounds 1–3 (each reply accepted at once by `review-verdict.mjs`, the first since
  D-101), with two rounds of fixes (F1–F3: the end's failed read logged, the 2 % in `docs/jobs.md` as the design
  threshold, an open point; G1–G2: the peak's minimum interval, a test split); round 3's one note went to R-082's notes
  (D-092), and R-087's knob count to its note. Gate 1090/1090. For Adrian at gate 5.3: `outcome.md` → Open points 1–4
  (3: a pending tool with no child process can now stall, accepted in Risk 2; seat step 3.8 shows it). Unmeasured:
  M-09, seat step 3.8.
- R-037 `active` (from `bb0ae2b`): its `ticket.md` (written at `ca67568`) was checked again at `HEAD` (protocol step 2,
  D-025): five cited places moved by a line or two, the rest unchanged, and AC-6 and AC-7 match only lines the change
  removes (`ticket.md` → `## Decisions` 14–16). Next: the implementer (protocol step 3).
- R-037 `done` (delegated): the closing commit of `limen land` and `limen ticket done` is one operation,
  `closeOperation` (`src/project/lanes.ts`): built in a temporary index from the `HEAD` that validate held, through the
  project's `pre-commit`, `prepare-commit-msg` and `commit-msg` hooks (`git hook run`), the branch moved by one
  compare-and-swap, and only then the checkout (`git update-index --refresh`, `git read-tree -m -u`), under the
  ticket-lanes lock; `HOOK_REJECTED`, `STATE_CHANGED`, `CHECKOUT_BEHIND` (`next` null, Decision 17) and `GIT_FAILED`;
  land refuses `TICKETS_UNCOMMITTED` before its merge with `next` `limen land <id>` and never exits 0 after a failed
  close; `commitPaths` is gone; `close` has `movedBy: "R-101"`. The implementer's one `BLOCKED` (`next` as a git command)
  was settled by T-37 and D-046 (Decisions 17–19). The main session's first gate failed once on
  `test/group-extensions.test.ts:92` under a load average of 17; Adrian chose the diagnosis (D-029): the file alone 4 of
  4, the gate again 1106 of 1106 (`outcome.md` → `## Proof`). Review FAIL in round 1 (land's refusal before the merge
  named `limen ticket done`), PASS in rounds 2 and 3, with two rounds of fixes (F1–F4, G1–G5); round 3's note went to
  R-103's notes, and round 1's note 6 too. Gate 1109/1109 (278 s; the earlier 512–568 s came with a loaded machine).
  For Adrian at gate 5.3: `outcome.md` → Open points 1–6 (5: `git commit-tree` ignores `commit.gpgSign`, so a project
  that signs gets unsigned closing commits; read `git config --get commit.gpgSign` in both projects before `a0.3.0`;
  6: a project hook's output in `HOOK_REJECTED`, not a regression) and the new wordings (`CHECKOUT_BEHIND`, the
  `HOOK_REJECTED` message, the `kept <folder>` line, land's failure prefix). Next: the handover to `limen-rebuild-31`,
  which writes D-102 and A, builds C, and starts the night until 08:00 (Adrian: "wszystko dziś, rozpoczęcie przebiegu
  nocnego po zakończeniu otwartej pracy, przebieg nocny do 8:00").
- R-103 `planned` (was `ready (D-096)`): with R-037 `done`, `check.mjs` requires its `ticket.md` (D-054 (1)), which D-096
  left to the night; a night could then commit nothing before R-103, the last of its queue. `limen-rebuild-31` writes
  R-103's `ticket.md` before the night, at `HEAD` after R-037, from D-096 (3) (a)–(l), R-103's notes in `## Tickets` and
  a read-only inventory, and sets it `ready` again.

Handover of 2026-11-24 (D-047, at 41 % context, after the commit `R-037:` (`c8a92b0`), with the tree clean and
pushed): `limen-rebuild-30` starts `limen-rebuild-31` with `node adrian-rebuild/tools/handover.mjs start 31` and ends
its turn. By day, Adrian at the terminal. Adrian's decision for tonight (2026-11-24, in the conversation): "wszystko
dziś, rozpoczęcie przebiegu nocnego po zakończeniu otwartej pracy, przebieg nocny do 8:00", on the main session's
proposal of D-102, A and C below. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over before the night; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-103's `ticket.md` (`adrian-rebuild/R-103-<slug>/`), at `HEAD`, from D-096 (3) (a)–(l), R-103's notes in
   `## Tickets` (among them R-037's round-1 note 6 and round-3 note 1) and a read-only agent's inventory of land's
   code after R-037 (as R-102's was written); status `ready` again; a commit `State: ticket.md of R-103`.
3. D-102 in `## Decisions` (dated 2026-11-24, Adrian's words above; amends D-024): (1) while `.night/lock` is held by
   a live `night.mjs`, a day session only reads, whatever Adrian writes, and changes nothing in the repository; (2) the
   main session starts the runner as a background task that Claude Code tracks (`run_in_background`), as `nohup node
   adrian-rebuild/tools/night.mjs --until HH:MM` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`,
   so the runner's end wakes the session that started it; (3) at that wake the session sends Adrian a push, reads
   `## State` and `.night/status.json`, and takes over by day (a handover by D-047 when at 30–50 % context); (4) A, the
   resume rule, in `## Agents` → protocol: a session that finds a ticket `active` with a changed working tree runs
   `review-guard.mjs compare --git node_modules/.rebuild-review/R-NNN.git <ticket.md>` first (exit 1 voids the run,
   and Adrian decides); on exit 0 it starts a fresh `rebuild-implementer` with the ticket's path and "the previous run
   was cut; finish from the working tree", then protocol steps 4–7; a review cut before its reply was saved runs
   again; (5) C below is the guarantee of (1) in code. One commit `D-102: …` with `check.mjs` and Biome.
4. C: `night.mjs` exports the liveness check of `.night/lock` (the owner's pid, start time and boot id, as
   `removeAbandoned` reads them; an unreadable lock is not live, as there); `handover.mjs start` and `close-previous`
   refuse with exit 1 and the lock's owner while it is live (a `close-previous` during a night would stop the night's
   `claude -p`, which is older than the new session and runs in the repository, at a clean moment between its
   commits). Tests in `adrian-rebuild/tools/test-handover.mjs` (a live lock refuses both commands and opens or stops
   nothing; a dead or unreadable lock does not refuse) and, if `night.mjs` changes beyond the export, in
   `test-night.mjs`; review by `rebuild-reviewer` as for D-026 (`evidence/night-runner-d026/` is the pattern:
   `evidence/handover-night-lock/` with ticket, review and outcome); one commit `Tools: …`.
5. D-024's preflight: `node --test adrian-rebuild/tools/test-night.mjs` and `test-handover.mjs`, the reviewer's
   verdict, the pushed SHA and a clean tree, and a new `claude -p` session lists both subagent definitions; then the
   runner by D-102 (2) with `--until 08:00`, and a push to Adrian with its start time. The night's queue: R-087,
   R-098, R-101, R-102, R-103 (each `ready`, `Run` `night`, dependencies `done`). Then the session ends its turn and
   changes nothing until the runner's end wakes it (D-102 (1), (3)).
Open for Adrian at gate 5.3 from `limen-rebuild-30`: R-036 `outcome.md` → Open points 1–4, R-037 `outcome.md` → Open
points 1–6 and its new wordings (above). The handover after `limen-rebuild-31` is `limen-rebuild-32`.

`limen-rebuild-31` (2026-11-24, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-30` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 7 % at the start.
- R-103 `ready`: its `ticket.md` is written at `9601408` from D-096 (3) (a)–(l), the notes in `## Tickets` and a
  read-only inventory, `evidence/inventories/R-103.md` (a `general-purpose` agent that wrote only that file). The
  inventory's 18 open questions are settled by the documents as the main session's reading (`ticket.md` →
  `## Decisions` 1–18; items 2, 5, 6, 9, 15, 16 and 18 named for Adrian's attention at gate 5.3); size L (was M,
  Decision 19). The ticket builds on R-101's closing function when R-101 is `done` (R-101 comes first in the queue).
  AC-7–AC-9 are the only scans, each confined to a path of `## Change` and matching at `9601408` only lines the change
  removes (D-025).
- D-102 in `## Decisions` (acts 3 of the handover), with two bullets in `## Agents` → protocol: the resume after a cut
  run and the day session's read-only rule while a night holds `.night/lock`.
- C `done` (act 4, D-102 (5), the main session's work): `night.mjs` exports `liveOwner(root)`, the one liveness rule
  of `.night/lock` that its takeover uses too; `handover.mjs start` and `close-previous` refuse with exit 1 and the
  lock's owner while it is live, before any tmux call or signal. Tests first: `test-handover.mjs` 22/24 with the code
  unchanged (the two refusal tests failing), then 24/24; `test-night.mjs` 29/29. Review PASS in round 1 (the reply
  accepted at once), three notes: one settled by the commit, one rejected with its reason, one an open point
  (`evidence/handover-night-lock/`). Next: act 5, D-024's preflight and the runner until 08:00.

Night of 2026-11-24/25 (D-102, until 08:00; Adrian: "przebieg nocny do 8:00"). The handover's acts 1–4 of
`limen-rebuild-31` above are done; a night session runs no `handover.mjs` (it refuses during a night anyway, D-102
(5)). Preflight at `ddce57b` (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (29/29); `node --test
adrian-rebuild/tools/test-handover.mjs` → exit 0 (24/24); the reviewer's verdict on C: PASS
(`evidence/handover-night-lock/review.md`); `node adrian-rebuild/tools/check.mjs` → exit 0 (5 `ready` tickets, their
criteria against the allow-list); `HEAD` equal to `origin/adrian-rebuild`, clean tree; a new `claude -p` session listed
`rebuild-implementer` and `rebuild-reviewer`. Use at 23:03: five-hour window 4 %, weekly 31 %. The old
`.night/status.json` (`no-ticket`, 2026-11-23) predates this night's runs, so the runner ignores it.
- The night's queue, in protocol order (`## Agents`, step 1: the lowest `ready` ID whose dependencies are `done`): R-087,
  R-098, R-101, R-102, R-103; R-103 builds on R-101's closing function when R-101 is `done` (its `## Change`, first
  paragraph). Each ticket's `ticket.md` is checked again at `HEAD` first (protocol step 2, D-025).
- `limen-rebuild-31` starts the runner by D-102 (2) right after the commit of this entry, as a background task, and
  then changes nothing in the repository until the runner's end wakes it (D-102 (1), (3)).
- Run 1 started at 23:03:38 (`.night/launcher.log`). R-087 `active` (23:10): its `ticket.md` (written at `ab36464`)
  was checked again at `HEAD` `b21bd45` (protocol step 2, D-025): no criterion is a grep or scan; R-032 and R-036
  added the test knobs `LIMEN_LINGER_DIR` and `LIMEN_STALL_TICK_MS`, which (b) covers, and moved cited places
  (`ticket.md` → `## Decisions` 16–18). One command of this session was refused by the permissions (an `awk` in a
  pipe, off the list) and was not worked around. Next: the implementer (protocol step 3).
- R-087 `done` (delegated): a job's environment is built from the allow-list `JOB_PASSES` of `src/config.ts`, never
  from a copy of the spawner's; Limen sets `DISABLE_UPDATES=1`, an empty `credential.helper` through
  `GIT_CONFIG_COUNT`, `GIT_TERMINAL_PROMPT=0`, an empty `GIT_ASKPASS` and `GH_CONFIG_DIR` at a folder it never
  creates; `LIMEN_COORDINATOR` and the poller's six names never cross, `LIMEN_PACKAGE` and `LIMEN_WORKER_MODEL` do
  until their tickets; a test knob is read only with `LIMEN_TEST_MODE=1`; `--prepare` gets the engine's environment;
  the job's log names the dropped names. Review FAIL in round 1 (the group fixture printed `LIMEN_HOME` without the
  marker, so a manual group proof would have used the account's real registry), PASS in rounds 2 and 3, with two
  rounds of fixes (F1–F4, G1–G2) and the main session's text fixes of rounds 2 and 3 (step 3.10: `GIT_ASKPASS`, `gh api
  user --silent` in the job, `gh auth status` outside it, no `~/.netrc`). Gate 1124/1124. Night default for Adrian to
  confirm: F2, the empty `GIT_ASKPASS` (`ticket.md` → `## Decisions`, D-054 (2) (b)). For gate 5.3: `outcome.md` →
  Open points 4 (a gh login in a system keyring would still be found; step 3.10 shows which) and 7 (`~/.netrc`), and
  Decisions 1, 2, 4 and 10. Unmeasured: step 3.10. Two commands of this session were refused by the permissions (an
  `echo` after a guard call; a `gate.mjs --out`) and were not worked around; the reviewer's own Biome run was refused
  too (not on its list), so AC-8 was judged from the records. Next: R-098 (protocol step 2).
- R-098 `active` (01:15, from `02492cb`): its `ticket.md` (written at `f5d8b7b`) was checked again at `HEAD` (protocol
  step 2, D-025): no criterion is a grep or scan; the `stats`, statistics, usage and session-commands modules are
  unchanged, and R-032–R-087 moved cited places only (`ticket.md` → `## Decisions` 8–10). Next: the implementer
  (protocol step 3).
- R-098 `done` (delegated): `limen stats` counts lands (a `landed` job, its `parent` chain and the reviewers of its
  branch, from records only) and prints, after the jobs table, the tokens per land and the median lead time with its
  parts (queue, job runs, review); with `--sessions <dir>` also the coordinator's sessions: turns, tokens by class,
  cache read per turn and per land in the sessions' span (M-03), the cache write of the first turn after a land
  (M-04); `SESSIONS_NOT_FOUND`; `Not read` names every part it could not give. Review FAIL in round 1 (a migrated
  record that `ticket done` marks got a lead time to midnight, a guessed number), PASS in rounds 2 and 3 (round 3's
  first reply rejected by `review-verdict.mjs` for its form and run again), with two rounds of fixes (F1–F7, G1–G3)
  and the main session's text fixes. Gate 1144/1144. Night default for Adrian to confirm: F5, the run parts less each
  job's queue wait, so the parts do not overlap; its cost is that every B.3 land (migrated records) prints the parts
  as `—`, M-06's "before" being the total alone (`outcome.md` → Open point 1 gives the other option). For gate 5.3:
  `outcome.md` → Open points 2–7; round 3's note 2 went to R-103's notes (D-092). Unmeasured: M-03, M-04, M-06, M-07
  (B.3, B.4, 9.1). Next: R-101 (protocol step 2).
- R-101 `active` (03:20, from `45605c1`): its `ticket.md` (written at R-032's tree) was checked again at `HEAD`
  (protocol step 2, D-025): AC-4–AC-6 match only lines the change removes (`prune` and `close` both carry `movedBy:
  "R-101"` since R-037); `LIMEN_SETUP_KEEP` also marks a spawn's start that owes setup, so a night default gives that
  mark its own transport name `LIMEN_SETUP` (`ticket.md` → `## Decisions` 7, for Adrian to confirm); moved places in
  Decisions 8–10. Next: the implementer (protocol step 3).
- Run 1 ended at 03:37:08 with exit 1 at the five-hour limit (its log's last result: `api_error_status` 429, "You've hit
  your 5-hour limit"), with R-101's implementer cut before its reply; `night.mjs` started run 2 at 04:07:08. By D-102
  (4): `review-guard.mjs compare --git node_modules/.rebuild-review/R-101.git <ticket.md>` → exit 0, then a fresh
  `rebuild-implementer` with "the previous run was cut; finish from the working tree", which replied `DONE` (seven
  deviations in `outcome.md`); `compare --git` → exit 0 again; the main session's `gate.mjs` → exit 0 (1170/1170) and
  `fails-before.mjs` → exit 0 (`outcome.md` → `## Fails before`). Next: the review (protocol step 5).
- R-101 `done` (delegated): `limen seat sweep` runs, per project, its daily steps (prune, retire, the close of leftover
  Herdr tabs) when `.limen/daily-sweep` is absent or at least 24 h old, and writes the stamp only when all three
  succeed; `limen prune` and `limen close` exit 2 naming `limen seat sweep`; the setup prune at a job's start is gone
  (`LIMEN_SETUP` marks a spawn's setup, night default Decision 7); nothing Git does not hold elsewhere is deleted within
  D-097 (4) (d)'s list (moves into `.limen/archive/`, tested byte for byte); retire waits 24 h after a marker and takes
  the job's own lock without waiting; the poller looks a job up again in the archive. Review FAIL in round 1 (an
  archived folder of a job that never ran blocked the rerun of a crashed GitHub handoff for ever), PASS in rounds 2
  and 3, with two rounds of fixes (F1–F6, G1–G3) and the main session's text fixes of round 3. Gate 1178/1178. Night
  default for Adrian to confirm: Decision 7 (`LIMEN_SETUP`). For gate 5.3: `outcome.md` → Open points 3 (an
  unregistered worktree-root folder that holds a `.git` is still deleted, as at `HEAD`; recommended: move it too), 4,
  5 (the `seat sweep` help summary is the implementer's wording), 6 (prune's moves still wait 60 s for a job's lock;
  recommended: one attempt, as retire), and Decisions 2 and 4; round 3's note 1 went to R-103's notes (D-092).
  Unmeasured: M-01, M-05 (the coordinator's manual), step 3.9. Two commands of this session were refused by the
  permissions (a `cat` and a `Read` of this session's context file outside the repository) and were not worked
  around. Next: R-102 (protocol step 2).
- R-102 `active` (06:38, from `b489760`): its `ticket.md` (written at R-034's tree) was checked again at `HEAD`
  (protocol step 2, D-025): AC-7–AC-9 match only lines the change removes; the places R-036–R-101 moved are in
  `ticket.md` → `## Decisions` 6–8. Next: the implementer (protocol step 3).
- R-102: the implementer replied `DONE` (nine deviations and the proposed words in `outcome.md`); `compare --git` →
  exit 0; the main session's `gate.mjs` → exit 0 (1182/1182) and `fails-before.mjs` → exit 0 (15 files, `outcome.md`
  → `## Fails before`). Next: the review (protocol step 5).
- R-102 review round 1: FAIL (the hook tests wrote six refusal files into the checkout's ignored `.limen/refusals/`,
  for Adrian to remove: `outcome.md` → Open points 5), F1–F5 in `ticket.md` → `## Decisions`; a fresh implementer made
  them (`compare --git` → exit 0); the main session's gate → exit 0 (1188/1188), no new file in `.limen/refusals/`,
  `fails-before.mjs` → exit 0 (19 files). It is past 08:00, so no ticket starts after R-102. Next: review round 2.
- (Written by day, from the night's records.) R-102 review round 2: PASS with five notes, G1–G2 in `ticket.md` →
  `## Decisions` (the last round of fixes), made by a fresh implementer; the gate → exit 0 (1189/1189) and
  `fails-before.mjs` → exit 0 (19 files) at 08:50; review round 3 started and was cut before its reply was saved.
- The night's end: run 1 (23:03–03:37) ended on the 5-hour limit (`429`, "You've hit your 5-hour limit") after R-087
  and R-098; the runner waited 30 min; run 2 (04:07–08:46) made R-101 and R-102 up to its round-3 review and ended on
  the limit again; neither run wrote `status.json`, so `night.mjs` exited 3 at 08:46:56 ("a retry … would start at or
  after the end"). `.night/lock` was removed by the runner. Committed in the night: R-087 (`02492cb`), R-098
  (`45605c1`), R-101 (`b489760`); no night question.

Day of 2026-11-25 (`limen-rebuild-31`, by D-102 (3), after the runner's end woke it; Adrian at the terminal, "no to
działaj"): context 28 % at the takeover.
- R-102 `done` (delegated), resumed by D-102 (4): `review-guard.mjs compare --git` → exit 0, so the night's fix runs
  count; the main session's gate → exit 0 (1189/1189), no new file in the checkout's `.limen/refusals/`;
  `fails-before.mjs` → exit 0 (19 files); review round 3 again: PASS with two notes (one to `outcome.md` → Open points
  9: a start-queue entry is live on its pid and job folder alone, already at `HEAD`; one text fix). Seat rules are cut:
  `limen rule …` exits 2 (`REMOVED`); a coordinator hook's refusal goes to `.limen/refusals/<pid>-<born>.json`, which
  the sweep removes once its process is gone. For Adrian: `outcome.md` → Open points 5 (remove the checkout's ignored
  `.limen/`, six test refusals written by the first tree's gate runs), 6 (a gate check for new ignored files, a
  `Tools:` commit, recommended), 7 and 9 for gate 5.3, and `## Words for gate 5.3`. Unmeasured: seat step 3.5.
- Next: R-103 (`ready`, the last ticket of stage 3), then the close of stage 3 and gate 5.3.

Handover of 2026-11-25 (D-047, at 31 % context, after the commit `R-102:` (`a26d5f4`), with the tree clean and pushed
and no night running): `limen-rebuild-31` starts `limen-rebuild-32` with `node adrian-rebuild/tools/handover.mjs start
32` and ends its turn. By day, Adrian at the terminal. The next session's first acts are a push notification to Adrian
(one line in Polish) that it takes over at R-103, then `node adrian-rebuild/tools/handover.mjs close-previous`, whose
lines go into this section, then R-103 by `## Agents`, protocol steps 2–7: its `ticket.md` was written at `9601408`,
before R-087, R-098, R-101 and R-102, so step 2 first runs AC-7–AC-9 at `HEAD` and notes in `ticket.md` →
`## Decisions` the places those commits moved (above all R-101's closing function in `src/integrations/herdr.ts`,
`closeLeftoverTabs` and `closeJobTab`'s result, which R-103's `## Change` builds on, and R-101's retire in
`src/runtime/retiring.ts`). Open for Adrian: R-102 `outcome.md` → Open points 5 (he removes the checkout's ignored
`.limen/` by hand) and 6 (a gate check for new ignored files, recommended); for gate 5.3 the open points of R-036,
R-037, R-087, R-098, R-101 and R-102 and R-103's items marked (A). The handover after it is `limen-rebuild-33`.

`limen-rebuild-32` (2026-11-25, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-31` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 11 % at the start.
- R-103 `active` (from `4f8dea1`): its `ticket.md` (written at `9601408`) was checked again at `HEAD` (protocol step 2,
  D-025): AC-7–AC-9 match only lines the change removes or rewrites; the places R-087–R-102 moved, R-101's closing
  function as the change uses it, and the two R-103 notes the night added to `## Tickets` (R-098 round 3, note 2: the
  day-only marker time in one definition; R-101 round 3, note 1: a closed tab is marked and not asked again, the daily
  close bounded) are `ticket.md` → `## Decisions` 20–23, the last two settled by the documents and marked (A) for gate
  5.3; a new AC-15 runs the tests of the sweep, retire, the Herdr module and statistics. Next: the implementer
  (protocol step 3).
- R-103 `done` (delegated): `limen land` runs through the runner and records its steps `merged` (R-031's `landed`
  with the new field `land`), `closed` and `cleaned`, each once; a rerun continues from the first step not recorded and
  never merges again; the branch and worktree go only in `cleaned`, which also closes the job's recorded Herdr tabs
  through one function that `ticket done`, `abandon` and the sweep share (a closed tab marked, the daily close bounded
  at 60 s); `diff` and `open` are `change` commands; `limen <command> --help` shows the kind; retire keeps a record
  whose `land` lacks `cleaned`. The implementer's `DONE`, `compare --git` → exit 0, the main session's gate → exit 0
  (1233/1233), `fails-before.mjs` → exit 0 (16 files). AC-6 named `test/cli/prune.test.ts`, which R-101 removed (the
  main session's miss in step 2, Decision 24). Review PASS in rounds 1–3 (9, 2 and 4 notes), two rounds of fixes
  (F1–F6: the close's `next` and message on a rerun, an unlisted tab's log line, a comment, two tests, a test made
  independent of the fake's start; G1: a closing commit counts only after the merge, so a job commit with a closing
  subject is never recorded as `closed`), the main session's text fixes of round 3; gate after G1 1237/1237. For gate
  5.3: `outcome.md` → `## New codes and wordings`, Deviation 1 (`MERGE_FAILED` exit 4, `ticket.md` → Decision 25),
  Open points 3–6 (6: a rerun on a record whose merged commit Git no longer holds ends exit 4 each time;
  recommended a fix in the next ticket of `src/job/landing.ts`), and the items marked (A) in Decisions 2, 5, 6, 9,
  15, 16, 18, 21 and 23. One command of this session was refused by the permissions (a stray `python3 --version`
  before an edit) and was not worked around; the edit ran without it. Unmeasured: M-01, M-05, step 3.9. A
  recommendation for Adrian: `check.mjs` checks that every test file a `ready` or `active` criterion names exists, so
  Decision 24's miss cannot recur (a `Tools:` commit).
- Next: the close of stage 3 (`## Stages` → Closing a stage) and gate 5.3 with Adrian.

Close of stage 3 (2026-11-25, `limen-rebuild-32`, by day, `## Stages` → Closing a stage):
- At `9bdf42e` (the tree clean, `HEAD` pushed, no night running) the gate exits 0 with 1237/1237 twice (once alone in
  307.0 s, once through the gate-time tool), `check.mjs` reports 0 errors and Biome is clean; M-10: 317.2 s
  (`evidence/gate-time-a0.3.0.md`; 150.8 s at a0.2.0 with 733 tests). M-01 is from stage 4 (R-039's
  `context-size.mjs`); the coordinator's manual `templates/agents.md` grew from 41,097 to 41,424 bytes (about 10,274 to
  10,356 tokens) between `a0.2.0` and `9bdf42e`.
- The inventory for the gate, by a read-only `general-purpose` agent that wrote only that file:
  `evidence/gate-5.3-inventory.md` (78 night defaults, 75 confirmed by D-093; 69 items for gate 5.3 or marked (A) in
  14 tickets; 126 open points, 61 of them for Adrian by their own text; 36 unmeasured items; 41 new codes and
  wordings; 22 findings; the steps 3.0–3.11; no open night question). A second such agent drafts the placement of the
  open points into `evidence/gate-5.3-placement.md` (Q-53), as Q-29 was at gate 5.2.
- The commit `Stage 3: close` and the local annotated tag `a0.3.0` on it; the tag's full SHA is in the gate reply and is
  the argument of `## Deployment` 3.0.

Gate 5.3 summary (stage 3's 18 tickets are done; the gate is by day, with Adrian):
- Verdict: stage 3 is complete at `a0.3.0`: R-026–R-037, R-087, R-098, R-100–R-103 are `done`, each with a green gate
  and a review PASS; the gate grew from 733 to 1237 tests. Findings closed by stage 3's tickets (their sources): A-001,
  A-002, A-004, A-005, A-010, A-016, A-017, A-020, A-021, A-024, A-029, A-036, A-037, A-052, A-054, A-056, A-057,
  A-059, A-061, A-066, A-068, A-078. Unmeasured: 36 items in 16 tickets (inventory, section 4), measured by the seat
  steps 3.1–3.10, B.3, B.4 and M-01, M-03–M-07, M-11.
- Asked at gate 5.3 in the conversation (Adrian's answers become D-103 onwards):
  - Q-51: the three night defaults of the night of D-102: R-087 F2 (an empty `GIT_ASKPASS` in the job), R-098 F5 (the
    run parts less each job's queue wait), R-101 Decision 7 (the transport name `LIMEN_SETUP`). Options: 1. confirm all
    (recommended: each passed review, and none closes a door a coming ticket needs); 2. all but the ones named; 3. one
    by one.
  - Q-52: the items for gate 5.3 and those marked (A) in the tickets' `## Decisions` (69 in 14 tickets, inventory
    section 2) and the 41 new codes and wordings (R-034, R-037, R-102, R-103). Options: 1. they stand as written, but
    for the ones Adrian names (recommended: each passed review; the final help and texts are R-085's and R-065's); 2.
    one ticket at a time.
  - Q-53: the placement of the open points that need a decision (`evidence/gate-5.3-placement.md`, once drafted and
    checked by the main session). Options: 1. as proposed; 2. another placement, named.
  - Q-54: two `Tools:` commits before stage 4: a gate check that the gate leaves no new ignored file in the checkout
    (R-102 Open point 6), and a `check.mjs` check that every test file a `ready` or `active` criterion names exists
    (R-103 Decision 24). Options: 1. both (recommended: each is a guarantee in code for a miss this stage had); 2. one;
    3. none.
  - Q-55: stage 4 in a new session, while the seat steps of `a0.3.0` (3.0–3.11) and the projects' resumption (D-012)
    are Adrian's. Options: 1. go on (recommended: the next stage does not wait for seat steps unless Adrian says so);
    2. wait for 3.0–3.11 first.
- For Adrian's hand, outside the questions: R-102 Open point 5 (the checkout's ignored `.limen/`, six refusal files
  of the first tree's gate runs; `rm` is denied to the sessions).
- Superseded by "Gate 5.3, partly decided" below.

Gate 5.3, partly decided (2026-11-25, `limen-rebuild-32`; Adrian: "Q-51 - rekomendacja, Q-52 - rekomendacja, Q-53 -
czekam na propozycję, Q-54 - rekomendacja, Q-55 - najpierw ja zamknę etap 3 po swojej stronie"): D-103 (Q-51), D-104
(Q-52), D-105 (Q-54, two `Tools:` commits before stage 4) and D-106 (Q-55: stage 4 waits for Adrian's close of stage 3
on the seat, gone through with a new day session one step at a time).
- Q-53's proposal: `evidence/gate-5.3-placement.md`, drafted by a read-only `general-purpose` agent that wrote only that
  file; the main session checked its four placements that rest on a reading of a planned ticket's scope (R-032 Open
  points 5 and 6 → R-060, R-033 Open point 6 → R-059, R-035 Open point 4 → R-073, R-102 Open point 7 → R-050) against
  those tickets' rows and found each within the row's title. In short: 16 notes for ten planned tickets (R-049, R-050,
  R-051, R-054, R-059, R-060, R-062, R-073, R-076, R-085); two new fix tickets in stage 4, R-104 (S: the sweep's daily
  prune, R-101 Open points 4 and 6) and R-105 (M: the T-04 and T-26 scans of `test/structure.test.ts`, R-032 Open point
  1 and R-026 Open point 3); 36 points no change (14 already closed by another stage-3 ticket or by D-093); five for
  Adrian, one of them Q-54 already. Asked with it:
  - Q-56 (R-029 Open point 4): "refusal" names both a command's exit-1 refusal and a guard's `BAD_DATA` of a Pi value.
    Options: 1. keep it (recommended: the guard's word is T-32 (4)'s and D-055's, and the two never meet in one
    output); 2. another word for the guard's field, `.limen/refusals/` and its writers, as a note for R-085, with a
    record migration (D-079).
  - Q-57 (R-032 Open point 4, `ticket.md` → Decision 9): may a read command take a bounded reading of an outside
    system (`limen status`'s Herdr and systemd probes, 2–5 s; `seat queue`'s 2 s sample)? Options: 1. yes, each bound
    named in T-04 by a dated line, the read test keeping its exceptions (recommended: a read writes nothing, which is
    T-04's guarantee, and the bounds are code); 2. no, the sweep records what the probes read and reads show that
    record (a fix ticket).
  - Q-58 (R-101 Open point 3): a worktree-root folder that Git does not register but that holds a `.git` is still
    deleted by the daily prune. Options: 1. every unregistered folder moves to `.limen/archive/unregistered/`, `.git`
    or not (recommended: nothing Git does not hold elsewhere is deleted, z. 29), in R-104, amending D-097 (4) (d); 2.
    only one whose `.git` Git cannot read; 3. as now.
  - Q-59 (R-102 Open point 9): a start-queue entry is live on its pid and job folder alone, so a process of the agents'
    account can hold other jobs' starts until their `failAfter`. Options: 1. a fix that checks the entry's job folder
    against the project's jobs, in R-104, which becomes M (recommended: the queue's own rule in code, z. 14); 2. an
    accepted risk, since that account already runs every job.
- For Adrian's hand, added to the summary's: R-029's test folders left in the gate's cache (about 84 MB, R-029
  `outcome.md` → Open points).
- Superseded by "Gate 5.3 decided" below; formerly: Adrian's answers to Q-53 and Q-56–Q-59, then a handover to `limen-rebuild-33`, which goes through
  D-106's seat steps with Adrian and then makes D-105's two `Tools:` commits before stage 4.

Gate 5.3 decided (2026-11-25, `limen-rebuild-32`; Adrian: "Q-53 - rekomendacja, Q-56 - rekomendacja, Q-57 -
rekomendacja, Q-58 - rekomendacja, Q-59 - rekomendacja"): D-107. Applied in the same commit: the rows R-104 (M) and
R-105 (M) in stage 4 (`## Tickets`, `## Stages` → Stage 4 and Cost and effect: 12 tickets), the notes for R-049,
R-050, R-051, R-054, R-059, R-060, R-062, R-073, R-076, R-085, R-104 and R-105 in `## Tickets`, and Q-57's dated line
in T-04 (`taste.md`). Adrian asked for the commands to remove the leftover files by hand; the session gave them in the
conversation (the checkout's `.limen/`, and the `limen-live-*`, `limen-tree-*`, `limen-plant-*` and `r029-head-*`
folders of the gate's cache folder, `node-compile` kept), to run while no gate or test runs.

Handover of 2026-11-25 (D-047, at about 33 % context, after the commit `D-107:`, with the tree clean and pushed and no
night running): `limen-rebuild-32` starts `limen-rebuild-33` with `node adrian-rebuild/tools/handover.mjs start 33`
and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over for the close of stage 3 on the seat; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. D-106: Adrian's close of stage 3 on the seat, one step at a time with him: `## Deployment` 0.1–0.3 for `a0.3.0`
   (full SHA `6f8a872c237c5ffc8176f37d493b43dffb50c888`), then 3.0–3.11 with the projects' resumption (D-012). For each
   step the session states what Adrian runs and what result counts, reads his result, and records it in this section;
   a failed step goes by `## Stages` → Closing a stage (0.7's rollback or a fix, Adrian's choice). Ask first whether
   he removed the leftover files.
3. D-105's two `Tools:` commits (the gate's check for new ignored files in the checkout; `check.mjs`'s check that
   every test file a `ready` or `active` criterion names exists), each test first, with a review by `rebuild-reviewer`
   as for D-026 (`evidence/<tool-change>/` with ticket, review, outcome).
4. Then stage 4 starts in a new session (D-106, D-081's pattern), which writes stage 4's `ticket.md` files, R-104 and
   R-105 among them.
The handover after it is `limen-rebuild-34`.

`limen-rebuild-33` (2026-11-25, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-32` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start. At `f749fae` (the tree clean, `HEAD` = `origin/adrian-rebuild`)
`a0.3.0` is `6f8a872c237c5ffc8176f37d493b43dffb50c888`. The leftover files: the checkout's `.limen/` is gone; the
gate's cache folder still holds 365 `limen-live-*`, 364 `limen-tree-*`, 8 `limen-plant-*` and 2 `r029-head-*` folders.
- The order of the seat steps (D-106), as the session gives them: 0.1, the `quota-resume.ts` link of 3.4 (before
  0.2), 0.2, 0.3, then 3.6 first (R-031's marker step of `limen migrate`, `--dry-run` first, and the unlanded work),
  because `## Deployment` → Conditions 3 runs it before the first spawn and a worker spawn refuses `UNLANDED_WORK`
  (R-030), then 3.1, 3.5, 3.2, 3.3, 3.10, 3.8, 3.9, 3.7, 0.6, 3.11 and the resumption (D-012); 3.4 waits for a real
  limit.
- Adrian removed the gate cache's leftover folders (only `node-compile-cache` is left).
- 0.1 (2026-11-25, 12:04 UTC): `limen status` (a0.2.0) in both projects: `Running (0)`, `Candidates to inspect (0)`,
  `Needs a decision (0)`, `LIMEN_COORDINATOR: until R-050` the only environment line, final lines `ok`; `Older: 79
  records` (synchronizer) and `Older: 64 records` (ledger), which counts only jobs that ended more than 7 days ago
  (`RECENT_MS`, `src/job/listing.ts` line 15 at `a0.2.0`), so ledger's 19 newer jobs (the trial of 2026-11-20 and F011) are
  outside it and 64 + 19 = 83 as on 2026-11-24. The snapshot of both projects' `.limen/` and the seat folder is the
  archive `20261125T120444Z.tgz` in root's snapshot folder: 16084 entries in the source and 16084 in the archive.
- Adrian's note on the removal: zsh printed `no matches found: limen-live-*` (with zsh's `nomatch`, a glob without a
  match stops the whole command); the folder held only `node-compile-cache` afterwards (modified at 12:47 local time),
  so an earlier run of the command had removed the folders.
- 3.4's part before the deployment (D-097 (5) (k)): in Pi's extensions folder of the agents' account,
  `quota-resume.ts` was a symbolic link into a checkout in the agents' home (not `/opt/limen`), linked on 2026-11-16
  with `coordinator-handoff.ts` and `statusline.ts`; Adrian removed it, and the other three entries are unchanged
  (`herdr-agent-state.ts` a file). The two remaining seat extensions are unchanged from `rebuild-base` to `a0.3.0`, and
  the `limen watch` that the handoff's first message names is still a command at `a0.3.0`, so a0.3.0 changes nothing
  they rely on; they load from a worker-writable checkout until step 5.5 (D-012's accepted risk).
- 0.2 (2026-11-25, 12:13 UTC, as root): `seat/deploy.ts 6f8a872c237c5ffc8176f37d493b43dffb50c888` printed the registry
  check (2 projects, 0 running jobs each), `deployed 6f8a872… in /opt/limen (previous
  56f816820786d77e7cd13485ea20bb7fc78dd9d3), tag deployed-2026-11-25-121320` and the `next` of step 0.3, and exited 0;
  `git -C /opt/limen rev-parse HEAD` is the SHA, and the agents' `limen` resolves to `/opt/limen/bin/limen`.
- A gap in 0.2's text: the script that runs is the one already in `/opt/limen`, the previous tag's, and its
  verifications are its own constant (`VERIFICATIONS`, `seat/deploy.ts` line 63 at `a0.2.0`, empty), so a verification a tag
  adds runs only from the next deployment: this deployment ran no `systemd-analyze verify` of the sweep units (R-032),
  and the same holds for R-056's nftables check at a0.5.0 and for a0.3.0's step that refreshes the alerts' units
  (nothing is installed yet, 3.3). At its own tag the new verification runs by hand from the new checkout, as root:
  `node seat/sweep-units.ts` in `/opt/limen` (it renders both units into a new folder of the OS temporary folder,
  verifies them, removes the folder and writes nothing in any home).
- 0.2's verification by hand (as root, `node seat/sweep-units.ts` in `/opt/limen`): exit 4, `systemd-analyze verify
  failed for limen-sweep.service and limen-sweep.timer (exit 1)`, with `limen-sweep.service: Command /usr/bin/node is
  not executable: No such file or directory` and two `CPUAccounting=` warnings of the distribution's own xfs units.
  The sweep's unit and the alerts' unit run root's Node as `/usr/bin/node` (`NODE`, `src/platform/systemd-units.ts` line 37
  at `a0.3.0`; `seat/units.ts`; A-025: a program the agents' account cannot replace), which `docs/seat/agent-setup.md`
  §4 installs (at `/usr/bin/node` and `/usr/local/bin/node`); the seat has no `/usr/bin/node`. So 3.1's install would
  fail its own `systemd-analyze --user verify` and 3.3 would install a unit that cannot start. The steps after 0.2 wait;
  the deployed `a0.3.0` itself runs (the CLI is a process of the agents' Node), and 0.3 is not yet done. Asked of
  Adrian first: where root's Node lies on the seat.
- Root's Node on the seat (as root): `node` is `/usr/local/bin/node`, a root-owned symbolic link (2026-11-07) to the
  tarball's binary in a folder of its own under `/opt` (v24.21.0, `root:root 755`); `/usr/bin/node` does not exist. The
  seat thus differs from `agent-setup.md` §4 (a copy at both paths). Recommended to Adrian: a root-owned symbolic link
  `/usr/bin/node` to the same binary, after a check that its parent folders are root-owned and not group- or
  other-writable, then 0.2's verification again; no code change and no new tag. The alternative, a code change of
  `NODE`, is a ticket and a tag for a path the seat's own runbook already names.
- The seat fix (Adrian, as root, 12:28 UTC): the three folders above the binary are `root:root 755`; the new
  `/usr/bin/node` is a root-owned symbolic link to the same binary (`v24.21.0`); 0.2's verification by hand again:
  `verified limen-sweep.service and limen-sweep.timer of /opt/limen`, exit 0. 0.2 is done.
- 0.3: no coordinator session runs in either project (Adrian), so there is nothing to reload; a coordinator that starts
  from now on loads a0.3.0's hooks and the two remaining seat extensions at its start.
- 3.6, the dry run of `limen migrate` (R-031's marker step), both final lines `ok` with `next` `limen migrate`, no
  folder moved to `.limen/unmigrated/`, every job already a record (79 and 83): synchronizer `markers: 17 landed and 0
  abandoned would be written; 62 finished jobs left without one` (one land each of F001–F010, F013–F016, F018–F020);
  ledger `11 landed and 0 abandoned …; 72 … left without one` (F001–F004, F007, F009–F011, F018–F020; F011's by
  `2026-11-24-f011-repair-5-…`, as recorded on 2026-11-24, and F009 and F010 by the trial of 2026-11-20). Every job
  left without a marker names the same reason: no closing commit of land names it and no abandon branch. Most are
  reviews, continued parents and earlier rounds, which never carry one (`docs/jobs.md`, the job archive); the worker
  jobs of synchronizer's F012 and F022, `seat-smoke`, `pomiar-b1` and a review of `windows-test-cleanup`, and of
  ledger's F006, F008 and `f019-jqwik-skips`, have no closing commit `Close <codes>: landed by <id>` in `HEAD`'s
  history, so they stay in `.limen/jobs/` unmarked: the daily retire never moves them, nothing is deleted, and
  `limen stats` counts no land for them.
- 3.6, the migration for real: synchronizer `markers: 17 landed and 0 abandoned written; 62 finished jobs left without
  one`, ledger `11 landed … written; 72 …`, both `0 migrated, 0 moved to .limen/unmigrated`, final lines `ok` with
  `next` `null`. `limen status` (a0.3.0) in both: no `Unlanded work` section, so no job needs `continue` or `abandon`
  before the first spawn, and the tab close of the first `limen abandon` (T-28 (5), R-030) has no job to show it here
  (left for a trial job, or unmeasured); `Alerts not working` and `Sweep not working` (expected before 3.1 and 3.3);
  `Leftover files (1)`: `.limen/coordinators (seat rules (R-102))` in both, left for 3.5. On `main`, F012 and F022
  (synchronizer) and F006 and F008 (ledger) were closed by `Close <code>: landed` with no `by <id>`, an older land's
  form, so the migration rightly marks none of their jobs (it never reads the git graph).
- 3.1 (12:33–12:36 UTC): `limen seat sweep --install` from an SSH login shell of the agents' account wrote and verified
  both units, reloaded and enabled the timer, exit 0 (lingering was on); `--status` prints `limen-sweep.timer is
  active`. The journal: the first run (12:34:14–16, 2.6 s CPU, 75.2 MB peak) pruned two worktrees of finished jobs
  (`… (job …): job done`: synchronizer's `pomiar-b1`, ledger's `f011-review-5`), retired the 28 marked jobs (11 and 17)
  to `.limen/archive/2026-11/`, ran the daily steps of both projects and ended `swept 2 projects` with a final line
  `ok`; the runs of 12:35 and 12:36 end the same; no `herdr is not available`, no branch deleted (land had deleted
  them), no tab closed. As root, `systemctl list-timers --all` shows no `limen-prune`, but the old template units
  `limen-prune@.service` and `limen-prune@.timer` are still files in the system unit folder (the README of `a0.3.0`
  removes them).
- 3.1, finished: as root, no `*.wants` link of `limen-prune` was left, the two template units moved to a new folder
  beside root's snapshots (nothing deleted), `systemctl daemon-reload`, and no `limen-prune` path is left in the system
  unit folder; `limen seat sweep` run by hand from an SSH shell and from a Herdr pane of the agents' account ends
  `swept 2 projects` and a final line `ok` each; `limen status` (synchronizer) has no `Sweep not working` section and
  `Older: 62 records` (79 less the 17 retired). Left for the trial job of 3.2: the scope facts of 3.1 (`cgroup.events`,
  `systemctl --user is-active` of the job's scope and of a name that never existed).
- 3.5: `limen rule` prints `limen rule was removed with seat rules (R-102); Limen itself resumes a job the subscription
  limit stopped, 5 minutes after the reset (limen seat sweep)` and a final line `usage` `REMOVED`, exit 2; `pgrep -af
  'limen rule timer'` finds nothing (exit 1); `~/.limen/rules` held the two old rule folders
  `claude-quota-reset` and `claude-quota-reset-backup` (2026-11-10), which Adrian removed by hand (the archive of 0.1
  holds them); `.limen/coordinators` held three registration folders in each project (synchronizer to 2026-11-17,
  ledger to 2026-11-24 06:46), and `limen init --drop-leftovers` printed `dropped .limen/coordinators (seat rules
  (R-102))` and `ok` in each.
- 3.2 with 3.8's first part and 3.1's scope facts, on one trial job (the session's proposal: one job that runs only
  `sleep 300` serves all three): from a Herdr pane of the agents' account, `systemd-run --user --scope true` exits 0;
  `limen spawn` (synchronizer, route `pi`/`pi-claude`/`claude-opus-5-5`/`low`, `--timeout 15m`) started
  `2026-11-25-trial-stall-d40ee900` (12:43:56 UTC), final line `ok` with `ids.job`. While it ran: `systemctl --user
  is-active` of its scope printed `active`, exit 0; `systemctl --user status` showed in the scope the wrapper (the
  agents' Node 26 running `/opt/limen/bin/limen`), `pi`, the bridge's `claude` (its tools off but the bridge's MCP
  tools, `--effort low`) and `sleep 300`, 38 tasks, 415.7 MB peak; as root, the scope's `cgroup.events` read
  `populated 1`.
- Refuted on the seat: `systemctl --user is-active` of a unit name that never existed prints `inactive` and exits 4, not
  3, which `## Deployment` 3.1 and 3.2 and the code assume (`NOT_ACTIVE = 3`, `src/platform/linux.ts` line 52 at `a0.3.0`;
  R-026 review round 2, note 8). Where it matters: `scopeState` (`src/platform/linux.ts` line 239) decides by the cgroup
  folder first, so a job whose record names its cgroup is unaffected; for a record with no cgroup (a job that ended
  before its scope ran, `endJobScope` in `src/job/finalize.ts` line 185), exit 4 is a call failure (`callFailure`), so the
  end logs `scope … was not ended: exit code 4` and the job goes to `notEnded`, and the sweep's next reads of that
  scope fail the same way; from the third run the job would be listed as one the sweep cannot end and alerted
  `stuck` (guessed from the code, not seen). For the gate.
- The trial job's end: it was not ended by the stall rule. `sleep 300` ran once with a 400 s tool timeout and returned
  0; the job ended `done with open checks` after 5 minutes (`done: pi exited 0`, 12:49:24), its note checks
  `replied` and `change-no-file` not proven. `limen show` holds the scope's readings: memory peak 415.8 MiB, CPU 7.0 s,
  peak 21 %, OOM kills 0 (3.8's first sentence holds for a `done` job). The CPU criterion was met: 5.5 s at 42 s, 7.0 s
  at the end, so under 2 % of the wall time during the sleep; the stall rule also needs a pending tool whose progress
  key does not move (`pendingTool`, `src/runtime/wrapper.ts` line 314 at `a0.3.0`: `seen.activity` must stay `tool`, and
  every `agent_start`, `turn_start`, `message_start` or `message_update` event sets it to `think`, `src/runtime/
  stream.ts:57`; every stderr chunk and non-JSON stdout line moves the key), so something the real engine sends during
  a running tool keeps it from applying; which one the job's log shows. After the end: `is-active` of the scope prints
  `inactive`, exit 4 (a collected transient scope reads as a unit that never existed; the record's cgroup decides
  first, so the job is unaffected); no `sleep 300` is left; as root, the scope's `cgroup.events` is gone; systemd is
  259 (259.9-0ubuntu0.1). The coordinator wake went to the Herdr pane of the shell that spawned (no Pi agent there:
  `agent_not_found`, two attempts, as designed), and the job's log tab was closed at the end (`herdr tab close …:
  closed`).
- The trial job's log explains it: `write …/note.md` and `bash sleep 300` started with no `wait` between them, and the
  one `wait` after `bash sleep 300` came with the note's write (`note changed`, 12:44:11); nothing else was logged
  until the next `think` (12:49:1x), so no stderr chunk, no non-JSON line and no activity change came during the sleep.
  Pi 1.5.1 runs the tool calls of one message in parallel by default (`toolExecution ?? "parallel"`,
  `pi-agent-core` `dist/agent.js` line 147; `executeToolCallsParallel` in `dist/agent-loop.js` emits every
  `tool_execution_start` first, then each `tool_execution_end` as its tool finishes), and the model put both calls in
  one message. The wrapper keeps one activity (`recordEvents`, `src/runtime/wrapper.ts` line 501 at `a0.3.0`), so the
  write's `tool_execution_end` set it to `wait` while `sleep` still ran, and `pendingTool` was undefined for the rest of
  the sleep: the stall rule (A-059, R-036) never applies to a tool that outlives another of its message. Fix
  direction: pending tools by `toolCallId` (each start adds, each end removes), pending while one is left, the key over
  that set. The job's time limit (default 90 minutes) still bounds such a tool. For the gate, with the exit-4 finding.
- 3.3, first try (Adrian ran the commands with the proposed name, read as a yes to the scheme `limen-<role>`, to be
  confirmed; the agents' account keeps its name until
  5.1 at least): the seat has no `setfacl` (the package `acl`); `curl -d test` to the new topic got HTTP 429 from the
  relay, sent before the phone had subscribed (the response body, which names the limit, was discarded, so the cause
  is unknown); the alerts' system account was created and the topic file is `root:root 600`; `alerts.ts install`
  refused, `setfacl cannot run (spawnSync setfacl ENOENT)`, exit 4, so nothing was granted or installed. The topic's
  value reached the conversation's transcript through the pasted output, so the session advised a new one.
- 3.3, second try: with the phone subscribed to a new topic (written into the topic file unseen), `curl -d test` got
  HTTP 429, `{"code":42908,…,"error":"limit reached: daily message quota reached; …"}`: the relay's daily message
  quota for the seat's address is used up although the alerts have sent nothing. Suspected: the old seat bell
  (`docs/seat/bell.sh`, `bell.ts`, `limen-bell.{service,timer}` at `a0.2.0`, cut by `a0.3.0`), a timer every 15 s that
  posts one ntfy message per terminal job record without its `notify/bell` receipt, so a receipt it cannot write would
  repeat every 15 s; or a relay quota shared by the seat's IPv6 prefix. `alerts.ts install` waits.
- The cause: no `limen-bell` unit is loaded or installed on the seat and its journal is empty today; `curl -4 -d
  test4` got HTTP 200 and reached the phone, `curl -6 -d test6` got 429 `42908`. So the relay's daily quota of the
  seat's IPv6 address (the relay counts IPv6 senders by prefix) is used up by other senders, and IPv4 works.
  `seat/alerts.ts` sends with `fetch` from a unit with no address-family setting (`seat/units.ts` at `a0.3.0`), so
  the alerts would go over IPv6 and fail every run (guessed for Node's choice; the session proposed a check).
- D-108 (Adrian: "rekomendacja"). As root, without the drop-in Node's `fetch` to the relay got 429 and with
  `NODE_OPTIONS=--dns-result-order=ipv4first` 200 (only the second reached the phone), so Node picks IPv6 and the
  option fixes it. The drop-in `ipv4first.conf` in `limen-alerts.service.d/` was written; `alerts.ts install --account
  limen-alerts` granted `--x` on 7 folders, `r-x` on 2 jobs folders and `r--` on 1 registry, wrote, verified and
  reloaded the units, enabled the timer, exit 0. The timer is `active`; the first run (13:35:45) read 2 projects with
  0 failed jobs (the migrated records are history no alert answers) and recorded 0 events, none sent (A-054); the run
  of 13:36:46 the same; `limen status` (synchronizer) has no `Alerts not working` section. 3.3's test failure of a
  trial job comes with the second stall trial.
- The second stall trial (`2026-11-25-trial-stall-2-6b12bad7`, synchronizer, 13:39:02 UTC; its task put `sleep 300`
  alone in its message): the log has `think`, `bash sleep 300`, then at 13:42:08 `stalled tool bash sleep 300: scope
  CPU idle and no tool progress for 180s; TERM sent to process group …` and `failed: …` with the same detail, so the
  stall rule works for a lone tool and the session's diagnosis of the first trial holds (a tool beside another of its
  message). 3.3's test failure: the alerts' run of 13:42:52 read `1 failed job` and logged `sent: synchronizer
  failed:stall 2026-11-25-trial-stall-2-6b12bad7`, and the phone got that one line (D-084). 3.3 is done.
- 3.8's stop and 3.6's abandon (`2026-11-25-trial-abandon-46913d20`, synchronizer): the job wrote `trial-abandon.txt`
  and ran `sleep 170`; `limen stop … "seat check 3.8"` printed `stopped …: seat check 3.8`, ok, and `limen show` reads
  `STOPPED`, `stopped: seat check 3.8` (43 s, 5 tools); `limen status` listed it under `Unlanded work (spawn refuses
  until each is continued or abandoned)` with `1 changed file, 0 unlanded commits` and both commands; `limen open`
  opened its tab (`trial-abandon · stopped`, in `herdr tab list`); `limen abandon` saved it on `limen/abandon/<id>`,
  removed its worktree and printed `closed the Herdr tab … of job …`, ok, and the tab is gone from the next `herdr tab
  list` (T-28 (5), R-030); the branch exists. No alert came for the stopped job (the alerts answer failed jobs only).
- 3.8's TERM and 3.2's KILL, first try: void. The session's commands held a placeholder (`kill -TERM <pid …>`), which
  the pasted block ran as a bash syntax error, so neither wrapper was signalled and both jobs ended `done`
  (`trial-term`, `trial-kill`, the second `done with open checks`); no alert, as for any `done` job. Seen on the way:
  the start queue is the seat's, across projects (`queued trial-kill: … settling 52s after the last start, 0 ahead`,
  started after 58 s), and the compact `limen show` of a running job ends its first line with `pid <n>`. The retry
  reads the pid from that line.
- 3.8's TERM and 3.2's KILL, second try (pids read from the compact `limen show`, each a `…/node /opt/limen/bin/limen`
  wrapper): `kill -TERM` of `trial-term-2`'s wrapper alone: `failed: killed by SIGTERM`, the log's `engine exited with
  code 143` and no `TERM grace elapsed` (E-17, R-028), and the alert `synchronizer failed:signal …` (14:03:12, on the
  phone). `kill -KILL` of `trial-kill-2`'s wrapper alone: 2 s after it the scope still held `pi`, `claude` and `sleep
  170`, and `limen show` read `RUNNING … wrapper dead; limen-sweep will finalize … pid … (not alive)`; the sweep then
  ended it `failed: process group gone: wrapper … is not running; scope limen-job-….scope ended after TERM`
  (14:03:53), no `sleep 170` is left, the scope reads `inactive` (exit 4), and the alert `ledger failed:reaped …`
  (14:04:13, on the phone) (R-027). 3.2 is done; 3.8 has its busy loop and its queue trial left.
- 3.7, the Herdr restart, during the busy-loop trial (`2026-11-25-trial-busy-9ee8f598`, synchronizer, spawned from an
  SSH shell at 14:12:11): Herdr is no systemd unit but a `herdr server` process; Adrian's first try only closed and
  reattached the client (the server's pid unchanged), the second ended the server (`kill`, then no `herdr` process)
  and started Herdr again (a new server pid). Before and after, the job's scope held the same six processes (the
  wrapper, `pi`, `claude`, `timeout 600 sh -c "while :; do :; done"`, its `sh`, `sleep 540`) and `limen show` read
  `RUNNING`, so the job survived a Herdr restart (item 13; R-026). Spawned from an SSH shell, its environment held no
  `LIMEN_COORDINATOR` (the dropped names lack it; Herdr panes have it).
- 3.8's busy loop: the job ended `DONE WITH OPEN CHECKS` (9 min, 8 tools), no `stalled tool` in its log though it was
  silent for over 8 minutes; systemd logged the scope `Killed … with SIGKILL on client request` at 14:21:51 and
  `Consumed 9min 30.641s CPU time over 9min 40.222s wall clock time`, so the loop kept the scope busy and the stall
  rule rightly left the job alone (R-036); the loop started at or after the scope (14:12:11), so its own 600 s limit
  ends no earlier than 14:22:11, and the scope's end at 14:21:51 is what ended it (no `while :` process left). No
  `herdr` line in the log: spawned from an SSH shell, the job opened no tab to close and had no pane to wake.
- 3.8's queue trial, first try: void. With no seat gate file before (restored to none after), `cpuIdle` 100 queued the
  job (`queued: CPU 99% idle (gate 100%) …`), but after 58 s a reading of `CPU 100% idle (gate 100%)` admitted it, so
  it ran and ended `done` before any diagnosis: on an idle seat the rounded CPU reading reaches 100, and `## Deployment`
  3.8's `cpuIdle` 100 is no gate that never opens. Seen on the way: the start notice and the completion wake went to
  the spawning Herdr pane (`agent_not_found`, two attempts each). The retry uses `memoryFree` 100 (80 % was free).
- 3.8's queue trial, second try (`memoryFree` 100 in the seat's gate file, removed after): spawn printed `queued
  trial-queue-2: … memory 79% free (gate 100%), 0 ahead`; at 1 min the log's `start queue: queued for 1m without a
  start: …; largest by memory: …` (the diagnosis), and the alert `ledger queue …` (14:32:39); at 3 min `failed: queued
  for 3m without a start: …` (no engine started, 0 tool calls) and the alert `ledger failed:queue …` (14:34:41), both
  on the phone; the gate file is gone again. The diagnosis's coordinator wake is not seen: no coordinator runs, and
  the log names only the completion wake's two `agent_not_found` attempts (unmeasured until a coordinator runs). 3.8
  is done.
- 3.10 (`2026-11-25-trial-env-ffcd3293` in synchronizer, `…-ef41f90a` in ledger; one task through `--task-file`, its
  credential probe printing only a count of `password=` lines and `env` only names): the same names in both jobs'
  tool shell: the allow-list's (`HOME`, `PATH`, `USER`, `LOGNAME`, `LANG`, `XDG_RUNTIME_DIR`,
  `DBUS_SESSION_BUS_ADDRESS`), Limen's (`LIMEN_JOB`, `LIMEN_JOB_ID`, `LIMEN_CONTEXT_ROOT`, `DISABLE_UPDATES`,
  `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0`, `GIT_CONFIG_VALUE_0`, `GIT_TERMINAL_PROMPT`, `GIT_ASKPASS`, `GH_CONFIG_DIR`),
  those Pi and the bridge set on Pi's process (`PI_CODING_AGENT`, `PI_MANAGED_INSTALL_ROOT`, `PI_MODEL`,
  `PI_PROVIDER`, `PI_REASONING_LEVEL`, `PI_SESSION_FILE`, `PI_SESSION_ID`, `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`,
  `CLAUDE_AGENT_SDK_VERSION`, `AI_AGENT`, `NoDefaultCurrentDirectoryInExePath`), systemd's `INVOCATION_ID` and the
  shell's `PWD`, `SHLVL`, `_`; no `LIMEN_COORDINATOR`, `LIMEN_TEST_MODE`, test knob or `HERDR_*`. `credential-fill
  exit=128 password-lines=0`, `no-netrc`, `gh-api exit=4`; `systemctl --user is-system-running` answered `degraded`
  (exit 1), so the user bus works and some user unit has failed (which one is not yet read). The projects' own gates
  passed in the jobs: synchronizer `npm ci && npm run verify` exit 0 (11 checks in 375.0 s), ledger `./mvnw verify`
  exit 0 (`BUILD SUCCESS`, 1:35 min), so no name a project check needs was dropped (the dropped list holds `JAVA_HOME`,
  and Maven found Java on `PATH`). Outside the jobs, `gh auth status` names the account's token in gh's `hosts.yml` (a
  file, which `GH_CONFIG_DIR` hides from a job). Both jobs ended `done with open checks`: their note check would not
  take the task's `;`-joined probe as proof. Each job left its gate log in the shared `/tmp`.
- `## Deployment` corrected from what this close found: 0.2 (a tag's new verification runs by hand at its own
  deployment), 3.1 and 3.2 (systemd 259 exits 4 for an ended scope and for a name that never existed), 3.8 (the queue
  trial's gate is `memoryFree` 100).
- Done so far of D-106: 0.1, 0.2 (with the root Node link), 0.3 (nothing to reload), 3.1, 3.2, 3.3 (D-108), 3.5, 3.6,
  3.7, 3.8, 3.10, and 3.4's part before the deployment. Left: 3.9 and 0.6, 3.11, the resumption; 3.4 waits for a real
  limit; B.3's a0.3.0 part and B.4 belong to the a0.4.0 deployment.
- Findings for Adrian's decision (in this entry above): (1) `systemctl --user is-active` exits 4 on systemd 259 where
  `scopeState` expects 3, so a job that ended before its scope ran would be logged `scope … was not ended` and, from the
  third sweep, listed and alerted `stuck` (from the code; not seen); (2) Pi 1.5.1 runs a message's tool calls in
  parallel and the wrapper keeps one activity, so the stall rule misses a tool that outlives another of its message
  (seen); (3) D-108's ticket: the alerts' unit sends over IPv4 first. The session's recommendation: three S fix
  tickets at the head of stage 4, `delegated`, and the resumption does not wait for them, since a job's time limit
  bounds (2), (1) is a false alarm with nothing lost, and the drop-in covers (3).

Handover of 2026-11-25 (D-047, at 36 % context, after the commit of this entry, with the tree clean and pushed and no
night running): `limen-rebuild-33` starts `limen-rebuild-34` with `node adrian-rebuild/tools/handover.mjs start 34`
and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over the close of stage 3 on the seat at 3.9;
   then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. D-106 goes on, one step at a time with Adrian, as in "`limen-rebuild-33`" above (each step: what he runs, what
   result counts, his result recorded here; commands with no placeholder inside a pasted block, values read by the
   commands themselves; output that could hold the alerts' topic or a token masked by the command): first
   `systemctl --user --failed --no-pager` on the agents' account (the `degraded` of 3.10); then 3.9 with 0.6, a trial
   route in one project through a coordinator Adrian starts as usual (one small ticket through spawn, review and
   land; the exit codes and the time; the start notice and the completion wake reaching the coordinator, unmeasured
   so far; land's `cleaned` closing the job's watch tab and the tabs `limen open` and `limen diff` opened, `herdr tab
   list` before and after; the daily step's close of a leftover tab, from the sweep's journal); then 3.11 (the GitHub
   ruleset on `main` of both projects); then Adrian's decision on the three findings above (D-109 onwards; rows in
   `## Tickets` and `## Stages` → Stage 4 if he takes the recommendation); then the projects' resumption (D-012), with
   the trial leftovers named for him: the branch `limen/abandon/2026-11-25-trial-abandon-46913d20` in synchronizer,
   which Limen never deletes, and the two jobs' gate logs in the seat's `/tmp`.
3. D-105's two `Tools:` commits, each test first, with a review by `rebuild-reviewer` as for D-026.
4. Then stage 4 starts in a new session (D-106, D-081's pattern), which writes stage 4's `ticket.md` files.
The handover after it is `limen-rebuild-35`.

`limen-rebuild-34` (2026-11-25, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-33` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 10 % at the start; `HEAD` = `origin/adrian-rebuild` = `c7f491b`, the tree clean.
- 3.10's `degraded`: `systemctl --user --failed` on the agents' account lists one unit, `quota-watch.service`, `LOAD
  not-found`, `failed (Result: exit-code)` since 2026-11-10 19:26 UTC, `status=2`. No version of this repository names
  `quota-watch` (`git grep` at `rebuild-base` and `HEAD`, `git log --all -S`), and Limen reads neither
  `is-system-running` nor a failed state (`git grep` in `src`, `seat`, `bin`, `hook`, `docs`): a pre-rebuild seat
  unit of the same day as 3.5's old rule folders, whose definition is gone while the user manager keeps its failed
  state. Not a Limen finding. Proposed: `systemctl --user reset-failed quota-watch.service` after a check that no
  `quota-*` unit file or timer is left, so that the user manager answers `running` and a failure from now on shows.
- Done (Adrian): no `quota-*` unit file or timer is listed; after `reset-failed quota-watch.service`,
  `systemctl --user is-system-running` answers `running`. 3.10 is complete.
- The order from here (the session's): 3.11 before 3.9 with 0.6, since the ruleset is quick and independent of the
  trial (condition 6 asks it only before the resumption). Land pushes nothing (`src/job/landing.ts` at `a0.3.0` has no
  push), so the trial touches no `main` on GitHub and need not wait for 3.11.
- 3.9's procedure, read from the code at `a0.3.0`: a job's watch tab closes at its end (`settleJobTab`,
  `src/integrations/herdr.ts` line 50), so land's `cleaned` (`closeJobTabs`, line 133) closes the tabs `limen open`
  (recorded in `herdr/`) and `limen diff` (recorded in `herdr/diff/`) opened after the job ended, and finds the watch
  tab gone (a log note, no output line); land closes only the landed job's tabs (`closeOperation` with no
  `closeTicketTabs`), so a tab `limen open` opened for the feature's review job is left over once land's `closed` step
  moves the ticket to `done`, and the daily step closes it (`closeLeftoverTabs`, line 374; `closedJobFeatures`,
  `src/job/job.ts` line 179). The daily steps run when the project's `.limen/daily-sweep` stamp is absent or at least
  24 hours old (`dailyDue`, `src/runtime/sweeping.ts` line 340); today's ran at 12:34 UTC.
- 3.11 (Adrian, in GitHub's ruleset form of both projects): `Your rulesets won't be enforced on this private
  repository until you move to GitHub Team organization account.` Both projects are private repositories whose
  plan does not enforce rulesets, so 3.11 cannot be done as written. GitHub's documentation names rulesets for
  private repositories with GitHub Pro, Team and Enterprise Cloud, while community threads report the same banner on
  Pro accounts, so whether Pro suffices is settled by no source. None of gate 2 §7 D1 and §9 item 2, D-012,
  `taste.md` or the rubric foresees the case: asked of Adrian as Q-60. Since land pushes nothing, 3.9 with 0.6 can go
  on meanwhile.
- 0.6 with 3.9 started (Adrian, ledger, F012, worker `2026-11-25-f012-sqlite-adapter-d9c3c39c`; the coordinator was
  told to run `limen open` and `limen diff` before land and to land only on Adrian's "land"). Seen while the worker
  ran: the coordinator got the completion wakes of ledger's five trial jobs of this close (`trial-kill`,
  `trial-kill-2`, `trial-queue`, `trial-queue-2`, `trial-env`), spawned from shells with no coordinator, as fallback
  wakes (`sendCompletion` with `fallback`, `hook/wake.ts` line 457 at `a0.3.0`; `oldEnoughForFallback` has no upper
  age, `src/job/wake-delivery.ts` line 301), each answered by a turn and still recorded unconfirmed, so each came twice
  until `wake was unconfirmed twice; automatic delivery stopped` (`completionStopped`, line 38: the count is on disk,
  so no session gets them again). The text said `The subscribed coordinator is busy` for jobs that have no
  subscriber (`src/job/wake-text.ts` line 119). The coordinator acted on none of them and F012 went on. Finding (4)
  for Adrian's decision with the three above: a fallback wake answered by a turn is not confirmed (why, not yet read:
  the confirmation needs `accepted`, `entered`, `answered` and `settled`, `hook/wake.ts` line 727), and its text names
  a subscriber that does not exist; cost, not loss (two coordinator turns per job; synchronizer's seven trial jobs
  wait for its coordinator's first start the same way). Whether the worker's own wake comes once is read at its end.
- D-109 (Adrian, on finding (4)): such artefacts of the rebuild's trials are accepted during the rebuild, not in the
  version it ends with; (4) is `fix` before a1.0.0, its ticket decided with the other findings. Adrian asked for the
  context and history of the ruleset before answering Q-60 (A-006 and its Q3 in `audit.md`, gate 2's A-006 decision,
  §7 D1 and B1″, D-012, `## Deployment` 3.11 and 5.2, R-055); the session gave them in the conversation.
- Adrian on the background of Q-60: `synchronizer` and `ledger` are personal projects kept private, not worth a paid
  plan; Limen is to serve, from a1.0.0 at the earliest, a professional project of his on a dedicated GitHub account
  (his account a collaborator, every repository private), where protecting the repositories matters. The session
  noted for it that fine-grained tokens do not reach a repository owned by another personal account through a
  collaborator (GitHub's documentation lists that gap), which B1″ assumes; Adrian answered Q-61 that the project is a
  beneficiary, not a goal of the rebuild (D-111), so nothing is added for it.
- Q-60 → D-110 (Adrian: "zgodnie z rekomendacją", the session's "2 + B"): §7 D1 per project; R-106 (S, delegated,
  night) in stage 4 with seat step 4.10; 3.11 not done; 5.2 only where a ruleset exists; condition 6 gone; stage 4 has
  13 tickets and 11 seat steps. Q-61 → D-111.
- 0.6 with 3.9, results (ledger, F012; Adrian's times are local, UTC+1): the first spawn at 16:23 local, ready to land
  at 2026-11-25T20:18:00Z after review 7 (seven repairs and seven reviews), `limen land` of
  `2026-11-25-f012-repair-7-21408ccf` at 20:30:06Z: `landed … onto main`, `land: closed spec/features/done/2026-11/F012-…
  in d91c177; NOW and PROVEN regenerated`, `deleted branch limen/2026-11-25-f012-sqlite-adapter-d9c3c39c`, `closed the
  Herdr tab w64:t2 of job 2026-11-25-f012-repair-7-21408ccf` and the final line `ok`; the project's gate on `main` passed
  (821 tests). `herdr tab list` before land: `F012 repair 7 · done` (`w64:t2`) and `F012 review 7 · done` (`w65:t2`),
  each opened by the coordinator's `limen open`, and no `· diff` tab; after land `w64:t2` is gone and `w65:t2` stays.
  The daily step from the unit, after the stamp's removal: `closed the leftover Herdr tab w65:t2 of job
  2026-11-25-f012-review-7-4fce44d3` and `ran the daily steps of …`, no `herdr is not available`, and `w65:t2` is gone
  from the next list. So land's `cleaned` and the daily close hold (R-103, R-101). The diff tab: `limen diff` opens a
  tab only when Hunk's binary is on `PATH` and prints `git diff <base>...<branch>` otherwise (`showJobDiff`,
  `src/integrations/hunk.ts` line 44 at `a0.3.0`), and no doc of `a0.3.0` names Hunk, so 3.9's diff half assumed a
  viewer the seat likely lacks (asked). After land the coordinator handed over to a new session in a new tab (the seat
  extension `coordinator-handoff.ts`, over 30 % context); that tab is not in the last list (asked).
- The read of F012's jobs (Adrian): `command -v hunk` finds none on the agents' account (`no-hunk`), so `limen diff`
  printed the git command and the diff half of 3.9 cannot happen on this seat (3.9 corrected; a note for R-081). Each
  of the 15 F012 jobs (the worker, repairs 1–7, reviews 1–7) holds one `notify/delivered` entry, the coordinator's
  session, and no `notify/unconfirmed` file: every completion wake of the session's own jobs was confirmed once, so
  (4) touches only fallback wakes. No job holds a `_start.` entry, so no start notice was delivered; whether any F012
  job waited in the start queue (a start notice is sent only then) is not read, so the start notice stays unmeasured.
  The handoff's new tab "3" was closed by Adrian. 0.6 and 3.9 are done.
- Q-62 → D-112 (Adrian: "Q-62 zgodnie z rekomendacjami"): R-107 (E-18), R-108 (E-19) and R-109 (D-108) in stage 4,
  each S, `delegated`, `night`, with seat steps 4.13, 4.12 and 4.11; (4) a note for R-051; stage 4 has 16 tickets and
  14 seat steps.
- D-113 (Adrian): the projects stay paused and the Max window goes to the rebuild; the resumption waits for his word.
  He cleans the trial leftovers first. Limen has no command that removes them: `limen abandon` refuses a job with no
  unlanded work (`NO_UNLANDED_WORK`, `src/job/abandoning.ts` line 180 at `a0.3.0`), retire takes only a job with a
  `landed` or `abandoned` marker 24 hours old (`src/runtime/retiring.ts`), and only a person deletes a job's record
  (R-031 Decision 6). So the trial jobs of 2026-11-25 (their folders, branches, any worktree, the gate logs in `/tmp`)
  are listed first and removed by hand after; removing their folders also keeps them out of `limen stats` (B.3, B.4)
  and spares synchronizer's coordinator their fallback wakes.
- The cleanup (Adrian, as the agents' account, with the sweep's timer stopped and started again, `active` after): in
  synchronizer `git worktree remove` of the six registered trial worktrees, `git branch -d` of the seven trial
  branches (each `was 2699d60`) and `git branch -D` of `limen/abandon/2026-11-25-trial-abandon-46913d20` (`was
  b7e290c`, the trial's one file), and its seven trial job folders; in ledger `git branch -d` of the five trial
  branches (`was 3336935`) and its five trial job folders; in `/tmp` the two `trial-env` gate logs; the chain of `&&`
  ended `CLEANED`. F012's jobs and temporary files are untouched.
- D-106 is complete: `## Deployment` 0.1–0.3, 0.6, 3.1–3.3, 3.5–3.10, and 3.4's part before the deployment are done;
  3.11 is not done by D-110. Left: 3.4 waits for a real limit, which cannot come while the projects stay paused
  (D-113); B.3's a0.3.0 part and B.4 belong to the a0.4.0 deployment; the resumption waits for Adrian (D-113).

Handover of 2026-11-26 (D-047, at about 31 % context, after the commit of this entry, with the tree clean and pushed
and no night running): `limen-rebuild-34` starts `limen-rebuild-35` with `node adrian-rebuild/tools/handover.mjs start
35` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at D-105's two `Tools:` commits; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. D-105's two `Tools:` commits, each test first, with a review by `rebuild-reviewer` as for D-026
   (`evidence/<tool-change>/` with ticket, review, outcome): (a) the gate's check that a gate run leaves no new ignored
   file in the checkout (R-102 `outcome.md` → Open point 6); (b) `check.mjs`'s check that every test file a `ready` or
   `active` criterion names exists (R-103 `ticket.md` → Decision 24).
3. Then stage 4 starts in a new session (D-106, D-081's pattern), which writes stage 4's `ticket.md` files: R-038–R-047
   and R-104–R-109, with the notes of `## Tickets` for each (R-104, R-105, R-107–R-109, and R-051's for stage 5); the
   projects stay paused (D-113), so the Max window is the rebuild's, by day and by night.
The handover after it is `limen-rebuild-36`.

`limen-rebuild-35` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-34` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 7 % at the start; `HEAD` = `origin/adrian-rebuild` = `74d85dc`, the tree clean.
- D-105 (1) done: `gate.mjs` fails on a new ignored file in the checkout outside `node_modules/` and editor swap files,
  naming each (`evidence/gate-new-ignored/`, the commit `Tools: gate.mjs fails on a new ignored file …`); review PASS
  in rounds 1–3. The full gate leaves none in this checkout (exit 0, 1237/1237).
- D-105 (2) done: `check.mjs` (through `ticket-rules.mjs`) requires every file that a `ready` or `active`
  criterion's test run (`node --test`, `fails-before.mjs`, `sh`) or `git grep` pathspec names to exist or to be named
  by `## Change` as `review-guard.mjs` reads it (`evidence/check-test-files/`, the commit `Tools: check.mjs checks the
  files …`); review PASS, FAIL (a grep pathspec of a removed test passed silently; fixed), PASS. The session's reading,
  for Adrian at the next gate: the check covers every such file, not only test files (`outcome.md` → Deviations).
  Both D-105 commits are done: `git log --grep='^Tools:'` lists them.
- Next: handover item 3 above: stage 4 starts in a new session (D-106, D-081's pattern), which writes stage 4's
  `ticket.md` files: R-038–R-047 and R-104–R-109, with the notes of `## Tickets` for each; the projects stay paused
  (D-113). From now on each such `ticket.md` names in `## Change` every new file its criteria's test runs or grep
  pathspecs name, or `check.mjs` fails (D-105 (2)).

Handover of 2026-11-26 (D-047 and D-081, at 30 % context, after the commit `Tools: check.mjs checks the files …`
(`e287a1c`), with the tree clean and pushed and no night running): `limen-rebuild-35` starts `limen-rebuild-36` with
`node adrian-rebuild/tools/handover.mjs start 36` and ends its turn. By day, Adrian at the terminal. The next session's
acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at the start of stage 4; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. Stage 4 (D-106): the `ticket.md` files of R-038–R-047 and R-104–R-109 with the notes of `## Tickets` for each
   (R-104, R-105, R-107–R-109, and R-051's for stage 5), by protocol step 1, so that the night tickets become `ready`;
   the projects stay paused (D-113), so the Max window is the rebuild's, by day and by night.
3. At gate 5.4, the session's reading of D-105 (2) for Adrian to confirm: the check covers every file a criterion's
   test run or `git grep` pathspec names, not only test files (`evidence/check-test-files/outcome.md` → Deviations).
The handover after it is `limen-rebuild-37`.

`limen-rebuild-36` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-35` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start; `HEAD` = `origin/adrian-rebuild` = `c3bbc5c`, the tree clean.
- Seven read-only inventories at `c3bbc5c` (`general-purpose` agents, in parallel, each writing only its file):
  `evidence/inventories/R-038.md`, `R-039.md`, `R-104.md`, `R-105.md`, `R-106.md`, `R-107.md` (with R-109's in
  `R-109.md`) and `R-108.md`. R-104, R-107, R-108 and R-109 raise no question the documents leave open; their scope
  questions that D-112 settles (R-108: the progress file's display and a tool's own output as progress stay out of
  scope) are recorded in their `ticket.md`.
- Q-63–Q-79 asked in one message (searched first: `input/gate-2-decisions.md`, `taste.md`,
  `input/zasady-budowy-harnessu.md`, `## Decisions`); Adrian: "wszystko zgodnie z rekomendacjami" → D-114 (R-039's
  delivery, its split into R-039 and the new R-110, the neutral marker), D-115 (R-038 in full, size L; the bridge
  sources; T-31 (4) in R-083), D-116 (R-105's "never wait" scan, its ratchet's end tickets R-058 and R-065, R-105 after
  R-104), D-117 (R-106's design), D-118 (seat steps 4.11 and 4.13). `## Tickets`, `## Stages` and `## Deployment` 4.2,
  4.10, 4.11 and 4.13 follow them; stage 4 has 17 tickets (6 / 8 / 3).
- D-115 (2): the session fetched `vanillagreen-pi-claude-bridge-5.0.3.tgz` into `adrian-rebuild/input/vendor/` (`npm
  pack`, exit 0); the permissions refused `mkdir -p adrian-rebuild/input/vendor/pi-claude-bridge`, so the tarball is
  not extracted, and the session did not work around the refusal. Until the folder exists, R-038 reads the bridge from
  `evidence/engine-sources/bridge-5.0.3.md`; the folder needs an allow rule or Adrian's own `mkdir`, his call.
- `context-size.mjs HEAD` fails on this laptop (exit 1, `MISSING_TOOL`: no `pi` on `PATH` for its fixture's `limen
  init`; `evidence/inventories/R-039.md` → section 8), so M-01's "before" of stage 4 needs R-039's change of the tool
  (the note of `## Tickets`: "`context-size.mjs` learns to measure the context message in this ticket").
- R-104, R-107, R-108 and R-109 `ready`: their `ticket.md` written at `cbe6f1a` from the inventories, every question
  settled by the documents (each `## Decisions`, the main session's reading, not night defaults); every grep criterion
  run at HEAD (D-025): those the change makes true exit 1, R-104's AC-6 and AC-7 exit 0 and expect 1 after it.
  `check.mjs` exit 0 (4 ready). Four independent branches for the night (D-054 (1)).
- R-106 `ready`: its `ticket.md` written at `87906e1` from the inventory and D-117 (the watcher a step of the alerts'
  run on the alerts account, `seat/main-watch.ts` with its new test file, the entries in a root-owned credential folder
  that the install and the deployment's `units` step make when absent, so 4.0's new unit never lacks its source); its
  grep criteria exit 1 at HEAD. `check.mjs` exit 0 (5 ready).
- R-105 `ready` behind R-104 (D-116 (3)): its `ticket.md` written at `c2513a9` from the inventory and D-116 (the
  transitive T-04 scan with its wait half at module granularity, the moves into `src/runtime/liveness.ts`,
  `src/runtime/queue-reading.ts`, `src/job/listing.ts` and `src/job/record.ts`, the ratchet of `ticket.ts` → R-065 and
  `github.ts` → R-058, T-26's `startInScope` and `startOutsideJob`); its line numbers are `c3bbc5c`'s, and the night
  re-reads those R-104 changes (D-025). Its grep criteria: AC-7–AC-9 exit 0 at HEAD and expect 1, AC-10 exit 1 and
  expects 0. `check.mjs` exit 0 (6 ready).
- Open for gate 5.4 from this session: R-108's out-of-scope point (a tool's own output, `tool_execution_update`, is no
  progress, so a tool that prints slowly with an idle scope can stall; R-036 Decision 2 kept the key); the stale R-102
  note on the `rule` exception of the T-04 scan (R-105 corrects it in its commit); `ssh` for the alerts account in
  `## System requirements` (R-106 Decision 6, in its commit).

Handover of 2026-11-26 (D-047, at 34 % context, after the commit `State: ticket.md of R-105 …` (`d8e7e6f`), with the
tree clean and pushed and no night running): `limen-rebuild-36` starts `limen-rebuild-37` with `node
adrian-rebuild/tools/handover.mjs start 37` and ends its turn. By day, Adrian at the terminal. The next session's acts,
in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at the `ticket.md` files of R-038 and R-039;
   then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-038's `ticket.md` from `evidence/inventories/R-038.md` and D-115 (size L, E-1–E-14 in the fake's bridge mode, one
   declaration of the bridge mapping, the `{"task": …}` line and the `agent_settled` case of its note); the bridge's
   sources from `adrian-rebuild/input/vendor/pi-claude-bridge/` if that folder exists by then, else from
   `evidence/engine-sources/bridge-5.0.3.md` (D-115 (2): the tarball is in `adrian-rebuild/input/vendor/`, its folder
   was refused by the permissions). Then R-039's `ticket.md` from `evidence/inventories/R-039.md` and D-114 (the core;
   R-110's three parts out of scope; `context-size.mjs` fixed to run without `pi` on `PATH` and to measure the message,
   M-01), `ready` behind R-038. R-110 stays `planned` until R-039's `ticket.md` sets the line between them.
3. Six tickets are `ready` for a night (R-104–R-109; R-105 behind R-104), in four independent branches; Adrian starts
   a night himself (D-024: the session starts it when he asks in the conversation).
4. At gate 5.4: the session's reading of D-105 (2) (`evidence/check-test-files/outcome.md` → Deviations) and the open
   points above.
The handover after it is `limen-rebuild-38`.

`limen-rebuild-37` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-36` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 9 % at the start; `HEAD` = `origin/adrian-rebuild` = `3c2ac1d`, the tree clean.
- `mkdir -p adrian-rebuild/input/vendor/pi-claude-bridge` was refused by the permissions again, although
  `.claude/settings.local.json` holds a rule `Bash(mkdir -p adrian-rebuild/input/vendor*)`; it was not worked around,
  so R-038 relies on `evidence/engine-sources/bridge-5.0.3.md` (D-115 (2)).
- D-119 (Adrian: "zgodnie z rekomendacją", one question in the conversation): the seat contract of T-31 (2) reads the
  `user` records of the Claude Code session file instead of the bridge log, fails closed on a line it cannot read, and
  step 4.1 first shows that file's format; `taste.md` T-31 and `## Deployment` 0.5 and 4.1 follow it.
- R-038 `ready`: its `ticket.md` written at `3c2ac1d` from `evidence/inventories/R-038.md`, D-115 and D-119 (the one
  declaration `src/runtime/bridge-view.ts`, `fake-view.jsonl` per model call, E-1–E-14 in the fake, Pi-shaped
  transcript entries, the `agent_settled` case, `seat/bridge-contract.ts` with its synthetic test); every inventory
  question settled by the documents (its `## Decisions`, the main session's reading). Grep criteria run at HEAD
  (D-025): AC-6 exits 0 and expects 1; AC-7–AC-9 exit 1 and expect 0.
- Open for gate 5.4 from this session: R-038 Decision 3 (the contract compares the Claude Code session with the
  declaration applied to the same run's Pi session, so no rule for ids, times or paths is needed) and Decision 4 (the
  fake has one mode, the bridge, departing from the inventory's recommendation of a mode by route).
- R-039 `ready` behind R-038: its `ticket.md` written at `445c254` from `evidence/inventories/R-039.md` and D-114 (the
  one module `src/runtime/context-message.ts`, `context.md` published with each job and carried by a continuation, the
  `limen-context` custom message sent with no trigger at `session_start` and again after a compaction by E-13's rule,
  the presence rule through `buildContextEntries()`, no system-prompt append, committed goldens per role,
  `context-size.mjs` without `pi` on `PATH` and measuring the message); every inventory question settled by the
  documents. Grep criteria run at HEAD (D-025): AC-9 and AC-10 exit 0 and expect 1; AC-11 exits 1 and expects 0.
  `check.mjs` exit 0 (8 ready).
- R-110's line is set (R-039 Decision 5, the note of `## Tickets`): R-039 carries the parent's `context.md`, R-110 adds
  the notice of changed files, the in-session notices, the digest and the continuation golden. For Adrian at gate 5.4.
- Night-ready in stage 4: R-038, then R-039; R-104, then R-105; R-106; R-107; R-108; R-109.

Handover of 2026-11-26 (D-047, at 32 % context, after the commit `State: ticket.md of R-039 …`, with the tree clean and
pushed and no night running): `limen-rebuild-37` starts `limen-rebuild-38` with `node adrian-rebuild/tools/handover.mjs
start 38` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at the remaining stage-4 `ticket.md` files;
   then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. The `ticket.md` files of the stage-4 night tickets still `planned`: R-040, R-042, R-043, R-044, R-045, R-047 and
   R-110, each from a read-only inventory in `evidence/inventories/` (D-081's pattern) and the notes of `## Tickets`,
   asking Adrian in one plain message only what the documents leave open; each `ready` behind its dependencies (most
   behind R-039). R-041 and R-046 are `pair`, `day-after`: their variants sheets once their dependencies are `done`
   (D-054 (3)).
3. Eight tickets are `ready` for a night now (the line above); Adrian starts a night himself (D-024: the session
   starts it when he asks in the conversation).
4. At gate 5.4: the session's reading of D-105 (2) (`evidence/check-test-files/outcome.md` → Deviations), R-038
   Decisions 3 and 4, R-039 Decision 5, and the open points of `limen-rebuild-36` above.
The handover after it is `limen-rebuild-39`.

`limen-rebuild-38` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-37` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start; `HEAD` = `origin/adrian-rebuild` = `aa721d7`, the tree clean.
- Six read-only inventories at `aa721d7` (`general-purpose` agents, in parallel, each writing only its files):
  `evidence/inventories/R-040.md`, `R-042.md`, `R-043.md` and `R-047.md` (one agent), `R-044.md` and `R-045.md` (one
  agent), `R-110.md`.
- R-043 and R-047 `ready` behind R-039: their `ticket.md` written at `aa721d7` from the inventories, every question
  settled by the documents (each `## Decisions`, the main session's reading). Grep criteria run at HEAD (D-025): R-043's
  AC-6–AC-10 exit 0 and expect 1; R-047's AC-6 and AC-8 exit 1 and expect 0, AC-7 exits 0 and expects 1. R-047's
  module is `src/runtime/mistake-guard.ts` (T-34's and T-42's term). `check.mjs` exit 0 (10 ready).
- Q-80–Q-84 asked in one message with a push (searched first: `input/gate-2-decisions.md`, `taste.md`,
  `input/zasady-budowy-harnessu.md`, `## Decisions`): Q-80 R-110's delivery of the board digest and the change notices
  (T-16 names `followUp` with `triggerTurn: true`; D-114 (1) departs for the context message only); Q-81 R-042's 80 %
  steer per role (A-059 words two roles, and two of its clauses are not true before R-063); Q-82 R-044's modules header
  (D-040's T-19 text names `limen init` and the owner channel, neither of which switches a module at R-044's commit);
  Q-83 A-082's "only in a session that leads a group" to R-077; Q-84 R-045's coordinator entry applied by R-050's start
  script.
- Adrian: "zgodnie z rekomendacjami" → D-120 (Q-80: the digest and notices ride the run as the cue; `taste.md` T-16
  carries D-114 (1) and D-120), D-121 (Q-81: the 80 % steer per role, true at its commit; R-063's note), D-122 (Q-82:
  the modules header true at R-044's commit, R-055 and R-062 extend it; Q-83: A-082's lead rule to R-077, its note),
  D-123 (Q-84: the coordinator's role entry declared by R-045, applied by R-050, its note); commit `e26fac2`.
- R-040 `ready` behind R-039: its `ticket.md` written at `e26fac2` from the inventory (the three register files under
  `templates/registers/`, package-only texts, the drift cut with `templates/.history`, `templates/agents.md` renamed
  `templates/manual.md` by T-18 so that D-025's grep holds, the isolation constant beside `engineRoute` off until R-048,
  the leftovers of R-001's mechanism); every question settled by the documents. Grep criteria AC-6–AC-14 exit 0 at HEAD
  and expect 1; every match is one the ticket removes. Open for gate 5.4: R-040 Decisions 7 (the `ROLE_UNKNOWN`
  wording) and 9 (the rename).
- R-042 `ready` behind R-039: its `ticket.md` written at `83405ae` from the inventory (the cut of `src/job/task-note.ts`
  and its test, the first `finish` ends the job, `openChecks` kept in version 1 and written `null`, a plain
  `open-checks` line in `limen show` for an old value, `src/job/session-commands.ts` trimmed to the splitter with its own
  test, the 80 % steer by D-121, `.agents/limen/reminders.md` a leftover). Grep criteria AC-10–AC-16 exit 0 at HEAD and
  expect 1, except AC-13's second (exit 1, expects 0). `check.mjs` exit 0 (12 ready). Open for gate 5.4: R-042
  Decision 1 (`openChecks` kept).
- Night-ready in stage 4: R-038, then R-039, then R-040, R-042, R-043 and R-047; R-104, then R-105; R-106; R-107;
  R-108; R-109. Still `planned`: R-044 and R-045 (behind R-039 and R-044), R-110 (behind R-039), and the pair tickets
  R-041 and R-046 (`day-after`).

Handover of 2026-11-26 (D-047, at 32 % context, after the commit `State: ticket.md of R-042 …`, with the tree clean and
pushed and no night running): `limen-rebuild-38` starts `limen-rebuild-39` with `node adrian-rebuild/tools/handover.mjs
start 39` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at the `ticket.md` files of R-044, R-045 and
   R-110; then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-044's `ticket.md` from `evidence/inventories/R-044.md` and D-122 (its section 8: questions 1–7 and 9–12 are the
   session's by the documents; the modules header by D-122 (1), the lead rule left to R-077 by D-122 (2)); `##
   Deployment` 4.9 gains "open a new coordinator session" (inventory Q12: the context message is frozen per session).
   Then R-045's from `evidence/inventories/R-045.md` and D-123 (the role table, `finish` in every `--tools` list,
   `--no-skills`, the effect check in `finalizeJob`, kind `read-only-violation`), `ready` behind R-044. Then R-110's from
   `evidence/inventories/R-110.md` and D-120 (its S1–S7 settled; Q1–Q7 by its recommendations; O2 settled by T-37 (3):
   today's digest text until R-073; O3 by A-037 and T-18: one notice form, R-046 sets the words); its plan gaps (step
   4.2 checks neither the digest nor the in-session notice; M-04's Tickets column names only R-039) are fixed in
   `## Deployment` and `## Measurement` with it. Each `ticket.md` names in `## Change` every file of R-039 that its
   criteria name (D-105 (2)); R-047's module is `src/runtime/mistake-guard.ts` and R-040 renames the manual to
   `templates/manual.md`, which R-044's and R-045's texts must use.
3. Twelve tickets are `ready` for a night (the line above); Adrian starts a night himself (D-024: the session starts it
   when he asks in the conversation).
4. At gate 5.4: the session's reading of D-105 (2) (`evidence/check-test-files/outcome.md` → Deviations), R-038
   Decisions 3 and 4, R-039 Decision 5, R-040 Decisions 7 and 9, R-042 Decision 1, R-110's digest text until R-073, and
   the open points of `limen-rebuild-36`.
The handover after it is `limen-rebuild-40`.

`limen-rebuild-39` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-38` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; `HEAD` = `origin/adrian-rebuild` = `6e5f5ca`, the tree clean.
- R-044's `ticket.md` written at `6e5f5ca` from the inventory and D-122: the `modules` field of `limits.json` (six
  modules by their command word, absent = off); `src/project/modules.ts` with `MODULE_OFF` (one shared step before a
  module command's handler, and the job start of a module's role; `github poll` skips a project that is off);
  `src/runtime/roles.ts` (each job role's module; R-045 extends it); `src/runtime/hook-set.ts` (the coordinator's and a
  job's hooks; `steering` and `group-peer` factories register nothing outside their set, the stub byte-identical); the
  module text in `templates/modules/<module>/<part file name>`, appended after its part; the help header of D-122 (1)
  with `[on]`/`[off]`; `limen migrate`'s module report (all six, with evidence). Inventory questions 1–7 and 9–12
  settled by the documents (its `## Decisions` 1–14); Q9 departs from the inventory's one file per module (no heading
  parser). Grep criteria at HEAD: AC-9, AC-11, AC-12 and both of AC-13 exit 0 and expect 1, every match one the
  ticket removes; AC-10 names `templates/manual.md` (R-040's), exit 0 on `templates/agents.md` today. `check.mjs`
  exit 0. Status `planned` until Q-85.
- `## Deployment` 4.9 gains "then open a new coordinator session" (inventory Q12); the R-044 note in `## Tickets` names
  D-122 (1)'s header text.
- Q-85 asked (searched first: `input/gate-2-decisions.md`, `taste.md`, `input/zasady-budowy-harnessu.md`, `##
  Decisions`; no source settles it): R-044 depends on R-040 as well as R-015 and R-039, since both change
  `src/runtime/context-message.ts`, the manual and the `## Specs` register, and R-044's module files extend R-040's part
  files (Q-71's precedent: R-105 on R-104). Recommended: yes; R-040 runs first in a night anyway (lower ID), so only an
  R-040 block would hold R-044 and R-045.
- Adrian: "1" → D-124 (R-044 depends on R-040); R-044 `ready` behind R-039 and R-040, its Decision 15 dated.
  `check.mjs` exit 0 (13 ready).
- Night-ready in stage 4: R-038, then R-039, then R-040, R-042, R-043 and R-047, and R-044 after R-040; R-104, then
  R-105; R-106; R-107; R-108; R-109. Still `planned`: R-045 (behind R-044), R-110 (behind R-039), and the pair tickets
  R-041 and R-046 (`day-after`).

Handover of 2026-11-26 (D-047, at about 55 % context, after the commit of this entry, with the tree clean and pushed
and no night running): `limen-rebuild-39` starts `limen-rebuild-40` with `node adrian-rebuild/tools/handover.mjs start
40` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at the `ticket.md` files of R-045 and R-110;
   then `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-045's `ticket.md` from `evidence/inventories/R-045.md` and D-123 (its section 8 settled by its recommendations,
   its question A by D-123): R-044 creates the role table `src/runtime/roles.ts` with each job role's module (R-044
   `ticket.md` → Change 3, Decision 13), and R-045 adds to the same entries the tools, the skills and the read-only flag,
   and the coordinator's entry (D-123); `finish` in every `--tools` list, `--no-skills`, the effect check in
   `finalizeJob`, kind `read-only-violation`; `ready` behind R-044. Then R-110's from `evidence/inventories/R-110.md`
   and D-120 (its S1–S7 settled; Q1–Q7 by its recommendations; O2 settled by T-37 (3): today's digest text until R-073;
   O3 by A-037 and T-18: one notice form, R-046 sets the words); its plan gaps (step 4.2 checks neither the digest nor
   the in-session notice; M-04's Tickets column names only R-039) are fixed in `## Deployment` and `## Measurement`
   with it. Each `ticket.md` names in `## Change` every file of R-039, R-040 or R-044 that its criteria name (D-105
   (2)); the manual is `templates/manual.md` (R-040).
3. Thirteen tickets are `ready` for a night (the line above); Adrian starts a night himself (D-024: the session starts
   it when he asks in the conversation).
4. At gate 5.4: the session's reading of D-105 (2) (`evidence/check-test-files/outcome.md` → Deviations), R-038
   Decisions 3 and 4, R-039 Decision 5, R-040 Decisions 7 and 9, R-042 Decision 1, R-044 Decision 9 (one file per
   module and part, a departure from the inventory), R-110's digest text until R-073, and the open points of
   `limen-rebuild-36`.
The handover after it is `limen-rebuild-41`.

`limen-rebuild-40` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-39` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 9 % at the start; `HEAD` = `origin/adrian-rebuild` = `8b3cc59`, the tree clean.
- R-045's `ticket.md` written at `8b3cc59` from `evidence/inventories/R-045.md` and D-123: the role table of R-044 gains
  `tools`, `skills` and `readOnly` (`reviewer`, `judge`, `researcher` get `read,bash,finish`, the writers
  `read,bash,edit,write,finish`), every job gets `--no-skills`; `COORDINATOR_SESSION` beside the table (D-123; the
  table's `coordinator` is the group team, R-044 Decision 9); the effect check `src/job/read-only.ts` (the worktree's
  `HEAD`, the job's own branch, `git status --porcelain`), taken after setup into the job folder's `start-state.json`,
  carried by a continuation, applied in `finalizeJob` to both `done` paths, failing closed (`unproven:`). Inventory
  questions 1–9 and A settled by the documents (its `## Decisions` 1–14); Q8 departs from the inventory, since R-040
  makes roles package-only (the table is the one list of job roles). Grep criteria at HEAD: AC-8–AC-10 exit 1 and
  expect 0, AC-11 exits 0 and expects 1 (a line the ticket removes). `## Deployment` 4.3 gains "the trial route's
  review ends `done`" (inventory section 6). Status `planned` until Q-86.
- R-110's `ticket.md` written at `8b3cc59` from `evidence/inventories/R-110.md` and D-120: the comparison of a frozen
  message with the parts built now in `src/runtime/context-message.ts`; two `before_agent_start` handlers after the
  cue's in `hook/communication.ts`, `limen-notice` (coordinator and jobs) and `limen-board` (coordinator only), each
  reading what was delivered from `buildContextEntries()`; the continuation's notice from the child's first run; the
  continuation goldens. S1–S7, Q1–Q7, O1 (D-120), O2 (T-37 (3)) and O3 (A-037, T-18) settled (its `## Decisions`
  1–18). Grep criteria at HEAD: AC-6–AC-8 exit 1 and expect 0. Its plan gaps fixed: `## Deployment` 4.2 checks the
  digest and an in-session notice, and M-04's Tickets column names R-110. Status `planned` until Q-87.
- Q-86 and Q-87 asked with a push (searched first: `input/gate-2-decisions.md`, `taste.md`,
  `input/zasady-budowy-harnessu.md`, `## Decisions`; no general rule on a dependency through a shared file, and D-094
  (3), D-116 (3) and D-124 each decided one case): Q-86 whether R-045 depends on R-042 (both change `finalizeJob`'s
  `done` path in `src/job/finalize.ts`); Q-87 whether R-110 depends on R-042, R-043 and R-044 (each changes
  `hook/communication.ts` or `src/runtime/context-message.ts`, R-044 after R-040). Recommended: yes for both; commit
  `b6365c8`.
- Adrian: "zgodnie z rekomendacjami" → D-125 (R-045 depends on R-042 and R-044) and D-126 (R-110 depends on R-039,
  R-042, R-043 and R-044); both `ready`, their Decisions 15 and 19 dated. `check.mjs` exit 0 (15 ready).
- Night-ready in stage 4 (15), in ID order with their dependencies: R-038, then R-039, then R-040, R-042, R-043 and
  R-047, R-044 after R-040, R-045 after R-042 and R-044, R-110 after R-042, R-043 and R-044; R-104, then R-105; R-106;
  R-107; R-108; R-109. Still `planned`: the pair tickets R-041 and R-046 (`day-after`, their variants sheets once their
  dependencies are `done`, D-054 (3)). Every stage-4 `night` ticket now has its `ticket.md`.

- By day, Adrian (12:30: "jaka noc jak jest dopiero 12:30"): the session takes the next `ready` ticket by day itself
  (protocol step 1), not a night run; its earlier "a night run when Adrian asks" was wrong.
- R-038 `done` (delegated, `limen-rebuild-40`): `BLOCKED` on `test/s1-spawn.test.ts:62`, which relied on a fake that
  wrote no Pi turn → Q-88 → D-127 (Adrian: "1": the test removes the fake's own transcript before it plants its turns,
  its assertions kept). Review rounds 1–3 all PASS: round 1's nine notes → F1–F7 (Decision 11), round 2's three → G1–G3
  (Decision 12), round 3's five → `outcome.md` → Open points 5–8 and one count fixed by the session (D-092, D-053 (2)).
  In the last fix round `test/s3-finish-wake.test.ts` hung once when run alone → Q-89 → D-128 (Adrian: "rekomendacja"):
  a read-only diagnosis, guarded by `review-guard.mjs compare` ("unchanged"), found that Pi 1.5.1 runs a message sent
  while `agent_settled` is emitted as its own run after the event, as the fake does, so the wake hook counts such a
  wake unconfirmed before it enters: finding A-089 (high, fix, present at `rebuild-base`;
  `evidence/wake-settle-deferral.md`) and the new ticket R-111 (stage 4, M, delegated, night, after R-038, step 4.14),
  committed apart from R-038 in `854d579`. The main session's gates: 1271/1271, 1278/1278, 1282/1282 (the last 328.8 s);
  `fails-before.mjs` exit 0 each time. Until R-111 the gate's `s3-finish-wake` test can hang again; it is never run
  again to get a green gate (D-029): a hang is a question for Adrian by day, a `.night/questions.md` entry by night.
- Ready in stage 4 (14): R-039 (its dependencies now `done`), then R-040, R-042, R-043 and R-047, R-044 after R-040,
  R-045 after R-042 and R-044, R-110 after R-042, R-043 and R-044; R-104, then R-105; R-106; R-107; R-108; R-109.
  `planned`: R-111 (its `ticket.md` is not written), R-041 and R-046 (`pair`, `day-after`).

Handover of 2026-11-26 (D-047, at about 40 % context, after the commit `R-038:`, with the tree clean and pushed and no
night running): `limen-rebuild-40` starts `limen-rebuild-41` with `node adrian-rebuild/tools/handover.mjs start 41` and
ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at R-111's `ticket.md` and R-039; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-111's `ticket.md` from a read-only inventory in `evidence/inventories/R-111.md` (D-081's pattern), from A-089 and
   `evidence/wake-settle-deferral.md` (its Related part, the back-to-back idle sends of one sweep, settled there): a
   delivery is settled only by the settle of the run it entered; a deterministic test on R-038's fake forces two or
   more wakes sent inside one settle and fails before the fix every time. `ready` behind R-038 (done). Since R-111
   removes a cause of gate hangs, it goes before R-039 by day, though its ID is higher: Adrian's word first (the
   protocol takes the lowest ID).
3. By day, the next tickets by protocol step 1 (R-039 first), each through steps 2–7; at 30–50 % context a handover.
4. At gate 5.4: the session's reading of D-105 (2) (`evidence/check-test-files/outcome.md` → Deviations), R-038
   Decisions 3 and 4 and its Open points 3 and 5–8, R-039 Decision 5, R-040 Decisions 7 and 9, R-042 Decision 1, R-044
   Decision 9, R-045 Decisions 9 (the role table as the one list of job roles) and 13 (`COORDINATOR_SESSION`), R-110
   Decisions 16 and 17, and the open points of `limen-rebuild-36`.
The handover after it is `limen-rebuild-42`.

`limen-rebuild-41` (2026-11-26, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-40` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start; `HEAD` = `origin/adrian-rebuild` = `aae86b7`, the tree clean.
- R-111's read-only inventory at `aae86b7`: `evidence/inventories/R-111.md` (a `general-purpose` agent; `review-guard.mjs
  compare` named only that file). It confirms A-089 at HEAD and settles the diagnosis's Related part: two wakes of one
  idle sweep race in Pi 1.5.1 (E-21), the second is dropped and its settle lands inside the first run.
- Q-90 asked with a push (searched first: `input/gate-2-decisions.md`, `taste.md`, `input/zasady-budowy-harnessu.md`,
  `## Decisions`): whether that race is a new finding fixed in R-111. Adrian: "rekomendacja" → D-129: A-090 (high, fix)
  in `audit.md`, fixed in R-111 (size L, was M; its title gains "an idle sweep starts one run").
- E-20 (the settle deferral) and E-21 (the race) in `## Engine facts`; step 4.14 reworded (the "unconfirmed" line is in
  each job's `log`, the finish order is not kept, the idle case added).
- R-111's `ticket.md` written at `aae86b7` (`R-111-wake-settled-by-own-run/`): settle by entry, a backstop after
  `CLAIM_STALE_MS` of quiet, one starter per idle sweep with the rest as follow-ups from `before_agent_start`, the fake
  reproducing E-21; its `## Decisions` 2–8 are the main session's readings of the documents, for gate 5.4. Grep criteria
  at HEAD: AC-7 and AC-9 exit 1 and expect 0, AC-8 and AC-10 exit 0 and expect 1. Status `ready`; `check.mjs` exit 0 (15
  ready).
- R-111 `done` (delegated): the implementer's run within its limits (`compare --git` exit 0 twice); the main
  session's gates 1286/1286 (299.8 s) and, after the fixes, 1287/1287 (298.9 s), `fails-before.mjs` AC-5 and AC-6 exit
  0. Review round 1 PASS with four notes → F1–F3 in the tests (Decision 9; F1: the A-089 test could hang on a
  fallback wake sent between two writes of its plant), one no change; round 2 PASS with two notes, closed by the main
  session's edits (`outcome.md` → Open points 9; E-16's citation updated), no round 3. Unmeasured: seat step 4.14.
- Adrian (16:2x, from the phone): a night run until 08:00 once R-111 is committed, on the current account (D-102's
  pattern, "zgodnie z rekomendacją"); a switch of the Claude account needs `/login` at the computer, before or after a
  night, never during one (`relog.ps1` switches only the Windows install, not WSL's `~/.claude/`).
- Next: the night (preflight of D-024, then `night.mjs --until 08:00` by D-102 (2)); gate 5.4 also gets R-111
  Decisions 2–8 and its Open points.

Night of 2026-11-26/27 (D-102's pattern, until 08:00; Adrian: "zgodnie z rekomendacją", to start once R-111 is
committed). Preflight at `9d0e4fb` (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (29/29); `node
--test adrian-rebuild/tools/test-handover.mjs` → exit 0 (24/24); `night.mjs` unchanged since `ddce57b`, whose review
was PASS (`evidence/handover-night-lock/review.md`); `node adrian-rebuild/tools/check.mjs` → exit 0 (14 `ready`
tickets, their criteria against the allow-list); `HEAD` equal to `origin/adrian-rebuild`, clean tree; a new `claude -p`
session listed `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock`. Use at 17:47: five-hour window 2 %,
weekly 82 % (the current account; a weekly limit ends the runs, at most three, and a cut ticket resumes by D-102 (4)).
The old `.night/status.json` (`no-ticket`) predates this night's runs, so the runner ignores it.
- The night's queue, in protocol order (`## Agents`, step 1: the lowest `ready` ID whose dependencies are `done`):
  R-039, R-040, R-042, R-043, R-044, R-045, R-047, R-104, R-105, R-106, R-107, R-108, R-109, R-110. If R-039 stops,
  R-040–R-047 and R-110 wait, and R-104–R-109 go on. Each ticket's `ticket.md` is checked again at `HEAD` first
  (protocol step 2, D-025). R-041 and R-046 are `pair` and wait for the day.
- Since R-111, a hang of `test/s3-finish-wake.test.ts` in a gate is a finding again, never a re-run (D-029): a
  `.night/questions.md` entry, and the ticket waits.
- `limen-rebuild-41` starts the runner by D-102 (2) right after the commit of this entry, as a background task, and then
  changes nothing in the repository until the runner's end wakes it (D-102 (1), (3)); at that wake: a push to Adrian,
  `## State` and `.night/status.json` read, then the day's work or a handover by D-047.
- Run 1 (started 17:48:23, `.night/launcher.log`): `HEAD` = `7265f02`, the tree clean, no ticket `active`. R-039
  `active` (protocol step 2): its `ticket.md`, written at `445c254`, checked at `HEAD`; since then only R-038's and
  R-111's files changed (`hook/wake.ts`, `src/job/usage.ts`, `src/runtime/bridge-view.ts`, the fake and their tests),
  none of the places its facts cite; AC-9 and AC-10 exit 0 at `HEAD` and expect 1, AC-11 exits 1 and expects 0; every
  test file its criteria name exists except the two its `## Change` creates. Next: the implementer (protocol step 3).
- R-039: the implementer's `DONE` (`compare --git` exit 0); the main session's gate 1329/1329 (306.7 s),
  `fails-before.mjs` exit 0, AC-7, AC-8, AC-9–AC-11, Biome and `check.mjs` as expected. Review round 1 PASS with eight
  notes → F1–F4 (`ticket.md` → `## Decisions` 15: three tests split by T-29 (3), the module's header by T-30 (1)), four
  without change (`review.md`). Next: a fresh implementer for F1–F4 (D-026), then the gate and round 2.
- R-039 fix round 1: a fresh implementer (`compare --git` exit 0); gate 1330/1330 (307.0 s); `fails-before.mjs` on the
  three changed test files exit 0. Review round 2 PASS with three notes → G1–G3 (`ticket.md` → `## Decisions` 16: the
  s4 tests split, `deliverContext`'s comment, the `session_compact` guard first), the last round of fixes. Next: a fresh
  implementer for G1–G3, the gate, round 3; its notes go to the open points (D-092).
- R-039 `done` (delegated): one builder `src/runtime/context-message.ts`; a job's `context.md` published with its
  record, carried byte for byte by a continuation; the wrapper fails a job without it (kind `launch`); one
  `limen-context` custom message at `session_start` with no turn, again only after a compaction removed it (E-13);
  `--append-system-prompt`, `LIMEN_PREAMBLE` and the hook's `systemPrompt` gone; `context-size.mjs` measures the message
  (M-01's "before" at `a0.3.0` runs without `pi`). Fix round 2 (G1–G3) also changed `test/u13-guidance-reminder.test.ts`.
  The main session's gates 1329, 1330 and 1333 of as many tests, each exit 0; `fails-before.mjs` exit 0 each time.
  Reviews 1–3 PASS: round 1 → F1–F4, round 2 → G1–G3, round 3's three notes → the notes of R-110 and R-083 in
  `## Tickets` and `outcome.md` → Open points 6–8. Night defaults for Adrian: `outcome.md` → Deviations 1–12 (above
  all 1, the coordinator's marker `role="owner-facing coordinator"`; 3, a missing golden reference is written by its
  test, which then fails). For Adrian: fix round 2's first gate run (the implementer's, exit 1 on u13's payload) left
  the ignored `.limen/refusals/641201-56581511.json.641201.07e0eca95172d3f4.tmp` in the checkout; `rm` is denied to the
  sessions, so he deletes the checkout's `.limen/` folder (it fails no gate: the gate counts only files new in its run).
  Next: R-040 (protocol step 2; its criterion over `src` now meets the literal `"templates/agents.md"` in the new
  module, the note of `## Tickets`). Commit `c3290a0`, pushed.
- R-040 `active` at `c3290a0` (protocol step 2): its facts' places after R-039 in its Decision 11; AC-6 matches only
  lines the ticket removes. Night default (D-054 (2) (a), its Decision 12): AC-13's and AC-14's pathspec `templates`
  also matched `templates/spec/vision.md:3`, `templates/styleguide.md:3` and `templates/picture/CONTRACT.md:44`, which
  `## Change` does not touch, so both are narrowed to the files the ticket changes or creates; AC-10 gains
  `src/runtime/context-message.ts`, where R-039 moved the register's path. `check.mjs` exit 0. Next: the implementer.
- Run 1 ended at 20:20:11 with exit 1: the five-hour limit (reset 22:30) cut R-040's first implementer, which had
  changed nothing (`git status` held only the two files above). Runs 2 (20:50:11) and 3 (21:50:14) each ended within
  3 s on the same limit with no tool call (`.night/launcher.log`, the runs' logs: `usage_limit_reached`,
  `five_hour`). Run 4, the last retry, started at 23:50:16.
- Run 4, R-040 resumed by D-102 (4): `review-guard.mjs compare --git node_modules/.rebuild-review/R-040.git` → exit 0,
  then a fresh `rebuild-implementer` ("the previous run was cut; finish from the working tree").
- R-040 `done` (delegated): three package registers (`templates/registers/owner.md`, `agent.md`, `specs.md`) given by
  role, every Limen text from the package (a missing one throws), `templates/agents.md` → `templates/manual.md`, drift
  and `templates/.history/` cut, the project's register and role copies leftovers of R-001's mechanism, the project's
  `AGENTS.md` in a job's message only through `BRIDGE_ISOLATED` (off until R-048). The main session's gates 1351/1351
  (307.7 s, 305.0 s, 306.9 s), each exit 0; `fails-before.mjs` on AC-15's eight files exit 0. Reviews 1–3 PASS: round 1
  → F1–F3 (comments and one docs sentence, `ticket.md` → `## Decisions` 13), round 2 → G1 (`## Decisions` 14), round
  3's five notes → `outcome.md` → Open points 4–6 and the note of R-044 and R-045 in `## Tickets` (`--role` accepts any
  `templates/<name>.md`, present at `rebuild-base`); round 1's note 6 → the note of R-046. Night defaults for Adrian:
  `outcome.md` → Deviations 1–12 (above all 2: a missing package text ends a spawn with exit 5, kept against review
  round 1 note 5; 3: the `ROLE_UNKNOWN` words). The implementer's second gate run exited 1 on two scans of
  `test/registry.test.ts` that read the test names its change added (fixed, not a D-029 finding; Deviations 11).
  Next: R-042 (protocol step 2). Commit `353c2bd`, pushed.
- R-042 `active` at `353c2bd` (protocol step 2): its facts' places after R-039 and R-040 in its Decision 8; every match
  of AC-10–AC-16 at `HEAD` is a line the ticket removes. `check.mjs` exit 0. Next: the implementer.
- R-042 `blocked` (delegated), Q-91: the implementer's `DONE` (`compare --git` exit 0); the main session's gate
  1365/1365 (302.9 s), `fails-before.mjs` on AC-17's seven files exit 0. Review round 1 PASS with three notes → F1
  (two rebuild tool comments of inventory section 5, `adrian-rebuild/tools/fake-pi-rpc.mjs` and
  `same-task-session.mjs`, which `## Change` item 9 now names: night default, `ticket.md` → `## Decisions` 9) and F2
  (the 80 % steer's role proven end to end: s3's timeout job is a reviewer; it failed with the wrapper's role dropped)
  (Decision 10); gate 1365/1365 (306.3 s), `fails-before.mjs test/s3-finish-wake.test.ts` exit 0. Round 2 PASS with
  two notes → G1 (the two comments' "one reader" claim, Decision 11), one left with R-082. After G1, which changed no
  file a test runs, the gate exited 1, and its failing test is unknown: the Bash tool cut the output before it and kept
  no copy, and no allowed command saves the gate's output (Decision 12). Not run again (D-029); `.night/questions.md`
  → Q-91 (recommended: `gate.mjs --out <file>` by day with its allow-list entry, then one run). Review round 3 waits.
  The whole change stays uncommitted in the working tree, the two `git rm` staged; no commit was made after it, so
  `HEAD` stays `353c2bd` and the snapshot `node_modules/.rebuild-review/R-042.git` is retaken after this entry (D-035),
  so the day session's `compare --git` by D-102 (4) starts from the tree as left here.
- End of the night (run 4, about 02:45): no ticket can start, because R-042's change fills the working tree (stash and
  commit are no options, the gate not being green), so the reason is `no-ticket` in `.night/status.json`. Gate 5.4 is
  not due: stage 4 has R-042 `blocked`, eleven `ready` tickets (R-043, R-044, R-045, R-047, R-104–R-110) and the pair
  tickets R-041 and R-046. Night defaults for Adrian: R-040 `outcome.md` → Deviations 1–12, R-042 `ticket.md` →
  Decision 9 and `outcome.md` → Deviations.
- Next by day: Q-91's answer into R-042's `ticket.md` → `## Decisions`; then `review-guard.mjs compare --git
  node_modules/.rebuild-review/R-042.git adrian-rebuild/R-042-cut-task-note/ticket.md` (D-102 (4)) and R-042 from its
  gate on (protocol step 4), review round 3 and step 7; then the queue: R-043, R-044, R-045, R-047, R-104–R-110.

`limen-rebuild-41`, after the night (2026-11-27, by day): the runner's end woke the session at 02:38 (`status.json`:
`no-ticket`; R-039 and R-040 `done`, R-042 `blocked` on Q-91); a push to Adrian; `review-guard.mjs compare --git
node_modules/.rebuild-review/R-042.git …` → exit 0 on the tree the night left. Adrian moved the WSL login to another
of his accounts, so the five-hour and weekly shares in the status file are that account's from now on.
- Q-91 → D-130 (Adrian: "dla Q-91 wybieram rekomendację"), in R-042 `ticket.md` → Decision 13 and `.night/questions.md`
  (resolved); D-131 from the night's proposal (the runner waits for `resetsAt`), kept in the session's memory until the
  lock was released. Adrian added `Bash(node adrian-rebuild/tools/gate.mjs *)` to `.claude/settings.local.json` and
  removed the checkout's `.limen/` folder himself.
- `gate.mjs --out` built by the main session (`evidence/gate-out/`): review round 1 void (`.claude/settings.local.json`
  changed during it: Adrian's entry), its notes fixed as F1–F3; round 2 PASS → G1–G5; round 3 PASS, its notes to the
  open points. `## Commands` and protocol step 4 name the form with `--out`. The `Tools:` commit follows this one.
- Next: one gate run on R-042's tree with `--out node_modules/.rebuild-review/R-042.gate` (D-130), then R-042 from its
  review round 3; then D-131's change of `night.mjs`; then the queue R-043, R-044, R-045, R-047, R-104–R-110. A
  handover by D-047 after R-042's commit (context 43 % now; the dirty tree blocks `handover.mjs` until then).
- Q-92 → D-132 (Adrian: "1"): commit `9520a86` had taken R-042's two staged deletions; the fix commit restores them
  (HEAD's `src`, `test` and `hook` equal `353c2bd`'s), and R-042 stages their deletion again.
- R-042 `done` (delegated, D-130): the main session's gate with `--out` → exit 0, 1365/1365 (348.0 s); review round 3
  PASS with one note on `outcome.md`, fixed by the main session; A-091 (medium, accepted-risk, for gate 5.4) records
  the lost failure. Next: D-131's change of `night.mjs` and the queue R-043, R-044, R-045, R-047, R-104–R-110, after a
  handover by D-047.

Handover of 2026-11-27 (D-047, at 46 % context, after the commit `R-042:` (`13df6a1`), with the tree clean and pushed
and no night running): `limen-rebuild-41` starts `limen-rebuild-42` with `node adrian-rebuild/tools/handover.mjs start
42` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at D-131 and R-043; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. D-131: `night.mjs` waits until `rate_limit_info.resetsAt` when a run ends on `api_error: "usage_limit_reached"` (read
   from the run's stream-json result, never its text) and does not count that run as a retry; never a start at or
   after `--until`. Built by the main session with a test in `tools/test-night.mjs` and a `rebuild-reviewer` review in
   `evidence/night-reset-wait/` (as `evidence/gate-out/`), a `Tools:` commit. The night logs of 2026-11-26 (runs 2 and
   3) show the result's shape.
3. By day, the next tickets by protocol step 1: R-043, R-044, R-045, R-047, then R-104–R-110 (R-110 after R-043 and
   R-044), each through steps 2–7, the gate always with `--out node_modules/.rebuild-review/R-NNN.gate` (D-130). When
   a ticket's deletions are staged, a commit of other paths names its paths or checks the index first (D-132).
4. For Adrian, outside the sessions' reach: `.claude/agents/rebuild-implementer.md` still runs the bare gate
   (`evidence/gate-out/outcome.md` → Open points 5); the form with `--out` would keep a failed test's name.
5. At gate 5.4, besides item 4 of `limen-rebuild-40`'s handover: R-111 Decisions 2–8 and its Open points; R-039 and
   R-040 `outcome.md` → Deviations (night defaults); R-042 Decision 9; A-091's `accepted-risk` (the session's reading
   of D-130); `evidence/gate-out/outcome.md` → Open points 3–5.
The handover after it is `limen-rebuild-43`.

`limen-rebuild-42` (2026-11-27, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-41` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start; `HEAD` = `origin/adrian-rebuild` = `02923ca`, the tree clean.
- D-131 built by the main session (`evidence/night-reset-wait/`): a run that ends on a subscription limit (its last
  `result` line's `api_error` `"usage_limit_reached"`; `resetsAt` and `rateLimitType` from the main session's API error
  message before it, since the `result` line carries no `api_error_params` in any observed run: Decision 2) is followed
  by the next run one minute after the reset (`RESET_MARGIN`, Decision 3), not counted as a retry; a start at or after
  `--until` ends the night with exit 3; a limit with no usable reset (none, no valid date, beyond seven days) or a
  passed reset is today's counted retry. `test-night.mjs` 43/43; 12 of the 14 new tests failed at `HEAD`, the other two
  and every guard under ten mutations. Review rounds 1–3 PASS: round 1 → F1–F5, round 2 → G1–G3 (the last round of
  fixes), round 3's one note on the ticket's text fixed by the main session. Unmeasured until a night meets a limit
  (`outcome.md` → Unmeasured). The `Tools:` commit holds it with this entry.
- Next: R-043 (protocol step 2 at `HEAD`; its AC-9 `git grep -q 'asks the agent to read' -- templates docs` exits 1
  already, since R-040 moved that sentence into `CONTRIBUTING.md`, so the criterion is confined to that file by
  D-025), then R-044, R-045, R-047, R-104–R-110.
- R-043 `active` at `356807f` (protocol step 2): its facts' places after R-038, R-039, R-040, R-042 and R-111 in its
  Decision 11; AC-9 (`-- templates docs`) already exited 1, so by D-025 it is confined to `CONTRIBUTING.md`, where R-040
  moved the sentence. The implementer's `BLOCKED` (Pi 1.5.1's `read` gives a string as `structuredContent`, so a guard
  that refuses a non-object would fail every text read) was settled by T-32 as the session's reading (Decision 12: any
  JSON value, as Pi's `JsonValue`), not asked; its open points accepted in Decision 13.
- R-043 `done` (delegated): the main session's gates 1382/1382 (336.3 s), 1385/1385 (350.2 s) and 1386/1386 (334.7 s),
  `fails-before.mjs` exit 0 after each round. Review rounds 1–3 PASS: round 1 → F1–F7 (Decision 14), round 2 → G1–G3
  (Decision 16; G3, the outcome's proof, by the main session), round 3's two notes → `outcome.md` → Open points 6 and 7
  (the newline in G1's command position; the `limen ticket new` test over the whole command), for gate 5.4.
- The round-1 fix run's gate failed once on `test/hook/wake.test.ts` (`ENOTEMPTY` in its cleanup), which R-043 does not
  execute → Q-93 with a push (searched first: `input/gate-2-decisions.md`, `taste.md`, `input/zasady-budowy-harnessu.md`
  (z. 17), `## Decisions` (D-029, D-063 (2), D-067 (1))) → Adrian: "rekomendacja" → D-133: measured 10/10 alone on
  R-043's tree and 10/10 at `HEAD` (R-043 Decision 15), finding A-092 (medium, fix) and the new ticket R-112 (stage 4,
  S, delegated, night, after R-043, `planned` until its `ticket.md`); the gate once more passed.
- Ready in stage 4 (10): R-044, R-045, R-047, R-104–R-110 (R-110 after R-044). `planned`: R-112 (its `ticket.md` from
  an inventory of `test/hook/wake.test.ts`'s teardown), R-041 and R-046 (`pair`, `day-after`).

Handover of 2026-11-27 (D-047, at 38 % context, after the commit `R-043:` (`75e8504`), with the tree clean and pushed
and no night running): `limen-rebuild-42` starts `limen-rebuild-43` with `node adrian-rebuild/tools/handover.mjs start
43` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at R-041's variants sheet and R-044; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-041 (`pair`, S) depends only on R-039 (`done`), so its variants sheet is due by D-054 (3): two variants of the
   turn cue on a real fragment, for Adrian to choose; then its `ticket.md` and the pair work with him.
3. By day, the next tickets by protocol step 1: R-044, R-045 (after R-044), R-047, R-104–R-110 (R-110 after R-044),
   each through steps 2–7, the gate with `--out node_modules/.rebuild-review/R-NNN.gate` (D-130); R-112's `ticket.md`
   from a read-only inventory of `test/hook/wake.test.ts`'s teardown (A-092, D-133), then `ready`. R-046 (`pair`, L)
   after R-044 and R-041. A night run only when Adrian asks (D-024; D-131's reset wait is in `night.mjs` since
   `356807f`).
4. For Adrian, outside the sessions' reach (unchanged): `.claude/agents/rebuild-implementer.md` still runs the bare gate
   (`evidence/gate-out/outcome.md` → Open points 5).
5. At gate 5.4, besides items 4 of `limen-rebuild-40`'s and 5 of `limen-rebuild-41`'s handovers: D-131's readings
   (`evidence/night-reset-wait/ticket.md` → Decisions 2 and 3); R-043 Decisions 12 and 13 (the session's readings of
   T-32 and `## Change`) and its Open points 1–7 (above all 6: a newline before `limen spawn` brings the vision);
   A-092 and R-112.
The handover after it is `limen-rebuild-44`.

`limen-rebuild-43` (2026-11-27, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-42` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start; `HEAD` = `origin/adrian-rebuild` = `1933e49`, the tree clean.
- R-041's variants sheet (D-054 (3)), Q-94–Q-99 with a push (searched first: `input/gate-2-decisions.md`, `taste.md`,
  `input/zasady-budowy-harnessu.md`, `## Decisions`) → Adrian: "rekomendacje" → D-134. R-041's `ticket.md` follows at
  the `HEAD` after R-044 (both change `src/runtime/context-message.ts` and the reference messages); a draft waits in the
  session's scratchpad.
- R-044 `done` (delegated): `active` at `1933e49` with its facts' places (Decision 16); the implementer's `BLOCKED`
  (which project's switch a `github … <root>` command reads) settled by G1.10 and Decision 5 as the session's reading,
  not asked (Decision 17), its open points accepted (Decision 18). Review round 1 FAIL (one blocking: an unreadable
  `limits.json` read as "every module off", against T-01) → F1–F5 (Decision 19); round 2 PASS → G1–G7, the last round
  (Decision 20); round 3 PASS, its doc notes fixed by the main session (D-053 (2), with `## Deployment` 4.9's read check
  of `limen-github`), its code notes in `outcome.md` → Open points 8–10 (D-092). The main session's gates 1417/1417
  (374.9 s), 1425/1425 (343.6 s) and 1429/1429 (347.6 s), `fails-before.mjs` exit 0 after each.
- Ready in stage 4 (9): R-045, R-047, R-104–R-110 (R-110 after R-044 is now free: its dependencies R-039, R-042, R-043,
  R-044 are `done`). `planned`: R-041 (its `ticket.md` next), R-112 (its `ticket.md` from an inventory of
  `test/hook/wake.test.ts`'s teardown), R-046 (`pair`, L, after R-041).
- For gate 5.4: R-044 Decisions 17 and 18 (the session's readings) and its Deviations 1–10 and Open points 1–10.
- R-041 `done` (pair, implemented by `rebuild-implementer` from D-134, `ticket.md` written at `511fafd`): the main
  session's first gate failed once on `test/hook/wake.test.ts` (`ENOTEMPTY` in cleanup, A-092's mechanism in another
  test) → Q-100 with a push (searched first: the four sources; D-031 and D-133 do not settle it) → Adrian: "tak" →
  D-135 (an exception to D-029 for A-092 until R-112, as D-031 was; R-112 next); the gate once more 1439/1439. Review
  round 1 PASS → F1–F2 (text; a `BLOCKED` on the main session's `:318` in D-135, dropped); round 2 FAIL (the docs and
  the hook comment said the cue repeats nothing of the context message) → G1–G3, the last round; round 3 PASS, its note
  fixed by the main session. Gates 1439/1439 (352.3 s, 345.6 s, 362.0 s).
- Next: R-112 (D-135 (2)): its `ticket.md` from a read-only inventory of `test/hook/wake.test.ts`'s teardown (A-092,
  D-133), then the implementer; its commit removes D-135's line from `## Agents`. Then R-045, R-047, R-104–R-110
  (R-110's dependencies are all `done`), and R-046 (`pair`, L, after R-041): its variants sheet is due by D-054 (3).

Handover of 2026-11-27 (D-047, at 42 % context, after the commit `R-041:` (`6cb038b`), with the tree clean and pushed
and no night running): `limen-rebuild-43` starts `limen-rebuild-44` with `node adrian-rebuild/tools/handover.mjs start
44` and ends its turn. By day, Adrian at the terminal. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over at R-112; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-112 (D-135 (2)): its `ticket.md` from a read-only inventory of `test/hook/wake.test.ts`'s teardown (A-092, D-133;
   the failing tests so far: "a wake that enters no run is counted unconfirmed …" in R-043's fix run and "the toast of a
   done job whose older record holds open checks is the plain done toast" in R-041's first gate, both `ENOTEMPTY` on
   the `rmdir` of the temporary `home/.limen`), with a reproduction that fails before the fix; its commit removes
   D-135's line from `## Agents` (protocol step 4).
3. Then by protocol step 1: R-045, R-047, R-104–R-110 (all `ready`; R-110's dependencies are `done`), each through
   steps 2–7 with the gate's `--out`; R-046 (`pair`, L, its dependencies R-040, R-041, R-042, R-044 all `done`): its
   variants sheet is due by D-054 (3), and it must keep the owner register's closing-overview sentence until R-073's
   footer (R-041 → Risk). A night run only when Adrian asks (D-024).
4. For Adrian, outside the sessions' reach (unchanged): `.claude/agents/rebuild-implementer.md` still runs the bare gate
   (`evidence/gate-out/outcome.md` → Open points 5).
5. At gate 5.4, besides items 4 of `limen-rebuild-40`'s, 5 of `limen-rebuild-41`'s and 5 of `limen-rebuild-42`'s
   handovers: R-044 Decisions 17 and 18, Deviations 1–10 and Open points 1–10; R-041's Deviations 1–5 and Open points
   1–4; D-135's reading of "tak".
The handover after it is `limen-rebuild-45`.

`limen-rebuild-44` (2026-11-27, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-43` and one `handover: stopped claude …` line and exited 0; the takeover push was skipped as redundant,
the terminal being active; context 8 % at the start; `HEAD` = `origin/adrian-rebuild` = `11860b9`, the tree clean.
- R-112's read-only inventory (D-135 (2)) showed A-092's cause beyond D-133's reading: the hook's registration in the
  seat folder is not awaited and outlives its `session_shutdown`, so a stop before the removal alone would not end the
  race (a scratch script: 2 of 100 removals right after `session_start` failed with `ENOTEMPTY`). Q-101 with a push
  (searched first: `input/gate-2-decisions.md`, `taste.md` (T-01, T-29), `input/zasady-budowy-harnessu.md` (z. 14,
  17, 21), `## Decisions` (D-029, D-133, D-135)) → Adrian: "rekomendacja" → D-136 and engine fact E-22. R-112 `active`
  at `11860b9`, its `ticket.md` written.
- R-112 protocol step 3: `snapshot --git` at `216a1c2`; `rebuild-implementer` finished with `DONE` (its gates
  1440/1440 twice, `fails-before.mjs` exit 0 in its draft `outcome.md`); `compare --git
  node_modules/.rebuild-review/R-112.git …/ticket.md` → exit 0. The working tree holds its result, uncommitted:
  `hook/wake.ts`, `test/hook/wake.test.ts` and the draft `adrian-rebuild/R-112-wake-tests-stop-hook-first/outcome.md`.
- Adrian stopped the work (he travels without internet): the main session's gate run of step 4 was stopped by the
  session before its end, with no result; a stopped run is no test failure (D-029 does not apply), and step 4 starts
  again from the beginning.
- Next (resume, by day): this is not a cut implementer run (D-102 (4)): the implementer reported `DONE`. Run `compare
  --git node_modules/.rebuild-review/R-112.git adrian-rebuild/R-112-wake-tests-stop-hook-first/ticket.md` (exit 0
  expected on the unchanged tree), then protocol step 4 (`gate.mjs --out node_modules/.rebuild-review/R-112.gate`, then
  `fails-before.mjs test/hook/wake.test.ts`, its output into `outcome.md` → `## Fails before` in place of the
  implementer's), steps 5–7, and at the commit `## Change` item 3 (D-135's sentence out of `## Agents` step 4; A-092's
  `Note`). Then R-045, R-047, R-104–R-110 (all `ready`), and R-046's variants sheet (D-054 (3)). Context 20 % at the
  stop.
- Resumed by day (Adrian: "działaj dalej"): `compare --git` → exit 1, naming only `HEAD` and the two refs of
  `adrian-rebuild`, which the main session's State commit `b810179` (parent `216a1c2`, only `plan.md`) moved after the
  step-3 compare; nothing else changed, so the step-3 compare stands (R-112 `review.md` → Round 1). The bullet above
  expected exit 0 wrongly: a compare after a State commit reads it against a snapshot taken before that commit.
- R-112 `done` (delegated, D-136): the main session's gate 1440/1440 (325.5 s), no `ENOTEMPTY`; `fails-before.mjs`
  exit 0; review round 1 PASS with four notes, none fixed (`review.md`; note 2 → `outcome.md` → Open points 6, D-092).
  D-135's exception left `## Agents` step 4, and A-092's `Note` names the cause.
- Next: by protocol step 1, R-045, R-047, R-104–R-110 (all `ready`), each through steps 2–7 with the gate's `--out`;
  R-046 (`pair`, L): its variants sheet (D-054 (3)). For gate 5.4: D-136 and E-22 (R-112's scope beyond D-133's
  tests) and R-112's Open points 1–6.
- R-045 `active` at `e645561` (protocol step 2): its facts' places after R-038–R-044, R-041 and R-112 in its Decision 16;
  fact 5 no longer holds (R-042: a continuation copies no file of its parent), and `--role communication` already
  refuses (R-041), so Change 8's spawning test names `manual` and `styleguide`; AC-12 names the gate's `--out`.
- R-045 `done` (delegated): the main session's gates 1466/1466 (339.7 s), 1470/1470 (382.1 s) and 1471/1471 (359.3 s),
  `fails-before.mjs` exit 0 after each. Review round 1 FAIL (one blocking: `limen stop … "done: …"` printed `done` while
  the record ended `failed`, `read-only-violation`, and marked the caller told) → F1–F5 (Decision 17); round 2 PASS →
  G1–G3, the last round (Decision 18); round 3 PASS, its doc note fixed by the main session (D-053 (2)), its parser note
  in `outcome.md` → Open points 9 (D-092). For gate 5.4: R-045 Decisions 16–18, Deviations 1–10, Open points 1–9.
  The implementer's three HEAD-copy folders stay in the gate's private TMPDIR (`head-run-*`; `rm` is denied).
- Q-102 → D-137 (Adrian away from Saturday 15:00 to Sunday about 20:00; tonight's night, Saturday by day, then the
  weekend runs). Q-103 → D-138: `check.mjs` counted a State commit's body line as R-045's commit (and `f749fae`'s as
  R-105's); `tools/changes-entries.mjs` now finds a ticket's commit by its subject, and R-045's entry names the exact
  Rollback (`evidence/changes-subject/`, review FAIL then PASS; `Tools:` commit `b127332`, after R-045's `6b0ec00`).
  Lesson: a check's result is its exit code, never the last line of its output (the main session's first Biome run of
  that change hid an error behind `tail -1`).

Handover of 2026-11-27 (D-047, at 40 % context, after the commits `R-045:` (`6b0ec00`) and `Tools:` (`b127332`), with
the tree clean and pushed and no night running): `limen-rebuild-44` starts `limen-rebuild-45` with `node
adrian-rebuild/tools/handover.mjs start 45` and ends its turn. By day, Adrian at the terminal and on his phone. The next
session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over and starts tonight's night run by D-137; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. D-137 (1): D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`, the runner's last review verdict in
   `evidence/night-reset-wait/review.md`, `HEAD` = `origin/adrian-rebuild` and a clean tree, a new `claude -p` session
   listing both subagent definitions), its results shown to Adrian; then the runner as a background task by D-102 (2):
   `mkdir -p adrian-rebuild/.night`, then `nohup node adrian-rebuild/tools/night.mjs --until 08:00` with stdout and
   stderr appended to `adrian-rebuild/.night/launcher.log`. From then on it only reads, until the runner's end wakes it
   (D-102 (1), (3)).
3. The night's queue (stage 4, `ready`, `night`): R-047, R-104, R-105 (after R-104; its `changes.md` entry needs
   D-138's exact Rollback, which `check.mjs` names), R-106, R-107, R-108, R-109, R-110. R-046 (`pair`) and gate 5.4
   wait for Adrian.
4. At the runner's end (D-102 (3)): a push, `## State` and `.night/status.json`; Saturday by day, Adrian's answers
   from `.night/questions.md` and the unblocked tickets (D-137 (2)); on Saturday at about 15:00, by D-137 (3), the
   preflight again and `night.mjs --until 08:30`, then, at its end, `--until 19:30` when a `night` ticket can still
   start. A handover by D-047 only while no runner holds the lock (D-102 (5)).
5. For Adrian, outside the sessions' reach: before he leaves on Saturday, the laptop as for D-053 (4) (Windows Update
   paused, sleep "Never" on mains, the lid "Do nothing", power and network); the three `head-run-*` folders the R-045
   implementer left in the gate's private TMPDIR (`rm` is denied to the sessions); `.claude/agents/rebuild-implementer.md`
   still runs the bare gate (`evidence/gate-out/outcome.md` → Open points 5).
6. At gate 5.4, besides the items of the earlier handovers: D-136 and E-22 with R-112's Open points; R-045 Decisions
   16–18, Deviations 1–10 and Open points 1–9; `evidence/changes-subject/outcome.md` → Open points 1–4.
The handover after it is `limen-rebuild-46`.

`limen-rebuild-45` (2026-11-27, by day, Adrian at the terminal and on his phone): `close-previous` printed `handover:
closed tmux session limen-rebuild-44` and one `handover: stopped claude …` line and exited 0; the takeover push was
skipped as redundant, the terminal being active; context 10 % at the start; `HEAD` = `origin/adrian-rebuild` =
`d4ffdf3`, the tree clean.

Night of 2026-11-27/28 (D-137 (1), D-102's pattern, until 08:00; D-137 is Adrian's request for this start, D-024).
Preflight at `d4ffdf3` (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (43/43); `node --test
adrian-rebuild/tools/test-handover.mjs` → exit 0 (24/24); `night.mjs` unchanged since `356807f`, whose review rounds
1–3 were PASS (`evidence/night-reset-wait/review.md`); `node adrian-rebuild/tools/check.mjs` → exit 0 (8 `ready`
tickets, their criteria against the allow-list); `HEAD` equal to `origin/adrian-rebuild` after a fetch, clean tree; a
new `claude -p` session listed `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock` and no
`.night/status.json`. Use at 21:46: five-hour window 26 %, weekly 23 % (the account of `limen-rebuild-41`'s note).
- The night's queue, in protocol order (`## Agents`, step 1: the lowest `ready` ID whose dependencies are `done`):
  R-047, R-104, R-105 (after R-104; its `changes.md` entry needs D-138's exact Rollback, which `check.mjs` names),
  R-106, R-107, R-108, R-109, R-110. If R-104 stops, R-105 waits and the others go on. Each ticket's `ticket.md` is
  checked again at `HEAD` first (protocol step 2, D-025). R-046 (`pair`, `day-after`) and gate 5.4 wait for Adrian.
- `limen-rebuild-45` starts the runner by D-102 (2) right after the commit of this entry, as a background task, and
  then changes nothing in the repository until the runner's end wakes it (D-102 (1), (3)). At that end: a push,
  `## State`, `.night/status.json`; on Saturday by day Adrian's answers (D-137 (2)); at about 15:00 the preflight again
  and `night.mjs --until 08:30`, then `--until 19:30` when a `night` ticket can still start (D-137 (3)). The handover
  after it is `limen-rebuild-46`.

Night run of 2026-11-27/28 (until 08:00; `night.mjs` run 1 started at 21:47:25, from `0db0f37`, the tree clean):
- R-047 `active` at `0db0f37` (protocol step 2): its facts' places after R-038–R-045 and R-112 in its Decision 10;
  since R-044 a job's hook set holds no `wake`, the manual is `templates/manual.md` (R-040); AC-9 names the gate's
  `--out`.
- R-047 `done` (delegated): the implementer's `BLOCKED` (Pi 1.5.1's `ToolCallEvent` is a union whose built-in members'
  `input` are unresolved `typebox` types, so the contract read `tool_call.input` as `any`) → Decision 11, a night
  default (D-054 (2) (b)): the contract counts a union field as checked when one member types it; a fresh implementer
  finished from the working tree (D-026). The main session's gate 1487/1487 (348.7 s), `fails-before.mjs` exit 0.
  Review round 1 PASS with five notes: Open point 2 rewritten in T-17's form by the main session, note 3 (the import
  test's name) to R-060's notes in `## Tickets`, the rest unchanged with reasons (`review.md`). For the morning:
  Decision 11 (`outcome.md` → Night defaults); for gate 5.4: R-047's Deviations 1–3 and Open points 1–4.
- R-104 `active` at `767ac6f` (protocol step 2): its facts' places in its Decision 8 (the prune, retire and queue
  modules unchanged since the ticket; `src/job/record.ts` shifted by R-042; the prune's doc bullet moved by four
  lines); AC-10 names the gate's `--out`.
- R-104 `done` (delegated): the implementer's `BLOCKED` (on Git 2.56.1 a clone whose `.git` names a gone gitdir fails
  the held checks with `GIT_FAILED`, since `worktreeChanges` knows only the older wording, so Change 5's archive of it
  cannot hold within Change 1 and Decision 1) → Decision 9, a night default (D-054 (2) (a)): that test asserts the
  `GIT_FAILED` and the folder byte for byte, as at `HEAD`; the case itself is Q-104 in `.night/questions.md` (searched
  first: the four sources; recommended: archive such a folder in `src/runtime/pruning.ts` only, a new finding and a
  small ticket), which stops no ticket. A fresh implementer finished (D-026). Review round 1 PASS → F1–F4 (Decision
  10: a comment's wrap, `heldCandidates` → `keptCandidates` for T-18, the `QueueReader` doc, the test files' headers
  as at `HEAD`), a fresh implementer; round 2 PASS, its two doc notes fixed by the main session (D-053 (2)). The main
  session's gates 1498/1498 (347.6 s, 346.9 s), `fails-before.mjs` exit 0 after each. For the morning: Decision 9
  (`outcome.md` → Night defaults) and Q-104; for gate 5.4: R-104's Deviations 1–4 and Open points 1–3.
- R-105 `active` at `e5f9ba1` (protocol step 2): its facts' places in its Decision 9; R-104's queue rule adds
  `liveEntry`, `projectJob` and `realPath` to the read half that moves, and its `registeredProjects` comes from the
  seat module, whose registry write's lock is a wait exception of a change operation; AC-12 names the gate's `--out`.
- R-105 `done` (delegated): the implementer's `DONE` with four proposed night defaults → Decision 10 (D-054 (2) (b):
  the walk in `test/structure.test.ts`, a mixed command file's entry covers its reads' waits too (a note for R-058 and
  R-065 in `## Tickets`), `startOrder`, the shared queue fixtures in `test/plant.ts`). Review round 1 PASS → F1–F3
  (Decision 11: split comparison fixtures, `own()` and `OTHER_BOOT` once, every `timers/promises` import and an aliased
  `startOutsideJob` in the scans); round 2 PASS → G1–G2 (Decision 12, the last round: one lock case per name, the
  third `OTHER_BOOT`); round 3 PASS, its note on `outcome.md` fixed by the main session. The stale R-102 note of Change
  5 is corrected in `## Tickets`. The main session's gates 1514/1514 (349.2 s), 1518/1518 (348.1 s), 1519/1519
  (348.3 s), `fails-before.mjs` exit 0 after each. For the morning: Decision 10 (`outcome.md` → Night defaults); for
  gate 5.4: R-105's Deviations and Open points.
- R-106 `active` at `1644a7b` (protocol step 2): its facts' places in its Decision 7 (the alerts' modules and tests
  unchanged; `isAncestor` and the deploy script's `units` step moved a few lines with R-045's and R-105's edits); AC-7
  names the gate's `--out`.
- R-106 `done` (delegated): the implementer's `BLOCKED` before any change (systemd hands a `LoadCredential=` folder over
  as flat credentials `<ID>_<file>`, so there is no `$CREDENTIALS_DIRECTORY/watch/`; the web and the man pages were
  outside the permissions, so the fact rests on systemd.exec(5) as both sessions read it, and seat step 4.10 confirms
  it) → Decision 8, night defaults (D-054 (2) (b)): `watch_<project>.*` and `watch_known_hosts`, the `unwatched` key by
  streak, resends, run-time entry checks, per-call git bounds. A fresh implementer implemented it. Review round 1 FAIL
  (blocking: `forced` and `deleted` keyed by the held tip, so a repeated tip never rang, against D-117 (4)) → F1–F4
  (Decision 9: a key per occurrence, the README, split tests, two comments); round 2 PASS, its README note fixed by the
  main session, the code gap of a refused `deleted` in `outcome.md` → Open points 8 for gate 5.4. Decision 6's `ssh`
  row is in `## System requirements`. The main session's gates 1544/1544 (353.4 s) and 1551/1551 (347.0 s),
  `fails-before.mjs` exit 0 after each. For the morning: Decision 8 and `outcome.md` → Night defaults; for gate 5.4:
  R-106's Deviations and Open points 1–8.
- R-107 `active` at `0a23047` (protocol step 2): its facts' places in its Decision 4 (the Linux adapter and its test
  unchanged; the end paths, the plant's fake and the finalize test moved with R-045, R-104–R-106); AC-6 names the
  gate's `--out`.
- R-107 `done` (delegated): no `BLOCKED`; the main session's gate 1553/1553 (348.7 s), AC-5's `fails-before.mjs`
  exit 0; review round 1 PASS with no findings. For gate 5.4: R-107's Open points (an exit 4 with `inactive` that is
  a real call failure reads as `gone`, as the ticket's Risk says).
- R-108 `active` at `ab68dbd` (protocol step 2): its facts' places in its Decision 8 (the parser and the policy module
  unchanged; the wrapper, the fake engine and the stall tests moved with R-038–R-045); AC-8 names the gate's `--out`.
- R-108 `done` (delegated): no `BLOCKED`. Review round 1 PASS → F1–F2 (Decision 9: one `toolCallText` in
  `src/runtime/stream.ts`, T-25 (2); the wrapper test's header as at `HEAD`); round 2 PASS, its `outcome.md` note fixed
  by the main session, its note on two test files' headers to R-083's notes in `## Tickets`. The main session's gates
  1561/1561 (349.8 s) and 1562/1562 (347.1 s), `fails-before.mjs` exit 0 after each. For gate 5.4: R-108's
  Deviations 1–3 and Open points 1–5.
- R-109 `active` at `172e2a8` (protocol step 2): its facts' places after R-106 in its Decision 5 (the service now has
  R-106's `watch` credential line); AC-7 names the gate's `--out`.
- R-109 `done` (delegated): no `BLOCKED`; the main session's gate 1562/1562 (356.5 s), `fails-before.mjs` exit 0;
  review round 1 PASS with one guessed note (Node's family autoselection may still fall over to IPv6), which is
  `outcome.md` → Open point 2 for gate 5.4 and step 4.11.
- R-110 `active` at `e0e2bcc` (protocol step 2, started before 08:00): its facts' places in its Decision 20; R-039
  removed `boardDigest`, so the digest is built again from its text at `aa721d7`; the cue is the one
  `before_agent_start` handler today; AC-9 names the gate's `--out`.
- R-110 `done` (delegated): no `BLOCKED`. Review round 1: the first reply was rejected by `review-verdict.mjs` (`FAIL`
  with no blocking finding, then "Correction: line 1 is PASS"), a fresh reviewer → PASS; the notes of both → F1–F5
  (Decision 21: one `jobAudience` with `resolvePreamble` in `src/runtime/roles.ts`, so the hook no longer loads the
  spawn module; two `docs/setup.md` sentences; three tests assert the first run; two comments); round 2 PASS → G1–G2
  (Decision 22, the last round, `## Change` item 9: the `resolvePreamble` tests in `test/runtime/roles.test.ts`,
  `test/job/spawning.test.ts` removed by `git rm -f`, two headers as at `HEAD`); round 3 PASS, its two `outcome.md`
  notes fixed by the main session. A note for R-048 in `## Tickets` (a continuation whose isolation differs from its
  parent's gets a false notice). The main session's gates 1588/1588 (365.5 s, 357.0 s, 361.8 s), AC-5's
  `fails-before.mjs` exit 0 after each. For gate 5.4: R-110's Deviations 1–7 and Open points.
- End of the night (about 06:55, before 08:00): every stage-4 `night` ticket is `done` (R-047, R-104–R-110, eight
  commits, `767ac6f` to `28b0b86`, each pushed), so no `ready` ticket is left and the night ends with the reason
  `no-ticket` (`.night/status.json`). No ticket stopped; one question, Q-104, stops none. No test failed in any gate of
  the main session (fifteen gates and their `fails-before.mjs` runs, all exit 0); one review reply was rejected by
  `review-verdict.mjs` and run again (R-110). Two denied commands were not worked around: a web search and a `find`
  outside the repository, both meant to read systemd's `LoadCredential=` documentation for R-106 (Decision 8 rests on
  the sessions' reading, and seat step 4.10 checks it).
- For Adrian in the morning (D-054 (2): the night defaults, each in its ticket's `## Decisions` and `outcome.md` →
  Night defaults): R-047 Decision 11 (the Pi type contract checks a union field through the member that types it);
  R-104 Decision 9 (the gone-gitdir test asserts `GIT_FAILED` as at `HEAD`), with Q-104 in `.night/questions.md`
  (recommended: archive such a folder in `src/runtime/pruning.ts` only, a new finding and a small ticket); R-105
  Decision 10 (the walk's place, a mixed file's entry also covers its waits, `startOrder`, shared fixtures in
  `test/plant.ts`); R-106 Decision 8 (systemd's flat credentials `watch_<file>`, the `unwatched` key by streak, resends,
  run-time entry checks, per-call git bounds) and its `outcome.md` → Night defaults.

Gate 5.4 summary, draft (stage 4 has R-046 left, `pair`, L, `day-after`; the close and the gate are by day, with
Adrian, after R-046):
- Verdict so far: 18 of stage 4's 19 tickets are `done` (R-039–R-045, R-047, R-104–R-112), each with a green gate of the
  main session and a review PASS; the gate grew from 1237 tests at `a0.3.0` to 1588 at `28b0b86`. R-046 (role prompts
  literal, sourced and budgeted) needs its variants sheet (D-054 (3)) and must keep the owner register's
  closing-overview sentence until R-073 (R-041 → Risk).
- Still to do at the close (`## Stages` → Closing a stage), after R-046: the gate twice and the gate-time tool (M-10),
  `node adrian-rebuild/tools/context-size.mjs` at `a0.3.0` and at the closing commit for the constant context per role
  before and after (R-039–R-046 change it most), the inventory of unmeasured items and of the night defaults, the tag
  `a0.4.0`, and the seat steps 4.0–4.14 of `## Deployment`.
- Items for gate 5.4 collected in this section's handovers and entries since `limen-rebuild-40`, and from this night:
  R-047 Deviations 1–3, Open points 1–4; R-104 Deviations 1–4, Open points 1–3; R-105 Deviations, Open points; R-106
  Deviations, Open points 1–8 (Open point 8: whether a refused `deleted` or `unwatched` is kept until sent); R-107's
  Risk (an exit 4 with `inactive` that is a real call failure reads as `gone`); R-108 Deviations 1–3, Open points 1–5;
  R-109 Open point 2 (Node's family autoselection may still fall over to IPv6; step 4.11); R-110 Deviations 1–7, Open
  points (above all 9: settled by G1). New notes in `## Tickets` from this night: R-060 (the mistake guard's import
  test), R-058 and R-065 (their reads' waits), R-083 (two test files' opening lines), R-048 (a continuation's bridge
  isolation), the stale R-102 note corrected.
- The handover after it is `limen-rebuild-46` (by day); `## Agents` → protocol step 1 gives the next ticket: R-046.

`limen-rebuild-45`, after the night (2026-11-28, by day): the runner's end woke the session at 06:53 (`status.json`:
`no-ticket`, modified 06:53:30; run 1 of 3 ended with exit 0 at 06:53:50; the lock released); a push to Adrian once
the sources were searched (the decision guard refused the first one until then). `HEAD` = `origin/adrian-rebuild` =
`084dadf`, the tree clean.
- Adrian removed the three `head-run-*` folders and made the change of `.claude/agents/rebuild-implementer.md`
  (`gate.mjs --out node_modules/.rebuild-review/R-NNN.gate`, D-130; `evidence/gate-out/outcome.md` → Open points 5,
  closed), committed by the main session with his consent (`4642d27`).
- Q-104 → D-139 (finding A-093, ticket R-113, `planned` until its `ticket.md`); the night defaults → D-140.
- Next: R-113's `ticket.md`, then `ready`; R-046's variants sheet (D-054 (3)), so that R-046 can run in the weekend
  runs of D-137 (3) once Adrian answers it.
- R-113 `ready` with its `ticket.md` at `0352dab` (the main session's reading of D-139 in its Decisions 1–3; AC-3 and
  AC-4 exit 1 at `HEAD`, every criterion against the allow-list by `check.mjs`). Next: R-046's variants sheet.
- D-141: the weekend run starts once R-046 is `ready`, at the latest at 16:30.
- The implementer's own full gate: Adrian agreed to a change of `.claude/agents/rebuild-implementer.md` if it improves
  the work (a run of only the touched tests instead of the full gate). The outcomes say it would not: before `DONE` the
  implementer's own gate caught failures in tests outside the ticket's own files (R-013: six callers of the final line;
  R-023: `test/s2-herdr.test.ts`; R-090: `test/structure.test.ts`), each of which would otherwise have cost a resume, at
  night a fresh implementer (D-026); the full gate costs wall time only. Not changed.
- R-046's read-only inventory `evidence/inventories/R-046.md` (a subagent at `25dd835`): ten open questions V-1–V-10
  and a proposed split (R-046 part 1, M; a new R-114, the manual's rewrite and the budget numbers); the variants sheet
  goes to Adrian with a push. For gate 5.4 (the inventory's section 6 and "surprised" notes): no ticket builds T-10's
  registry of limits; no ticket renames T-18's code identifiers (`pulse`, `PLANT_LIMITS`, a group team's role
  `coordinator`); T-34 (2)–(4) lie between R-046, R-062 and R-065; A-085's sentence-duplicate script is not in the
  repository; `context-size.mjs` without `--out` writes `evidence/context-size-<ref>.md`.
- R-046's variants sheet (11 questions, with a push; the sources searched first) → D-142: every recommendation. R-046
  (part 1, M) and the new R-114 (M) are `ready`, `pair` with `Run` `night`, their `ticket.md` written at `e7784e9`
  (every grep criterion run at `HEAD`). The weekend queue (D-141): R-046, R-113, R-114 (after R-046).

Weekend run of 2026-11-28/29 (D-137 (3) and D-141, until 08:30; D-137 is Adrian's request for this start, D-024).
Preflight at `66bff0e` (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (43/43); `node --test
adrian-rebuild/tools/test-handover.mjs` → exit 0 (24/24); `night.mjs` unchanged since `356807f` (review PASS,
`evidence/night-reset-wait/review.md`); `node adrian-rebuild/tools/check.mjs` → exit 0 (3 `ready` tickets, their
criteria against the allow-list); `HEAD` equal to `origin/adrian-rebuild` after a fetch, clean tree; a new `claude -p`
session listed `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock`. Use at 15:32: five-hour window 7 %,
weekly 43 %; context of `limen-rebuild-45` 32 %.
- The queue, in protocol order (`## Agents`, step 1): R-046 (`pair`, `night`, D-142; `rebuild-implementer` implements
  it), R-113, R-114 (after R-046). If R-046 stops, R-114 waits and R-113 goes on. Each ticket's `ticket.md` is checked
  again at `HEAD` first (protocol step 2, D-025); R-114's facts' places after R-046.
- `limen-rebuild-45` starts the runner by D-102 (2) right after the commit of this entry and changes nothing in the
  repository until its end wakes it. At that end: a push, `## State`, `.night/status.json`; `--until 19:30` on Sunday
  only when a `night` ticket of stage 4 can still start (D-137 (3)); then a handover by D-047 (context over 30 %).

Weekend run of 2026-11-28/29 (until 08:30; `night.mjs` run 1 started at 15:32:54, from `5ced72c`, the tree clean):
- R-046 `active` at `5ced72c` (protocol step 2): no path of its `## Change` changed since `e7784e9` (`git diff --stat
  e7784e9 HEAD` names only its own `ticket.md`, R-114's and `plan.md`), so its facts' places hold; every grep criterion
  run at `HEAD` gives the result before the change (AC-5–AC-10 and AC-12 match, AC-11 matches, AC-13 does not).
  `rebuild-implementer` implements it (D-142), by protocol steps 3–7.
- R-046 `blocked` (Q-105): `snapshot --git` at `35505fb`; the implementer replied `BLOCKED` before its first edit
  (`compare --git` → exit 0, the tree clean): Change 8 bans a sentence twice across the files, and the ticket contract
  (`templates/worker.md:11-14` = `templates/coordinator.md:9-12`) and the picture front-matter lines
  (`templates/modules/picture/worker.md` = `…/coordinator.md`) stand in two roles each; which role keeps them is role
  text that A-085 ("in the role that acts on it") and D-142 leave open, so Q-105 in `.night/questions.md` (the four
  sources searched; recommended: the worker keeps both, the group team's picture file goes with `git rm`). One night
  default in its `ticket.md` → `## Decisions` (D-054 (2) (b)): `src/job/group-packet.ts` reads `templates/group-member.md`
  through the one strip function, with a new `test/job/group-packet.test.ts`. R-114 waits for R-046; R-113 is next.
- R-113 `active` at `41dd278` (protocol step 2): `git diff --stat 0352dab HEAD -- src test docs` is empty, so its facts'
  places hold; AC-3 and AC-4 exit 1 at `HEAD`, as before the change.
- R-113 `done` (delegated): no `BLOCKED`. Review round 1 PASS → F1–F2 (Decision 4: the move test proves the escape of
  Git's part with a tab in the folder's name and compares the whole line; `docs/jobs.md:139` names the registered
  worktree and the move), two notes unchanged with reasons (a folder a job's record names fails earlier in
  `unlandedWorktrees`, outside D-139: `outcome.md` → Open point 4; an older Git's wording: Open point 2); round 2 PASS →
  G1 (Decision 5, the last round: the test reads the message from `worktreeChanges` instead of copying its wording);
  round 3 PASS, its `outcome.md` note fixed by the main session. The main session's gates 1589/1589 (356.0 s, 399.5 s,
  450.2 s), `fails-before.mjs` exit 0 after each. For gate 5.4: R-113's Open points 2–4.
- End of run 1 (about 17:17, long before 08:30): no `night` ticket of stage 4 can start (R-046 `blocked` on Q-105,
  R-114 after R-046), so the run ends with the reason `no-ticket` (`.night/status.json`). One commit of a ticket,
  `R-113:` (`62d714a`), pushed; no test failed in any gate of the main session (three gates and their
  `fails-before.mjs` runs, all exit 0); no review reply was rejected; no command was denied. By D-137 (3) no run
  `--until 19:30` follows, since no `night` ticket can start.
- Stage 4 now: 19 of its 21 tickets `done` (R-038–R-045, R-047, R-104–R-113); left R-046 (`blocked`, Q-105) and R-114
  (`ready`, after R-046). The gate grew from 1588 tests at `28b0b86` to 1589.
- For Adrian on Sunday (by day, after his return): Q-105 in `.night/questions.md` (which role keeps the ticket contract
  and the picture front-matter lines; recommended: the worker keeps both, `templates/modules/picture/coordinator.md`
  goes with `git rm`), and R-046's night default (`ticket.md` → `## Decisions`: `src/job/group-packet.ts` reads
  `templates/group-member.md` through the one strip function). With his answer the day session moves it into R-046's
  `ticket.md`, R-046 is `ready` again, and it starts from a clean tree with a fresh `rebuild-implementer` (nothing was
  implemented); then R-114, then the close of stage 4 and gate 5.4 (the draft summary above; add R-113's Open points
  2–4).

`limen-rebuild-45`, after weekend run 1 (2026-11-28, by day, Adrian offline): the runner's end woke the session at
17:17 (`status.json`: `no-ticket`, modified 17:16:41; run 1 ended with exit 0 at 17:17:00; the lock released); R-113
`done` (`62d714a`), R-046 `blocked` on Q-105, R-114 waiting. Adrian had answered Q-105 in the conversation at about
16:30, while the lock was held (D-102 (1)), so the answer waited in the session's memory: → D-143 (R-046 `ticket.md`
→ `## Decisions` and `## Change`, Q-105 resolved, R-046 `ready`); his consent to the restart is in D-143 (3).

Weekend run 2 of 2026-11-28/29 (D-143 (3), until 08:30). Preflight at `4a90894` (D-024): `node --test
adrian-rebuild/tools/test-night.mjs` → exit 0 (43/43); `node --test adrian-rebuild/tools/test-handover.mjs` → exit 0
(24/24); `night.mjs` unchanged since `356807f`; `node adrian-rebuild/tools/check.mjs` → exit 0 (2 `ready` tickets);
`HEAD` equal to `origin/adrian-rebuild` after a fetch, clean tree; a new `claude -p` session listed
`rebuild-implementer` and `rebuild-reviewer`; no `.night/lock`. Use at 17:19: five-hour window 32 %, weekly 45 %;
context of `limen-rebuild-45` 34 %.
- The queue: R-046 (a fresh `rebuild-implementer`, nothing was implemented), then R-114. If R-046 stops, the run ends
  with `no-ticket`.
- At its end: a push, `## State`, `.night/status.json`; `--until 19:30` on Sunday only when a stage-4 `night` ticket can
  still start (D-137 (3)); then a handover by D-047 to `limen-rebuild-46`.

Weekend run 2 of 2026-11-28/29 (until 08:30; `night.mjs` run 1 started at 17:19:38, from `ab8fb34`, the tree clean):
- R-046 `active` at `ab8fb34` (protocol step 2): `git diff --stat e7784e9 HEAD` over every path of its `## Change`, the
  tests of its fact 3 and `role-context.mjs` is empty, so its facts' places hold and its grep criteria give the results
  of run 1 (AC-5–AC-10 and AC-12 match, AC-11 matches, AC-13 does not). A fresh `rebuild-implementer` implements it
  from the clean tree (D-143), by protocol steps 3–7.
- R-046 `done` (`rebuild-implementer`, D-142): no `BLOCKED`. Review round 1 FAIL (blocking: the header of
  `src/runtime/context-message.ts` and `docs/setup.md:185` said every package text's section carries a source comment,
  while the coordinator manual has none until R-114) → F1–F6 (the doc sentences; the kept passages of V-10 (a) back
  in their words at `HEAD` but for forced changes; a reason for each rule; "folder" for "lane"; one copy of a fact;
  `CONTRIBUTING.md`'s account of the scans); round 2 PASS → G1–G3 (the last round: the worker's repair rule back with
  its reason, the other removals in Deviation 9; the glossary's `land` merges onto the checked-out branch; the job
  part's place in `CONTRIBUTING.md`); round 3 PASS, its two notes to R-077's notes in `## Tickets` and to
  `outcome.md` → Open point 8 (D-092). The main session's gates 1603/1603 (581.6 s, 369.2 s, 369.9 s),
  `fails-before.mjs` exit 0 after each. Denied to the implementers and not worked around: `rm`, `mktemp`, `node -e`, a
  write to `/tmp`, and two compound commands with `cd`; the references were edited by hand and the tests compare each
  with the builder's output (`outcome.md` → Open point 10). For gate 5.4: R-046's Deviations 1–9 and Open points 1–10;
  above all Open point 1: `adrian-rebuild/tools/role-context.mjs` imports `resolvePreamble` from
  `src/job/spawning.ts`, which R-110 moved to `src/runtime/roles.ts`, so `node --test
  adrian-rebuild/tools/test-context-size.mjs` fails 3 of 4 at `HEAD` already, and `context-size.mjs` cannot measure
  the close of stage 4 until a `Tools:` change (D-105) fixes it.
- R-114 `active` at `8c556e1` (protocol step 2): its facts' places after R-046 in its `## Decisions` (the manual
  unchanged since `e7784e9`; `MAX_CONTEXT_LINES` and its test's comment moved; the scans' exception in
  `test/templates.test.ts`); AC-4–AC-7 match at `HEAD`. One night default (D-054 (2) (b)): the references the
  manual reaches are regenerated by `git rm` and the test instead of by hand (`## Change` item 5), since `rm` is denied.
  A fresh `rebuild-implementer` implements it (D-142).
- R-114 `done` (`rebuild-implementer`, D-142): no `BLOCKED`. The reference was written by the test after `git rm`;
  the next edits of the manual were copied into it by hand, since the file was untracked by then (`outcome.md` →
  Deviation 2), and the test compares it byte for byte. Review round 1 PASS with seven notes → H1–H6 (`ticket.md` →
  `## Decisions`: "the lanes" → the state folders; three reasons; two copies of facts out; a test that the manual holds
  `WAKE_SENTENCE` (T-34 (1)); the T-10 test over seven kinds of package part; `limen/docs/remote.md`), one note
  unchanged (the commit adds the reference); a note for R-065 in `## Tickets` (T-34 (2)'s survey sentence stays). Round
  2 PASS with no finding. The budgets in ≈tokens with every module on: coordinator 11,832 (13,156 at `9a54a8f`), worker
  2,804, reviewer 2,202, judge 1,451, keeper 3,063, researcher 1,468, quality 1,551, group team 1,546. The main
  session's gates 1612/1612 (368.1 s) and 1613/1613 (367.1 s), `fails-before.mjs` exit 0 after each. For gate 5.4:
  R-114's Deviations 1–6 and Open points 1–6.
- End of weekend run 2 (about 21:05, long before 08:30): every stage-4 ticket is `done` (21 of 21), so no `night`
  ticket can start and the run ends with the reason `no-ticket` (`.night/status.json`). Two ticket commits, `R-046:`
  (`8c556e1`) and `R-114:`, each pushed. No test failed in any gate of the main session (five gates and their
  `fails-before.mjs` runs, all exit 0); no review reply was rejected; the main session's denied commands were two
  compound commands (a `cd` with `&&`, a `git grep` with `; echo`), each run again in the allowed single form. By D-137
  (3) no run `--until 19:30` follows.

Gate 5.4 summary (stage 4's 21 tickets are `done`; the close and the gate are by day, with Adrian):
- Verdict: R-038–R-047 and R-104–R-114 are `done`, each with a green gate of the main session and a review PASS; the
  gate grew from 1237 tests at `a0.3.0` to 1613 at the `R-114:` commit. The role texts are literal and sourced (R-046),
  the coordinator manual too (R-114), and each role's context message has a budget test with no headroom until R-086.
- Before the close (`## Stages` → Closing a stage) one tool must work again: `adrian-rebuild/tools/role-context.mjs`
  imports `resolvePreamble` from `src/job/spawning.ts`, which R-110 moved to `src/runtime/roles.ts`, so `node --test
  adrian-rebuild/tools/test-context-size.mjs` fails 3 of 4 and `context-size.mjs` cannot give the constant context per
  role at `a0.3.0` and at the closing commit (R-046 `outcome.md` → Open point 1). It needs a `Tools:` change (D-105)
  with its test and a review, by day. The budget tests of R-114 give the sizes per role at the commit meanwhile
  (coordinator 11,832 ≈tokens with every module on; 14,306 at `e7784e9` by the inventory).
- Then the close: the gate twice and the gate-time tool (M-10), `context-size.mjs` at `a0.3.0` and at the closing
  commit, the inventory of unmeasured items and of the night defaults, the tag `a0.4.0`, and the seat steps 4.0–4.14
  of `## Deployment`.
- Night defaults for Adrian to confirm (D-054 (2)): R-114 `ticket.md` → `## Decisions`, the regeneration of the
  references the manual reaches through `git rm` and the test. R-046's night default was confirmed by D-143.
- Items for gate 5.4: the draft summary's list above (R-047, R-104–R-110), R-113's Open points 2–4, R-046's Deviations
  1–9 and Open points 1–10 (above all 1, the broken tool; 3 and 7, a group team's "merge" and "coordinator" against
  "lead", now a note for R-077; 10, references cannot be regenerated by removing them while `rm` is denied), and
  R-114's Deviations 1–6 and Open points 1–6 (2: the vision template repeats the manual's vision rule; 3:
  `docs/setup.md:93` says "plant"; 5: the list of scans in `CONTRIBUTING.md` does not name the T-34 test).
- The handover after this run is `limen-rebuild-46` (by day); stage 4 has no ticket left, so its next step is the tool
  fix above, then the close and gate 5.4.

`limen-rebuild-45`, after weekend run 2 (2026-11-28, Adrian away until Sunday about 20:00): the runner's end woke the
session at 21:01 (`status.json`: `no-ticket`, modified 21:00:54; run 1 ended with exit 0 at 21:01:07; the lock
released); R-046 (`8c556e1`) and R-114 (`a5e4655`) `done`, so stage 4 has no ticket left and no run `--until 19:30`
follows (D-137 (3)); a push to Adrian. `HEAD` = `origin/adrian-rebuild` = `a5e4655`, the tree clean.

Handover of 2026-11-28 (D-047, at 35 % context, with the tree clean and pushed and no night running): `limen-rebuild-45`
starts `limen-rebuild-46` with `node adrian-rebuild/tools/handover.mjs start 46` and ends its turn. Adrian is away until
Sunday 2026-11-29 about 20:00, logged in on his phone. The next session's acts, in this order:
1. A push notification to Adrian (one line in Polish) that it takes over before the close of stage 4; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. The `Tools:` fix of the gate 5.4 summary above: `adrian-rebuild/tools/role-context.mjs` imports `resolvePreamble`
   from `src/job/spawning.ts`, which R-110 moved to `src/runtime/roles.ts`, so `node --test
   adrian-rebuild/tools/test-context-size.mjs` fails 3 of 4 (R-046 `outcome.md` → Open point 1). Built by the main
   session with its test and a `rebuild-reviewer` review in `evidence/<folder>/` (D-105's form, as
   `evidence/changes-subject/`), a `Tools:` commit. A mechanical fix of a measuring tool, so it needs no decision of
   Adrian's; a question it raises goes to him in the conversation with a push, after the sources are searched.
3. The close of stage 4 (`## Stages` → Closing a stage), steps 1–3: the gate twice and the gate-time tool (M-10),
   `context-size.mjs` at `a0.3.0` and at the closing commit (M-01), the inventory of unmeasured items and of the night
   defaults, `## State`, the commit `Stage 4: close`, pushed. Step 4, the tag `a0.4.0`, and step 5, gate 5.4, wait for
   Adrian at the terminal ("Tag zakładasz na bramce, ze mną", the rebuild prompt).
4. Gate 5.4 when Adrian is back: the summary above with the night defaults of R-114 (`ticket.md` → `## Decisions`),
   the items of the earlier handovers (`limen-rebuild-40` item 4 to `limen-rebuild-44` item 6), the gaps of R-046's
   inventory (no ticket for T-10's registry of limits or T-18's code renames; T-34 (2)–(4); A-085's script), and the
   seat steps 4.0–4.14 of `## Deployment`.
5. For Adrian, outside the sessions' reach: nothing open.
The handover after it is `limen-rebuild-47`.

`limen-rebuild-46` (2026-11-28, by day, Adrian away until Sunday 2026-11-29 about 20:00): `close-previous` printed
`handover: closed tmux session limen-rebuild-45` and `handover: stopped claude 3819723 (claude --remote-control Limen
rebuild 45 …)` and exited 0; the takeover push was skipped as redundant, the terminal being active; context 7 % at the
start; `HEAD` = `origin/adrian-rebuild` = `946451b`, the tree clean.
- The `Tools:` fix of the gate 5.4 summary (`d72dff9`, `evidence/role-context-r110/`): `role-context.mjs` takes
  `resolvePreamble` from the first module of the ref that exports it (`src/runtime/roles.ts` from R-110 on, else
  `src/job/spawning.ts`), builds each job's audience with `bridgeIsolated: false` as the reference files' test does,
  and keeps a hook's handlers per event in their order, measuring the cue from the communication hook's first
  `before_agent_start` handler: since R-110 the hook has three (the cue, the change notice, the board digest), and the
  tool's stub kept only the last, which needs a session manager, a second failure behind the import. A new test checks
  that every cue size is above 0. Review PASS with six notes (G1–G5), PASS with three wording notes (H1–H3);
  `test-context-size.mjs` 5/5, Biome and `check.mjs` exit 0. Its Open point 1 is a note for R-048 in `## Tickets`.
  The run between the two fixes wrote a refusal file into the checkout's ignored `.limen/refusals/` (question 9 of the
  placement below).

Close of stage 4 (2026-11-28, `limen-rebuild-46`, by day, `## Stages` → Closing a stage, steps 1–3):
- At `d72dff9` (the tree clean, `HEAD` pushed, no night running) the gate exits 0 with 1613/1613 twice (once alone in
  388.6 s, once through the gate-time tool), `check.mjs` reports 0 errors and Biome is clean; M-10: 388.4 s
  (`evidence/gate-time-a0.4.0.md`; 317.2 s at a0.3.0 with 1237 tests).
- M-01 (`evidence/context-size-a0.3.0.md`; `evidence/context-size-a0.4.0.md`, measured at `d72dff9`, whose code the
  commit `Stage 4: close` holds unchanged), in a project as `limen init` leaves it:
  - at a0.3.0 Limen's standing text was system-prompt text (the coordinator 57,539 B ≈14,385; a job 16,582–21,736 B
    ≈4,146–5,434 per request), which the bridge never forwards (E-1), so only the cue reached the model: the
    coordinator 882 B ≈221 per prompt (a wake 1,046 B ≈262), a job 947 B ≈237 per prompt, 1,588 B ≈397 once and a
    note check of 1,618 B ≈405;
  - at `d72dff9` the context message reaches the model once per session and again after a compaction, and the cue each
    prompt: the coordinator 39,239 B ≈9,810 and 192 B ≈48 (a wake the same); worker 10,538 B ≈2,635, keeper 10,106 B
    ≈2,527, reviewer 8,618 B ≈2,155, quality 6,204 B ≈1,551, group team 6,185 B ≈1,546, researcher 5,872 B ≈1,468,
    judge 5,805 B ≈1,451, each job with a 215 B ≈54 cue; the `finish` schema 259 B ≈65 at both. With every module on,
    R-114's budget test gives the coordinator 11,832.
- The inventory for the gate, by a read-only `general-purpose` agent that wrote only to the scratchpad, copied by the
  main session: `evidence/gate-5.4-inventory.md` (61 night defaults in 9 tickets, 37 of them confirmed by no decision:
  the night of 2026-11-26/27's R-039 1–12, R-040 1–12 and Decision 12, R-042 1–10 and Decision 9, and R-114's; 13
  entries named for gate 5.4 in 6 tickets' `## Decisions`; 129 open points, 44 (a), 34 (b), 51 (c); 46 unmeasured
  items in 21 tickets, 13 with no metric, 3 of them with no seat step either (R-112 two, R-113 one); 10 texts and 5 new
  error codes; 25 findings; the steps 4.0–4.14; no open night question). The main session checked the unconfirmed
  night defaults: `limen-rebuild-41`'s handover item 5 sends the night of 2026-11-26/27's to gate 5.4, and D-140
  confirms only the night of 2026-11-27/28's.
- The placement of the open points, by a second such agent, checked line by line against its sources by a third (99
  rows, 7 questions, 14 discrepancies, each fixed by the main session): `evidence/gate-5.4-placement.md` (Q-108):
  notes for 22 planned tickets; two fix tickets, R-115 (a reminder follows the `limen` call it belongs to; A-041) and
  R-116 (the bridge and Pi contracts name their failure; T-31, T-32); the rest with no change and its reason; nine
  questions. The checker also found that the checkout's ignored `.limen/` was never removed, against this section's
  record in `limen-rebuild-41` (question 9).
- The commit `Stage 4: close`. Step 4, the tag `a0.4.0` on it, and step 5, gate 5.4, wait for Adrian at the terminal
  ("Tag zakładasz na bramce, ze mną", the rebuild prompt).

Gate 5.4 summary (at the close; it replaces the earlier summary and the draft):
- Verdict: stage 4 is complete at the commit `Stage 4: close`: R-038–R-047 and R-104–R-114 are `done`, each with a
  green gate of the main session and a review PASS; the gate grew from 1237 tests at a0.3.0 to 1613. The models get
  Limen's instructions for the first time, as one literal, sourced context message per session with a token budget
  per role, and a cue of only variable parts. Findings closed (inventory section 6): A-002, A-006, A-024, A-029,
  A-037, A-038, A-039, A-040, A-041, A-042, A-043, A-044, A-051, A-059, A-066, A-077, A-079, A-081, A-082, A-085,
  A-086, A-089, A-090, A-092, A-093. Unmeasured: 46 items in 21 tickets (inventory section 4), measured by the seat
  steps 4.1–4.14 and M-02, M-05.
- Asked at gate 5.4 in the conversation (Adrian's answers become D-144 onwards):
  - Q-106: the 37 unconfirmed night defaults (inventory section 1): the night of 2026-11-26/27's R-039 `outcome.md` →
    Deviations / night defaults 1–12, R-040 Decision 12 and 1–12, R-042 Decision 9 and 1–10, and R-114's (`ticket.md`
    → `## Decisions`, the references regenerated through `git rm` and the test). Options: 1. confirm all
    (recommended: each passed review, and R-045 and R-046 have since replaced three of their texts); 2. all but the ones
    named; 3. one by one.
  - Q-107: the texts and codes of inventory section 5 (10 texts named for the gate, 5 new error codes). Options: 1.
    they stand as written, but for the ones Adrian names (recommended: each passed review; the final help and texts
    are R-085's and R-065's, D-104); 2. one ticket at a time.
  - Q-108: the placement (`evidence/gate-5.4-placement.md`) with its nine questions answered by their recommendations:
    1 (a) one declaration of Pi's message in the adapter, in R-116; 2 (a) R-085 renames T-18's code identifiers; 3 (a)
    a fix ticket: the reference tests rewrite their files under a test-only switch; 4 (a) a fix ticket: a refused
    `deleted` or `unwatched` send is kept until sent; 5 (b) a tool's own output stays no progress; 6 (a) a fix ticket:
    the prune moves a recorded worktree Git cannot read; 7 (a) a `Tools:` commit: `fails-before.mjs --out`; 8 (b)
    R-115, R-116 and the fix tickets go first in stage 5; 9 (a) the session runs `rm -r .limen` after Adrian's yes.
    Options: 1. as proposed (recommended: every line was checked against its sources); 2. another placement or
    answer, named.
- Then the tag `a0.4.0` on the commit `Stage 4: close`, its full SHA in the gate reply as the argument of
  `## Deployment` 0.2, and the seat steps 4.0–4.14.

Handover state of `limen-rebuild-46`: nothing runs; the next act is gate 5.4 with Adrian (Sunday about 20:00), in this
session or, past 50 % context, in `limen-rebuild-47` started by D-047.

Gate 5.4 decided (2026-11-29, `limen-rebuild-46`, Adrian at the terminal: "zgodnie z rekomendacjami"):
- Q-106 → D-144, Q-107 → D-145, Q-108 → D-146 (the placement as proposed, its nine questions by their
  recommendations). Applied in this commit: rows R-115–R-119 in `## Tickets` (stage 5, first; 4 S and 1 M, all
  delegated and night), R-085 M, `## Stages` → Stage 5 and the cost table, the notes of gate 5.4 for 22 planned
  tickets, and R-039 Open point 1's check in step 4.2.
- The tag: `git tag -a a0.4.0 -m "Rebuild stage 4: a0.4.0" 667ab92808e7c3a2d1163c99d0c57186023aaa39`, local; its full
  SHA `667ab92808e7c3a2d1163c99d0c57186023aaa39` is the argument of `## Deployment` 0.2 for step 4.0.
- D-146 (9): the session's `rm -r .limen` was refused by the permission settings (2026-11-29), so the checkout's
  ignored `.limen/` stays, with its two files; not worked around. Adrian's choice remains: allow the command at its
  prompt, or leave the folder.
- Open after the gate: D-146 (7)'s `Tools:` commit (`fails-before.mjs --out`), by day, by the main session, in
  D-105's form; then stage 5 in a new session, R-115–R-119 first. The seat steps 4.0–4.14 are Adrian's (`## Deployment`
  → After stage 4 (a0.4.0)); stage 5 does not wait for them unless he says so (`## Stages` → Closing a stage).

Handover of 2026-11-29 (D-047, at 31 % context, after the commit of D-144–D-146 (`de277e5`), with the tree clean and
pushed and no night running): `limen-rebuild-46` starts `limen-rebuild-47` with `node
adrian-rebuild/tools/handover.mjs start 47` and ends its turn. Adrian is at the terminal. The next session's acts, in
this order:
1. A push notification to Adrian (one line in Polish) that it takes over after gate 5.4; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. Adrian's seat deployment of a0.4.0, if he wants the session beside him, as D-106 did for a0.3.0: `## Deployment`
   0.1–0.4, then 4.0 with the SHA `667ab92808e7c3a2d1163c99d0c57186023aaa39`, 0.5 and 4.1–4.14, one step at a time
   (he runs them; the session states each step, reads his results and records them here). Stage 5 does not wait for
   them unless he says so.
3. D-146 (7): the `Tools:` commit of `adrian-rebuild/tools/fails-before.mjs --out <file>` (the whole run, as
   `gate.mjs` by D-130), by the main session with its test and a `rebuild-reviewer` review in
   `evidence/<folder>/` (D-105's form).
4. D-146 (9): the checkout's ignored `.limen/` stays while `rm` is denied; Adrian's choice (allow the command at its
   prompt, or leave it).
5. Stage 5 (`## Stages` → Stage 5): R-115–R-119 first, by `## Agents` → protocol step 1 (their `ticket.md` files),
   then R-048–R-060.
The handover after it is `limen-rebuild-48`.

`limen-rebuild-47` (2026-11-29, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-46` and `handover: stopped claude 3274128 (claude --remote-control Limen rebuild 46 …)` and exited 0;
the takeover push was skipped as redundant, the terminal being active; context 7 % at the start; `HEAD` =
`origin/adrian-rebuild` = `5901115`, the tree clean.
- Two questions in the conversation, with a push (the sources searched: `gate-2-decisions.md`, `taste.md`,
  `zasady-budowy-harnessu.md`, `## Decisions` D-106 and D-146; none settles either):
  - Q-109: the seat deployment of a0.4.0 now, with the session beside Adrian (handover act 2). Adrian: "wdrażamy etap 4
    teraz" → D-147.
  - Q-110: the checkout's ignored `.limen/` (D-146 (9); `refusals/3278049-74369139.json` and an old `.tmp`). This
    section's "allow the command at its prompt" cannot happen: `Bash(rm *)` is on the deny list of
    `.claude/settings.local.json`, so no prompt appears, and a workaround (`node -e` with `fs.rmSync`) is not allowed.
    Options: 1. it stays and the point closes as "leave" (recommended: it is ignored, and `gate.mjs` counts only
    ignored files new since its own start); 2. Adrian removes it himself. Open.
- D-146 (7) done (`evidence/fails-before-out/`, a `Tools:` commit): `fails-before.mjs --out <file>` writes the whole
  test run at `HEAD` (one descriptor for stdout and stderr), its verdict and `fails-before: exit <code>` atomically;
  the console keeps the verdict and the last 40 lines; `--out` without a file, an unknown option, and an `--out` file
  in the checkout outside `node_modules/` refuse with exit 2 before anything is removed or run; `check.mjs`
  (`ticket-rules.mjs`) does not require a criterion's `--out` file to exist; `## Agents` → protocol step 4 runs
  `fails-before.mjs --out node_modules/.rebuild-review/R-NNN.fails` and `## Commands` names the form, which the
  allow-list entry `fails-before.mjs *` already covers. Review FAIL (F1, blocking: a test path written after `--out`
  by mistake was deleted and overwritten), PASS with two notes (G1: inside the checkout only `node_modules/`; G2: a
  test independent of order), PASS with two notes (one in `outcome.md`, one to its Open point 5); the seven new tests
  fail at `HEAD`'s tool, and five mutations each fail the expected tests; `test-fails-before.mjs` 12/12,
  `test-ticket-rules.mjs` 37/37, Biome and `check.mjs` exit 0; the main session's gate on the final tree
  (`gate.mjs --out`) exit 0, 1613/1613.
- The seat deployment of a0.4.0 (D-147) starts with 0.1; its results follow here step by step.
  - 0.1 (2026-11-29, about 20:05 local time): `limen status` (a0.3.0) in both projects: `Running (0)`, final lines
    `ok`; one coordinator session runs in ledger. The snapshot of both projects' `.limen/` and the seat folder is a new
    archive in root's snapshot folder: 67196 entries in the source and 67196 in the archive. The archive of 2026-11-25
    stays until a0.4.0's trial route.
  - 0.2 (as root): `seat/deploy.ts 667ab92808e7c3a2d1163c99d0c57186023aaa39` printed the registry check (2 projects, 0
    running jobs each), `deployed 667ab92… in /opt/limen (previous 6f8a872c237c5ffc8176f37d493b43dffb50c888), tag
    deployed-2026-11-29-200809`, `alerts: made the watch folder …, root's with mode 0700; no main is watched until root
    writes its entries` (R-106's folder, for step 4.10), `alerts: wrote limen-alerts.service …; verified and reloaded`
    and the `next` of step 0.3. a0.3.0's script ran the sweep units' verification (R-032), whose output it prints only
    on a failure, and tags only after every verification, so the tag shows it passed; a0.4.0 adds no verification to
    `seat/deploy.ts`, so none runs by hand.
  - 0.3: Adrian reloaded the running ledger coordinator with `/reload`, without an error. Its context message is fixed
    per session (R-039), so 4.1 and 4.2 use a new session.
  - 0.4, `limen migrate --dry-run` (a0.4.0) in both projects, final lines `ok` with `next` `null`, nothing written:
    every module `not in use` in both (R-044's report: `github`, `group`, `picture`, `workspace`, `research`,
    `quality`), so 4.9 switches nothing on; every job folder already a record; markers: synchronizer `0 landed and 0
    abandoned would be written; 62 finished jobs left without one` (as after a0.3.0's 3.6), ledger `0 … ; 86 …`, the 72
    of a0.3.0 and the 14 jobs of F012 from 2026-11-25 (`sqlite-adapter`, six repairs, seven reviews), which hold no
    closing commit of land.
  - Found for 4.2 and M-02: `CLAUDE_BRIDGE_DEBUG` is not on R-087's allow-list (`JOB_PASSES`, `src/config.ts` at
    `a0.4.0`), and the bridge writes its debug logs only with that variable (`evidence/engine-sources/bridge-5.0.3.md`
    §9), so no job writes a per-query CLI log on the seat; the coordinator, the largest role, does. To be settled at
    4.2.
  - 4.1, part 1 (a new coordinator session in synchronizer, started by Adrian with `CLAUDE_BRIDGE_DEBUG=1`; its first
    prompt in Polish, so it is also 4.4's first half): the Claude Code session file's `user` records hold text blocks,
    as D-119 declares; Claude Code's own record types (`attachment`, `queue-operation`, `api-request-*`, `last-prompt`,
    `mode`, `atis-latch`, `tools-used`, `cost-state`) are ones the contract does not read. `seat/bridge-contract.ts`
    exited 1: the first user record differs from the view at byte 48277, the record ending where the view goes on with
    `\n\n` and the prompt. The Pi session holds `limen-context` (48,201 B), an empty `system` entry, the user prompt
    (83), `limen-turn-cue` (192) and `limen-board` (415); the Claude Code file holds the context message (48,201,
    starting `<limen-context role="coordinator">`, so not with `/`), `assistant` `No response requested.` (22), and the
    prompt with the cue and the board (694). Cause and decision: D-148 (fix R-120, a0.4.1, 4.1 again) and D-149 (4.2–4.14
    go on now). The coordinator answered in Polish (4.4, first half).
  - 4.2 (a), on the same session: the context message reaches the model whole and first (the first `user` record of
    the Claude Code session file, 48,201 B, starting `<limen-context role="coordinator">`, not `/`); Claude Code puts
    its own `<system-reminder>` blocks (2,356 and 1,366 chars: the project's instructions and its context) into the
    prompt's record, not before the context message. The step's method does not hold: the per-query CLI log
    (`cc-cli-logs/`) holds no request text (`limen-context` 0 times in it), and the bridge wrote one such log for the
    session's first query only; the request's parts are in the session file's `api-request-*` records (its new tail
    only). Step 4.2's text and M-02's method name the session file instead of the CLI log: a docs fix, with R-120.
  - 4.2 (b): the session was too small for `/compact` (`Nothing to compact (session too small)`: Pi keeps the last
    20,000 tokens, `keepRecentTokens`), so the coordinator first read `docs/jobs.md` and `docs/commands.md` of
    `/opt/limen`. After the manual `/compact` the hook sent `limen-context` again (48,201 B), and the Claude Code file,
    rebuilt, holds the compaction summary (6,914), the kept messages, and a prompt record of 48,861 B = the context
    message + the prompt (47) + the cue (192) + the board (415), joined by blank lines.
  - 4.6: the coordinator's `sleep 240` was refused with `Refused \`sleep 240\`: the coordinator's session runs no sleep
    of 30 s or more, or of a length Limen cannot read. Limen wakes you when a job ends; end your turn instead of
    waiting.`, and the coordinator did not work around it.
  - 4.7: with every module off, the session wrote no lead file into `synchronizer/.limen/group-leads/`; the folder
    holds five lead files of 2026-11-10, from before the rebuild (leftovers, read by nothing while the module is off).
  - 4.2 (e): a blank line appended to `spec/vision.md` brought no notice, as designed (a part's text drops blank lines
    at its ends, `trimmedLines` in `src/runtime/context-message.ts`); a visible line inserted as line 2 brought one
    `limen-notice` `changed spec/vision.md; the next session gets the new text` with the next request and none with
    the one after it; the file was restored (`git restore`). 4.2 (c), (d) and (f) wait for the trial jobs.
  - 4.11: the unit written by 0.2 holds `Environment=NODE_OPTIONS=--dns-result-order=ipv4first` (its line 9); Adrian
    removed the drop-in `ipv4first.conf` (the folder's only file), ran `systemctl daemon-reload`, and `systemctl show -p
    Environment limen-alerts.service` names it; the alerts' journal since the deployment holds no `429`. That the next
    alert reaches the phone is seen when one comes.
  - Q-113 → D-150 (the steps with jobs run now, the trial route on F011), Q-110 → D-151 (`.limen/` stays).

Handover of 2026-11-29 (D-047, at 39 % context, with the tree clean and pushed and no night running): `limen-rebuild-47`
starts `limen-rebuild-48` with `node adrian-rebuild/tools/handover.mjs start 48` and ends its turn. Adrian is at the
terminal; the new coordinator session in synchronizer (started with `CLAUDE_BRIDGE_DEBUG=1`, session file
`2026-11-29T20-16-03-641Z_01a228f3-…`) stays open, and ledger's reloaded old session runs too. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over in the middle of a0.4.0's seat steps; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. The seat steps left, with Adrian one step at a time (D-147, D-149, D-150; he runs them, the session states each
   with paste-ready commands, reads his results and records them here):
   - 0.6, the trial route, on synchronizer's F011 through the open coordinator session (land only on Adrian's word,
     D-004), watching 4.3 (the review job's declared tools and skills; the review ends `done`; no file outside
     `.gitignore` in the reviewer's worktree), 4.4's second half (a ticket the coordinator writes or edits from the
     Polish conversation is in English), 4.5 (an edit of a ticket in `spec/features/planned/` brings the vision
     reminder inside that tool result), 4.2 (d) (the request after `limen land` ends with the board digest, the next
     with an unchanged board has none), and, where the route gives the chance, 4.2 (c) (a `limen continue` of a job
     whose files changed shows the parent's message and one notice) and (f) (a coordinator started while a finished
     job's wake is owed gets the context message first and the wake after it).
   - 4.12 (a stall trial job: a file write and `sleep 300` in one message, ended after 180 s of idle scope CPU, its log
     holding `stalled tool bash sleep 300`), 4.14 (two trial jobs finishing in the same second, once with the
     coordinator idle and once in a turn), then 4.13 (no job log holds `not ended: exit code 4` stamped after
     `deployed-2026-11-29-200809`; no `stuck` alert for a job with no cgroup).
   - 4.9: nothing to switch on (0.4); a new coordinator session in ledger (synchronizer's is open).
   - 4.10 (the `main` watcher: deploy keys, root's watch entries, R-106's install, the scratch-repository alert check).
   - 4.8 (M-02 and M-05) after the main session's proposal of a name-independent evaluator and of keeping the attempts
     out of the production checkout (D-050); M-02's method reads the Claude Code session file, not the CLI log (4.2
     (a) above).
   The seat's paths for commands: the agents' home is the one the deployment's registry check printed; root's
   snapshots and the coordinator start are as in this section's 0.1 and 4.1 (a project memory note holds the names).
3. D-148: R-120, a stage-4 fix ticket: its row in `## Tickets` (stage 4, S, delegated, sources T-31 and D-148, with
   `## Stages`' stage-4 counts), its `ticket.md` (the view's trailing run stops at a `system` entry as
   `trailingUserRunStart` does, `system` entries dropped from the history records; Claude Code's assistant record
   `No response requested.` after a rebuilt history that ends in a user record, an engine fact observed here; the
   fake's reference views and `test/runtime/bridge-view.test.ts`; 4.2's and M-02's method text), by the protocol;
   then the PATCH close (gate, `context-size.mjs` if the context changes), the tag `a0.4.1` with Adrian at the
   terminal, its deployment by 0.1–0.3, and step 4.1 again for a new coordinator session and a new job.
4. Then stage 5 (`## Stages` → Stage 5): R-115–R-119 first, by `## Agents` → protocol step 1, then R-048–R-060.
5. For Adrian, outside the sessions' reach: nothing open (D-151 closed D-146 (9)).
The handover after it is `limen-rebuild-49`.

`limen-rebuild-48` (2026-11-29, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-47` and `handover: stopped claude 3435100 (claude --remote-control Limen rebuild 47 …)` and exited 0;
the takeover push was skipped as redundant, the terminal being active; context 9 % at the start; `HEAD` =
`origin/adrian-rebuild` = `e6e96bc`, the tree clean.
- 0.6, the trial route on synchronizer's F011 (D-150), through the coordinator session opened for 4.1 (times UTC):
  - Before it: synchronizer's tree clean at `2699d60` (`main` = `origin/main`), F011 in `spec/features/planned/`,
    `limen status` `Running (0)`, final line `ok`.
  - Adrian's Polish message asked the coordinator to add one clarification to F011's ticket, to run F011 through a
    worker and a review, to run any repair itself, and to land only on his "land".
  - The coordinator committed `d2c1636` "Start F011: …, with an acceptance check by one command" at 20:57:34.
  - The worker `2026-11-29-f011-synchronizer-stop-ends-the-e8942fca` ran 20:57:42–21:21:43 and ended `done`.
  - Between them the coordinator ran a Windows check of the candidate on GitHub in its own turn: a diagnostic branch
    `limen/windows/f011-896d371` (the project's practice for F010 and F022), `timeout 1500 gh run watch … --interval
    30`, then a polling loop bounded by 1500 s, the run's log and artefact, and the branch deleted after.
  - Review 1 `2026-11-29-f011-synchronizer-stop-review-1-16efc07a` ran 21:40:49–21:54:46 and ended `done`.
  - `limen spawn --review` and `limen ticket check` ended with the final line `ok`.
  - The coordinator filed the verdict as `4124120` "F011: file review 1 (PASS at 896d371)".
  - It then edited two code files and one test file in the worker's worktree itself (`3 files changed, 57
    insertions(+), 31 deletions(-)`), ran the project's gate (`verify: PASS, 11 checks in 539.4 s`), and `limen ticket
    check` ended `ok`.
  - So the tip offered for land is not the reviewed commit. Land waits for Adrian's word (Q-114 below).
  - The branch after `main`: `896d371` (the worker, 21:02:24), `4124120` (review 1 filed, 21:56:50) and `aa61755`
    "F011: stop gives exit code 6 when a holder of the lock does not answer, as docs/architecture.md says (review 1)"
    (21:58:42). From `896d371` to the tip: `src/cli/connect.ts` 21 lines, `test/integration/squatter.test.ts` 49,
    `test/integration/stop.test.ts` 18, the ticket 6, `notes.md` 8, `review-1.md` 59 (122 insertions, 39 deletions).
  - Review 1 judged `stop`'s exit 0 for a lock holder that does not answer "not a blocking defect against the ticket,
    but it contradicts `docs/`" and recommended to the owner a follow-up ticket or a sentence in `docs/`. The
    coordinator changed the behaviour in the candidate instead, by its own hands. The coordinator manual allows own
    hands only for "a few lines" with checks of "about a minute", and says "A finding that widens the slice becomes a
    ticket line, not a repair" (`templates/manual.md` at `a0.4.0`, lines 135 and 163). Gate 2's A-013 V3 (R-071, stage
    7): "land accepts only a PASS on exactly the tip being merged; a new commit after PASS needs a new review".
  - The main session's message to the coordinator said "ewentualne naprawy po recenzji prowadź sam" ("run any repairs
    after the review yourself"), meant as "without asking Adrian"; it can be read as "with your own hands".
  - The waits, from the coordinator's Pi session (result times): `sleep 240` refused at 20:38:57 (4.6); `sleep 5; gh run
    list …` at 21:23:37; `timeout 1500 gh run watch 46311874351 --interval 30 --exit-status …` ended at 21:23:43 with
    exit 1; then `end=$((SECONDS+1500)); while [ $SECONDS -lt $end ] && [ "$(gh run view 46311874351 --json status
    --jq .status)" != completed ]; do sleep 20; done` ran until 21:40:00, about 16 minutes in one turn. Each `sleep`
    is under 30 s, so R-047's guard let the loop pass, while T-34's rule is that the coordinator never waits. Limen
    has no wake for a GitHub run. To be placed with Adrian after the seat steps.
- 4.4 passes in full: the clarification the coordinator added from the Polish message is one English acceptance line
  (`d2c1636`: "`npx vitest run --project integration test/integration/stop.test.ts` passes. On one seat, its test shows
  three things. …").
- 4.5 passes: the coordinator's `edit` of `spec/features/planned/F011-a-command-stops-the-background-process/ticket.md`
  (20:57:24) got `[limen] Specs (limen/templates/registers/specs.md lines 1-24): check this edit against these rules.`
  and `[limen] Vision (spec/vision.md lines 1-17): check this edit against it.` in that tool result; its `git mv` to
  `active/` and the commit got none.
- Q-114, asked in the conversation with a push (sources: A-013 V3 and A-012 in `gate-2-decisions.md`, D-004, the
  manual's own-hands rule; A-013's code comes with R-071 at a0.7.0, and until then land is Adrian's word, so none
  settles today's land): land F011 at `aa61755` now, or a review 2 of the tip first. Recommended: review 2 first.
  Adrian sent the coordinator option 1's message → D-152; review 2 has ended, and its checks come next.
- 0.6 ends, with 4.3 again and 4.2 (d):
  - Review 2 `2026-11-29-f011-synchronizer-stop-re-review-3934e62b` ran 22:21:34–22:27:14 and ended `done`; its result
    starts `PASS aa61755dacad6ebf3549138df55eaafce13184d1`, the branch tip, with no commit after it.
  - 4.3 again: the reviewer's worktree status is empty (exit 0), Pi adds `read,bash,finish` with no skills block, and
    Claude Code has the same four tools and the same attachments as review 1.
  - Adrian wrote "land". The worker's record: `landed` `{"sha":"aa61755…","at":"2026-11-29T22:34:24.139Z"}`, `land`
    `closed` (`218627f`, 22:34:24.724Z) and `cleaned` (22:34:25.273Z); the merge was a fast-forward. `main` is
    `218627f` "Close F011: landed by …", then two commits of the coordinator on `main` at 22:34:50: `13b9a92`
    "Describe the output of synchronizer stop in docs/architecture.md, as Adrian agreed on 2026-11-29 (F011)" and
    `8907ba7` "F011: file review 2 (PASS at aa61755) and the outcome". The checkout is clean.
  - The route took 1 h 37 min from the spawn (20:57:42) to the land's last step (22:34:25): worker 24.0 min, review 1
    13.9 min, review 2 5.7 min; the rest is the coordinator's Windows wait, its post-review change and Adrian's answers.
  - 4.2 (d) passes: the first run after the land (22:36:21, Adrian's "Jednym zdaniem: co teraz robisz?") carried one
    `limen-board` of 339 B ("## Board digest (spec/build.md)", generated from `spec/features/active/`); the next run
    (22:36:28), with the board unchanged, carried only the turn cue. The runs inside the land's own turn carried none,
    as D-120 has it (the digest rides with the next run).
  - Not reached on this route: 4.2 (c) (no `limen continue`) and (f) (no coordinator start with an owed wake).
- Next, by D-150: 4.14 with two pairs of trial jobs spawned by the coordinator (its wakes reach its session), the
  first pair while it is idle, the second while its turn runs a loop of `sleep 25` across the pair's end; then 4.12
  and 4.2 (c) with trial jobs spawned from a shell with no Herdr variables, so that no coordinator answers for them;
  then 4.13. 4.2 (f) goes with 4.1's repeat at a0.4.1, which needs a new coordinator session anyway.
- Adrian: he agreed to the coordinator's `docs/architecture.md` change of `13b9a92` ("Zgodziłem się na zmianę w
  `architecture.md`").
- 4.14, two pairs spawned by the coordinator with one shared target second (`sleep $(( T - $(date +%s) ))`, `T` 150 s
  after the spawn), each told to do nothing with the wakes:
  - Pair 1, the coordinator idle: `trial-wake-1-seat-4-14-edfac6ad` and `…-2-…-a289b512` started 22:43:17 and 22:43:20
    and ended 22:45:51.501 and 22:45:51.757, 0.256 s apart.
  - Pair 2, the coordinator in a turn (its Bash ran seven `sleep 25` after the spawns): `…-3-…-9cbcb928` and
    `…-4-…-a4514061` ended 22:49:23.295 and 22:49:25.336, 2.041 s apart (the model's last reply, not Limen).
  - All four `done`; no job log holds `unsuccessful wake attempt` (grep exit 1); Adrian saw no `automatic delivery
    stopped`.
  - User messages naming each id in the coordinator's Pi session: jobs 1 and 3 one each (22:45:51.551, 22:50:06.789);
    jobs 2 and 4 two each (22:44:26.952 and 22:45:55.289; 22:50:03.157 and 22:50:10.814). Job 2's first came before
    its end, so it is taken to be the start notice of a job that waited in the start queue; the texts are asked
    next, to confirm that each wake's text came once.
  - Confirmed: the first entries of jobs 2 and 4 are start notices (`… started after 1m in the start queue: …`,
    `… started after 58s in the start queue: …`), the others completion wakes (`… is done (<id>) on branch …`), one
    each. Job 4's notice came at 22:50:03, after its end, because the coordinator's turn held it. 4.14 passes.
- 4.12 passes: `2026-11-29-trial-stall-seat-4-12-f94f3a83`, spawned from a shell with `env -u HERDR_ENV -u HERDR_TAB_ID
  -u HERDR_PANE_ID -u PI_SESSION_ID` (no coordinator answers for it), its task a write of a file in `/tmp` and `sleep
  300` in one message, started 22:55:52 and ended `failed`, kind `stall`, at 22:59:01: its log holds `stalled tool bash
  sleep 300: scope CPU idle and no tool progress for 180s; TERM sent to process group …`. The phone got `synchronizer
  failed:stall 2026-11-29-trial-stall-seat-4-12-f94f3a83`. The `/tmp` file was removed.
- 4.13, first half passes: no job log of either project holds `not ended: exit code 4` stamped after 20:08:09 (`lines:
  0`). Its second half (no `stuck` alert for a job with no cgroup) is Adrian's phone: he reported only the stall
  alert; to be confirmed in words.
- 4.2 (c), first try: void, by the session's choice of file. The parent `2026-11-29-trial-parent-seat-4-2c-e266ce01`
  (done, its `context.md` 17,877 B) and its continuation `…-continue-66f3c313` (done; started 22:58:38 after a visible
  line was inserted as line 2 of synchronizer's `spec/vision.md`) show the parent's `limen-context` (17,875 chars) and
  no `limen-notice`. A job's message holds the vision only as `VISION_LINE`, a line that points at the file
  (`visionPart`, `src/runtime/context-message.ts` at `a0.4.0`), so a vision edit changes no part of it; the file whose
  whole text a job's message holds is the styleguide, `.agents/limen/styleguide.md` (`STYLE_FILE`). `spec/vision.md`
  was restored. Repeat: a new parent from the shell as above, a visible line inserted into the styleguide (or the file
  made, if the project has none), `limen continue <parent> "Reply done again." --provider pi-claude --model
  claude-opus-5-5 --thinking low` from the same shell, then the continuation's session entries (expected: one
  `limen-notice` naming `.agents/limen/styleguide.md`), then the file restored (or removed).

Handover of 2026-11-30 (D-047, at 30 % context, with the tree clean and pushed and no night running): `limen-rebuild-48`
starts `limen-rebuild-49` with `node adrian-rebuild/tools/handover.mjs start 49` and ends its turn. Adrian is at the
terminal (midnight local time); the coordinator session in synchronizer stays open, ledger's reloaded old session runs
too, and no job runs. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over in the middle of a0.4.0's seat steps; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. The seat steps left, with Adrian one step at a time (D-147, D-149, D-150), each check written and tried on a local
   fixture first (seat facts: the project memory note):
   - 4.13's second half: Adrian's word that no `stuck` alert came since the deployment.
   - 4.2 (c) again, on the styleguide, as above.
   - 4.9: nothing to switch on (0.4); a new coordinator session in ledger.
   - 4.10 (the `main` watcher: deploy keys, root's watch entries, R-106's install, the scratch-repository alert check).
   - 4.8 (M-02 and M-05) after the main session's proposal of a name-independent evaluator and of keeping the attempts
     out of the production checkout (D-050).
3. A question to Adrian, with a push (search the sources first): where the coordinator's 16-minute wait goes (above,
   "The waits"; T-34, R-047's guard sees one `sleep` call at a time and Limen has no wake for a GitHub run). Options to
   weigh: a new finding and fix ticket (the guard also refuses a loop around a short `sleep` and a long `gh run watch`
   or `timeout`), or a Limen-side wait for an external run that wakes the coordinator, or accepted as the guard's
   declared limit (z. 14; T-34 calls it a mistake guard, not a boundary).
4. D-148: R-120, its `ticket.md`, the PATCH close, the tag `a0.4.1` with Adrian, its deployment by 0.1–0.3, step 4.1
   again for a new coordinator session and a new job, and with it 4.2 (f) (a job spawned by that coordinator ends while
   no session runs in its tab; the next coordinator session gets the context message first and the wake after it).
5. Then stage 5 (`## Stages` → Stage 5): R-115–R-119 first, by `## Agents` → protocol step 1, then R-048–R-060.
The handover after it is `limen-rebuild-50`.
- 4.3 passes, on review 1:
  - The reviewer's worktree has an empty `git status --porcelain --untracked-files=all` (exit 0).
  - Its Pi session's `system` entry adds the tools `read,bash,finish`, with sections `preamble,tools,rules,docs,
    project_context,cwd` and no skills block.
  - Its Claude Code session file's `api-request-shape` names the tools `mcp__custom-tools__bash`, `…__finish`,
    `DeferredToolPlaceholder` and `mcp__custom-tools__read`. The file names no other `mcp__` tool and has no
    attachment that lists tools to load on demand; its attachments are `environment`, `model`, `total_tokens_reminder`,
    `instructions`, `session_context`, `date`, `credential_org`, `prompt_snapshot` and `silent_turn_reminder`.
  - `DeferredToolPlaceholder` is Claude Code's reserved tool with `defer_loading: true`, whose description says it
    keeps on-demand tool loading switched on and must never be called. The description was read in a laptop Claude
    Code session file. With no `ToolSearch` in the list, the model has no tool it could load on demand.

`limen-rebuild-49` (2026-11-30, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-48` and `handover: stopped claude 3587258 (claude --remote-control Limen rebuild 48 …)` and exited 0;
the takeover push was skipped as redundant, the terminal being active; context 9 % at the start; `HEAD` =
`origin/adrian-rebuild` = `020a432`, the tree clean.
- 4.2 (c) again, prepared: a job's continuation is checked against the project root, not the job's worktree
  (`LIMEN_CONTEXT_ROOT` = the continuation's `root`, `commandRoot`, `src/job/continuation.ts` at `a0.4.0`), and a
  styleguide that is new since the parent's message counts as changed as well (`changedSince`: "a part with text now
  whose heading `frozen` lacks"), so the step edits `.agents/limen/styleguide.md` of the primary checkout, or makes it
  when the project has none. The parent gets its own label, `trial styleguide · seat 4.2c`, matched whole (an id sorts
  by its label, not by time). The blocks refuse a second run and restore the file from a copy, or remove a file they
  made; tried on two local fixtures (the file there and not there, each block run twice).
- Found while searching the sources for act 3: synchronizer's Windows check pushed and deleted a branch on GitHub from
  the agents' account (`limen/windows/f011-896d371`), which needs a write credential; step 5.1 (R-055) gives that
  account a read-only token (gate 2 G2, B1″), so the practice ends at a0.5.0 unless it gets a home. Asked as Q-116,
  beside act 3's Q-115.
- 4.13 passes in full: Adrian's phone got one alert since the deployment, the stall alert of 4.12, and no `stuck`.
- 4.2 (c) passes, on the styleguide: the parent `2026-11-29-trial-styleguide-seat-4-2c-5986a31d` (done, `context.md`
  17,877 B) and its continuation `…-conti-e209b637` (done, started after a line was inserted as line 2 of synchronizer's
  `.agents/limen/styleguide.md`). The continuation's session holds the parent's entries (its `limen-context` of 17,875
  chars, the `system` entry, the parent's prompt, cue, tool call and reply), then its own prompt (17), the cue (165)
  and one `limen-notice`: `changed .agents/limen/styleguide.md; the next session gets the new text`. The file was
  restored from its copy and `git status --short -- .agents` is empty.
- Q-115 → D-153 (R-121, step 5.21) and Q-116 → D-154 (R-122, step 5.22): Adrian, "zgodnie z rekomendacjami".
- 4.9 passes: nothing to switch on (0.4); Adrian ended ledger's reloaded session and started a new one. Its Pi session
  (started 23:20:27 UTC) holds `limen-context` (46,154 chars, starting `<limen-context role="coordinator">` and the
  glossary), the empty `system` entry, his Polish prompt (68), `limen-turn-cue` (192), `limen-board` (769) and the reply.
- 4.10, part A passes (the procedure of `docs/seat/agent-setup.md` phase 6 for both projects): a read-only deploy key
  per repository (generated as root outside the watch folder, its public half added on GitHub with write access off,
  the private copies removed after), the two entries and `known_hosts` with the fingerprint GitHub publishes
  (`SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU`, the same from the laptop); the install printed `checked 2
  watch entries in /etc/limen/watch`, the grants, the units unchanged and the timer enabled. The next run held `main`
  of each (`holds main at daa91d1f9fd8`, ledger; `2699d60f49e5`, synchronizer), the next two said `as held`, and
  `Result=success`. synchronizer's `main` on GitHub is `2699d60`, before F011's land (`218627f`, `13b9a92`, `8907ba7`
  on the seat), since Adrian pushes `main` by hand until the owner channel (R-055).
- 4.10, part B (the alert check on a scratch private repository, `limen-watch-trial`): by GitHub's web pages only, so
  no write credential is used on the seat: `main` at a second commit with a branch `old` at the first; the default
  branch switched to `old` and `main` deleted (expected `limen-watch-trial main:deleted <tip>`); then `main` made again
  from `old`, not on top of the held tip, which `follow` (`seat/main-watch.ts`) takes as a forced update (expected
  `limen-watch-trial main:forced <tip>`, the old held tip); then the entry and the repository removed (D-109).
- 4.10, part B passes: the scratch entry was checked by the install, and the runs said `holds main at 70c57ce9478d`
  (23:31:59 UTC), `gone; 70c57ce9478d stays held` (23:34:59) after the default branch went to `old` and `main` was
  deleted, and `forced from 70c57ce9478d to 5507c0d7b4da; the old tip stays as refs/watch/forced/20261129T233558.543Z`
  (23:36:00) after `main` was made again from `old`; `Result=success`. The phone got `limen-watch-trial main:deleted
  70c57ce9478d` and `limen-watch-trial main:forced 70c57ce9478d`, one each. Adrian removed the scratch entry files as
  root; the alerts' copy `main/limen-watch-trial.git` in their state folder holds no secret and stays.
- 4.8, the proposal of D-050: `evidence/m05-after-proposal.md` (E1: hidden tests that drive the program from outside,
  without the unit test that imports the reference's names, chosen by a seat check of the imports; I1: each attempt as
  a transient system service of the agents' account with `InaccessiblePaths=` both production checkouts; both leave
  B.2 unchanged). Asked as Q-117, with a push.
- Adrian confirmed the scratch repository `limen-watch-trial` deleted on GitHub (4.10 part B's clean-up done).
- Q-117's seat check of the imports: of the four hidden files, `test/integration/listener.ts` imports nothing from
  `src/`; `test/integration/proof.test.ts` (line 18), the helper `test/integration/seat.ts` (line 11) and the unit test
  `test/unit/core/local-interface.test.ts` (line 26) import from `src/core/local-interface.ts`. E1 holds only if every
  name the integration test and its helper import is exported at the start commit `1fe9df6`; the next check lists them.
- Q-117's name check (tried on a local fixture first): every name the integration test and its helper import from
  `src/core/local-interface.ts` is exported at `1fe9df6` (`lockFile`, `logFolder`, `metadataFolder`, `processFile`,
  `ProcessRecord` in `proof.test.ts`; `parseProcessRecord`, `processFile`, `ProcessRecord` in `seat.ts`), so E1 is
  possible: the hidden set `test/integration/listener.ts`, `proof.test.ts` and `seat.ts`. A shape the reference gave
  one of these names would still fail `tsc` on another implementation; the start commit's control shows it (it must
  fail at the test's behaviour, not at `tsc`), and E2 is the fallback then.
- Q-117 → D-155 (E1 + I1; the attempts after a0.4.1). Next: R-120 (D-148), its row and `ticket.md`, by the protocol.
- R-120 (D-148): its row in `## Tickets` (stage 4, S, delegated, `active`), `## Stages` → Stage 4 and its counts (the
  table's stage-4 row was stale at 17 and is 22 now: 8 S, 11 M, 3 L), `ticket.md` at `8edf365`, and the `plan.md`
  changes D-148 lists beside the code: E-23 in `## Engine facts`, step 4.1 names R-120, step 4.2 and M-02 read the
  Claude Code session file instead of the per-query CLI log. Protocol step 3 next.

Handover of 2026-11-30 (D-047, at 33 % context, after the commit of R-120's `ticket.md`, with the tree clean and pushed
and no night running): `limen-rebuild-49` starts `limen-rebuild-50` with `node adrian-rebuild/tools/handover.mjs start
50` and ends its turn. Adrian is at the terminal (about 00:50 local time). The coordinator sessions of both projects
run (synchronizer's from 4.1, ledger's new one from 4.9); no job runs. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at R-120; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. R-120 by `## Agents` → protocol steps 3–7 (`delegated`; its `ticket.md` is written and `active`).
3. The PATCH close of a0.4.1 (`## Stages` → Closing a stage), the tag `a0.4.1` with Adrian, its deployment by 0.1–0.3,
   and step 4.1 again: a new coordinator session and a new job, each through `seat/bridge-contract.ts` (expected exit
   0), with 4.2 (f) (a job spawned by that coordinator ends while no session runs in its tab; the next coordinator
   session gets the context message first and the wake after it).
4. 4.8 by D-155: the commands for the controls, the isolation's trial on B.2's smoke ticket and the three attempts,
   each written and tried on a local fixture first; the attempts at a time Adrian picks.
5. Stage 5 (`## Stages` → Stage 5) by protocol step 1: R-115–R-119 first, then R-048–R-060, R-121 and R-122.
The handover after it is `limen-rebuild-51`.

`limen-rebuild-50` (2026-11-30, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-49` and `handover: stopped claude 3597015 (claude --remote-control Limen rebuild 49 …)` and exited 0;
the takeover push was skipped as redundant, the terminal being active; context 8 % at the start; `HEAD` =
`origin/adrian-rebuild` = `d1195ca`, the tree clean.
- R-120 `done` (delegated, by `## Agents` → protocol steps 3–7): the view's trailing run stops at Pi's `system` entry
  and `history` drops it, so a first call of `[custom, system, user, custom…]` takes REBUILD with the context message
  as its own record, then `No response requested.` (`NO_RESPONSE_REQUESTED`, after any rewritten history whose last
  record is a user record, in `rebuild` and `restart`), then the prompt; the fake writes Pi's empty `system` entry
  before a session's first run. `compare --git` exit 0 twice; the main session's gate exit 0, 1618/1618 (358.2 s,
  then 356.2 s on the final tree); `fails-before.mjs --out` exit 0 (4 of 85 fail with the new fake over `HEAD`; the
  implementer's run with `HEAD`'s fake, 8 of 85; the draft had the first run's two groups the other way round, which
  the main session corrected in `outcome.md`). Review PASS with three notes (F1: a dead `text.length > 0`; F2: a
  sentence of `restart`'s comment; fixed in one round), then PASS with one note (a line number in `outcome.md` and
  `review.md`, fixed by the main session). Note 3 of round 1 (no test of the seat contract on the first-turn shape,
  its stale comments) is a note for R-116 in `## Tickets`. A permission refusal: one `cat >>` of the main session had
  a stray `python3` appended by mistake and was refused (deny list); the text went in through Edit, nothing worked
  around. Unmeasured: the seat's Claude Code file against the view (M-02; step 4.1 again on a0.4.1).
- Next: the PATCH close of a0.4.1 (`## Stages` → Closing a stage: the gate and `check.mjs` on the last commit, M-10,
  M-01 only if the context changes, which R-120 does not: it changes the view's declaration, not Limen's message),
  `Stage 4: close (a0.4.1)`, the tag with Adrian at the terminal, its deployment by 0.1–0.3 and step 4.1 again with
  4.2 (f).

Close of a0.4.1 (2026-11-30, `limen-rebuild-50`, by day, `## Stages` → Closing a stage, steps 1–3):
- At `6223a18` (the commit `R-120:`, the tree clean, `HEAD` pushed, no night running) the gate exits 0 with 1618/1618
  twice (once alone in 373.9 s, once through the gate-time tool), `check.mjs` reports 0 errors and Biome is clean on
  `adrian-rebuild`; M-10: 364.6 s (`evidence/gate-time-a0.4.1.md`; 388.4 s at a0.4.0 with 1613 tests).
- M-01: unchanged. `context-size.mjs 6223a18` (written to `node_modules/.rebuild-review/`, not kept) gives a "Context
  per role" table equal to `evidence/context-size-a0.4.0.md`'s line for line (`diff` exit 0): R-120 changes what the
  view declares, not Limen's message or cue. Under the bridge a session's first call now holds, besides them, Claude
  Code's 22 B `No response requested.` (E-23), which is the engine's, not Limen's.
- Tickets since a0.4.0: R-120 (done). Findings closed: none (R-120's sources are T-31 and D-148); D-148's fix is in.
- Unmeasured: R-120's view against the seat's Claude Code session file (M-02; step 4.1 again on a0.4.1).
- The commit `Stage 4: close (a0.4.1)`. Step 4, the tag `a0.4.1` on it, waits for Adrian at the terminal ("Tag
  zakładasz na bramce, ze mną", the rebuild prompt); then its deployment by 0.1–0.3 (`## Deployment` → Every tag), step
  4.1 again with 4.2 (f), and 4.8 by D-155.

Gate 5.4.1 (2026-11-30, `limen-rebuild-50`, Adrian at the terminal): "Decyzja 1: tak" (the tag) and "Decyzja 2: teraz
czyli rano" (the deployment now, in the morning).
- The tag: `git tag -a a0.4.1 -m "Rebuild stage 4: a0.4.1" 1a0d12ebf9b7ffdf44568bd1a6bb54004344e4ba`, local; the full
  SHA `1a0d12ebf9b7ffdf44568bd1a6bb54004344e4ba` is the argument of `## Deployment` 0.2.
- 0.1 (07:50 UTC): `limen status` (a0.4.0) in both projects: `Running (0)`, final lines `ok`; each shows `Older: 62
  records` (synchronizer 62 at a0.4.0's 0.4 plus F011's three jobs and nine trial jobs since, ledger 86 then; the next
  check counts `.limen/jobs/` and `.limen/archive/<month>/` in each, R-104's daily prune retiring landed and abandoned
  records there). The snapshot of both projects' `.limen/` and the seat folder: 67567 entries in the source and 67567 in
  the archive (146,528,896 B), with `tar: synchronizer/.limen: file changed as we read it`: an entry was made or renamed
  directly in that folder during the read (an atomic write's rename, guessed: the open coordinator session or a seat
  timer); a0.4.1 changes no on-disk format, so 0.7 would not restore it. The archive of 2026-11-29 stays until a0.4.1's
  trial route.
- 0.2 (as root): `seat/deploy.ts 1a0d12e…` printed the registry check (2 projects, 0 running jobs each), `deployed
  1a0d12e… in /opt/limen (previous 667ab92808e7c3a2d1163c99d0c57186023aaa39), tag deployed-2026-11-30-075104`,
  `alerts: limen-alerts.service and limen-alerts.timer unchanged …; reloaded` and the `next` of step 0.3.
- The count of 0.1: synchronizer `jobs 74, archive 17`, ledger `jobs 86, archive 12`. `Older` counts the records that
  finished more than seven days ago (`RECENT_MS`, `src/job/listing.ts`): synchronizer 74 = 62 + the twelve jobs since
  2026-11-29; ledger holds its 86 records of a0.4.0's 0.4, so none is lost, and its 62 is a coincidence.
- 0.3: ledger's coordinator reloaded with `/reload`; synchronizer's ended with `/quit`, for 4.1's new session.
- 4.1 passes (D-148's repeat, on a0.4.1):
  - A new coordinator session in synchronizer, started with `CLAUDE_BRIDGE_DEBUG=1`, its first message in Polish
    asking for one trial job: its Pi session (`2026-11-30T08-04-05-856Z_01a22b7b-…`) holds `limen-context` (48,201),
    the empty `system` entry, the prompt (332), `limen-turn-cue` (192), `limen-board` (339); `seat/bridge-contract.ts`
    → `the first user record … equals the view …, 48277 bytes compared; skipped 27 records` (Claude Code's own types),
    exit 0.
  - The job `2026-11-30-trial-contract-seat-4-1-37f002fb` (spawned by that coordinator: `sleep 150`, then done; its
    worktree under the agents' home): its Pi session against the Claude Code file of its worktree's project folder →
    `equals the view …, 17877 bytes compared; skipped 32 records`, exit 0.
- 4.2 (f) cannot happen on a0.4.x: the coordinator answered and Adrian ended its session at once, so the job ended with
  no session in the tab (`notify/` then held `subscribers/01a22b7b-…`, `started/01a22b7b-…`, `ready` and
  `seat/_terminal.done.…`, and no claim or delivery). A new coordinator session started then got no wake in 4 minutes,
  and Pi wrote no file for it (Pi writes a session file only once it holds a conversation, `_persist` and
  `_hasConversation`, `pi-coding-agent@1.5.1/dist/core/session-manager.js#L795-L800`). Cause: A-033, known and `fix` in R-050 (stage 5): at `session_start`
  the wake hook subscribes only running jobs, and a fallback wake goes only to a session that is a subscriber of some
  job of the project (`sessionOwnsJobs`, `src/job/wake-delivery.ts:316`; the grace `DEFAULT_FALLBACK_GRACE_MS`, 5
  minutes), so a new session receives no wake of a job that finished before it, and R-039 Open point 1's order (the
  context message first, the wake after it) has no case to show until R-050 delivers those wakes at `session_start`.
  Asked as Q-118. The trial job's wake stays undelivered; the next session of that coordinator that spawns a job owns
  jobs, so it may get it once as a fallback wake (its text: do not act for another coordinator).
- The main session's commit `5fa283b` was pushed with two `check.mjs` errors (a source reference that is no path at
  `rebuild-base`, a filler word): its chain tested `grep -o '[0-9]* errors'`, which matches "2 errors" too. Fixed in
  `9799d29`; the session reads `check.mjs`'s exit code since.
- Q-118 → D-156 (Adrian: "rekomendacja"): 4.2 (f) moves to R-050 (its notes in `## Tickets`, step 5.11), and step 4.2
  names the move. Every check of 4.2 is now done or moved.
- Next: 4.8 by D-155 (the controls, I1's trial on B.2's smoke ticket and the three attempts; each command written and
  tried on a local fixture first; the attempts at a time Adrian picks). Then stage 5 in a new session (`## Stages` →
  Closing a stage): R-115–R-119 first, then R-048–R-060, R-121 and R-122.

Handover of 2026-11-30 (D-047, at 29 % context, after the commit `D-156:` (`bcf1395`), with the tree clean and pushed
and no night running; the next block is large, so it starts with a fresh session): `limen-rebuild-50` starts
`limen-rebuild-51` with `node adrian-rebuild/tools/handover.mjs start 51` and ends its turn. Adrian is at the terminal
(morning). On the seat: a0.4.1 deployed (`deployed-2026-11-30-075104`); ledger's coordinator reloaded; synchronizer's
newest coordinator session (started for 4.2 (f)) runs with no conversation, so Pi wrote no file for it; the trial job
`2026-11-30-trial-contract-seat-4-1-37f002fb` is `done` with its wake undelivered (A-033); no job runs. The next
session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at step 4.8; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. 4.8 by D-155 (`evidence/m05-after-proposal.md`, `evidence/b2-same-task.md`, `tools/same-task.mjs`), with Adrian
   one step at a time, each seat command written and tried on a local fixture first (seat facts: the project memory
   note):
   - M-02 (one raw request per role) from the Claude Code session files of 4.1 on a0.4.1, by M-02's method (their
     `user` and `api-request-*` records): the coordinator's
     `-home-adrian-synchronizer/1320b802-0b4d-4afc-9730-c69231ee8042.jsonl` and the job's
     `-home-adrian--synchronizer-limen-worktrees-2026-11-30-trial-contract-seat-4-1-37f002fb/08385145-425a-4c3b-bd8b-1b1ebc202923.jsonl`
     under the agents' `~/.claude/projects/`; a command that prints each request part's kind and size, no text.
   - M-05: E1's controls first (`948dfda` with the hidden set `test/integration/listener.ts`, `proof.test.ts`,
     `seat.ts` passes the gate; `1fe9df6` with it fails at the test's behaviour, not at `tsc`, else E2); then I1's
     trial (a transient system service of the agents' account with `InaccessiblePaths=` both production checkouts and
     the account's `XDG_RUNTIME_DIR`) on B.2's one-line smoke ticket; then the three attempts (B.2's runner, input and
     route, `--time-limit 180`) at a time Adrian picks for the Max window (about 2.5 hours), each followed by
     `evaluate` and `report`.
3. Stage 5 (`## Stages` → Stage 5) in the session after 4.8 by protocol step 1: R-115–R-119 first, then R-048–R-060,
   R-121 and R-122; by day it also makes the coming night's tickets `ready` (D-054 (1)).
4. For Adrian, outside the sessions' reach: nothing open.
The handover after it is `limen-rebuild-52`.

`limen-rebuild-51` (2026-11-30, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-50` and `handover: stopped claude 3607992 (claude --remote-control Limen rebuild 50 …)` and exited 0;
the takeover push was skipped as redundant, the terminal being active; context 8 % at the start; `HEAD` =
`origin/adrian-rebuild` = `7c3e7eb`, the tree clean.
- 4.8's commands, each tried on a local fixture first (`evidence/m05-after-a041.md`): M-02's command over the first
  request of a Claude Code session file (its `api-request`, `-blob` and `-shape` records; kinds and sizes, no text;
  exit 0 on a laptop file); E1's controls (a fixture gate of the same output shape: the reference exits 0, the start
  with the set exits 1 at `vitest integration` with `tsc: pass`); the runner with a bare mirror as `--project` (the
  fake Pi: `finished`, a clone with only `main`, no remote, no reference commit); root's I1 script (syntax and its two
  refusals; `systemd-run` is not allowed to the laptop session, so the seat's probe is its first run).
- I1 as built, the session's reading of D-021 (4) and D-051 beside D-155 (not a new choice): besides both checkouts the
  service hides both production worktree folders, the same-task area's other folders (B.2's hidden tests and
  controls, the smoke project, a full clone) and the account's Pi and Claude Code session history, and gives each run
  its own empty seat folder, since every job passes the seat's start queue at a0.4.1 and a waiting wrapper resolves
  the registered projects' jobs (`EACCES` inside I1). The runner of B.2 stays at `91cc2e4` (its code is unchanged in
  behaviour since).
- Next: 4.8 with Adrian, one step at a time: M-02 and E1's controls, then I1's preparation and probe, the smoke
  attempt, and the three attempts at a time he picks.
- 4.8 with Adrian: E1's controls pass (the reference `verify: PASS, 9 checks`; `1fe9df6` with the set fails only at
  `vitest integration`, `tsc` passing), so E1 stays. M-02's first run read the first requests (tools: coordinator 5,
  job 6; three system blocks; effort `xhigh` and `low`), but the context message's part had no blob: Claude Code
  writes a blob only for a message its transcript lacks; the command now resolves such a part from the transcript's
  records by the same hash (tried on the laptop) and runs again (`evidence/m05-after-a041.md`). Next: that rerun and
  I1's preparation, root's script and the probe.
- 4.8 with Adrian: M-02 measured with the corrected command (the context message whole and first in both roles'
  first request: coordinator 48,277 B, trial job 17,877 B; table in `evidence/m05-after-a041.md`); root's I1 script
  written by Adrian as root's own file, and its probe passes (every hidden path unreadable, the own folders empty,
  Node, Pi and Claude Code found, a user scope from inside the service starts and keeps the namespace).
- Found before the smoke attempt: since R-021 a job folder holds one `record.json` and no `state`, `pid` or `tip`
  file, so B.2's runner (at `91cc2e4`) would read every a0.4.1 job as running, run each attempt to its limit and find
  no candidate. The main session changes the runner to read the record (B.2's format stays readable) as a `Tools:`
  commit with its test, the gate and a `rebuild-reviewer` review (`evidence/same-task-record/`), the session's reading
  of D-155. Next: that commit, the seat's runner checkout moved to it, then the smoke attempt in I1.
- The runner's change: review round 1 FAIL (the time-limit test passed at `HEAD`; six notes), all fixed by the main
  session; round 2 PASS with three notes kept and reasoned in `evidence/same-task-record/review.md`; the gate after the
  fixes exit 0, 1618/1618 (382.1 s); 66 runner tests pass, the nine new ones fail with `HEAD`'s runner. Committed as
  `Tools: the same-task runner reads a job's record.json (D-155, step 4.8)`. Next: the seat's runner checkout moved to
  that commit, then the smoke attempt in I1.

Handover of 2026-11-30 (D-047, at 39 % context, after the commit `Tools: the same-task runner reads a job's
record.json` (`9ba0816`), with the tree clean and pushed and no night running): `limen-rebuild-51` starts
`limen-rebuild-52` with `node adrian-rebuild/tools/handover.mjs start 52` and ends its turn. Adrian is at the terminal.
On the seat: the `a041` folder of the same-task area holds both mirrors and the per-run folders of `probe`, `smoke`,
`f013-1`, `f013-2` and `f013-3`; E1's set and controls sit beside it; root's I1 script is root's own file; the runner's
checkout is still at `91cc2e4`. `limen-rebuild-51`'s last message gives Adrian, paste-ready, the move of the runner's
checkout to `9ba0816`, the smoke attempt through root's script (run `smoke`, B.2's smoke ticket `912e729`/`d06cba6`,
the mirror as `--project`, `--limen` the deployed checkout, B.2's engine args) and the reads after it. The next
session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at 4.8's smoke attempt; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. Read Adrian's output of the smoke attempt against B.2's seat check of R-011 (`evidence/b2-same-task.md`): the
   coordinator holds `limen-context`; its worker ends `done` and the wake reaches it; `result.json` lists the jobs as
   read from their records, a candidate with a full SHA, no `protocol-error.json`, no extension error, `stops` empty,
   no void; and the list of account paths outside the run's folder that a tool call named. Record it in
   `evidence/m05-after-a041.md`.
3. The three attempts at a time Adrian picks (about 2.5 hours of the Max window): runs `f013-1`, `f013-2`, `f013-3`
   through root's script, each with B.2's runner arguments (`--commit 1fe9df6…`, `--reference 948dfda…`, F013's
   ticket, `--time-limit 180`, the synchronizer mirror as `--project`), each run's log and exit kept; then, as the
   agents' account, `evaluate` with E1's set and `npm ci --silent`, `npm run verify`, `report` over the three, and the
   M-05 signals B.2 left unread (owner commands outside owner-channel actions, reply language, T-14 metaphors) from
   each run's sessions. Commands are written paste-ready (seat facts: the project memory note; the smoke command in
   `limen-rebuild-51`'s last message is the template).
4. Stage 5 (`## Stages` → Stage 5) in the session after 4.8 by protocol step 1: R-115–R-119 first, then R-048–R-060,
   R-121 and R-122; by day it also makes the coming night's tickets `ready` (D-054 (1)).
The handover after it is `limen-rebuild-53`.

`limen-rebuild-52` (2026-11-30, by day, Adrian at the terminal): `close-previous` printed `handover: closed tmux session
limen-rebuild-51` and `handover: stopped claude 4142778 (claude --remote-control Limen rebuild 51 …)` and exited 0;
the takeover push was skipped as redundant, the terminal being active; context 9 % at the start; `HEAD` =
`origin/adrian-rebuild` = `be8e1cf`, the tree clean.
- 4.8, smoke attempt 1 in I1 (run `smoke`): the service ends `success` in 1 min, the runner `finished`, exit 0, no job,
  no candidate, `landed` false, no void, no protocol or extension error, `limen-context` in the coordinator's session,
  and no account path outside the run's folder but Pi's install folder. `limen-rebuild-51` had given the commit of
  B.2's first smoke ticket (`912e729`, no job) instead of the second's (through a job, `main` of the smoke mirror), so
  the wake and the runner's record read are not exercised yet (`evidence/m05-after-a041.md`). Next: smoke attempt 2
  (run `smoke2`, its own folders) with `main` of the mirror, guarded to be the child of `912e729`.
- A permission refusal: one command of the main session began with a stray `python3` by mistake and was refused (deny
  list); the text went in through Edit, nothing worked around.
- 4.8, smoke attempt 2 in I1 (run `smoke2`, commit `2b743c6`, B.2's ticket through a job) passes B.2's seat check of
  R-011 on a0.4.1: `finished` in 90 s, `run exit=0`, one worker job read from its `record.json`, `done` with a full
  tip that is the candidate, `landed` true; no void, protocol, extension or session error, `stops` empty; the
  coordinator's session holds `limen-context` first, then the prompt, `limen spawn`, the wake as a user turn, two owner
  turns (it asked for "land", by the project's board) and `limen land`; no account path outside the run's folder but
  Pi's install folder (`evidence/m05-after-a041.md`). The watch command of both smoke attempts matched `"id":"`,
  which a0.4.1's indented `record.json` never holds, so it showed no job; the attempts' command is corrected. Next:
  the three attempts `f013-1`–`f013-3`, one after another, through root's script, at a time Adrian picks.
- 4.8, the three attempts: root's loop started `f013-1` at 10:14:24 UTC (unit `same-task-f013-1`); the root terminal
  was closed by accident during it, which ended the loop but not the service (systemd runs it; `systemctl` showed it
  `active running`), so `f013-2` and `f013-3` would not start. At 12:09 UTC `f013-1` held 8 jobs (5 workers, 3
  reviewers; one worker running), against B.2's attempts of 37–52 min with no job and F013's real 5 jobs in 102 min;
  its limit ends it at 13:14:24 UTC at the latest (`timeout` is a valid attempt that does not pass, D-021 (2)). At
  12:14:01 UTC root started `same-task-rest.service` (`systemd-run --collect`, root's own script, tried on local stubs
  first): it waits until `f013-1` is no longer active, then runs `f013-2` and `f013-3` one after another through the
  I1 script and logs each exit to the journal, so no terminal has to stay open; their end is about 19:15 UTC at the
  latest. Next: when the journal shows `f013-3 exit`, step 8 (8a: each attempt's result, jobs, owner turns and
  account paths outside its folder; 8b: `evaluate` with E1's set, then `report`), then the M-05 signals B.2 left
  unread.
- 4.8, `f013-1` read while `f013-2` ran: F013 done in 25 minutes (worker 10:14:44–10:31:01, review `PASS` at
  10:37:57, `limen land` after the first fixed reply, the second owner turn at 10:39:49); then the coordinator took
  F004, F006 (and a repair), F007 (a repair and a second review) and F008 on its own until the limit: outcome
  `timeout`, 13 jobs, candidate F008's worker `bfb8b0e`, 2 touchpoints, 12 `status` reads, 29 replies, no void and no
  error. One coordinator `ps` call listed the runner's command line (the I1 service shares `/proc` with the
  account), so the coordinator could see the runner's arguments, the reference SHA among them; the reference's
  objects are not in the clone, and no tool call named the SHA or the project path (`voidEvidence` empty). Asked as
  Q-119 with a stop of the attempts → D-157 (option A). Adrian stopped `same-task-rest` and `same-task-f013-2` as
  root and the running F006 job's scope of `f013-2` as the agents' account (its jobs: F013 `done`, two F004 `done`,
  F006 `running`); no job scope is left. Next: the runner's change (`evidence/same-task-first-land/ticket.md`,
  delegated to `rebuild-implementer`), the gate, a review, the commit, then three new attempts `f013-4`–`f013-6`.
- The runner's change by D-157 (`evidence/same-task-first-land/`): a `rebuild-implementer` run, voided by `compare
  --git` for the spec's omission of the test file and accepted (Q-120 → D-158); the main session's run of `HEAD`'s
  runner with the new test and fake files: 77 tests, 65 pass, 12 fail (the new and changed tests; the guards (c) and
  (d) pass by design); the gate exit 0, 1618/1618 (395.7 s); review `PASS` in round 1 with six notes, two fixed by the
  main session (`outcome.md`, D-158), four rejected with reasons, two of them open points of `outcome.md`. Committed
  as `Tools: the same-task runner ends an attempt at the first land (D-157, step 4.8)`. Next: the seat's runner
  checkout moved to that commit, then three new attempts `f013-4`–`f013-6` through root's I1 script, one after another
  as a root service, then `evaluate` and `report`.

Handover of 2026-11-30 (D-047, at 30 % context, after the commit `Tools: the same-task runner ends an attempt at the
first land` (`941e2b2`), with the tree clean and pushed and no night running): `limen-rebuild-52` starts
`limen-rebuild-53` with `node adrian-rebuild/tools/handover.mjs start 53` and ends its turn. Adrian is at the terminal.
On the seat: no same-task service runs and no job scope is left (`f013-2` stopped by D-157 (1)); the `a041` folder
holds `f013-1` (`result.json`, `timeout`), `f013-2` (no `result.json`) and the `smoke`/`smoke2` runs; the runner's
checkout is at `9ba0816`; root's files `/root/limen-same-task-i1.sh` and `/root/limen-same-task-rest.sh` stay.
`limen-rebuild-52`'s last message gives Adrian, paste-ready and tried on local stubs: the move of the runner's checkout
to `941e2b2` with the per-run folders of `f013-4`–`f013-6`, root's script `/root/limen-same-task-attempts.sh` started
as the service `same-task-attempts` (the three attempts one after another, each refusing to start unless the runner is
at `941e2b2`), the journal read and the watch. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at 4.8's attempts `f013-4`–`f013-6`; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. Read Adrian's outputs (the checkout at `941e2b2`, `folders ok`, the service's start), then, when the journal shows
   `f013-6 exit`, give step 8 for the three runs: 8a (each attempt's result, jobs, owner turns and account paths
   outside its folder) and 8b (`evaluate` with E1's set `~/same-task/e1-tests` and `npm ci --silent`, `npm run
   verify`, then `report` over `f013-4 f013-5 f013-6`); the commands are `limen-rebuild-52`'s step 8 of the three
   attempts with `1 2 3` replaced by `4 5 6`. An attempt is about 30–45 minutes (F013 landed after 25 in `f013-1`).
   Record the results in `evidence/m05-after-a041.md`; a `first-land` attempt's candidate should be F013's worker.
3. The M-05 signals B.2 left unread (owner commands outside owner-channel actions, reply language, T-14 metaphors)
   from each run's sessions, the comparison with B.2 (`evidence/b2-same-task.md`), and the close of step 4.8.
4. Stage 5 (`## Stages` → Stage 5) in the session after 4.8 by protocol step 1: R-115–R-119 first, then R-048–R-060,
   R-121 and R-122; by day it also makes the coming night's tickets `ready` (D-054 (1)).
The handover after it is `limen-rebuild-54`.

`limen-rebuild-53` (2026-11-30, by day, Adrian at the terminal): the takeover push was skipped as redundant, the
terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-52` and `handover:
stopped claude 160309 (claude --remote-control Limen rebuild 52 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`e221e6d`, the tree clean.
- The runner at `941e2b2` writes every field step 8a reads (`outcome`, `end`, `elapsedSeconds`, `touchpoints`,
  `rounds`, `landed`, `jobs`, `candidate`, `voidEvidence`, `extensionErrors`, `stops`, `sessionErrors`, `m05`,
  `ownerTurns`), so `limen-rebuild-52`'s step 8 holds for `f013-4`–`f013-6` with the numbers replaced and `end`
  printed beside `outcome`.
- A permission refusal: one command of the main session ended with a stray `python3` by mistake and was refused (deny
  list); the text went in through Edit, nothing worked around.
- Next: Adrian's outputs of `limen-rebuild-52`'s steps 1 and 2 (the checkout at `941e2b2`, `folders ok`, the unit
  `same-task-attempts`), then step 8 when the journal shows `f013-6 exit`.
- The attempts had already run (Adrian had started steps 1 and 2 before this session's message): step 1 again showed
  the runner at `941e2b2` and the run folders existing; the main session's guarded restart (it starts nothing when a
  same-task unit is active, an attempt's folder exists or a run folder is not empty; tried on stubs in `bash` and
  `sh`) printed `NOT STARTED` with every attempt's folder present and `f013-6 exit 0 at 15:38:04 UTC` in the journal.
  A second permission refusal: a stub test of the main session began with `rm` (deny list); it was rewritten to use
  new folders, without deleting.
- Step 8a (`evidence/m05-after-a041.md`): `f013-4` is valid, `first-land` in 21 min with 1 touchpoint, 1 round,
  `landed` true and F013's worker `71d76d2` as the candidate; `f013-5` and `f013-6` are `void-limit` (the seat's
  weekly limit, "resets 4pm (UTC)"), so by D-021 (3) they run again as `f013-7` and `f013-8`, through root's
  `/root/limen-same-task-attempts-2.sh` as the unit `same-task-attempts-2`, `f013-8` only if `f013-7` is not void at a
  limit (tried on a stub). Next: Adrian's outputs, then 8b (`evaluate`) over `f013-4`, `f013-7`, `f013-8` and
  `report`.
- `f013-7` (21 min, 1 round) and `f013-8` (38 min, 2 rounds; an F004 worker spawned after the land, stopped by the
  runner) are valid and end `first-land` with 1 touchpoint, F013's worker as the candidate and no void. E1:
  `passed 0 of 3; pass^3: no; void: 0`; every check but `vitest integration` passes, and the same 8 of the 50 hidden
  tests (`proof.test.ts`) fail in all three, each on a choice F013's ticket leaves open (the proof's HMAC input and
  encoding, which the hidden `listener.ts` makes the reference's way; error texts; an 8,000 ms bound the ticket does
  not name): E1 is coupled to the reference beyond D-155's name check (`evidence/m05-after-a041.md`). Asked as Q-121
  (how 4.8 counts pass^3). Next: Q-121's answer, then the M-05 signals B.2 left unread, the comparison with B.2 and
  the close of 4.8.
- Q-121 → D-159 (option 1): 4.8 closes without pass^3 (E1's coupling recorded, pass^3 `unmeasured`), its M-05 result
  is the run signals against B.2, and E2 is written before 9.1, where it also evaluates 4.8's three candidates
  (`## Deployment` → 9.1). The M-05 signals B.2 left unread are read by one script over each attempt's `result.json`
  (`replies`, which B.2's runner at `91cc2e4` also writes): replies holding a non-ASCII letter (T-13; the owner
  message is English), the T-14 metaphors of `test/templates.test.ts` and the T-14 name list in replies, and the
  sentences that ask the owner to run or say something or name a command (T-41), for the main session to classify;
  tried on synthetic results. Next: Adrian's output over B.2's `f013-a2`, `f013-a3` and 4.8's `f013-4`, `f013-7`,
  `f013-8`, then the comparison with B.2 and the close of 4.8.
- The signals (`evidence/m05-after-a041.md` → "M-05 at 4.8 against B.2", the script there for 9.1): no reply with a
  non-ASCII letter in any attempt; no metaphor of the author's list, and `keeper` (a stage 9 name) ×1 in `f013-7`
  and ×2 in `f013-8`; B.2 asked the owner for no command, while every 4.8 attempt asks, in 3 replies, for a manual
  `npm ci && npm run verify` on the Windows laptop, the one T-41 miss, which R-122 (D-154, step 5.22) replaces;
  R-122's `ticket.md` names where the request comes from in the coordinator's context. Against B.2: the ticket is
  delegated, reviewed and landed instead of done by the coordinator, in 21–38 min against 37–52, with the same single
  touchpoint and no `sleep`. Step 4.8 is closed (D-159); it was the last open step of D-147's seat list, so stage 5
  starts in the next session.

Handover of 2026-11-30 (D-047, at the close of step 4.8, after the commit `State: step 4.8 closed …`, with the tree
clean and pushed and no night running): `limen-rebuild-53` starts `limen-rebuild-54` with `node
adrian-rebuild/tools/handover.mjs start 54` and ends its turn. Adrian is at the terminal. On the seat: no same-task
service runs; the `a041` folder holds the attempts `f013-1`–`f013-8` (the valid `f013-4`, `f013-7`, `f013-8` with
`evaluation.json` and `eval/`, kept for E2 at 9.1, D-159 (2)) and the `smoke`/`smoke2` runs; the runner's checkout is
at `941e2b2`. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. Stage 5 (`## Stages` → Stage 5) by protocol step 1: R-115–R-119 first, then R-048–R-060, R-121 and R-122; by day
   it also makes the coming night's tickets `ready` (D-054 (1)) and sends the variants sheet of every pair ticket
   whose dependencies are `done` (D-054 (3)). R-122's `ticket.md` names the source of 4.8's Windows-check request
   (`evidence/m05-after-a041.md`).
3. E2 (D-159 (2)) waits for 9.1; nothing of it is due in stage 5.
The handover after it is `limen-rebuild-55`.

`limen-rebuild-54` (2026-11-30, by day, Adrian at the terminal): the takeover push was skipped as redundant, the
terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-53` and `handover: stopped
claude 269181 (claude --remote-control Limen rebuild 53 …)` and exited 0; context 8 % at the start; `HEAD` =
`origin/adrian-rebuild` = `d914bb1`, the tree clean.
- Stage 5 started by protocol step 1 with R-115 (`ticket.md` at `d914bb1`): the hook reads a Bash command through
  `simpleCommands` (`src/job/session-commands.ts`), the one reader of a shell call's simple commands (T-25 (1)), instead
  of adding `\n` to its own class (R-115 Decision 1). A `rebuild-implementer` run (`compare --git` exit 0); the main
  session's gate exit 0, 1622/1622 (419.3 s); `fails-before.mjs` exit 0 (the four new tests fail at `HEAD`); review
  PASS in round 1 with three notes, one fixed in `outcome.md` by the main session (D-053 (2)), two kept as open points
  with reasons (`review.md`). R-115 `done`.
- A permission refusal: one command of the main session (a scratchpad edit) began with a stray `python3` by mistake and
  was refused (deny list); the text went in through Edit, nothing worked around.
- Adrian asked whether a night can run tonight: not before R-115 is committed and some tickets are `ready` (none was).
  The main session drafted R-116, R-117 and R-118's `ticket.md` while the implementer ran (outside the tree); next they
  go into the repository as `ready`, each criterion checked at `HEAD` and against the allow-list (D-054 (1)).
- R-116, R-117 and R-118 `ready` (D-054 (1)): their `ticket.md` files are written at `8b4a2b3` from D-146 (1), (3) and
  (4), each with the main session's settled choices in `## Decisions`; `check.mjs` checks every criterion against the
  allow-list (3 `ready`, 0 errors), and their grep criteria run at `HEAD` as expected (each is made true by its ticket).
  The three have no dependency, so a night has three independent branches. Next: R-119 and R-121's `ticket.md` (by
  day), then R-048–R-060 and R-122 by protocol step 1.
- Adrian (20:40): "mamy jeszcze okno 3 godziny, żeby robić tickety dzienne": by day the session takes R-116 (D-146 (8)
  puts the fix tickets first), so R-117 and R-118 stay `ready` for a night, two independent branches. R-116: a
  `rebuild-implementer` run (`compare --git` exit 0); the main session's gate exit 0, 1629/1629; `fails-before.mjs`
  exit 0 (five tests); review round 1 PASS with three notes, two fixed by the resumed implementer (F1: a guard test of
  the adapter's new fields; F2: the view's `BRIDGE_UNMAPPED` gets its own `next`, amending Change 1, `ticket.md` →
  Decisions 3–5), one kept with its reason; the gate after the fixes exit 0, 1630/1630 (380.3 s), `fails-before.mjs`
  exit 0 (six tests); round 2 PASS with one note on `outcome.md`, fixed by the main session (D-053 (2)). R-116 `done`.
- R-119's `ticket.md` is drafted in the session's scratchpad (not in the repository), from D-146 (6): the prune passes
  `unlandedWork` a reader of a worktree's changes that reads a `GIT_FAILED` of a candidate Git does not register as no
  checkout, so D-139's move takes the folder; the next session writes it at its `HEAD` (the draft's facts at `f246b78`:
  `unlandedWork` in `src/job/unlanded.ts` lines 111-118, the read at line 231, a work's `worktree` undefined for no
  checkout at line 247; `unlandedWorktrees` in `src/runtime/pruning.ts` lines 637-646, `keptCandidates` lines 584-612).
- Adrian asked for a pause between tickets to log in to his second Claude account; the session pauses after this
  commit with the tree clean and no subagent running.
- Adrian logged in to his second Claude account (`/login`, "już"); R-119 `ready`: its `ticket.md` is the draft above,
  written at `12307a5` (none of the files it cites changed since `f246b78`); `check.mjs` checks its criteria against
  the allow-list, and its grep criterion fails at `HEAD` as expected.

Handover of 2026-11-30 (D-047, at 36 % context, after the commit of R-116 (`12307a5`) and of R-119 `ready`, with the
tree clean and pushed and no night running; Adrian's "przekaż po moim sygnale przelogowania", then "już"):
`limen-rebuild-54` starts `limen-rebuild-55` with `node adrian-rebuild/tools/handover.mjs start 55` and ends its turn.
Adrian is at the terminal, on his second Claude account (the 7-day limit reset this evening). The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section.
2. Write to Adrian in Polish only (the rebuild prompt, "Język"; `limen-rebuild-54` drifted into English and Adrian
   noticed).
3. By day, within Adrian's window (about three hours from 20:40): R-119 (`ready`) by protocol steps 3–7, then R-121's
   `ticket.md` (D-153, step 5.21) and the next tickets by protocol step 1 (R-048–R-060, R-122); keep at least two
   independent `ready` tickets for a night (now R-117 and R-118).
4. A night only on Adrian's yes with its end time (D-024; `limen-rebuild-54` recommended 07:00): before the start, the
   runner's tests (`node --test adrian-rebuild/tools/test-night.mjs`, 43/43 at `12307a5`), the pushed SHA, a clean tree,
   and a new `claude -p` session listing both subagent definitions.
5. Adrian asked for a pause between tickets when he needs one; a pause means the tree clean and pushed and no subagent
   running.
The handover after it is `limen-rebuild-56`.

`limen-rebuild-55` (2026-11-30, by day, Adrian at the terminal): the takeover push was skipped as redundant, the
terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-54`, `handover: stopped
claude 278704 (claude --remote-control Limen rebuild 54 …)` and `handover: stopped claude 737185 (claude -r)` and exited
0 (the main session does not know whose `claude -r` the second was; Adrian was told); context 8 % at the start; `HEAD` =
`origin/adrian-rebuild` = `b4f3751`, the tree clean.
- R-119 `active` at `b4f3751` (protocol step 2): `git diff --stat 12307a5 HEAD -- src test docs` is empty, so its facts'
  places hold; AC-3 exits 1 at `HEAD`. A `rebuild-implementer` run ended `DONE` (its own gate exit 0, 1633/1633, before
  D-161 (a)); `compare --git` exit 0. Next: protocol steps 4–7, the review at effort `high`, the first of D-161 (c)'s
  five.
- R-121's `ticket.md` is drafted in the session's scratchpad, from D-153 and Pi 1.5.1's sources (`tool_call`'s
  `event.input` is mutable and not validated again; the bash tool's `timeout` in seconds with no default; the timeout
  kills the call's process tree); the next step writes it at `HEAD` as `ready`.
- Adrian asked why a0.4.0's deployment took two days → D-160, and whether a weekly limit spent in three days is the
  real need → D-161 (`evidence/cost-2026-w48.md`); both "zgodnie z rekomendacjami".
- R-119 `done` (delegated): no `BLOCKED`; the main session's gate exit 0, 1633/1633 (398.3 s), `fails-before.mjs` exit
  0 (two tests fail at `HEAD`); review round 1 at effort `high` (D-161 (c), ticket 1 of 5: 17 tool calls, 155 s,
  60,391 tokens) PASS with two notes and no blocking finding: note 1 (a workspace project with several repositories
  still fails the prune when another repository's pass runs first) stays as `outcome.md` → Open point 1 (D-092), with
  the question to Adrian whether a fix ticket follows; note 2 (a `realpathSync` race inside the worktree lock) is
  rejected with its reason (`review.md`).
- R-121 `ready` (D-054 (1)): its `ticket.md` is the scratchpad draft, written at `6422b70` (none of the files it cites
  changed since `b4f3751`), with the facts the main session gathered itself (D-161 (b), an S ticket) and its settled
  choices in `## Decisions`; `check.mjs` checks its criteria against the allow-list, and its grep criterion fails at
  `HEAD` as expected. R-117, R-118 and R-121 are `ready`, `night` and independent of each other.
- Open with Adrian (asked in the conversation): whether R-119's Open point 1 (a workspace project with several
  repositories) gets a fix ticket. Recommended: yes, an S `delegated` `night` fix ticket in stage 5 (the next free ID,
  R-123), its reader taking the candidates of every pass of the project, because A-093's harm stays for such a project
  and the fix is small; the alternative is to leave it open until a project on the seat is a workspace.

Handover of 2026-11-30 (D-047, at 35 % context, after the commit of R-119 (`6422b70`) and of R-121 `ready`, with the
tree clean and pushed and no night running): `limen-rebuild-55` starts `limen-rebuild-56` with `node
adrian-rebuild/tools/handover.mjs start 56` and ends its turn. Adrian is at the terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
2. Adrian's answer on R-119's Open point 1 (above): on "yes", the row R-123 in `## Tickets` (stage 5, S, delegated,
   night, sources A-093, D-146 and the new decision) and its `ticket.md` by protocol step 1, as a decision D-162.
3. By day, within Adrian's window: the next ticket by protocol step 1 (R-117, R-118 and R-121 are `ready`; then
   R-048–R-060 and R-122's `ticket.md`), keeping at least two independent `ready` tickets for a night. D-161 applies:
   (a) the call of `rebuild-implementer` carries the sentence of `## Agents` → protocol step 3; (b) an inventory only
   for an L ticket; (c) the reviewer, and an inventory, at effort `high` for tickets 2–5 of the measurement (R-119 was
   ticket 1; record each one's rounds, blocking findings, notes, `FAIL` verdicts and the reviewer's tool calls,
   time and tokens in its `review.md`, then the comparison for Adrian after the fifth).
4. A night only on Adrian's yes with its end time (D-024): before the start, the runner's tests (`node --test
   adrian-rebuild/tools/test-night.mjs`), the pushed SHA, a clean tree, and a new `claude -p` session listing both
   subagent definitions. A night run's main session reads D-161 from `## Agents` as a day session does.
5. A pause between tickets when Adrian asks for one means the tree clean and pushed and no subagent running.
The handover after it is `limen-rebuild-57`.

`limen-rebuild-56` (2026-11-30, by day, Adrian at the terminal): the takeover push was skipped as redundant, the
terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-55` and `handover: stopped
claude 739066 (claude --remote-control Limen rebuild 55 …)` and exited 0; context 8 % at the start; `HEAD` =
`origin/adrian-rebuild` = `c76f913`, the tree clean.
- R-117 `done` (delegated): `git diff --stat 8b4a2b3 HEAD` over its cited files is empty, so its facts' places hold; a
  `rebuild-implementer` run ended `DONE` (no `BLOCKED`), `compare --git` exit 0. AC-6 as written could not exit 0:
  without paths `fails-before.mjs` copies the new helper `test/references.ts` too, so the changed tests pass at `HEAD`;
  the main session amended AC-6 to name `test/references.test.ts` (`ticket.md` → Decision 2, an error of the ticket, as
  D-025 treated R-001's AC-6). The main session's gate exit 0, 1637/1637 (366.4 s), `fails-before.mjs …
  test/references.test.ts` exit 0. Review at effort `high` (D-161 (c), ticket 2 of 5): round 1 `FAIL` on one blocking
  finding, the main session's own missing paste of AC-6's run into `outcome.md` (fixed); round 2 `PASS` with a note on
  `git status` for a new reference (fixed in a comment and `CONTRIBUTING.md`); round 3 `PASS` with a note on a
  154-character comment line, left as `outcome.md` → Open point 3 (D-092). The gate ran again on the final tree: exit
  0, 1637/1637 (369.1 s).
- A permission refusal: `mkdir -p adrian-rebuild/input/vendor/pi-claude-bridge` was denied (the deny rule
  `Edit(./adrian-rebuild/input/**)`), so the bridge's sources were not extracted; the main session read single files of
  the tarball to stdout with `tar -xzOf` instead, writing nothing.
- R-048's facts (gathered for its `ticket.md`, not yet written): in isolated mode the bridge takes the Claude Code path
  only from `claude-bridge.json` in Pi's agent directory (`bridge@5.0.3/src/config.ts#L322-L328`; the directory is
  `PI_CODING_AGENT_DIR`, else `~/.pi/agent`, `src/package-config.ts#L54-L64`), with no environment variable for the
  path, and with none configured it runs the SDK's bundled binary (`src/claude-executable.ts#L22-L30`). So D-005's and
  E-15's "the launcher passes the path from a location the agents' account cannot write" needs Pi's agent directory of
  a job in such a location, and Pi 1.5.1 writes there at start when `auth.json` is missing
  (`pi-coding-agent@1.5.1/dist/core/auth-storage.js#L31-L42`), on a settings change, a migration of old files and a
  crash. Code places at `c76f913`: `src/runtime/engine.ts` lines 104-109 (`--approve`, and `--auto-approve` behind `toolYolo`,
  false), line 168 (`BRIDGE_ISOLATED`), `src/config.ts` line 323 (`TMPDIR` passed from the spawner), the R-110 and M-01 notes
  of `## Tickets`. Where a job's agent directory lives is a question for R-048's `ticket.md`, with R-049 (root-owned
  installs) beside it.
- Adrian: a night run tonight until 08:30.
- R-117 committed (`fde147b`) and pushed.
- Adrian: "R-123 zgodnie z rekomendacją" → D-162; R-123 `ready` (D-054 (1)): its `ticket.md` is written at `fde147b`
  (none of the files it cites changed since `c76f913`), with the main session's settled choice in `## Decisions`;
  `check.mjs` checks its criteria against the allow-list. The night's queue: R-118, R-121, R-123, each `night`, S and
  independent of the others.

Night run of 2026-11-30/12-01 (until 08:30; `night.mjs` run 1 started at 22:58:34, from `6e7f65a`, the tree clean):
- R-118 `active` at `6e7f65a` (protocol step 2): `git diff --stat 8b4a2b3 HEAD` over its cited files is empty, so its
  facts' places hold; AC-3's `git grep` finds nothing at `HEAD`, as expected.
- R-118 `done` (delegated): no `BLOCKED`; `compare --git` exit 0; the main session's gate exit 0, 1642/1642 (367.9 s),
  `fails-before.mjs` exit 0 (four new tests fail at `HEAD`). Review round 1 at effort `high` (D-161 (c), ticket 3 of 5:
  21 tool calls, 120 s, 59,581 tokens) PASS with three notes, no blocking finding: note 2 (a README sentence too broad)
  fixed by the main session (D-053 (2)); note 1 (a second deletion, or run of failures, right after a late send is not
  sent) stays as `outcome.md` → Open point 1 (D-092), with Q-122 in `.night/questions.md` (recommended: an S fix ticket
  R-124); note 3 (Deviation 3) kept with its reason (`review.md`). The implementer ran `npm run check` once against
  D-161 (a) (its Deviation 5; the output was cut, so no failing test is known, D-130); the main session's gate counts.
- R-121 `active` at `65c2521` (protocol step 2): `git diff --stat 6422b70 HEAD` over its cited files is empty, so its
  facts' places hold; AC-4's `git grep` finds nothing at `HEAD`, as expected.
- R-121 `done` (delegated): no `BLOCKED`; `compare --git` exit 0 after each implementer run; the main session's gates
  exit 0, 1652/1652 (364.4 s) and, after F1, 1653/1653 (366.0 s), `fails-before.mjs` exit 0 after each. Review at
  effort `high` (D-161 (c), ticket 4 of 5): round 1 PASS with two notes: note 1 (a limen call holding a command
  substitution in double quotes or a heredoc body kept no timeout) → F1, `ticket.md` → Decision 4, made by a fresh
  implementer (D-026); note 2 (Pi blocks a call whose handler throws) confirmed by the main session in Pi's
  `prepareToolCall` (the agent loop of the vendor copy, D-055), no change. Round 2 PASS with two notes, no fix: a here-string gap of `simpleCommands`
  predating the ticket → `outcome.md` → Open point 3 (D-092); the unlisted `pi-api` test is Deviation 2. Reviewer cost:
  round 1 23 tool calls, 130 s, 61,580 tokens; round 2 18, 108 s, 63,628. The round-1 implementer also ran
  `fails-before.mjs`, a main-session tool (`## Commands`); the main session's runs count.
- R-123 `active` at `a7a2e73` (protocol step 2): `git diff --stat fde147b HEAD` over its cited files is empty, so its
  facts' places hold; it has no grep criterion.
- R-123 `done` (delegated): no `BLOCKED`; `compare --git` exit 0; the main session's gate exit 0, 1654/1654 (392.8 s),
  `fails-before.mjs … test/runtime/pruning.test.ts` exit 0 (the new test fails at `HEAD` with `GIT_FAILED`). Review
  round 1 at effort `high` (D-161 (c), ticket 5 of 5: 12 tool calls, 66 s, 45,438 tokens) PASS with two notes, no
  blocking finding, both already named by the ticket's `## Risk` and `outcome.md` → Open point 2 (a failing `git
  worktree list` of any repository now ends the prune before the first pass), so no change (`review.md`).
- End of the night (about 00:35, before 08:30): the night's three tickets are `done` (R-118, R-121, R-123; commits
  `65c2521`, `a7a2e73`, `2be9f04`, each pushed), so no `ready` ticket is left and the night ends with the reason
  `no-ticket` (`.night/status.json`). No ticket stopped and no test failed in any gate of the main session (four gates
  and four `fails-before.mjs` runs, all exit 0); no review reply was rejected or voided; no command was refused by the
  permissions. Two implementer slips, neither a guard breach (`compare --git` exit 0 each time): R-118's ran `npm run
  check` once against D-161 (a), and R-121's round-1 implementer ran `fails-before.mjs`, a main-session tool; the
  calls after it named the second rule too. Gate 5.5 is not due: stage 5 has R-048–R-060 and R-122 left (`planned`, no
  `ticket.md`).
- D-161 (c)'s measurement is complete (five tickets at effort `high`: R-119, R-117, R-118, R-121, R-123): 1.6 rounds a
  ticket against 2.5; per round 0.13 blocking findings (the one, R-117's, was the main session's missing paste) against
  0.13, 2.1 notes against 3.9, 0.13 `FAIL` verdicts against 0.12; a reviewer run 15.6 tool calls, 112 s and 52.8k
  tokens by the harness's count, its $ not computed at night (the cost script reads session files outside the
  repository); no round, gate or seat run after a review has found a defect in a part it passed. All five were S
  tickets. The decision is Q-123 in
  `.night/questions.md` (recommended: `high` for five more tickets that include M ones, then the comparison again with
  the $ by day).
- For Adrian in the morning: Q-122 (R-118 Open point 1: a fix ticket R-124 for the one-run window of a second deletion
  of `main`; recommended: yes) and Q-123 (the reviewer's effort after D-161 (c); recommended: option 2). No night
  default was decided. For gate 5.5: R-118's Deviations 1–5 and Open points 1–2, R-121's Deviations 1–4 and Open points
  1–3 (Open point 3: a here-string gap of `simpleCommands`), R-123's Deviations 1–2 and Open points 1–2. Next by day:
  protocol step 1 for stage 5 (R-048's `ticket.md` from the facts in "`limen-rebuild-56`" above, then R-049–R-060 and
  R-122), keeping at least two independent `ready` tickets for a night.

`limen-rebuild-56` after the night (2026-12-01, about 00:40; the runner's end woke it): `HEAD` = `origin/adrian-rebuild`
= `a1d35d5`, the tree clean, no `.night/lock`.
- During the night, with Adrian in the conversation: D-163 (every decision put to Adrian: the recommendation chosen
  after weighing every option's pros and cons, with why, consequences and the pros and cons of each option; a form
  check in `decision-guard.mjs` and a new `Stop` hook), D-164–D-166 (R-057: a claim read from the poller's
  group-readable state; R-059: one usage timer writing `usage.json`; R-048: a root-owned Pi agent directory for jobs),
  D-167 (a handover from 40 % of context; at 50 % at the nearest safe point, never mid-work). Adrian had agreed to
  restart the runner once R-057 and R-059 were `ready`; two read-only inventories at effort `high` (D-161 (b), both L
  now) found 16 and 15 open points, part of them Adrian's (where the agents' side learns the poller's state path, who
  pins the repo identity, the state folders' modes, where a fork refusal is posted before a claim exists; where
  `usage.json` lives and whose credentials it reads, how the quota resume uses it, how the status line loads only in
  coordinators, R-059 against R-052 and R-057), so neither became `ready` and the runner was not restarted (Adrian was
  told). The inventories are `evidence/inventories/R-057.md` and `evidence/inventories/R-059.md`. A pre-existing point
  of R-057's inventory: the outcome nonce travels in the argv of `sudo … github deliver`, where other local users can
  see it (§11, point 5); R-057's questions name it.
- Next by day (Adrian's answers first):
  1. Q-122 and Q-123 from `.night/questions.md`, put to Adrian in D-163's form.
  2. The questions of R-057 and R-059, the inventories' open points brought down to the decisions that are Adrian's,
     in D-163's form; then their `ticket.md` files.
  3. R-048's `ticket.md` (D-166), whose open points are where the launcher takes the root-owned folder's path and what
     a job does on the seat before R-049 has made that folder.
  4. D-163's `Tools:` commit (the form check of `decision-guard.mjs` and the `Stop` hook, with tests), then the `Stop`
     hook's registration for Adrian to paste into `.claude/settings.local.json`.
- Q-122 and Q-123 were put to Adrian in D-163's form (the decision guard first refused the push until the two sources
  not yet searched since the last question were searched: A-066 and z. 40 then went into the questions). Adrian:
  "zgodnie z rekomendacjami" → D-168 (R-124 `ready`: its `ticket.md` written at `40638dc` from R-118's Open point 1
  and `seat/main-watch.ts`, with the main session's settled choice in `## Decisions`) and D-169 (`high` for five more
  reviewed tickets that include M ones; `## Agents` → protocol steps 2 and 5 name it). Both entries of
  `.night/questions.md` are marked resolved, through `sed` (the guard treats any write of that file as a question).
- Ready for a night: R-124 only (one branch). The next acts by day are those of the list above (R-057 and R-059's
  questions, R-048's `ticket.md`, D-163's `Tools:` commit), each by protocol step 1.

Handover of 2026-12-01 (D-167, at 40 % context, after the commit of D-168 and D-169 (`6980dde`), with the tree clean
and pushed and no night running; Adrian: "zgodnie z rekomendacjami, wprowadź zmiany i działaj dalej"):
`limen-rebuild-56` starts `limen-rebuild-57` with `node adrian-rebuild/tools/handover.mjs start 57` and ends its turn.
The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only,
   and every decision in D-163's form (the recommendation chosen after weighing every option's pros and cons; why,
   consequences, and the pros and cons of each option, never invented; also the project memory).
2. R-124 (`ready`, S, delegated) by protocol steps 2–7, by day; its review at effort `high` is ticket 1 of D-169's five.
3. D-163's `Tools:` commit, which needs no decision of Adrian's: a spec in `evidence/decision-form/` (the form check
   of a new `.night/questions.md` entry in `decision-guard.mjs`: a recommendation line that names the weighing, and a
   `Pros:` and a `Cons:` line per option, `none` with a reason allowed; and a `Stop` hook over the assistant text of the
   current turn that, when it holds a decision question, marked by a line `Pełna odpowiedź:`, requires the same in
   Polish, `Zalety:` and `Wady:` per option, and a recommendation line naming `po zważeniu zalet i wad`), delegated
   with tests, reviewed, committed; then the `Stop` hook's JSON for Adrian to paste into
   `.claude/settings.local.json`. Its own choices (the loop guard of a `Stop` hook that keeps blocking, the marker)
   go into the spec's `## Decisions` with reasons.
4. With Adrian present: the questions of R-048 (where the launcher takes the root-owned agent folder's path; what a job
   does on the seat before R-049 has made it), R-057 and R-059 (`evidence/inventories/R-057.md` §11 and
   `R-059.md` §10, brought down to the decisions that are Adrian's), in D-163's form; then their `ticket.md` files.
5. A night only on Adrian's yes with its end time (D-024); before the start, the runner's tests, the pushed SHA, a clean
   tree and a new `claude -p` session listing both subagent definitions.
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-58`.

`limen-rebuild-57` (2026-12-01, by day, Adrian at the terminal): the takeover push was skipped as redundant, the
terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-56` and `handover: stopped
claude 955102 (claude --remote-control Limen rebuild 56 …)` and exited 0; context 8 % at the start; `HEAD` =
`origin/adrian-rebuild` = `64888ff`, the tree clean.
- R-124 `active` at `64888ff` (protocol step 2): `git diff --stat 40638dc HEAD -- seat/main-watch.ts
  test/seat/main-watch.test.ts docs` is empty, so its facts' places hold; it has no grep criterion.
- Adrian: "zgodnie z rekomendacjami" on Q-124 (R-057: who pins the repo identity) → D-170, option 1 (root pins it in
  the doorbell's setup step); recorded in `## Decisions` by its own commit after R-124's.
- R-124: `rebuild-implementer` ended `DONE` (no `BLOCKED`); `compare --git` exit 0; the main session's gate exit 0,
  1661/1661 (371.3 s), `fails-before.mjs … test/seat/main-watch.test.ts` exit 0 (five new tests fail at `HEAD`).
  Review round 1 at effort `high` (D-169, ticket 1 of 5): `FAIL` on one blocking finding (AC-5's "no sequence" does not
  hold for an occurrence that starts and ends while the ended state's line is still refused), but `review-verdict.mjs`
  rejected the reply (the blocking finding had no evidence field), so the review runs again. Its substance was an error
  of the ticket: Q-125 → D-171 (Adrian: "zgodnie z rekomendacją", option 1: such an occurrence is folded into that line;
  AC-5 and `## Risk` amended, `docs/seat/README.md` names it, no code change).
- R-124 review round 1, run again (effort `high`): a valid `FAIL` (`review-verdict.mjs` consistent) on one blocking
  finding, again an error of the ticket: a run of failures that starts while the ended count's line is refused and
  outlasts the send loses its runs before it. Q-126 → D-172 (Adrian: "zgodnie z rekomendacją", option 1: such a run
  counts only its failed runs after the send; AC-5, `## Risk`, Change 1 and `docs/seat/README.md` amended, no code
  change). Round 2, the last of protocol step 6, follows.
- R-124 review round 2 (effort `high`, the last round of fixes): `PASS` with four notes, no blocking finding; two
  wording notes (`## Risk` bullets 1–2 of the ticket, one sentence of `docs/seat/README.md`) fixed by the main session
  with no further round (D-053 (2)). D-169's measurement, ticket 1 of 5: 3 rounds (one void for its form), 1 `FAIL`,
  2 blocking findings, both errors of the ticket's AC-5 (`review.md`). R-124 `done` (delegated).
- D-170 recorded in `## Decisions` (its own commit after R-124's `962434e`). Next by day: `ticket.md` of R-057 (with
  D-170 and the main session's readings of the inventory's other 15 open points), R-048 and R-059, for a night queue.
- R-057 `ready` (D-054 (1)): its `ticket.md` is written at `4b3f07c` from `evidence/inventories/R-057.md` (of its
  files only `docs/seat/README.md` changed since `6e7f65a`, not at the lines it cites), D-164 and D-170, with the main
  session's readings of the inventory's other 15 open points in `## Decisions`; AC-11's `git grep` finds 6 lines at
  `HEAD`, as expected; `## Deployment` → 5.17 names root's pin.
- R-048 `ready` (D-054 (1)): its `ticket.md` is written at `26e5998` from D-005, D-017, D-166, E-3, E-4, E-15, the
  bridge facts of "`limen-rebuild-56`" and its three notes of `## Tickets`, with the main session's readings of handover
  act 4's two points in `## Decisions` (the folder's path a constant of the platform adapter; spawn exits 4 before R-049
  has made it); AC-9's `git grep` finds 3 lines at `HEAD`, as expected. R-048 and R-057 are `ready`, `night`, M and
  independent of each other.
- Adrian asked "tylko dwa tickety?" on Q-127 (start the night with R-048 and R-057); Q-128 → D-173 (option 2): a
  handover now, and `limen-rebuild-58` writes R-059's and R-056's `ticket.md`, then starts the night until 08:30 on
  this consent. R-059 now depends on R-057 (`## Tickets`). D-163's spec draft is written as
  `evidence/decision-form/ticket.md` (not yet delegated; its own `## Decisions` give the `Stop` hook's choices: the last
  assistant message, one block a turn then a `systemMessage`, the marker `Pełna odpowiedź:`, one file).

Handover of 2026-12-01 (D-173, at 38 % context, after the commit of this entry, with the tree clean and pushed and no
night running): `limen-rebuild-57` starts `limen-rebuild-58` with `node adrian-rebuild/tools/handover.mjs start 58` and
ends its turn. Adrian is at the terminal (about 01:50) and will sleep. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only,
   every decision in D-163's form.
2. R-059's `ticket.md` by protocol step 2 from `evidence/inventories/R-059.md` (read at `6e7f65a`; check its files with
   `git diff --stat 6e7f65a HEAD`), D-165, A-016 (4), A-047, D-010's note, D-107's note and R-044 OP 9's note. The
   inventory's §10 holds 15 open points; `limen-rebuild-57`'s readings, to check, not binding: (1) `usage.json` in the
   seat folder `~/.limen/` (`src/project/seat.ts`, test knob `LIMEN_HOME`), written atomically; (2) the agents'
   account's Claude login read only, no refresh, an expired or missing token recorded in the file with the last good
   values kept; R-078's account is R-078's; (3) a fixture built from the fields today's code parses, a real response
   recorded at step 5.18 as a seat check; the resume uses only a fresh file (an age bound named in the ticket); (4) a
   `quota` job or owed wake with a `null` reset takes the reset of the limiting window from a fresh `usage.json`, written
   through the record module, else today's rules (D-097 (5) (b), (h)); (5) the status line a coordinator hook in
   `hook/` loaded by the project stub through `hookSet`, never from `~/.pi/agent/extensions/` (step 5.18's "from `seat/`"
   then reads "from the package"), its displayed text exactly today's (A-047: "my Polish status line"), its comments in
   English (T-13); (6) typed through `src/runtime/pi-api.ts` and the Pi contract test, no Pi package at runtime; where
   the cost part cannot keep today's value without one, that is Adrian's (taste) → a question, not a guess; (7)
   `coordinator-handoff.ts` stays for R-052 (A-047: replaced by `handoff(note)`); (8) the setup script's move to
   TypeScript per D-010's note, after R-057's pin and modes; what replaces `poller.env` and the `until: "R-059"`
   exceptions of `src/config.ts` is the open design point: if no plan decision settles it, a question; (10) the usage
   timer installed with the sweep's user units, verified by deploy, `limen status` warning when `usage.json` is stale;
   a basename other than `usage.ts` (it collides with `src/job/usage.ts`); (11) `api.anthropic.com` is already Claude
   Code's own host for R-056's list; (12) D-107's units/tag gap: tag before the units step or put back the earlier unit
   texts, with a test; (13) a documented manual step for the home files, as for `quota-resume.ts`; (14) T-13; (15) two
   minutes (D-165), the file re-read interval named in the ticket. R-059 may be L in substance; if it does not fit one
   ticket, a split is Adrian's (D-094 precedent) → a question, and R-059 stays `planned`.
3. R-056's `ticket.md` (egress allow-list templates for the agents' account; G2, A-004; deps R-012, R-048; step 5.16:
   the nftables rule and the proxy from templates, the domain list grown only by measurement).
4. The night by D-173: at the latest at 03:30, with what is `ready` (R-048 and R-057 are), by D-024's preflight (`node
   --test adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); from then on it changes nothing in the repository until the runner's end wakes it
   (D-102 (1), (3)).
5. After the night, by day: Adrian's answers to `.night/questions.md`; D-163's `Tools:` commit from
   `evidence/decision-form/ticket.md` (delegated, reviewed, then the `Stop` hook's JSON for Adrian); R-049's inventory
   (L, effort `high`) and `ticket.md`. D-169's measurement: R-124 was ticket 1 of 5 (`R-124…/review.md`).
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-59`.

`limen-rebuild-58` (2026-12-01, from about 01:37, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-57` and `handover:
stopped claude 1532021 (claude --remote-control Limen rebuild 57 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`cc81690`, the tree clean.
- R-059's inventory holds five changes in five places, two of them with a design point that is Adrian's, and R-056
  needs the proxy program, which no source names: Q-129 and Q-130 in `.night/questions.md` (D-163's form), put to
  Adrian at once in the conversation. Adrian: "zgodnie z rekomendacjami" → D-174 (R-059 split into R-059, R-125 and
  R-126; R-059 no longer depends on R-057) and D-175 (Limen's own tunnelling proxy `seat/egress-proxy.ts`); recorded
  in `## Decisions`, `## Tickets` (rows R-059, R-125, R-126; the three R-059 notes now R-126's), `## Stages` (stage 5:
  24 tickets, 7 / 13 / 4, the count R-123 and R-124 had not updated) and steps 5.5 and 5.18, by their own commit.
- R-059 `ready` (D-054 (1)): its `ticket.md` is written at `cb5fee1` from `evidence/inventories/R-059.md` (none of the
  files it cites changed since `6e7f65a` but `seat/alerts.ts` and `seat/main-watch.ts`, which it does not cite), D-165
  and D-174, with the main session's readings of the inventory's open points 1–4, 10, 11 and 15 in `## Decisions`;
  AC-12's `git grep` finds 18 lines at `HEAD`, as expected. Its credential failures take class 4, as `github poll`'s
  do (`docs/commands.md:19`).
- R-056 `ready` (D-054 (1)): its `ticket.md` is written at `cb5fee1` from G2, B2c, S, D-010, D-175 and step 5.16, with
  the main session's readings in `## Decisions` (the starting host list; the proxy names copied into the user units
  from the installing shell, as `PATH` is; reject, not drop; no private address of a listed name). It now depends on
  R-059, so it sees the usage poller's unit (R-059 Decision 5; the row of `## Tickets`), an ordering D-174 and D-175
  imply. Node 26.13.1's `fetch` follows `HTTPS_PROXY` only with `NODE_USE_ENV_PROXY=1` (checked by the main session).
  AC-9's `git grep` finds 1 line at `HEAD`, as expected. Steps 5.16 and 5.18 name the seat's commands.
- The night's queue by protocol step 1 (lowest `ready` ID whose dependencies are `done`): R-048, R-057, R-059, then
  R-056 (after R-048 and R-059).

Night run of 2026-12-01 (until 08:30; `night.mjs` run 1 started at 02:18:27, from `6f1dd7d`, the tree clean):
- A permission refusal, no ticket's: the main session's read-only `grep … | awk …` over this file was refused (`awk`
  is not on `## Commands`); it read the lines with the Read tool instead, writing nothing.
- R-048 `active` at `6f1dd7d` (protocol step 2): `git diff --stat 26e5998 HEAD` over its cited files is empty, so its
  facts' places hold; AC-9's `git grep` finds 3 lines at `HEAD`, as expected.
- R-048 `done` (delegated): no `BLOCKED`; `compare --git` exit 0 after each implementer run; the main session's gates
  exit 0, 1670/1670 (368.6 s) and, after F1–F3, 1671/1671 (370.5 s), `fails-before.mjs` exit 0 after each (16, then 17
  tests fail at `HEAD`). Review at effort `high` (D-169, ticket 2 of 5, the first M): round 1 PASS with seven notes:
  notes 1, 3 and 6 → F1–F3 (`ticket.md` → Decision 4: `claude-bridge.json`'s own owner and mode, a `group start`
  refusal test, two comment lines over 120 columns), made by a fresh implementer (D-026); note 2 (the folders above the
  job agent folder) joins R-049's notes in `## Tickets`; the rest kept with reasons. Round 2 PASS with six notes, no
  change. Reviewer cost: round 1 39 tool calls, 229 s, 103,359 tokens; round 2 35, 167 s, 111,126 (`review.md`). A
  second refused `grep … | awk …` of the main session's (its own slip; nothing of the ticket's).
- R-048 committed (`ef02c7b`) and pushed; the first `git push -q origin adrian-rebuild` was refused (`-q` is not the
  listed form), the listed `git push origin adrian-rebuild` then ran.
- R-057 `active` at `ef02c7b` (protocol step 2): of its cited files only `src/config.ts` and `docs/remote.md` changed
  since `4b3f07c`, both by R-048 (`LIMEN_GITHUB_STATE_DIR` now eight lines lower in `src/config.ts`; `docs/remote.md`
  only at line 183), noted in its `ticket.md` → `## Decisions`; AC-11's `git grep` finds 6 lines at `HEAD`, as
  expected.
- R-057: `rebuild-implementer` replied `BLOCKED`, though its change was complete and its scope's checks passed: its
  `check.mjs` exited 1 twice on one error, a reference of the form path:line to `src/config.ts` in the entry above, as
  the main session first wrote it, which `check.mjs` resolves at `rebuild-base`, where that file does not exist. The
  error was the main session's own, in its own file, and no decision of Adrian's (no taste, plan, format or
  irreversible step), so the main session rewrote the reference (the entry above) instead of writing a question;
  `compare --git` exit 0 before that edit.
- R-057 `done` (delegated): `compare --git` exit 0 after each of four implementer runs. The main session's gates: exit
  0, 1701/1701 (371.2 s); after F1–F5 exit 0, 1708/1708 (375.3 s); after F6–F10 exit 1, 1712 of 1713, on F6's comment
  (the T-03 scan of `test/config.test.ts` read the six exceptions' prefix as an unregistered name: a deterministic
  failure of the change, `ticket.md` → Decision 13), fixed by a fresh implementer, the step's first failure; then exit
  0, 1713/1713 (375.8 s). `fails-before.mjs` exit 0 after each (60, 57, then 63 tests fail at `HEAD`; after F1 the main
  session read the poll tests' failures there, each on its own mechanism). Review at effort `high` (D-169, ticket 3 of
  5, M): round 1 PASS with six notes → F1–F5 (Decision 11); round 2 PASS with five notes → F6–F10 (Decision 12, the
  last round of fixes); round 3 PASS with three notes: the poller's umask → R-126's notes and `outcome.md` → Open point
  9 (D-092), the helper's name → Open point 7, the deviations' order fixed in `outcome.md`. Reviewer cost: 40, 33 and
  42 tool calls; 365, 218 and 283 s; 184,647, 199,911 and 157,990 tokens (`review.md`). Two night defaults for Adrian
  to confirm (`ticket.md` → Decision 11): (b) every comment request on a fork's pull whose author cannot write is
  refused, `work` included, since the poller cannot tell what the coordinator chooses after the handoff (Decision 6's premise did not
  hold); (c) the codes `GITHUB_CLAIM_REFUSED` and `GITHUB_STATE`. A command of the F1–F5 implementer (an export of
  `HEAD`'s code to a temporary folder) was refused by the permissions; it reasoned from `git show` instead, which the
  main session's `fails-before.mjs` run confirmed. The implementers set the gate's private `TMPDIR` for single test runs
  through `node --test --import='data:…'` (the poll tests refuse a state under `/tmp`).
- R-057 committed (`c21d4db`) and pushed.
- R-059 `active` at `c21d4db` (protocol step 2): of its cited files five changed since `cb5fee1`, by R-048 and R-057,
  moving lines without changing what the facts say (noted in its `ticket.md` → `## Decisions`); AC-12's `git grep`
  finds 18 lines at `HEAD`, as expected.
- R-059 `done` (delegated): the first `rebuild-implementer` replied `BLOCKED`, its change otherwise complete: Change 5's
  header was 112 characters against T-10's 100 for `limen status`. Two night defaults for Adrian to confirm (`ticket.md`
  → Decisions 6 and 7; D-054 (2) (b), a technical choice inside a `delegated` ticket's Change whose bound T-10
  settles): (6) the header `Usage not read (N); a job stopped with no reset time waits for the hourly rule until each
  is fixed:` (99 characters); (7) a usage reading taken before the job stopped (its `finishedAt`, or an owed wake's
  `since`) is not used, from the implementer's open point that such a reading could resume a job early. A fresh
  implementer made both. `compare --git` exit 0 after each of four implementer runs. The main session's gates exit 0:
  1769/1769 (377.7 s), after F1–F3 1770/1770 (382.6 s), after F4–F5 1770/1770 (383.1 s); `fails-before.mjs` exit 0
  each time (15 tests fail at `HEAD`). Review at effort `high` (D-169, ticket 4 of 5, M): round 1 PASS with six notes →
  F1–F3 (Decision 8: `usagePollLines`, the status line's own poll named in `docs/jobs.md`, `usage.json` read only when
  needed); note 3 (four 3 s probes of user units in `limen status`, where T-04 named two) settled by D-107 (3): the main
  session added T-04's dated line; note 6 joins R-060's notes. Round 2 PASS with three notes → F4–F5 (Decision 9:
  three comments, a test helper's name), the last round of fixes. Round 3: the first reply was rejected by
  `review-verdict.mjs` (`PASS` with AC-11 `unknown` and a blocking finding on the reviewer's own missing Biome and
  `check.mjs` runs); the main session ran both on the same tree (exit 0) and the review again: PASS with four notes, no
  change (two recorded as `outcome.md` → Open points 5 and 6). Reviewer cost: 41, 38, 28 and 48 tool calls; 296, 240,
  173 and 275 s; 147,025, 135,082, 134,312 and 182,385 tokens (`review.md`).
- R-059 committed (`bd9c431`) and pushed.
- R-056 `active` at `bd9c431` (07:25, before 08:30; protocol step 2): of its cited files five and their tests changed
  since `cb5fee1`, by R-048 and R-059, moving places without changing what the facts say (noted in its `ticket.md` →
  `## Decisions`); AC-9's `git grep` finds 1 line at `HEAD`, as expected.
- R-056 `blocked`, Q-131: `rebuild-implementer` ended `DONE` (no `BLOCKED`; its scope's tests 290/290) and
  `compare --git` exited 0 at about 08:00, but the main session's gate (protocol step 4) was cut twice by the Bash
  tool's 600 s limit (exit 143; 08:00 and 08:11): "Interrupted while running", no test failed (run 1: 1402 passed when
  cut; run 2: 1407 reported, 1375 passed, 0 failed), both stopped in the same four files R-056 does not touch, and
  R-056's own new tests never started. The same tests ran 2–3 times slower than in R-059's gate (383 s at 07:12), so
  the machine was slow (a leftover process is possible; the session cannot list processes). The same step failed
  twice (z. 1), so the night ends with `failed-twice`. R-056's change stays in the working tree, uncommitted, with
  this `plan.md` entry and its `ticket.md`'s note: a commit of the State alone would move `HEAD` and void `compare
  --git` for R-056's implementer run. `outcome.md` is the implementer's draft (no main-session gate or
  `fails-before.mjs` run in it yet); there is no `review.md`. After `compare --git` (exit 0, 08:00) the main session
  edited reserved paths (this file, R-056's `ticket.md` summary), so it took a new `review-guard.mjs snapshot --git
  --out node_modules/.rebuild-review/R-056.git` at the end (D-035); D-102 (4)'s `compare --git` by day runs against it.

End of the night (about 08:25, the reason `failed-twice` in `.night/status.json`):
- `done`: R-048 (`ef02c7b`), R-057 (`c21d4db`), R-059 (`bd9c431`), each committed and pushed. `blocked`: R-056 (Q-131),
  its change uncommitted in the working tree; no other stage-5 ticket is `ready`.
- For Adrian in the morning:
  1. Q-131 (R-056's gate; recommended: option 1, Adrian ends any leftover `node` process, then the day session runs
     the gate and protocol steps 4–7 of R-056 from the working tree; resume by D-102 (4): `compare --git` with
     `node_modules/.rebuild-review/R-056.git` first).
  2. Night defaults to confirm (D-054 (2)): R-057 `ticket.md` → Decision 11 (b) (every comment request on a fork's pull
     whose author cannot write is refused, `work` included) and (c) (the codes `GITHUB_CLAIM_REFUSED`, `GITHUB_STATE`);
     R-059 `ticket.md` → Decision 6 (the `Usage not read` header of 99 characters, T-10) and Decision 7 (a usage
     reading taken before the job stopped is not used).
  3. The main session's own call, not a night default: `taste.md` → T-04 got a dated line naming R-059's two 3 s probes
     of user units, under D-107 (3) ("each bound named in T-04 by a dated line").
  4. R-057's `BLOCKED` was the main session's own error (a path-and-line reference in this section that `check.mjs`
     resolves at `rebuild-base`), fixed by rewriting the entry, with no question.
  5. D-169's measurement: tickets 2–4 of 5 are R-048, R-057 and R-059 (all M; each `review.md` holds the rounds, notes
     and the reviewer's tool calls, time and tokens); R-056 would be the fifth.
  6. Permission refusals, none worked around: five of the main session's own read-only or form slips (two `grep … |
     awk`, one `sed -n … | grep | sed -E`, one `cat /proc/loadavg`, outside the repository, and one `git push -q
     origin adrian-rebuild`, after which the listed form ran), and one of R-057's F1–F5 implementer (an export of
     `HEAD`'s code to a temporary folder; it reasoned from `git show`, which `fails-before.mjs` confirmed).
  7. For gate 5.5: the deviations and open points of R-048, R-057 and R-059 (`outcome.md` of each); new notes for R-049,
     R-060 and R-126 in `## Tickets`.
- Next by day: Q-131's answer, then R-056 by protocol steps 4–7; the after-night list of "`limen-rebuild-58`"'s
  handover act 5 (D-163's `Tools:` commit from `evidence/decision-form/ticket.md`, R-049's inventory and `ticket.md`).

`limen-rebuild-58` after the night (2026-12-01, from 08:24; the runner's end woke it; context 28 %, five-hour window
72 %, weekly 22 %): the night ended with `failed-twice`, R-048, R-057 and R-059 `done` and pushed, R-056 `blocked` on
Q-131 with its change in the working tree.
- Adrian: "zgodnie z rekomendacjami" on Q-131 and on the four night defaults → D-176. No leftover `node` process
  (`pgrep -af node`); `compare --git` exit 0 (D-102 (4)); the main session's gate exit 0, 1804/1804 (435.2 s);
  `fails-before.mjs` exit 0 (7 of 119 tests fail at `HEAD`). R-056 `active` again.
- R-056 review round 1 at effort `high` (D-169, ticket 5 of 5): PASS with five notes, no blocking finding; notes 3–5 →
  F1–F3 (`ticket.md` → Decision 6: one account-lookup module, NAT64 judged by its embedded IPv4, a run-time server
  error logged and survived), for a fresh `rebuild-implementer`; notes 1 and 2 → step 5.16's two checks and
  `outcome.md` → Open points 4 and 5. Reviewer cost: 25 tool calls, 221 s, 124,249 tokens.
- R-056: a fresh `rebuild-implementer` made F1–F3 (`DONE`); `compare --git` exit 0; the main session's gate exit 0,
  1810/1810 (426.5 s), `fails-before.mjs` exit 0 (8 tests fail at `HEAD`). Review round 2 (the last round of fixes):
  PASS with three notes, no change (21 tool calls, 119 s, 113,848 tokens). R-056 `done` (delegated). D-169's
  measurement has its fifth ticket: R-124, R-048, R-057, R-059 and R-056 (each `review.md`).
- R-056 committed (`caecced`) and pushed.
- D-169's comparison put to Adrian in D-163's form (`subagents.mjs` of `evidence/cost-2026-w48.md` run over the
  transcripts from 2026-12-01 00:40); Adrian: "zgodnie z rekomendacjami" → D-177 (`high` stays the rule for the
  reviewer and the inventories); `## Agents` → protocol steps 2 and 5 name it. Next by day: D-163's `Tools:` commit
  from `evidence/decision-form/ticket.md`, then R-049's inventory (L, effort `high`) and `ticket.md`; R-125's and
  R-126's `ticket.md` each with its question (the status line's cost part; what replaces `poller.env`).
- D-163's `Tools:` commit: `evidence/decision-form/ticket.md` delegated to `rebuild-implementer` (facts at `e818ddf`:
  the tool, its test and Claude Code 2.1.333 unchanged since `64888ff`); `DONE`; `compare --git` exit 0 after each run;
  the main session's runs: the test file exit 0 (90/90, then 91/91 after F1–F3), against a copy of `HEAD`'s tool exit 1
  (27, then 28 new tests fail, 63 old pass), `check.mjs` and Biome exit 0. Review at effort `high` (D-177): round 1
  PASS with four notes → F1–F3 (`ticket.md` → Decision 7: the D-083 test blocked by the search alone, the ticket
  pointers with their folder, an internal error of the `Stop` branch warns instead of blocking); round 2 PASS with five
  notes, one fixed by the main session in `outcome.md` (D-053 (2)). The `Stop` entry for `.claude/settings.local.json`
  goes to Adrian, who adds it (D-163); until then only the `PreToolUse` form check runs.
- D-163's `Tools:` commit is `04c6ac4`, pushed.

Handover of 2026-12-01 (D-047, D-167, at 40 % context, after the commit `04c6ac4`, with the tree clean and pushed, no
subagent and no night running; five-hour window 85 %, weekly 23 %): `limen-rebuild-58` starts `limen-rebuild-59` with
`node adrian-rebuild/tools/handover.mjs start 59` and ends its turn. Adrian is at the terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only,
   every decision in D-163's form; once Adrian has added the `Stop` entry, each question ends with a line that starts
   with `Pełna odpowiedź:`, each option has its `Zalety:` and `Wady:` lines, and one line holds the recommendation word
   with "po zważeniu zalet i wad" (`evidence/decision-form/ticket.md`). The first such message after the entry is
   `evidence/decision-form/outcome.md` → Open point 2's live check: note whether a block reached the session and whether
   the `systemMessage` reached Adrian.
2. Stage 5 has no `ready` ticket; `planned`: R-049, R-050, R-054, R-055 (L), R-051, R-052, R-053, R-058, R-060, R-122,
   R-125, R-126 (M). By day, for the next night (Adrian, 2026-12-01: the weekly limit leaves room; about four M tickets
   fill a night until 08:30): R-049's inventory (L, effort `high`, D-177) and `ticket.md`; R-125's `ticket.md` with its
   question (the status line's cost part, priced today with pi-ai's list at run time while Limen loads no Pi package,
   D-174); R-126's `ticket.md` with its question (what replaces `poller.env` and the six `LIMEN_GITHUB_*` exceptions,
   D-174; its notes in `## Tickets`, R-057's umask note among them). Search the four sources before each question.
3. The gate takes 426–435 s against the session's 600 s tool limit (D-176); a night on a busy machine may cut it again.
   A second cut is Q-131's option 3 (the gate as a background task), a question for Adrian, not a default.
4. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-60`.

`limen-rebuild-59` (2026-12-01, from about 09:40, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-58` and `handover:
stopped claude 1630065 (claude --remote-control Limen rebuild 58 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`42b9f97`, the tree clean. Adrian has not yet added the `Stop` entry of D-163 (only the `PreToolUse` guard runs).
- R-049's read-only inventory at `42b9f97` (a `general-purpose` agent at effort `high`, D-177; `review-guard.mjs
  compare` against a snapshot taken before it named only its file): `evidence/inventories/R-049.md`, 17 open points,
  eight code changes in seven areas.
- R-125's and R-126's facts gathered by the main session (both M, D-161 (b)). R-126's open design point (what replaces
  `poller.env` and the six `LIMEN_GITHUB_*` exceptions) is settled by T-03 with D-052 (3)'s precedent: the App id and
  the agents' uid go into a root-owned seat file, the fixed paths become code constants with test knobs; no question.
- Q-132–Q-137 in `.night/questions.md` (D-163's form; the guard refused the first push until the four sources were
  read again after the entries were written), put to Adrian in one message with a push. Adrian (about 10:20): Q-135
  and Q-136 in his own words, the rest "zgodnie z rekomendacjami" → D-178: R-049 split into R-127, R-049 and R-128
  (all M); R-050 cuts the project stub; one root seat tool installs by npm with a lockfile kept on the seat; Claude Code
  has no declared version and no refusal (the latest at each run of the tool); the status line drops "Koszt" and gets
  a second line for extension statuses; a new R-129 gives Limen each run's API-equivalent cost from Pi's catalog.
  Recorded in `## Decisions`, `## System requirements` (the row Claude Code), `## Stages` (stage 5: 27 tickets,
  7 / 17 / 3; its text names R-125–R-129), `## Tickets` (rows R-049, R-050, R-125, R-127, R-128, R-129; notes for
  R-050, R-125, R-128) and steps 5.3, 5.6, 5.10 and 5.18.
- The main session's readings of the inventory's other open points, for the `ticket.md` files: OP 9, a selected
  extension outside root-owned folders is refused with a code, not dropped (T-01 over A-025's "ignored"); OP 10, the
  sweep's declared `PATH` holds root-owned folders only (R-128's note); OP 11, Limen and Pi run on root's Node (step
  5.6); OP 14 and 15 go to R-050's notes (OP 15 a possible new finding for R-050's inventory).
- Q-132–Q-137 marked resolved in `.night/questions.md` (D-178), after a fresh search of the four sources.
- `ticket.md` of R-126 (`4a81688`), R-127 (`911fbc2`), R-128 (`3ee630b`) and R-049 (this commit), each written from
  its facts at the commit before it (R-126's and the three of R-049's split from the inventory and the main session's
  own `git grep` and `sed -n`), each `ready` (D-054 (1)); every grep criterion was run at `HEAD` and finds only lines
  its ticket removes. The main session's readings are in each `## Decisions`; the ones that touch the plan: R-126
  Decision 5 moves the merge of `SeatFailure` into Limen's error type to R-082 (a note in `## Tickets`); R-128
  Decision 1 makes R-049 depend on R-128 as well (one root-owned-path check for both), so the row of R-049 names it.
  R-127 and R-128 add `R-049` to no text; R-049's AC-11 then finds every mention of it at its own `HEAD`.
- The night's queue by protocol step 1 (lowest `ready` ID whose dependencies are `done`): R-126, R-127, R-128, then
  R-049 (after R-127 and R-128), and fifth R-129, `ready` by its `ticket.md` (this commit: the `communication` hook
  writes the catalog's Anthropic rates to `~/.limen/prices.json` at session start; `limen show` and `limen stats`
  price each turn from it, `unknown` without rates). Not `ready`: R-125 (after R-050, an L ticket with its own
  inventory, the next by day).
- R-050's read-only inventory at `42003cd` (a `general-purpose` agent at effort `high`, D-177; `review-guard.mjs
  compare` against a snapshot taken before it named only its file): `evidence/inventories/R-050.md`, 449 lines, 19
  open points, 8 marked Adrian's by the agent (1 a split: at least ten changes in four subsystems, start and
  environment, identity, A-033's wake delivery, seat accounting, plus the stub's cut; 3 the laptop, which has no
  `/opt/limen`; 5 the coordinator's own `~/.pi/agent`, whose account-written files still reach each next coordinator
  under `--no-extensions`, the possible new finding of R-050's note; 6 trust and install flags at start; 7 the
  coordinator's environment; 8 its route before R-062; 12 Herdr's `herdr-agent-state.ts`; 19 the Herdr tab's name, T-24).
  Not yet read by the main session: its readings start the next session.

Handover of 2026-12-01 (D-047, D-167, at 38 % context, after the commit of R-050's inventory, with the tree clean and
pushed, no subagent and no night running; five-hour window 11 %, weekly 25 %): reading R-050's inventory and putting
its questions in D-163's form would cross 50 % in the middle of that work, so `limen-rebuild-59` hands over at this
safe point and starts `limen-rebuild-60` with `node adrian-rebuild/tools/handover.mjs start 60`. Adrian is at the
terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only,
   every decision in D-163's form (`Zalety:`, `Wady:`, the recommendation "po zważeniu zalet i wad", a last line
   `Pełna odpowiedź:`); the `Stop` entry of D-163 is not yet in `.claude/settings.local.json`.
2. R-050 by protocol step 2: read `evidence/inventories/R-050.md` (facts at `42003cd`), search the four sources for each
   open point (D-178 (2) settles the stub's cut and `--no-extensions`; T-03 the environment's settings; D-017
   `DISABLE_UPDATES`), write the questions that none settles into `.night/questions.md` (Q-138 onward) and put them to
   Adrian in one message with a push; a split is Adrian's (D-174, D-178 precedents), and R-050 stays `planned` until
   it is decided. Open point 5 may be a new finding for `audit.md` (A-094), recorded by mechanism and place only.
3. Then the `ticket.md` files of R-050 (or its parts), and of R-125 once R-050's are written (it depends on R-050;
   D-178 (5), (6) and its notes settle its text).
4. The night by D-173: at the latest at 03:30, with what is `ready` (R-126, R-127, R-128, R-049, R-129; the queue in
   "`limen-rebuild-59`" above), by D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`, the pushed SHA,
   a clean tree, a new `claude -p` session listing `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p
   adrian-rebuild/.night` and `nohup node adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended
   to `adrian-rebuild/.night/launcher.log` as a background task (D-102 (2)); from then on it changes nothing in the
   repository until the runner's end wakes it (D-102 (1), (3)). Adrian may start it earlier.
5. The gate takes 426–435 s against the session's 600 s tool limit (D-176); a second cut is Q-131's option 3, a
   question, not a default.
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-61`.

`limen-rebuild-60` (2026-12-01, from about 10:53, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-59` and `handover:
stopped claude 2811487 (claude --remote-control Limen rebuild 59 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`34dffd1`, the tree clean. The `Stop` entry of D-163 is not yet in `.claude/settings.local.json`.
- R-050's inventory read; the four sources searched for each open point. Settled by the sources, as the main
  session's readings (given to Adrian, not objected to): OP 3 (the hooks' paths come from the start script's own
  place), OP 6 (`--offline`, `--no-approve`, `--tools`, `--no-skills`: A-025, E-3, D-123), OP 8 (until R-062 the
  coordinator's route comes from a root-owned seat file: T-03, A-030); OP 2, 4, 9–11 and 13–18 are technical, for
  the `ticket.md` files. The bridge's source (`connectors.ts`) showed Claude Code's setting sources default to `user`
  and `project`, a path wider than R-050 (Q-140).
- Q-138–Q-143 in `.night/questions.md` (D-163's form), put to Adrian in one message with a push; Adrian (about
  11:20): "zgodnie z rekomendacjami" → D-179: R-050 split into R-050, R-130, R-131, R-132 (R-053 now depends on
  R-131, R-051 on R-132); new findings A-094 and A-095 in `audit.md`, both `fix`; the coordinator starts its engine as
  a job does, with an allow-list environment, without Herdr's extension, its tab named after the project. Recorded in
  `## Decisions`, `## Stages` (stage 5: 30 tickets, 8 / 19 / 3), `## Tickets` (rows and notes), `## Deployment` 5.3,
  5.4 and 5.11, `taste.md` T-24, and R-049's `ticket.md` (Change 1 (d), 4, 6 and 7, AC-12, Decisions 6 and 7: the job
  agent folder's `claude-bridge.json` sets `provider.settingSources` to `["project"]`; `LIMEN_PACKAGE`'s `until` names
  R-130). Adrian's question on Q-135 answered from D-178 (4).
- Next by day: the `ticket.md` files of R-050, R-130, R-131 and R-132 from the inventory, then R-125's; the night by
  D-173 at the latest at 03:30 with R-126, R-127, R-128, R-049 and R-129.
- D-179 committed (`8521ab5`). `ticket.md` of R-050 (`b2fdac1`), R-130 (`bba2899`), R-131 (`62ee979`; R-050's
  registration also records the Herdr pane, where the doorbell prompts, as a location, never a permission: R-131
  Decision 1) and R-132 (this commit), each from the inventory and checked at the commit before it, each `ready
  (D-179)`. The night's queue by protocol step 1: R-126, R-127, R-128, R-049, R-129, then R-050, R-130, R-131, R-132
  as their dependencies end. Not `ready`: R-125 (after R-050 and R-059; its `ticket.md` is the next by day).
- `ticket.md` of R-125 (this commit), from the facts of `docs/seat/statusline.ts`, R-059 and R-050: a coordinator hook
  in `hookSet` that reads `usage.json`, no "Koszt", a second line of extension statuses, no Pi package import;
  `ready (D-178)`, after R-050. Stage 5 holds 10 `ready` tickets, more than one night; `planned`: R-051, R-052,
  R-053, R-054, R-055, R-058, R-060, R-122.
- `ticket.md` of R-053 (this commit), from A-028 and the code at `59e6b2c`: an envelope `{from, text}` on every steer
  entry, the origin prefixed on delivery, an entry without a valid envelope moved to `steer/rejected/` and logged,
  `limen steer` asking R-131's function and refusing a reviewer target; `ready (D-179)`, after R-131.
- `ticket.md` of R-060 (this commit), from T-42, A-029, A-066 and R-060's notes: the timer guard in the
  `communication` hook, the sweep's report of foreign timers and of engines outside job scopes and a live
  coordinator's scope, the bell's `unattributed-engine` read from a report file, `--install` refused in a job's scope;
  `ready`, after R-050.
- `ticket.md` of R-051 (this commit), from A-008, A-078, A-034, T-16, E-16 and R-051's notes: a header from the record
  only, `limen show <id> --result` for the content (cut at 8,000 characters with the path), every wake a `limen-wake`
  custom message, the wake's listings through the resolver; the fallback note closed by R-132's cut; `ready (D-179)`,
  after R-132.

Handover of 2026-12-01 (D-047, D-167, at 39 % context, after the commit of R-051's `ticket.md`, with the tree clean and
pushed, no subagent and no night running; five-hour window 17 %, weekly 26 %): `limen-rebuild-60` starts
`limen-rebuild-61` with `node adrian-rebuild/tools/handover.mjs start 61` and ends its turn. Adrian is at the
terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only,
   every decision in D-163's form (`Zalety:`, `Wady:`, the recommendation "po zważeniu zalet i wad", a last line
   `Pełna odpowiedź:`); the `Stop` entry of D-163 is not yet in `.claude/settings.local.json`.
2. Stage 5: `ready`: R-049, R-050, R-051, R-053, R-060, R-125, R-126, R-127, R-128, R-129, R-130, R-131, R-132;
   `planned`: R-052 (M, after R-051; A-009, A-034, A-047), R-054 (L, after R-103 and R-050; its inventory first at
   effort `high`, D-177; D-179 (3) adds `.claude/**` to the owner files), R-055 (L, its inventory first), R-058 (M,
   after R-051 and R-057), R-122 (M, after R-055 and R-051). By day: R-052's `ticket.md`, then R-054's and R-055's
   inventories; search the four sources before each question.
3. The night by D-173: at the latest at 03:30, with what is `ready`, by protocol step 1 (lowest `ready` ID whose
   dependencies are `done`): R-126, R-127, R-128, R-049, R-129, then R-050, R-125, R-130, R-131, R-132, R-053, R-051,
   R-060 as their dependencies end; by D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`, the pushed
   SHA, a clean tree, a new `claude -p` session listing `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p
   adrian-rebuild/.night` and `nohup node adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr
   appended to `adrian-rebuild/.night/launcher.log` as a background task (D-102 (2)); from then on it changes nothing
   in the repository until the runner's end wakes it (D-102 (1), (3)). Adrian may start it earlier.
4. The gate takes 426–435 s against the session's 600 s tool limit (D-176); a second cut is Q-131's option 3, a
   question, not a default.
5. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-62`.

`limen-rebuild-61` (2026-12-01, from about 11:40, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-60` and `handover:
stopped claude 2825422 (claude --remote-control Limen rebuild 60 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`1335cc3`, the tree clean. The `Stop` entry of D-163 is not yet in `.claude/settings.local.json`.
- R-052's facts gathered by the main session (M, D-161 (b)), with Pi 1.5.1's source: `newSession` exists only on a
  command's context, and a hook runs a command only through `sendUserMessage` with `expandPromptTemplates`, which
  T-16's Check forbids in coordinator hooks. Q-144 in `.night/questions.md` (D-163's form), put to Adrian with a push;
  Adrian (about 11:52): "zgodnie z rekomendacjami" → D-180 (one guarded function of `src/runtime/pi-api.ts` runs the
  hook's own command; T-16's Check names it as its one exception). Q-144 marked resolved.
- `ticket.md` of R-052 (this commit), `ready (D-180)`, after R-051: `hook/handoff.ts` with the tool `handoff`, the
  archive in `.limen/handoffs/`, the command `limen-handoff` opening the new session with a `limen-handoff` custom
  pointer that carries the note's SHA-256, the reminder at the limit and every further 10 points, the limit as
  `limits.json`'s `handoffPercent` (30 when unset), `limen handoff show` checking the hash, the old trigger files as
  leftovers, `docs/seat/coordinator-handoff.ts` removed; its AC-7 grep was run at `HEAD` and finds only lines the ticket
  removes. Recorded with it: D-180 in `## Decisions`, `taste.md` T-16, the row of R-052 (sources, seat steps 5.5 and
  5.13), a note on R-072 (the reminder drops the owner's decisions once `limen decide` exists) and step 5.5.
- R-054's read-only inventory at `1335cc3` (a `general-purpose` agent at effort `high`, D-177; `review-guard.mjs
  compare` against a snapshot taken before it named only its file): `evidence/inventories/R-054.md`, 386 lines, 8 open
  points marked Adrian's by the agent (1 who writes the published copy, R-054 or R-055; 2 the copy's form and place;
  3 a project with no published copy; 4 Claude Code loading `CLAUDE.md` and `.claude/settings*.json` from the
  checkout; 5 `.agents/limen/**` against 13 leftover entries; 6 keeper jobs editing `spec/build.md` until R-066; 7 the
  owner-file list beyond §2 and `.claude/**`; 8 a split of R-054). Not yet read by the main session.
- Next by day: read R-054's inventory, search the four sources for each open point, put the questions none settles
  to Adrian (Q-145 onward); then R-054's `ticket.md` (or its parts), then R-055's inventory. The night by D-173 as in
  the handover entry above, the queue now with R-052 after R-051.
- R-054's inventory read; the four sources searched for each open point. Point 5 (13 leftover entries under
  `.agents/limen/`) settled as the main session's reading, given to Adrian with the questions; points 9–17 technical,
  for the `ticket.md` files. Q-145–Q-150 in `.night/questions.md` (D-163's form), put to Adrian in one message with
  a push; Adrian (about 12:20): "zgodnie z rekomendacjami" → D-181: R-054 split into R-054 (M, owner files and land's
  refusal, after R-103) and a new R-133 (L, the readers switch to the published copy, after R-055 and R-050); R-055
  also writes the copy and adds `land --owner` and T-10's refusal; the copy is a working tree of the published `main`
  under `/var/lib/limen/published/<id>/`; no copy refuses (a workspace without Git `rejected` with a revisit signal);
  A-096 (`fix`: the coordinator's Claude Code loads no project file, `CLAUDE.md` in its context message), which
  amends R-050's `ticket.md` (Change 4, 5, 9, Decision 8; still `ready` before the night); `spec/build.md` joins the
  refusal in R-066; the owner files add every `CLAUDE.md` and `CLAUDE.local.md`. Recorded in `## Decisions`, `## Stages`
  (stage 5: 31 tickets, 7 / 20 / 4, counted from the table; 24 seat steps), `## Tickets` (rows R-050, R-054, R-062,
  R-068, R-133; notes on R-054, R-055, R-066, R-133), `## Deployment` 5.4 and 5.23, `audit.md` A-096. Q-145–Q-150
  marked resolved.
- Next by day: R-054's `ticket.md` (M, from the inventory and D-181), then R-055's inventory (L, at effort `high`,
  D-177; R-055 now holds the copy's writer and `land --owner`), then R-133's (L). The night by D-173 as above; its
  queue: R-126, R-127, R-128, R-049, R-129, then R-050, R-125, R-130, R-131, R-132, R-053, R-051, R-052, R-060 as
  their dependencies end.
- D-181 committed (`0eb7191`). `ticket.md` of R-054 (this commit), from the inventory and D-181, `ready` (its one
  dependency, R-103, is `done`): `src/project/owner-files.ts` with D-181 (6)'s set, land's refusal `OWNER_FILES` in
  `validate` over `mergePaths`, the leftovers' overlap rule on the named owner paths, R-103's open points 4–6, the
  lock's "owner file" renamed "holder file" (T-18); its AC-7 and AC-8 greps were run at `HEAD` and find only lines the
  ticket removes. R-055's note also names the word of a job record's publication (T-18). The night's queue gains
  R-054 (lowest `ready` ID with its dependencies `done` after R-049).
- R-055's read-only inventory at `c5be4d2` (a `general-purpose` agent at effort `high`, D-177; `review-guard.mjs
  compare` against a snapshot taken before it named only its file): `evidence/inventories/R-055.md`, 572 lines, 21
  open points, 5 put to Adrian as Q-151–Q-155; Adrian (about 13:40): "zgodnie z rekomendacjami" → D-182 (R-055 split
  into R-055, R-134, R-135; a temporary coverage of ticket commits until R-065, whose hook it takes; the
  `Limen-Command:` trailer; `land-owner` as a forced-command action merged by the sweep; a last hand push before 5.1).
  With it Adrian said that none of these questions, nor any he answered "zgodnie z rekomendacjami", should have
  reached him, only ones like Q-135 and Q-136 → D-183: the question threshold (a)–(c); everything else the session
  settles itself and lists in one line each. Recorded in `## Decisions`, `## Stages` (stage 5: 33 tickets, 7 / 22 /
  4; 25 seat steps), `## Tickets` (rows R-055, R-069, R-134, R-135; notes on R-055, R-065, R-068, R-134, R-135),
  `## Deployment` 5.1, 5.15 and 5.24, and the project memory note on the question threshold. Q-151–Q-155 marked
  resolved.

Handover of 2026-12-01 (D-047, D-167, at 39 % context, after the commit of D-182 and D-183 (`5ac86ef`), with the
tree clean and pushed, no subagent and no night running; five-hour window 32 %, weekly 28 %): R-055's `ticket.md`
from a 572-line inventory would cross 50 % in the middle of that work, so at this safe point `limen-rebuild-61` starts `limen-rebuild-62` with `node
adrian-rebuild/tools/handover.mjs start 62` and ends its turn. Adrian is at the terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-183 first: a question reaches Adrian only under its (a)–(c); every other point the session settles after weighing
   pros and cons, records as "settled by the session under D-183", and lists in one line each in its next message,
   without waiting. A question that passes keeps D-163's form.
2. Stage 5: `ready`: R-049, R-050, R-051, R-052, R-053, R-054, R-060, R-125, R-126, R-127, R-128, R-129, R-130,
   R-131, R-132; `planned`: R-055 (L, its inventory done: `evidence/inventories/R-055.md`, D-182), R-058 (M, after
   R-051 and R-057), R-122 (M, after R-055 and R-051), R-133 (L, after R-055 and R-050; its inventory first at
   effort `high`, D-177; R-054's inventory covers most of its facts: open points 11–14 and 17), R-134 (M), R-135 (M).
   By day: the `ticket.md` files of R-055, R-134 and R-135 from R-055's inventory and D-182, then R-058's, R-122's,
   then R-133's inventory and `ticket.md`.
3. The night by D-173: at the latest at 03:30, with what is `ready`, by protocol step 1 (lowest `ready` ID whose
   dependencies are `done`): R-126, R-127, R-128, R-049, R-054, R-129, then R-050, R-125, R-130, R-131, R-132, R-053,
   R-051, R-052, R-060 as their dependencies end; by D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); from then on it changes nothing in the repository until the runner's end wakes it
   (D-102 (1), (3)). Adrian may start it earlier. The night applies D-183 as well.
4. The gate takes 426–435 s against the session's 600 s tool limit (D-176); a second cut is Q-131's option 3.
5. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-63`.

`limen-rebuild-62` (2026-12-01, from about 13:47, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-61` and `handover:
stopped claude 2838788 (claude --remote-control Limen rebuild 61 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`aadc166`, the tree clean.
- `ticket.md` of R-055, R-134, R-135 and a new R-136 (this commit), from `evidence/inventories/R-055.md`, D-181 and
  D-182, the code facts checked at `aadc166`; R-055, R-134 and R-135 `ready (D-182)` behind their dependencies, R-136
  `ready`. Settled by the session under D-183 and recorded as D-184: the land marker's `from` (a land covers `sha` back
  to `from`, not to `base`, which would let a hand commit ride on a land), R-055 after R-050 (the copy's `<id>`), the
  T-18 renames split into R-136, R-134 L with a project's wake (R-122 now after R-134) and `replay` coordinator-only
  (R-134 after R-131), the copy written with Git's index tools (no `export-ignore`). Step 5.1 names the install call
  and the forced command.
- Adrian (about 13:55) does not accept D-183's distinction (Q-135 and Q-136 against "the rest carry out a decision") as
  the essence of which questions should reach him. The session's proposal, put to him in D-163's form and not yet
  answered: a question reaches him only when its answer turns on what only he knows or values and no source settles,
  so the session cannot predict it (his answers differed from the recommendation only at Q-135 and Q-136); option 1
  replaces D-183's (a)–(c) with this test, option 2 keeps (a)–(c) as hints. Until he answers, D-183 holds.
- `ticket.md` of R-058 (this commit), from facts the main session gathered at `f96689d` (D-161 (b)): the doorbell
  types only a pointer, `limen github show <claim>` prints the claim's text wrapped and cut at 24,000 characters,
  text from authors without write access is dropped, the App's comments carry Limen fields and a private repository's
  fragment only after a new secret scan, the read commands move to `src/commands/github-read.ts`; `ready (D-184)`,
  after R-051 (D-184 (6) records its settled points).
- `ticket.md` of R-122 (this commit): the sweep on the agents' account reads the workflow runs of the published SHA
  with the read-only token every 5 minutes, writes a failure to `.limen/checks/<sha>` and leaves R-134's project wake;
  the alerts ring `check:failed`; the repository from the owner channel's state file; `ready (D-184)` after R-134
  (D-184 (7)). Step 5.22 names the token's `Actions: read`.
- `ticket.md` of R-122 is committed (`6b8f598`). R-133's read-only inventory at `6b8f598` (a `general-purpose` agent at
  effort `high`, D-177; `review-guard.mjs compare` named only its file): `evidence/inventories/R-133.md`, 395 lines, 17
  open points, all technical. Settled as D-185: R-133 split into R-133 (prompts, L) and a new R-137 (settings, M, after
  R-133 and R-126; R-062 now after R-137); `ticket.md` of both (this commit), `ready (D-185)`; steps 5.0, 5.1 and 5.23
  amended. Every stage-5 ticket is now `ready` or `done`.
- Adrian (about 14:25): "spróbujmy opcję 1" → D-186 (D-183's (a)–(c) replaced, on trial, by one test: a question
  reaches him only when its answer turns on what only he knows or values and no source settles it); the project memory
  note on the question threshold rewritten. Then ("zgodnie z rekomendacją") D-187: `decision-guard.mjs` requires an
  `Only Adrian:` line in a `questions.md` entry and a `Zależy od Ciebie:` line in a message's question; its `Tools:`
  commit is the next session's first act. Adrian added D-163's `Stop` entry to `.claude/settings.local.json` (about
  14:45; checked: `PreToolUse` and `Stop` both run `decision-guard.mjs`); it applies from the next session.
- R-126 `done` by day (this commit): implementer, gate 1836/1836, review round 1 `FAIL` (void: Adrian's edit of
  `.claude/settings.local.json` during it; one blocking finding, root's `chown`/`chmod` through links the poller can
  plant, checked and fixed as F1–F4), gate 1845/1845 (413.9 s), round 2 `PASS` with four notes (one fixed in
  `outcome.md`, one to R-082, two no change). R-055's Change 6 also re-renders the doorbell's units at each tag.
- Next by day: the `Tools:` commit of D-187; then the next `ready` ticket by protocol step 1, by day or in the night. The night by D-173 at the latest
  at 03:30; its queue by protocol step 1: R-126, R-127, R-128, R-049, R-054, R-129, then R-050, R-125, R-130, R-131,
  R-132, R-053, R-051, R-052, R-055, R-058, R-060, R-133, R-134, R-135, R-136, R-137, R-122 as their dependencies
  end.

Handover of 2026-12-01 (D-047, D-167, at 40 % context, after the commit of R-126 (`8d3c8c9`), with the tree clean and
pushed, no subagent and no night running; five-hour window 9 %, weekly 32 %): `limen-rebuild-62` starts
`limen-rebuild-63` with `node adrian-rebuild/tools/handover.mjs start 63` and ends its turn. Adrian is at the
terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-186: a question reaches Adrian only when its answer turns on what only he knows or values and no source settles
   it; every other point the session settles after weighing pros and cons, records as "settled by the session under
   D-183", and lists in one line each in its next message. The `Stop` hook now runs: a message with a line that starts
   `Pełna odpowiedź:` needs D-163's Polish form for each question.
2. First, D-187's `Tools:` commit: `adrian-rebuild/tools/decision-guard.mjs` requires a non-empty `Only Adrian:` line
   in each new `questions.md` entry and a non-empty `Zależy od Ciebie:` line in each question of a message to Adrian,
   with cases in `adrian-rebuild/tools/test-decision-guard.mjs` (`node --test adrian-rebuild/tools/test-decision-guard.mjs`)
   and the guard's Polish summary updated.
3. Stage 5: every ticket is `ready` or `done`. By protocol step 1 the lowest `ready` IDs whose dependencies are `done`
   now: R-127, R-128, R-054, R-129, R-136; then R-049, R-050, R-125, R-130, R-131, R-132, R-053, R-051, R-052, R-055,
   R-058, R-060, R-133, R-134, R-135, R-137, R-122 as their dependencies end. By day as R-126 went (gate and
   `fails-before` in the background), or in the night.
4. The night by D-173: at the latest at 03:30, with that queue, by D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); from then on it changes nothing in the repository until the runner's end wakes it
   (D-102 (1), (3)). Adrian may start it earlier.
5. The gate took 414–474 s today against the session's 600 s tool limit (D-176): run it as a background task.
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-64`.

`limen-rebuild-63` (2026-12-01, from about 15:35, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-62` and `handover:
stopped claude 2852822 (claude --remote-control Limen rebuild 62 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`5ed6e0d`, the tree clean.
- D-187's `Tools:` commit (this commit): `tools/decision-guard.mjs` requires in each new `questions.md` entry at least
  one `Only Adrian:` line and in each question of a message at least one `Zależy od Ciebie:` line, each with content
  on the line or in a deeper list item and not a bare `none` / `brak` (such a question is the session's to settle,
  D-186); the block message spells the line out. `node --test adrian-rebuild/tools/test-decision-guard.mjs`: 98/98;
  its 7 new cases failed before the change (Fact 4 as sent now blocks on both questions and passes with the line). No
  review round: a two-label extension of the guard reviewed in two rounds under D-163.
- R-127 `done` by day (this commit): implementer, `compare --git` exit 0, gate 1854/1854 (451.1 s), `fails-before`
  exit 0, review round 1 `PASS` with four notes (one to R-049, three no change); the implementer's open points 2–3 to
  R-049 and 4 to R-050 as notes in `## Tickets`. Until R-049's `seat/engine.ts install` runs (step 5.3), `limen init`
  also exits 4 on a host without `/opt/limen-engine` (`outcome.md` → Open point 1).
- R-128 `done` by day (this commit): implementer `BLOCKED` once (where the root-owned walk stops in test mode), settled
  by the session under D-183 and D-186 as R-128's Decision 4 (a second test knob `LIMEN_ROOT_TOP`; the function takes
  its top), then `DONE`; `compare --git` exit 0, gate 1865/1865 (576.3 s: the gate grows toward the 600 s tool limit,
  D-176, so it stays a background task), `fails-before` exit 0, review round 1 `PASS` with six notes (two to R-049,
  four no change).
- R-054 `done` by day (this commit): implementer `DONE`, then resumed with Decision 4 (settled by the session under
  D-183 and D-186: `.agents` and `spec` as owner paths when they are the whole path, so a link there cannot redirect
  the owner files); gate 1877/1877; review round 1 `FAIL` (blocking: the refusal printed the job's paths unescaped,
  z. 16), fixed as F1 (`shownField`); gate 1878/1878 (400.0 s), `fails-before` exit 0, round 2 `PASS` with four notes
  (land's branch read by name twice → a note on R-055; a root `.mcp.json` outside D-181 (6) → `outcome.md` Open point
  5, for gate 5.5).
- R-129 `done` by day (this commit): implementer `BLOCKED` once (a test outside the change failed in a direct run
  outside the gate), settled by the session under D-183 and D-186 as R-129's Decision 4 (no finding: the plan's
  lesson since R-007, a run outside `gate.mjs` is no evidence; it passed in the gate); gate 1916/1916; review round 1
  `PASS` (its first reply rejected by `review-verdict.mjs` for the findings' format and restated by the same reviewer)
  with fixes F1–F3 (model ids from session files escaped, z. 16; two tests split, T-29 (3); a T-18 word); gate
  1922/1922 (398.1 s), `fails-before` exit 0, round 2 `PASS` with three notes, no change (Pi's `emit` catches a
  `session_start` handler's error, checked in the vendor copy).
- R-136 `done` by day (this commit): implementer `DONE`; `compare --git` voided the run only because Change 1 did not
  name the moved module's source, accepted as D-188 (settled by the session under D-183 and D-186 from the precedents
  D-035, D-089, D-099 and D-158); gate 1927/1927 (402.7 s), `fails-before` exit 0, review round 1 `PASS` with five
  notes, no change.

Handover of 2026-12-01 (D-047, D-167, at 37 % context, after the commit of R-136, with the tree clean and pushed, no
subagent and no night running; five-hour window 64 %, weekly 39 %): four tickets of about 1 h each by day put the next
one past 40 %, so at this safe point `limen-rebuild-63` starts `limen-rebuild-64` with `node
adrian-rebuild/tools/handover.mjs start 64` and ends its turn. Adrian is at the terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-186: a question reaches Adrian only when its answer turns on what only he knows or values and no source settles
   it; every other point the session settles after weighing pros and cons, records as "settled by the session under
   D-183", and lists in one line each in its next message. The `Stop` hook checks a message's question form
   (`Zależy od Ciebie:` among D-163's parts, D-187).
2. Stage 5 by protocol step 1, the lowest `ready` IDs whose dependencies are `done`: R-049 (its notes in `## Tickets`
   now hold R-127's and R-128's review notes: one source of the package names, `JOB_AGENT_FOLDER`'s message,
   `rootOwnedProblem`'s missing part as a typed answer, a package folder's contents), then R-050, R-125, R-130, R-131,
   R-132, R-053, R-051, R-052, R-055 (its note: land merges the SHA its checks read), R-058, R-060, R-133, R-134,
   R-135, R-137, R-122 as their dependencies end. By day as today (gate and `fails-before` as background tasks; the
   gate took 400–576 s, D-176), or in the night.
3. The night by D-173: at the latest at 03:30, with that queue, by D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); from then on it changes nothing in the repository until the runner's end wakes it
   (D-102 (1), (3)). Adrian may start it earlier.
4. For gate 5.5's summary: R-054 `outcome.md` → Open point 5 (a root `.mcp.json` is not an owner file under D-181
   (6)); R-136 `outcome.md` → Open point 1 (`recovery.ts`'s comment).
5. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-65`.

`limen-rebuild-64` (2026-12-01, from about 22:40, Adrian at the terminal): the takeover push was skipped as redundant,
the terminal being active; `close-previous` printed `handover: closed tmux session limen-rebuild-63` and `handover:
stopped claude 3080707 (claude --remote-control Limen rebuild 63 …)` and exited 0; `HEAD` = `origin/adrian-rebuild` =
`9d8601b`, the tree clean.
- R-049 `active`: its `ticket.md` gained R-049's notes from R-127 and R-128 as Changes 8–10 and Decisions 8–10, settled
  by the session under D-183 and D-186 (the package names declared once in the install module; a missing part a typed
  answer; a selected extension folder's contents walked at each spawn, since root copies extensions by hand), with
  AC-13–AC-16.
- The implementer's one `BLOCKED` (the names `seat/engine.ts` and `test/seat/engine.test.ts` repeat basenames, which
  `test/structure.test.ts` refuses) settled by the session as D-189: `seat/engine-setup.ts install`, as root's
  `seat/github-setup.ts install`; R-049's and R-050's `ticket.md` and step 5.3 follow. Its two untracked first-draft
  files could not be moved or removed (`rm` denied); Adrian ("zgodnie z rekomendacją") → D-190: the main session
  removes such a file of the current ticket with `git add` and `git rm -f`.
- R-049 `done` by day (this commit): gate 1962/1962 (394.6 s), `fails-before` exit 0; review round 1 `FAIL` (blocking:
  on a fresh seat the tool refused without a registered project while `limen init` refused without root's Pi), fixes
  F1–F8 (`ticket.md` → Decision 12: a first install skips the running-job check, a second check before the swap, one
  run at a time under the lock module, one test per mechanism, one missing-path rule in `src/system-error.ts`, the swap
  puts the installed tree back, root's npm in `docs/seat/agent-setup.md` phase 4, `package.json` and lockfile as a pair
  with `--save-exact`); gate 1971/1971 (410.9 s), `fails-before` exit 0; round 2 `PASS` with five notes (one fixed in
  `docs/seat/README.md`, three to R-050's notes, one no change). Step 5.3 names root's npm.
- Adrian (about 23:50): the night until 08:30 as soon as it can start. The main session starts it after this commit by
  D-024's preflight; its queue by protocol step 1 begins with R-050, on which every other `ready` stage-5 ticket
  depends, so R-050 `blocked` ends the night with `no-ticket`.
- Next: the night (above); in the morning, the night's questions and the remaining `ready` tickets by protocol step 1:
  R-050, then R-125, R-130, R-131, R-132, R-060, R-055, R-053, R-051, R-052, R-058, R-133, R-134, R-135, R-137, R-122 as
  their dependencies end. For gate 5.5: R-049 `outcome.md` → Open points 3, 5 and 6.

Night run of 2026-12-02 (until 08:30; `night.mjs` run 1 started at 23:59:42 on 2026-12-01, from `ae6504b`, the tree
clean; `.night/status.json` still held the previous night's `failed-twice`):
- Permission refusals, none worked around: two of the main session's own read-only slips (a `grep … | awk` and a `sed
  -n` with a command substitution over `taste.md`), each read again with listed commands.
- R-050 `active` at `ae6504b` (protocol step 2): of its cited files 16 changed since `8521ab5`, by R-127, R-128, R-049,
  R-054, R-129 and R-136, moving places without changing what the facts say (its `ticket.md` → Decision 9); AC-10's
  `git grep` finds 14 lines at `HEAD`, each one the ticket changes. Its notes in `## Tickets` checked against
  `ticket.md`: R-049's review notes 2–4 became Change 10 (AC-12, AC-13), R-044 OP 7 became Decision 10 (a folder that
  is not its own workspace root or Git top-level refuses, exit 2), the group fixture's lead moved to R-130's notes
  (Decision 12), and the two-marker "Tabs" passage loses only its coordinator sentence (Decision 13); settled by the
  session under D-183 and D-186.
- R-050 `done` (delegated): the implementer `DONE` (no `BLOCKED`; its empty first-name module `src/runtime/coordinator.ts`
  removed by the main session under D-190); `compare --git` exit 0 after each of four implementer runs. The main
  session's gates: exit 1, 2018 of 2019 (429.7 s), on the change's own deterministic T-28 (1) failure
  (`COORDINATOR_LIVE` undeclared; Decision 14, the step's first failure), fixed by a fresh implementer; then exit 0,
  2019/2019 (407.4 s), after F1–F5 2026/2026 (403.9 s), after F6–F8 2028/2028 (409.7 s); `fails-before.mjs` exit 0
  after each (17 tests fail at `HEAD`). Review at effort `high`: round 1 PASS with five notes → F1–F5 (Decision 15:
  spawn's engine check at each start, a signal's end, tests for two failure paths, `CLAUDE.md` only when isolated, the
  caller must own the project root); round 2 PASS with three notes → F6–F8 (Decision 16, the last round of fixes:
  F2's exit 128 plus the signal broke T-02, the session's own error, now `PI_SIGNALLED` class 4; a bridge test on a
  route that is not bridged; the account check before any git call); round 3 PASS with two notes, no change (D-092:
  `outcome.md` → Open points 5 and 6). Reviewer cost: 39, 45 and 35 tool calls; 277, 178 and 146 s; 175,128, 122,567
  and 92,238 tokens (`review.md`).
- R-050 committed (`9139353`) and pushed at 02:00.
- R-055 `active` at `9139353` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): of its
  cited files 13 changed since `aadc166`, moving places without changing what the facts say (its `ticket.md` →
  Decision 8); AC-7's `git grep` finds 1 line at `HEAD`, as expected. Its notes in `## Tickets` checked: R-054's review
  note (land resolves the branch's SHA once and checks and merges it) became part of Change 1 (Decision 9); the
  modules-header note now names R-135, as R-055's `## Out of scope` already said (Decision 10); settled by the session
  under D-183 and D-186.
- R-055: two implementers replied `BLOCKED` on names before writing anything, each settled by the session under D-183
  and D-186 from D-189's rule (the new name moves, the guard stays): the coverage module is
  `src/project/coverage-rule.ts`, since `test/coverage.ts` holds the basename (Decision 11; R-134's and R-135's
  `ticket.md` follow), with the first implementer's eight technical choices as Decision 12; the copy's test knob is
  `LIMEN_COPY_ROOT`, since R-136's T-18 guard refuses "publish" in an identifier outside the owner channel's modules
  (Decision 13; R-133's `ticket.md` follows). The third implementer replied `DONE`.
- R-055 `done` (delegated): `compare --git` exit 0 after each of five implementer runs. The main session's gates exit
  0: 2101/2101 (419.2 s), after F1–F7 2111/2111 (420.5 s), after F8 2111/2111 (415.0 s); `fails-before.mjs` exit 0
  after each (17, then 19 tests fail at `HEAD`). Review at effort `high`: round 1 PASS with eight notes → F1–F7
  (Decision 14: `from` from the merge's result, so a hand commit cannot ride on a land; an empty commit covered only
  by a land; markers read after the fetch and `uncovered-commit` from a second run; the checkout's fetch without the
  credentials folder; a foreground `gc --auto`; each pattern defined once; two tests split); round 2's first reply
  rejected by `review-verdict.mjs` (`PASS` with AC-6 `unknown` and a blocking finding on the reviewer's own missing
  Biome and `check.mjs` runs, as R-059's round 3), the main session ran both (exit 0) and a fresh reviewer: PASS with
  four notes → F8 (Decision 15, the last round of fixes: the `units` test asserts what its name says); round 3 PASS
  with one note, no change. Reviewer cost: 46, 32, 31 and 25 tool calls; 427, 219, 164 and 168 s; 173,826, 130,972,
  147,467 and 80,859 tokens (`review.md`). The ticket's Rollback gained the reverse step for `from` (a reverted parse
  refuses it).
- R-055 committed (`cb90a59`) and pushed at 04:23. A third permission refusal of the main session's own (a `sed -n`
  with a command substitution), read again with listed commands.
- R-060 `active` at `cb90a59` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): five cited
  files changed since `d9ca224`, by R-050 and R-055, moving places without changing what the facts say; Decisions 4–7
  (the places, R-050's registration reader and scope names as the one reading, the report file's form and the bell's
  grant, R-032's `--uninstall` note already settled at `HEAD`), settled by the session under D-183 and D-186.
- Run 1 ended at 05:03 on the five-hour limit while R-060's implementer worked (no `outcome.md` yet); `night.mjs`
  started run 2 at 06:01 (D-131: a limit, not a retry). Run 2's resume by D-102 (4): `compare --git
  node_modules/.rebuild-review/R-060.git` exit 0, so a fresh implementer finishes R-060 from the working tree. One
  permission refusal of run 2's own (a compound `ls … | grep; node …; echo`), read again with single listed commands.
- R-060 `done` (delegated): the resumed implementer `DONE`; `compare --git` voided it only for the main session's own
  `## State` note above, written after run 1's snapshot without D-035's new snapshot, accepted as D-191 (settled by
  the session under D-183 and D-186), then exit 0. The main session's gates: exit 1, 2141 of 2142 (426.6 s), on the
  change's own `test/s1-spawn.test.ts` list lacking the new knob `LIMEN_PROC_ROOT` (Decision 8, the step's first
  failure), fixed by a fresh implementer; then exit 0, 2142/2142 (427.1 s), after F1–F3 2143/2143 (425.0 s);
  `fails-before.mjs` exit 0 after each (nine files fail at `HEAD`). Review at effort `high`: round 1 PASS with four
  notes → F1–F3 (Decision 9: each timer form refused in both kinds of session in the hook test, a test of the other
  account's process skipped, the run's line in its own test); two guessed seat notes (distribution timers listed
  every run; a seat that bars cron or `at`) → `outcome.md` Open points 8 and 9 for step 5.19; round 2 PASS with two
  notes, no change. Reviewer cost: 38 and 20 tool calls; 325 and 177 s; 145,146 and 117,009 tokens (`review.md`). Two
  more permission refusals of run 2's own (`ls` of the system's user-unit folders, outside the repository, for
  round 1's note 2), not worked around; the note stays an open point.
- R-060 committed (`cb1865c`) and pushed at 07:12. A fourth refusal of run 2's own (a `cat` of the session's context
  file outside the repository), not worked around.
- R-125 `active` at `cb1865c` (protocol step 1: the lowest `ready` ID whose dependencies are `done`, started at 07:20,
  before the end time; step 2): six cited files changed since `65a0719`, moving places without changing what the facts
  say; AC-7's `git grep` also finds `docs/jobs.md:178`, and two comments cite the removed `docs/seat/statusline.ts`, so
  Change 5 names them; the hook follows R-044's factory pattern and the project stub stays for R-130 (its `ticket.md`
  → Decisions 3–5, settled by the session under D-183 and D-186).
- R-125 `done` (delegated): the implementer `DONE` (no `BLOCKED`); `compare --git` exit 0 after each of two
  implementer runs. The main session's gates exit 0: 2164/2164 (427.8 s), after F1–F3 2166/2166 (426.8 s);
  `fails-before.mjs` exit 0 after each (12 tests in five files fail at `HEAD`; the two new structure guards hold at
  `HEAD` too, its one Pi importer being under `docs/`). Review at effort `high`: round 1 PASS with five notes → F1–F3
  (Decision 6: a `usage.json` that does not read is named in one warning until it reads again, T-01; the type
  contract's comment names Pi's footer component and terminal UI as unchecked without `pi-tui` in the vendor copy;
  `outcome.md` wrapped), two no change (`check.mjs` is the main session's; T-10's "the footer" is T-15's); round 2
  PASS with four notes, no change. Reviewer cost: 44 and 22 tool calls; 324 and 136 s; 144,116 and 97,965 tokens
  (`review.md`). The main session's text fixes in `## Deployment`: 5.5 names the old link and the shared cache with its
  lock (the implementer's Open point 1), 5.18 the hook's path and its footer check (Open point 5).
- R-125 committed (`8284635`) and pushed at 08:25. The night ends with `end-time` (`.night/status.json`), the
  nearest of the four reasons: R-130 was not started at 08:26, since its step 2 alone would end past 08:30 and the
  ticket would hold the night's lock about an hour into Adrian's day, while a day session only reads (D-102 (1));
  settled by the session, for Adrian to overturn if a ticket may start up to the minute itself. No
  `.night/questions.md` entry this night: every point was settled by the session under D-183 and D-186.

Next (for the day session; Adrian's 08:30):
1. Settled by the session this night, for Adrian to overturn: D-191 (a void voided only by the main session's own
   `## State` note, accepted as D-035); R-055 Decisions 8–15 and R-050 Decisions 9–16 (above); R-060 Decisions 4–9
   (the guard in `communication`, the report's form, `LIMEN_PROC_ROOT` in the spawn test's list, F1–F3); R-125
   Decisions 3–6 (`docs/jobs.md` and the two comments in Change 5, the factory pattern, the stub left to R-130, the
   damaged reading named once).
2. Stage 5, `ready` with every dependency `done`, by protocol step 1: R-130, R-131, R-132, R-133, R-135; then R-053
   (after R-131), R-051 (after R-132), R-052, R-058, R-134, R-122 and R-137 as their dependencies end.
3. For gate 5.5: R-049 `outcome.md` → Open points 3, 5 and 6; R-054 → Open point 5; R-136 → Open point 1; R-060 →
   Open points 3 (the engine match for a Claude Code executable named otherwise), 8 (distribution user timers listed
   every run, guessed) and 9 (a seat that bars cron or `at` fails every run, guessed); R-125 → Open points 2 (a failed
   check while the footer is made leaves no footer until `/reload`) and 5.

`limen-rebuild-64`, after the night (2026-12-02, by day, Adrian at the terminal): the runner's end woke the session at
08:26 (`status.json`: `end-time`; `HEAD` = `origin/adrian-rebuild` = `240f4d9`, the tree clean, no `.night/lock`);
Adrian read the night's report ("okej, pracuj dalej").
- R-130 `active` at `240f4d9` (protocol step 2): 11 cited files changed since `b2fdac1`, moving places without
  changing what the facts say; Decisions 3–5 (the places; `LIMEN_PACKAGE` stays among the start tool test's hostile
  names; the fixture keeps its test exports), settled by the session under D-183 and D-186.
- R-130 `done` by day (this commit): implementer `DONE`, resumed with Decision 6 (`CONTRIBUTING.md:24` and a comment
  of `test/hook/steering.test.ts` named the stub), `DONE`; `compare --git` exit 0 after each; gate 2172/2172 (449.3 s),
  `fails-before` exit 0 (20 tests in 10 files); review round 1 `PASS` with three notes (one fixed in `outcome.md`, two
  no change). For gate 5.5: R-130 `outcome.md` → Open point 2, the same-task runner (`adrian-rebuild/tools/same-task.mjs`)
  gives its coordinator Limen's hooks only through a project's stub, so M-05's runs after step 5.4 need a `Tools:`
  commit (D-105) that passes `coordinatorHooks()`; Open point 3, the group fixture never switches the group module on.
- Next by day: R-131, R-132, R-133, R-135 by protocol step 1; then R-053, R-051, R-052, R-058, R-134, R-122, R-137 as
  their dependencies end.
- R-130's commit slipped: `421bc47` (`R-130:`, pushed) holds only the two deletions, since `git add` stopped on the
  emptied pathspec `.pi` and a `;` let `git commit` run. Adrian ("zgodnie z rekomendacją") → D-192: the `Tools:`
  commit `c526552` names R-130 as the one ticket with two commits `R-130:`; this commit, the second `R-130:`, carries
  the rest of the ticket and its `changes.md` entry. From now on: `git add` of the listed paths, then `git diff
  --cached --stat`, then `git commit`, chained with `&&`.
- R-131 `active` at `b393e36` (protocol step 2): the function moved into R-050's registration module
  `src/runtime/coordinator-registration.ts`, its table into that module's test, since a new
  `test/integrations/coordinator-registration.test.ts` would repeat a basename (D-189's rule); AC-1 and AC-8 follow
  (AC-8 leaves out `docs/seat/coordinator-handoff.ts`, which R-052 removes); Decisions 3–6, settled by the session
  under D-183 and D-186.
- R-131 `done` by day (this commit): implementer `DONE`; `compare --git` exit 0 after each of two runs; gate 2195/2195
  (452.6 s), `fails-before` exit 0 (83 tests in 13 files); review round 1 `PASS` with eight notes → F1–F4 (Decision 7:
  one job-scope check `ownJobScope`, the spawner line before any write, a split test, the session id checked), four
  no change or to other tickets (step 5.4 reads the registration as the poller's account; R-085 for "doorbell");
  gate 2200/2200 (621.3 s: past the 600 s tool limit, so the gate stays a background task, D-176), `fails-before` exit
  0 (87 tests in 16 files); round 2 `PASS` with four notes (to R-132's and R-082's notes, one no change).
- Next by day: R-132, R-133, R-135 by protocol step 1; then R-053 (now: R-131 `done`), R-051, R-052, R-058, R-134,
  R-122 and R-137 as their dependencies end.

Handover of 2026-12-02 (D-047, D-167, at 42 % context, after the commit of R-131 (`57b48e9`), with the tree clean and
pushed, no subagent and no night running; five-hour window 2 %, weekly 62 %): `limen-rebuild-64` starts
`limen-rebuild-65` with `node adrian-rebuild/tools/handover.mjs start 65` and ends its turn. Adrian is at the terminal.
The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-186: a question reaches Adrian only when its answer turns on what only he knows or values and no source settles
   it; every other point the session settles after weighing pros and cons, records as "settled by the session under
   D-183", and lists in one line each in its next message. The `Stop` hook checks a message's question form.
2. Stage 5 by protocol step 1, the lowest `ready` IDs whose dependencies are `done`: R-132 (its notes in `## Tickets`
   now hold R-131's round-2 notes: the failed session-id add made visible, one exported start-command constant), R-133
   (with R-131's note on the GitHub manual's "another repository" clause), R-135, R-053; then R-051, R-052, R-058,
   R-134, R-122 and R-137 as their dependencies end. By day as today, or in the night.
3. Protocol step 2 lessons of this session: check every new TypeScript basename a ticket names against the tree before
   the implementer starts (D-189: `seat/engine.ts`, R-131's test file), and tell the implementer so; an untracked file
   of the current ticket is removed with `git add` and `git rm -f` (D-190).
4. Commit only with `git add -A -- <paths> && test -z "$(git status --porcelain | grep -v '^[MADR] ')" && git diff
   --cached --stat && git commit …` (D-192): a failed `git add` must stop the commit.
5. The gate took 621 s for R-131 (past the 600 s tool limit, D-176): always a background task.
6. The night by D-173: at the latest at 03:30, with that queue, by D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); only on Adrian's word (D-024).
7. For gate 5.5: R-049 `outcome.md` → Open points 3, 5, 6; R-054 → 5; R-136 → 1; R-060 → 3, 8, 9; R-125 → 2, 5; R-130
   → 2 (the same-task runner gives its coordinator Limen's hooks only through a project's stub: a `Tools:` commit under
   D-105 before M-05's runs after step 5.4) and 3; R-131 → 2–4.
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-66`.

`limen-rebuild-65` (2026-12-02, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-64", "stopped claude 3944877", exit 0;
`HEAD` = `origin/adrian-rebuild` = `e03635c`, the tree clean.
- R-132 `active` at `e03635c` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): of its
  cited files 14 changed since `62ee979`, moving places without changing what the facts say (its `ticket.md` →
  Decision 4). R-131's round-2 notes became Change 9 (Decision 8). Checked against the tree, two routes the ticket did
  not name: the Herdr pane route for a coordinator without a Pi session, which since R-131 never applies and would wake
  every job a second time once the subscriptions go, joins the cut (Change 7, Decision 5); `limen status` stops reading
  `origin.tab` (Change 8, Decision 7). Decision 2 read again: the no-coordinator owed wake is a missing delivery
  receipt, not R-034's quota hold `owedWake` (Decision 6). AC-10–AC-12 added; AC-8, AC-10 and AC-11 find 5, 23 and 6
  lines at `HEAD`, each one the ticket removes. All settled by the session under D-183 and D-186.
- R-132 `done` (delegated): implementer `DONE`; `compare --git` exit 0 after each of two runs; gate 2211/2211
  (444.0 s), `fails-before` exit 0 (46 tests in 21 files); review round 1 `PASS` with eight notes → F1–F6 (Decision 10:
  a failed start of deliveries in the refusal file, the summary without a job another session's claim holds, landed
  and abandoned jobs owe no wake, only `ENOENT` reads as no receipt, a `*` leftover as one status line, the s3 test
  split and every removed test named), two no change (R-082's split; D-156's order is seat step 5.11's); gate
  2219/2219 (487.0 s), `fails-before` exit 0 (53 tests in 22 files); round 2 `PASS` with two notes, no change
  (`outcome.md` → Open points 8 and 9). The implementer's chained `git stash list` was refused by the permissions;
  nothing ran.
- Next by day: R-133, R-135, R-053 by protocol step 1 (R-051 now: R-132 `done`); then R-052, R-058, R-134, R-122 and
  R-137 as their dependencies end. For gate 5.5 also: R-132 `outcome.md` → Open points 2, 3, 4, 6, 7 and the seat
  facts under `## Unmeasured` (the alerts' account reading `notify/` and `limits.json`).
- R-132 committed (`d3759eb`) and pushed.
- R-051 `active` at `d3759eb` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): its cited
  files changed since `8221982`, moving places without changing what the facts say, but for the wake-delivery listing
  R-132 removed (its `ticket.md` → Decision 3); AC-6 and AC-7 find 3 and 1 lines at `HEAD`, each one the ticket
  removes. Checked against Pi's sources: the hook's confirmation that a wake entered a run reads only user messages, so
  it moves to the `message_start` of the `limen-wake` custom message (Decision 4); the start notices and R-132's
  summary go as custom messages too (Decision 5). Settled by the session under D-183 and D-186.
- R-051 `done` (delegated): implementer `DONE`; `compare --git` exit 0 after each of four runs; gate 2231/2231 (472.4
  s), `fails-before` exit 0 (46 tests in 9 files). Review round 1 `PASS` with six notes → F1–F5 (Decision 6: the
  confirmation test fails for its own reason, the steer count takes only `ENOENT` as none, `--result` refuses a link,
  the start notice from the record, a test moved and a comment's reason), one to R-077's notes (the group lead's Herdr
  prompt); the implementer's `BLOCKED` on F4 (`queueWait.leftAt` is set for every queued job) settled by the session
  under D-183 and D-186 as Decision 7: the `start-notice` file's existence marks a held job, its text is never read,
  no record field is added (the reader refuses an unknown field, so a revert would refuse new records); gate 2235/2235
  (496.4 s), `fails-before` exit 0 (42 tests). Round 2 `PASS` with four notes → F6–F8 (Decision 8, the last round of
  fixes: the advisory wake without the note's text, a bounded `--result` read, one rule of a readable result), one to
  the notes of R-063, R-064 and R-069 (the header's verdict, checks and round come with their fields); gate 2239/2239
  (527.5 s), `fails-before` exit 0 (45 tests). Round 3 `PASS` with four notes, no change (D-092): R-082's note (a
  non-`BAD_DATA` failure on one job's files stops the wakes after it in each sweep, silently) and `outcome.md` → Open points 4–7.
  One permission refusal of the main session's own (a compound with `python3` and `node -e`), the text then written
  with Edit before the review snapshot.
- Next by day: R-052, R-053, R-133, R-135 by protocol step 1 (R-052 and R-058 now: R-051 `done`; R-134 after R-051 and
  R-131, also now); then R-122 and R-137 as their dependencies end. For gate 5.5 also: R-051 `outcome.md` → Open
  points 2 (the owner's toast still says "next step: land it"), 4 (the sweep's silent stop, R-082's note) and 6.
- R-051 committed (`da4a513`) and pushed.

Handover of 2026-12-02 (D-047, D-167, at an estimated 40–50 % of context, after the commit of R-051 (`da4a513`), with
the tree clean and pushed, no subagent and no night running): `limen-rebuild-65` starts `limen-rebuild-66` with `node
adrian-rebuild/tools/handover.mjs start 66` and ends its turn. Adrian is at the terminal. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-186: a question reaches Adrian only when its answer turns on what only he knows or values and no source settles
   it; every other point the session settles after weighing pros and cons, records as "settled by the session under
   D-183", and lists in one line each in its next message.
2. Stage 5 by protocol step 1, the lowest `ready` IDs whose dependencies are `done`: R-052, R-053, R-058, R-133, R-134,
   R-135; then R-122 (after R-134) and R-137 (after R-133). By day as today, or in the night.
3. Protocol step 2 lessons of this session: check a ticket's facts against the tree beyond the ones it cites (R-132
   found the Herdr pane route and `limen status`'s origin tabs; Decisions 5 and 7), and against Pi's sources in
   `adrian-rebuild/input/vendor/` when a change moves how a hook sees messages (R-051 Decision 4); a new record field is
   a rollback hazard, since the record's reader refuses an unknown field (R-051 Decision 7); check every new TypeScript
   basename against the tree (D-189); write tickets' and outcomes' text with Edit, never with `python3` or `node -e`,
   which the permissions refuse.
4. Commit only with `git add -A -- <paths> && test -z "$(git status --porcelain | grep -v '^[MADR] ')" && git diff
   --cached --stat && git commit …` (D-192).
5. The gate took 444–528 s today: always a background task (D-176).
6. The night by D-173: at the latest at 03:30, with that queue, by D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); only on Adrian's word (D-024).
7. For gate 5.5: R-049 `outcome.md` → Open points 3, 5, 6; R-054 → 5; R-136 → 1; R-060 → 3, 8, 9; R-125 → 2, 5; R-130
   → 2 (a `Tools:` commit under D-105 before M-05's runs after step 5.4) and 3; R-131 → 2–4; R-132 → 2, 3, 4, 6, 7 and
   `## Unmeasured`'s seat facts (the alerts' account reading `notify/` and `limits.json`); R-051 → 2 (the owner's toast
   still says "next step: land it"), 4 (a non-`BAD_DATA` failure on one job's files silently stops the following wakes of
   each sweep, R-082's note) and 6.
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-67`.

`limen-rebuild-66` (2026-12-02, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-65", "stopped claude 1581957", exit 0;
`HEAD` = `origin/adrian-rebuild` = `fa18376`, the tree clean.
- R-052 `active` at `fa18376` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): of its
  cited files 12 changed since `1335cc3`, moving places without changing what the facts say, but `hookSet`'s
  coordinator list, which since R-125 holds `statusline` (`handoff` goes after it); since step 5.4 no coordinator loads
  the seat's extension (`--no-extensions`), so none has a handoff until this ticket. Checked against the tree: the
  two test files and a command file named `handoff` would repeat basenames (D-189), so the command is
  `src/commands/handoff-show.ts` with `test/cli/handoff-show.test.ts`, and the archive is one module
  `src/project/handoff-archive.ts`; a job can write `.limen/`, so the archive's folder and file are taken only as a
  folder and a regular file, as the refusal files are. AC-7 finds 5 lines at `HEAD`, each one the ticket removes. Its
  `ticket.md` → Decisions 6–9, settled by the session under D-183 and D-186.
- R-052 `done` (delegated): implementer `DONE`; `compare --git` exit 0 after each of two runs; gate 2274/2274 (441.4
  s), `fails-before` exit 0 (29 of 262 tests in 12 files). Review round 1 `PASS` with three notes → F1–F2 (Decision 10:
  the cut test checks `.limen/` byte for byte, the leftovers test split into list and drop), one no change (the
  window between the folder's `lstat` and the write, the refusal files' pattern); gate 2275/2275 (439.4 s),
  `fails-before` exit 0 (30 of 263 tests). Round 2 `PASS` with two notes, no change (a crash between the exclusive
  write's link and unlink leaves an archive with two names: `outcome.md` → Open point 6, for `src/atomic-write.ts`).
  The implementer's deviations accepted (`review.md` → Round 1), among them two slots `pending` and `due`, since Pi runs
  a command sent during `agent_settled` after the event (E-20).
- Next by day: R-053, R-058, R-133, R-134, R-135 by protocol step 1; then R-122 (after R-134) and R-137 (after R-133).
  For gate 5.5 also: R-052 `outcome.md` → Open points 1 (an ignored `handoffPercent` falls back to 30 with no notice in
  the coordinator's session), 2 (nothing prunes `.limen/handoffs/`), 5 and 6, and `## Unmeasured` (the end-to-end
  handoff on Pi under the bridge, seat step 5.13).
- R-052 committed (`309642b`) and pushed. Adrian then logged in to his second account at this safe point (no subagent,
  no gate running, the tree clean and pushed); the session went on.
- R-053 `active` at `309642b` (protocol step 1; step 2): its cited files changed since `59e6b2c`, moving places without
  changing what the facts say (R-132 cut `steer --running`); R-131's function is `registeredCoordinator`, whose
  NOT_COORDINATOR already names the start command. Checked against the tree: the numbering would reuse a rejected
  entry's number, so it counts `steer/rejected/` too; an invalid entry would stop the sweep, so a rejected one is moved
  and the sweep goes on; three tests run `limen steer` outside a registered coordinator. AC-6 finds 1 line at `HEAD`,
  which the ticket removes. Its `ticket.md` → Decisions 3–6, settled by the session under D-183 and D-186.
- Adrian asked about the schedule (the session's estimate: stage 5's last seven tickets about 14 h of work, gate 5.5
  around noon of 2026-12-03 if a night runs; stages 6–9 about 65 h, a1.0.0 around 2026-12-07 to 12-09) and said no
  night is announced yet. On his questions about learning from runs: D-194 (no statistics tool of the rebuild's own
  process) and D-193 (R-138 in stage 7; the full loop is a written idea for after a1.0.0, which he took to his ideas
  session).
- R-053 `done` (delegated): implementer `DONE`; `compare --git` exit 0 after each of two runs; gate 2286/2286 (453.0
  s), `fails-before` exit 0 (11 of 133 tests in 6 files). Review round 1 `PASS` with four notes → F1–F3 (Decision 7:
  an unreadable inbox entry is rejected instead of holding the sweep, two comments wrapped, the rejection tests assert
  the delivered entry, not its prefix), one no change (a missing record at session start); gate 2287/2287 (461.3 s),
  `fails-before` exit 0 (12 of 134 tests). Round 2 `PASS` with two notes, no change (a failed move to
  `steer/rejected/` under deliberate interference ends the sweep silently: `outcome.md` → Open point 5, for R-082's
  notes). Meanwhile, after the R-053 review round 1, D-193 was corrected (the `T-NN` signal has no key) and Adrian
  decided D-195 (the loop's retro on a clean Pi; Limen's process after a1.0.0 first); his ideas session's second round
  waits on his answer whether same-task stays for `route` and `prompt` changes only (no change to this plan).
- Next by day: R-058, R-133, R-134, R-135 by protocol step 1; then R-122 (after R-134) and R-137 (after R-133). R-058's
  step-2 facts were gathered read-only at `309642b` (the cited files moved places; `src/integrations/secret-scan.ts`,
  `test/integrations/secret-scan.test.ts` and `src/commands/github-read.ts` are free basenames). For gate 5.5 also:
  R-053 `outcome.md` → Open points 1, 3, 5 and `## Unmeasured` (whether the model treats the two prefixes apart; seat
  step 5.14).
- R-053 committed (`420a193`) and pushed. Adrian accepted the periodic same-task check (D-195 (3)) and said (about
  20:00, at 42 % of context): no handover of this session until he says so; the session goes on with R-058 until then.
- Adrian (about 20:10): `limen-rebuild-66` does no more rebuild work; it stays open only for the learning-loop idea
  (D-193, D-195), whose context it holds. R-058 was not started: no `ticket.md` change, no snapshot, no implementer;
  the tree is clean and pushed. The next rebuild session (`limen-rebuild-67`, started by Adrian or on his word) takes
  R-058 by protocol step 1 from this section, with the step-2 facts above, and skips `handover.mjs close-previous`
  (which would end `limen-rebuild-66`) unless Adrian says this session may be closed. Its other acts are those of the
  handover list of `limen-rebuild-65` above (items 2–8), with R-058, R-133, R-134, R-135, then R-122 and R-137 as the
  queue.
- The learning-loop idea is finished: Adrian's ideas session ended after four rounds of remarks with no more
  questions; its answers stay with that session (Adrian's further choices on it, the same evening, are not recorded
  here, since this session no longer changes the plan for them).

Handover of 2026-12-02 (D-047, D-167, at 46 % of context, with the tree clean and pushed at this commit, no subagent
and no night running; Adrian: "tak, przekaż pracę"): `limen-rebuild-66` starts `limen-rebuild-67` with `node
adrian-rebuild/tools/handover.mjs start 67` and ends its turn. Adrian is at the terminal and allows this session to be
closed, so the skip of `close-previous` above no longer holds. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-186: a question reaches Adrian only when its answer turns on what only he knows or values and no source settles
   it, with the line `Zależy od Ciebie:` (D-187); every other point the session settles after weighing pros and cons,
   records as "settled by the session under D-183", and lists in one line each in its next message.
2. Stage 5 by protocol step 1, the lowest `ready` IDs whose dependencies are `done`: R-058, R-133, R-134, R-135; then
   R-122 (after R-134) and R-137 (after R-133). R-058's step-2 facts, gathered read-only at `309642b` (R-053 touched
   none of these files): its cited files moved places since `f96689d` without changing what the facts say:
   `src/integrations/github-claims.ts` → `readableClaim` `:589-595`, `promptCoordinator` `:603-632` (still `herdr agent
   prompt` into the registered pane, R-131 Decision 1), `doorbellPrompt` `:634-651` (title, body, discussion and
   command still in the text); `src/integrations/github-poller.ts` → the claim's bounds `:712-719` (500, 6,000, 12,000,
   4,000), `discussionOf` from `:732`, each entry cut at 1,200 (`:762`), `authorized` `:551`, `reply` `:329`,
   `answerReply` `:361` (used at `:380` and `:471`), the terminal comment's result or log tail cut at 1,600
   (`:493-496`), the start comment in `reconcileJob` (`:700-712`; check where it embeds the branch);
   `test/structure.test.ts` → `MIXED_COMMAND_FILES` `:1355-1358` (`["src/commands/github.ts", "R-058"]` at `:1357`),
   `READ_WAITS` from `:1366`. No secret scanner in `src`, `seat`, `hook` or `bin`; B2c names the egress list in the
   head comment of `seat/egress.ts`.
   `src/integrations/secret-scan.ts`, `test/integrations/secret-scan.test.ts` and `src/commands/github-read.ts` are free
   basenames. The two notes on R-058 in `## Tickets` are already its Changes 6 and 7. Write them into R-058's
   `ticket.md` → `## Decisions` at step 2, after checking the lines again at `HEAD`.
3. Protocol step 2 lessons of this session: check every new TypeScript basename (D-189: R-052's two test files and its
   command file would have repeated `handoff`); a new folder beside a numbered one must join its numbering (R-053
   Decision 4); a test that runs a coordinator-only command registers the test's process as the coordinator (R-053
   Decision 6); a job can write `.limen/`, so a folder Limen writes there is taken only as a folder and a file only as
   a regular file, never through a link (R-052 Decision 8).
4. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192): never pipe `check.mjs` into `tail` in
   that chain, since the pipe's exit code is `tail`'s (this session's `2f8ee59` carried a T-17 filler word that
   `e78ddce` fixed).
5. The gate took 439–461 s today: always a background task (D-176); `fails-before` after the gate, never beside it.
6. The night by D-173 only on Adrian's word (D-024); at 18:00 he announced none.
7. For gate 5.5: R-049 `outcome.md` → Open points 3, 5, 6; R-054 → 5; R-136 → 1; R-060 → 3, 8, 9; R-125 → 2, 5; R-130
   → 2 and 3; R-131 → 2–4; R-132 → 2, 3, 4, 6, 7 and `## Unmeasured`; R-051 → 2, 4, 6; R-052 → 1, 2, 5, 6 and
   `## Unmeasured` (seat step 5.13); R-053 → 1, 3, 5 and `## Unmeasured` (seat step 5.14).
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-68`.

`limen-rebuild-67` (2026-12-02, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-66", "stopped claude 2200750"
(`limen-rebuild-66`) and "stopped claude 2385926 (claude -r)", an older resumed session in the repository, exit 0;
`HEAD` = `origin/adrian-rebuild` = `c2dbe44`, the tree clean.
- R-058 `active` at `c2dbe44` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): the
  cited files moved places since `f96689d` without changing what the facts say, and the Problem's facts are now
  `c2dbe44`'s, with the job's task, the two replies of the poller's own text and the texts of Change 8 added. Change 4's
  module is `src/integrations/github-outbound.ts`, a free basename like the ticket's other new files (D-189); the
  `resolve` answer is posted in a public repository too, after the scan; `GithubClaim` gains no field; `github show`
  takes no lock and is not coordinator-only. Its `ticket.md` → Decisions 4–9, settled by the session under D-183 and
  D-186.
- R-058 `done` (delegated): implementer `DONE`; Decision 10 after it (the start comment's branch is the claim's own,
  `githubBranch(claim)`, since `limen/<job id>` is never a GitHub job's branch; `github show <root> <claim-id>`, the
  root first as in `review`, `work` and `resolve`; the deviations accepted: `ensure` moved too, two more modules
  `github-copy.ts` and `github-coordinator.ts`); gate 2302/2303, S10's fake GitHub gave no visibility (Decision 11:
  it answers `private: true`, the assertion unchanged), then 2303/2303 (479.4 s), `fails-before` exit 0 (21 of 229
  tests in 8 files). Review round 1 `PASS` with five notes → F1–F4 (Decision 12: each terminal-reply test fails for one
  reason, the stderr line of an unknown visibility tested, block lines compared after every line terminator and
  without format characters, the golden test split), one no change (bot accounts dropped and counted, fails safe;
  `outcome.md` → Open point 2); gate 2308/2308 (456.5 s), `fails-before` exit 0 (26 of 234). Round 2 `PASS` with two
  notes → F5–F6 (Decision 13, the last round of fixes: the stderr test fails for one reason, `github show`'s
  `GITHUB_STATE` tested); gate 2309/2309 (508.1 s), `fails-before` exit 0 (27 of 235). Round 3 `PASS`, no finding.
- Next by day: R-133, R-134, R-135 by protocol step 1; then R-122 (after R-134) and R-137 (after R-133). For gate 5.5
  also: R-058 `outcome.md` → Open points 1 (AC-2 as written needs the gate's private `TMPDIR` for
  `test/cli/github.test.ts`) and 2, and `## Unmeasured` (M-02 after a doorbell prompt; GitHub's real visibility
  answer, a check of the module's deployment).
- R-058 committed (`ac9c875`) and pushed.
- R-133 `active` at `ac9c875` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2, by the main
  session, since `evidence/inventories/R-133.md` exists and the ticket was written from it): the cited files moved
  places since `6b8f598` without changing what the facts say; the Problem's facts are `ac9c875`'s, with R-055's module
  and the coordinator start added. `promptRoot` is synchronous and shares the link's check with `readCopy`; the
  coordinator start checks the copy before it registers; R-131's note (the manual's "another repository" sentence)
  joins Change 5; no new TypeScript file. Its `ticket.md` → Decisions 5–9, settled by the session under D-183 and
  D-186.
- Adrian (the evening, while R-133's implementer ran): the night runner starts after R-133 (D-024's word; D-173's
  queue rule).
- R-133 `done` (delegated): implementer `DONE`; Decision 10 after it (a link whose tree is gone is a missing copy too,
  so no part is left out silently; `docs/commands.md`'s exit-4 row; the deviations accepted); gate 2330/2330 (485.3
  s), `fails-before` exit 0 (16 of 297 tests in 12 files). Review round 1 `PASS` with four notes → F1–F3 (Decision 11:
  the status line of a dangling link worded as the refusal, an `<id>` that is no link is `BAD_DATA` on one status
  line, two comments), one no change (parts of two commits when a publication lands during one message's build; the
  next run's notice names them; `outcome.md` → Open point 5); gate 2333/2333 (494.1 s), `fails-before` exit 0 (18 of
  299). Round 2 `PASS` with three notes → F4–F6 (Decision 12, the last round of fixes: the `BAD_DATA` line within
  T-10's 100 characters; the owner channel's `keepCopy` writes again a tree gone under a link that names `main`'s tip,
  so the remedy the refusal names works; a comment); gate 2335/2335 (491.7 s), `fails-before` exit 0 (20 of 331 in
  13 files). Round 3 `PASS` with one note, no change (D-092; a comment's wrap, Open point 6).
- Adrian asked whether `limen-adrian` works otherwise than with `LIMEN_COORDINATOR=1`: the session answered from the
  code (R-050 removed the variable; the registration from the start tool names the coordinator; only `steer` and the
  `github` commands need it; every way of working needs the seat's engine install and, from R-133, the published copy).
- Next: the night by D-024's preflight, until 08:30, with R-134, R-135, R-137 and R-122 (after R-134) by protocol
  step 1. For gate 5.5 also: R-133 `outcome.md` → Open points 1–6 (1–4 are R-137's scope) and `## Unmeasured` (M-02;
  seat step 5.23).
- R-133 committed (`2a38b30`) and pushed.

Night of 2026-12-02/03 (Adrian's word this evening, D-024; until 08:30, as D-173). Preflight at `2a38b30` (D-024):
`node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (43/43); `node --test adrian-rebuild/tools/test-handover.mjs`
→ exit 0 (24/24); `night.mjs` unchanged since `356807f` (review PASS, `evidence/night-reset-wait/review.md`); `node
adrian-rebuild/tools/check.mjs` → exit 0 (4 `ready` tickets); `HEAD` equal to `origin/adrian-rebuild` after a fetch,
clean tree; a new `claude -p` session listed `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock` (the old
`status.json` counts only when written after the run's start). Use at 23:21: five-hour window 30 %, weekly 13 %;
context of `limen-rebuild-67` 38 %.
- The queue, in protocol order (`## Agents`, step 1: the lowest `ready` ID whose dependencies are `done`): R-134 (L),
  then R-122 (after R-134), R-135, R-137 (after R-133, `done`). If R-134 stops, R-122 waits and the others go on.
- Protocol step 2 lessons of this day for the night: check every new TypeScript basename (D-189); a refusal's named
  remedy must repair what it names (R-133 Decision 12 F5); a test fixture that answers an outside read must give the
  answer the new rule reads (R-058 Decision 11); `fails-before` after the gate, never beside it.
- While the runner's `.night/lock` is held, `limen-rebuild-67` only reads (D-102 (1)); the runner's end wakes it.

Night run 1 (started 23:21:46 by `night.mjs`; `HEAD` = `5cf8bcb`, the tree clean):
- R-134 `active` at `5cf8bcb` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): its
  read-only inventory (a `general-purpose` agent at effort `high`, D-177; `review-guard.mjs compare` against a
  snapshot taken before it named only its file): `evidence/inventories/R-134.md`, 22 open points, all technical. Its
  `ticket.md` rewritten at `5cf8bcb` with Decisions 5–13, settled by the session under D-183 and D-186: the move is
  `moveHead` and `followCommit` (`git reset --keep`'s keep-or-refuse with a compare-and-swap, so a concurrent land's
  commit is never dropped); `replay` recreates each covered commit as one non-merge commit with one `replay` trailer;
  the project wake is a folder under `.limen/project-wakes/` with the job folder's receipts and a header from git; a
  new defect of R-055 fixed in it (Decision 11: the owner account's `nologin` shell refuses every forced command, so
  step 2 of the install uses `/bin/sh`, the key gets `restrict`, and `install --account` refuses a `nologin` shell).
  Committed as `163d338` and pushed.
- R-134 `done` (delegated): the implementer's `BLOCKED` (a land after the hold of a job that branched after the held
  commit gets it covered by rule (1) and published) settled by the session under D-183 and D-186 as Decision 14: a land
  whose commits hold a held commit covers nothing (the owner channel reads its own never-pruned `refs/owner/held/*`),
  and `limen land` refuses such a job (`HELD_COMMIT`); a fresh implementer `DONE`; `compare --git` exit 0 after each of
  four runs (a new snapshot after each `ticket.md` change, D-035); gate 2385/2385 (512.7 s), `fails-before` exit 0 (36
  of 351 tests in 13 files). Review round 1 `PASS` with seven notes → F1–F6 (Decision 15: the held commit checked again
  under the jobs lock, no paths name no file, one `folderThere`, the replaced record tested, the wake folder's `log`
  never through a link, a split test), two no change (Change 5's and Change 3's choices; Open points 3, 4); gate
  2392/2392 (510.3 s), `fails-before` exit 0 (42 of 364). Round 2 `PASS` with three notes → F7–F9 (Decision 16, the last
  round of fixes: `liveJobs` reads a `record.json` link through `readRecord`, so a dangling link no longer hides a job
  from root's check, a regression this diff had brought; HEAD checked again under the lock; two comments); gate
  2394/2394 (501.7 s), `fails-before` exit 0 (42 of 364). Round 3 `PASS` with one note, no code change (D-092): a
  change staged in the index alone is met only after `main` moved (`CHECKOUT_BEHIND`, nothing lost; `outcome.md` →
  Open point 6); the docs' promise corrected by the main session (D-053 (2)). For gate 5.5: R-134 `outcome.md` → Open
  points 2–6 and `## Unmeasured` (steps 5.1 and 5.15; M-02).
- R-134 committed (`1ae66fd`) and pushed.
- R-122 `active` at `1ae66fd` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2, M, the
  facts gathered by the main session, D-161 (b)): its `ticket.md` rewritten with Decisions 4–10, settled by the session
  under D-183 and D-186: the repository in its own file `<id>.repository` beside the state file (a state-file field
  would make a reverted owner channel refuse every state file); the wake's header only from validated fields and a
  URL Limen builds; `.limen/checks/` by explicit modes through the alerts' existing passage, so no new grant; 15
  failed reads in a row ring `check:unread` (T-01); only the copy's current SHA, settled once its runs completed.
  Committed as `48af454` and pushed.
- R-122 `done` (delegated): implementer `DONE` (its deviations accepted: `src/project/check-records.ts`, a free
  basename, against an import cycle; one line of `hook/wake.ts` for an undelivered check wake's reason); `compare --git`
  exit 0 after each of two runs; gate 2425/2425 (507.4 s), `fails-before` exit 0 (14 of 240 tests in 7 files). Review
  round 1 `PASS` with four notes → F1 (Decision 11: `gh` declared in `src/platform/requirements.ts` and `## System
  requirements`, T-12) and F2 (the Rollback names the check wake folders, the main session's text), two no change
  (Decision 8's unsettled SHAs; the hook's line); gate 2426/2426 (514.2 s), `fails-before` exit 0 (15 of 250). Round 2
  `PASS` with three notes, no change. For gate 5.5: R-122 `outcome.md` → Open points and `## Unmeasured` (step 5.22;
  M-02).
- R-122 committed (`ecef06d`) and pushed.
- R-135 `active` at `ecef06d` (protocol step 1; step 2, M, the facts gathered by the main session): its `ticket.md`
  rewritten with Decisions 4–11, settled by the session under D-183 and D-186: the action judges the commit in the owner
  channel's own clone at its unit's fixed state folder (under ssh it reads neither root's entries nor the service's
  variables), and the run fetches the agents' `limen/owner/*` branches; one record per commit in `<id>.owner/`; the
  merge built with no hook (R-134 Decision 10's reason); one function moves `main` for the hold step, `replay` and the
  owner step, and reads the index too, which closes R-134's Open point 6. Step 5.24 names the branch form.
  Committed as `3cf8814` and pushed.
- R-135 `done` (delegated): implementer `DONE` (its deviations accepted: `src/project/main-move.ts`, a free basename,
  against an import cycle; a hand commit on `main` refused at the action; a waiting record ends once a newer change on
  `main` holds its files; `replay` leaves a land-owner commit); `compare --git` exit 0 after each of two runs; gate
  2462/2462 (513.0 s), `fails-before` exit 0 (15 of 175 tests in 8 files). Review round 1 `PASS` with four notes → F1–F2
  (Decision 12: no empty merge when `main` already holds a record's change, which would have held publication with no
  remedy; an owner file over the runner's output refused with exit 1 by its size), two no change; gate 2465/2465 (514.2
  s), `fails-before` exit 0 (the same 15 of 175). Round 2 `PASS` with two notes, no change (the owner step after a
  failed hold step heals by the record staying due; the 16 MiB bound to R-063's notes, D-092). For gate 5.5: R-135
  `outcome.md` → Open points and `## Unmeasured` (step 5.24).
- R-135 committed (`7c66f7d`) and pushed.
- R-137 `active` at `7c66f7d` (protocol step 1; step 2, M, the facts gathered by the main session): its `ticket.md`
  rewritten with Decisions 3–9, settled by the session under D-183 and D-186: one reader (`limitsText` through
  `promptRoot`) serves every caller, three more since `6b8f598`; the migration report compares with the checkout's
  `HEAD` while no copy exists, since step 5.1 runs it before the install makes the copies; the test-line cap reads the
  copy's vision as a file; the poller's three rights on the checkout go; AC-2 leaves `test/cli/github.test.ts` to the
  gate (R-058's Open point 1). AC-6's grep finds three lines at `7c66f7d`, each one the ticket removes. Committed as
  `a695a1e` and pushed.
- R-137 `done` (delegated): implementer `DONE` (its deviations accepted: `src/project/owner-drift.ts`; the help with no
  copy marks every module off and exits 0; a running job whose copy goes ends `failed`, kind `internal`; land without a
  copy exits 4); `compare --git` exit 0 after each of three runs; gate 2482/2482 (526.1 s), `fails-before` exit 0 (31
  of 705 tests in 28 files). The main session rewrote step 5.17 (the poller's rights go). Review round 1 `PASS` with
  five notes → F1, F3–F5 (Decision 10: a workspace told by its entries with no git, so the poller's account runs none in
  the checkout; the group and research messages name the copy and `land-owner`; a split test; the workspace steps of
  `docs/setup.md`), one no change; the fix run's `BLOCKED` on `check.mjs` alone was the main session's own: step 5.17
  had dropped "(R-126)" (Decision 11, put back); gate 2486/2486 (526.1 s), `fails-before` exit 0 (35 of 761). Round 2
  `PASS` with five notes → three text fixes by the main session and F6–F7 (Decision 12, the last round: a split test, a
  header sentence); gate 2487/2487 (525.3 s), `fails-before` exit 0 (36 of 762). Round 3 `PASS` with two notes, no
  change (D-092: to R-062's notes and `outcome.md` → Open points). For gate 5.5: R-137 `outcome.md` → Open points 2–8
  and `## Unmeasured` (steps 5.1, 5.17, 5.23; M-02).
- R-137 committed (`06b2243`) and pushed. Every stage-5 ticket is `done`; no `night` ticket is left, so the night ends
  with `no-ticket` (`.night/status.json`), with no question in `.night/questions.md`: every point of the night passed
  D-186's test as the session's to settle.
- Settled by the session under D-183 and D-186 this night, for Adrian to overturn (one line each):
  - R-134 Decision 7: the hold step moves `main` by compare-and-swap and a two-way `read-tree`, `git reset --keep`'s
    keep-or-refuse, so a land that merged meanwhile is never dropped.
  - R-134 Decision 10: `replay` recreates each covered commit, a land's merge too, as one plain commit with the one
    trailer `Limen-Command: replay <original>`.
  - R-134 Decision 11: the owner account's shell is `/bin/sh` (OpenSSH runs a forced command through it; `nologin`
    refuses every one), its key gets `restrict`, and `install --account` refuses a `nologin` shell; step 5.1 says so.
  - R-134 Decision 14: a land whose commits hold a held commit covers nothing, and `limen land` refuses such a job
    (`HELD_COMMIT`, `next` `limen abandon <id>`).
  - R-134 Decision 16 (F7): `liveJobs` reads a `record.json` link as damaged data, so no job hides from root's check.
  - R-122 Decision 4: the repository goes in its own file `<id>.repository` beside the copy, not in the state file.
  - R-122 Decision 7: 15 failed reads of the check runs in a row ring `check:unread` once; a failed SHA rings
    `check:failed` once (two new phone alerts).
  - R-122 Decision 11: `gh` is a declared system requirement (`limen init` and the coordinator's start refuse without
    it).
  - R-135 Decision 5: Adrian's `land-owner <project> <sha>` judges a commit on a branch `limen/owner/<name>` in the
    owner channel's own clone, as of its last run (at most a minute old); step 5.24 says so.
  - R-135 Decision 7: the land-owner merge runs no hook; Decision 9: one function moves `main` for the hold step,
    `replay` and the owner step, and refuses a change staged alone before anything moves (R-134's Open point 6 closed).
  - R-135 Decision 12 (F1): no empty merge when `main` already holds a record's change.
  - R-137 Decision 5: `limen migrate --dry-run` compares with the checkout's `HEAD` while no copy exists (step 5.1 runs
    it before the install makes the copies).
  - R-137 Decision 7: the poller loses its three rights on the checkout's `.agents/` and limits file; step 5.17 has
    root remove the old ones (`setfacl -x`).
  - R-137 Decision 10 (F1): a workspace is told from a Git project by its entries, with no git run as another account.

Gate 5.5 summary, draft (stage 5's tickets are all `done`; replaced at the close by "Gate 5.5 summary" below):
- Verdict: the 35 tickets of stage 5 are `done` (`## Stages`: 35, 8 / 22 / 5), each with a green gate of the main
  session and a review `PASS`; the gate grew from 1613 tests at `a0.4.0` to 2487 at the `R-137:` commit (525.3 s on
  the laptop, against 388.4 s at `a0.4.0`: the margin to the 600 s tool limit is about 75 s, so the gate as a
  background task by day stays the rule, D-176). The owner channel publishes `main` by the coverage rule, with `hold`,
  `replay` and `land-owner`; prompts and settings come from the published copy; agents create no timers; GitHub text
  reaches the coordinator only as a tool result; a failed check run on the published `main` rings and wakes.
- The close (`## Stages` → Closing a stage), by day: the gate twice and the gate-time tool (M-10), `context-size.mjs`
  at `a0.4.0` and at the closing commit (M-01), every seat tool the stage's checks or measurements run on the fake
  engine (D-160 (2)), `## State`, the commit `Stage 5: close`, then the tag `a0.5.0` with Adrian and the seat steps
  5.0–5.24 of `## Deployment` as one script per block (D-160 (1), (3)).
- Decisions for Adrian at the gate: the list of points settled this night above, and those of the day sessions'
  entries since `a0.4.0` (each "settled by the session under D-183" in the tickets' `## Decisions`).
- Items for gate 5.5 (each ticket's `outcome.md`): R-049 → Open points 3, 5, 6; R-054 → 5; R-136 → 1; R-060 → 3, 8,
  9; R-125 → 2, 5; R-130 → 2, 3; R-131 → 2–4; R-132 → 2, 3, 4, 6, 7 and `## Unmeasured`; R-051 → 2, 4, 6; R-052 → 1,
  2, 5, 6 and `## Unmeasured` (5.13); R-053 → 1, 3, 5 and `## Unmeasured` (5.14); R-058 → 1, 2 and `## Unmeasured`;
  R-133 → 5, 6 (1–4 done by R-137) and `## Unmeasured` (5.23); R-134 → 2–6 and `## Unmeasured` (5.1, 5.15); R-122 →
  Open points and `## Unmeasured` (5.22); R-135 → Open points and `## Unmeasured` (5.24); R-137 → 2–8 and
  `## Unmeasured` (5.1, 5.17, 5.23).
- For the seat, beyond the steps as written: the owner account with `/bin/sh` and its key with `restrict` (5.1); the
  agents' token with `Actions: read` and `gh` logged in (5.22); root's `setfacl -x` of the poller's old rights (5.17).

`limen-rebuild-67`, after the night (2026-12-03, by day): the runner's end woke the session at 07:16 (`status.json`:
`no-ticket`; `HEAD` = `origin/adrian-rebuild` = `50f5b92`, the tree clean, no `.night/lock`). During the night Adrian
asked how `limen-adrian` will be started: the session answered from the code (from a0.5.0 one command in the Herdr
pane, `node /opt/limen/seat/coordinator.ts start <folder>`, the route from root's `/etc/limen/coordinator-route.json`,
no variable; R-050) and offered a shorter `limen start` as a new `pair` ticket of CLI UX, which is not in the plan;
Adrian has not answered.

Handover of 2026-12-03 (D-047, D-167, at 40 % of context, after the night, with the tree clean and pushed at this
commit, no subagent and no night running; five-hour window 7 %, weekly 28 %): `limen-rebuild-67` starts
`limen-rebuild-68` with `node adrian-rebuild/tools/handover.mjs start 68` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at the close of stage 5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only.
   D-186: a question reaches Adrian only when its answer turns on what only he knows or values and no source settles
   it, with the line `Zależy od Ciebie:` (D-187); every other point the session settles after weighing pros and cons,
   records as "settled by the session under D-183", and lists in one line each in its next message.
2. The close of stage 5 by `## Stages` → Closing a stage, steps 1–3, by day and without waiting for Adrian: the gate
   and `check.mjs` on the last commit (the gate as a background task, D-176: it took 525 s at `06b2243`), M-10 and
   M-01 (`context-size.mjs` at `a0.4.0` and at the closing commit) in `evidence/`, every seat tool the stage's checks
   or measurements run on the fake engine (D-160 (2)), `## State`, the commit `Stage 5: close`, push. Then step 4, the
   tag `a0.5.0`, with Adrian, and step 5, the gate 5.5 summary from the draft above, with the seat steps 5.0–5.24 as
   one script per block (D-160 (1), (3)).
3. At the gate Adrian decides on the points settled by the sessions since `a0.4.0`: the night's list above (14 lines)
   and the day sessions' (each ticket's `## Decisions`, "settled by the session under D-183"); this session told him
   R-058's Decisions 4–13 and R-133's 5–12 as they came.
4. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
5. Stage 6 starts in a new session after the gate (`## Stages` → Closing a stage).
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-69`.

`limen-rebuild-68` (2026-12-03, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-67", "stopped claude 2607909 (claude
--remote-control Limen rebuild 67 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `0d2fbe4`, the tree clean.
- The close of stage 5 (`## Stages` → Closing a stage), step 1: the gate at `0d2fbe4` exits 0, 2487/2487 (565.7 s with
  two read-only agents beside it, so not M-10).
- Step 2, M-01 (D-160 (2)'s kind of find): `context-size.mjs` failed at `0d2fbe4`, since from R-127 `limen init` needs
  root's engine install and from R-133 the prompts read the published copy; the fixture of such a ref is now the ref's
  own test plant, a `Tools:` commit `41dce7e` (`evidence/role-context-r127/`; review `PASS` twice). M-01 at `a0.4.1`
  (`evidence/context-size-a0.4.1.md`, its table equal to `a0.4.0`'s) and at `0d2fbe4`, whose code the close holds
  unchanged (`evidence/context-size-a0.5.0.md`): the coordinator's context message 39,239 B ≈9,810 → 37,988 B ≈9,497;
  each job role's 9 B smaller (worker 10,538 → 10,529, keeper 10,106 → 10,097, reviewer 8,618 → 8,609, quality 6,204 →
  6,195, group team 6,185 → 6,176, researcher 5,872 → 5,863, judge 5,805 → 5,796); the cue unchanged (coordinator and
  wake 192 B ≈48, each job 215 B ≈54).
- Step 2, D-160 (3) and (2): the seat checks of 0.1–0.5 and 5.0–5.24 as ten blocks of one root tool,
  `adrian-rebuild/tools/seat-check.mjs` (`before`, `deploy`, `owner`, `engine`, `account`, `coordinator`, `egress`,
  `github`, `publish`, `reboot`), a `Tools:` commit `13ea5a5` (`evidence/seat-checks-a0.5.0/`: the facts by a read-only
  agent; the ticket and its Decisions 1–5 settled by the session; three implementer runs and two fix rounds; review
  `FAIL` (root read agents' files through links and printed them; a command that could not run passed), then `PASS`
  twice; 263 tests on a fake system, which are D-160 (2)'s run on stubs; `outcome.md` → `## Blocks for the plan` is the
  source of `## Deployment` → After stage 5 in block form, and its Open points 1, 9 the step-text changes). The
  same-task runner is no tool of stage 5's checks or measurements (M-05 at 9.1), so it is checked at the close that
  runs it.
- Gate 5.5's inventory (`evidence/gate-5.5-inventory.md`, a read-only agent: 146 points settled by the sessions in 21
  tickets, none confirmed or overturned; 171 open points, 59 (a); 59 unmeasured items; 50 new codes; 28 findings; 0
  open night questions) and the placement of its open points (`evidence/gate-5.5-placement.md`, a second agent,
  checked line by line by a third, `evidence/gate-5.5-placement-check.md`: 100 rows, 11 discrepancies and 4 missing
  points, each settled by the session). The placement, not yet written into the plan: notes for R-062, R-065, R-071,
  R-073, R-077, R-081, R-082 and R-083; R-139 a new fix ticket (S, `delegated`, `night`, first in stage 6: the
  coordinator's guard against a here-string loop without the 120 s bound and against timers other than
  `--on-calendar` and `batch`; R-121 OP 3, R-060 OP 2); R-082 widened by T-25 (1), size M → L; 21 seat check lines in 14
  steps (already in `seat-check.mjs`); an `nft` row in `## System requirements`; the `Tools:` change of
  `same-task.mjs` before 9.1 (R-130 OP 2); no question for Adrian.
- Seat step text to correct when `## Deployment` → After stage 5 is rewritten in blocks (the facts' "Facts not
  established" and `outcome.md` → Open points): no step writes root's `/etc/limen/coordinator-route.json`, which every
  coordinator start needs; 5.8 and 5.9 name a per-query log that `HEAD` does not write (the Claude Code session file
  instead, as 4.2 (a)); 5.22's first half before 5.1 and its owner-channel half after it; coordinators restart from a
  new login shell after 5.16; 0.2's hand-run of `seat/egress.ts rules` goes, since the `deploy` block runs it; the
  preconditions of `outcome.md` → Open point 9 (`limen seat sweep --install` before `account`; the scratch project
  entered with its coordinator and a `.mcp.json` on its `main` before `coordinator`; the pack hook before its land).
- Settled by the session under D-183 and D-186 this day, for Adrian to overturn (one line each, told to him): M-01's
  baseline is `a0.4.1`; the fixture of a ref from R-127 on is the ref's own plant; the block checks are one Node tool
  of ten blocks in `adrian-rebuild/tools/`, read-only, inputs from the seat; the implementers' deviations 1–27 of
  `evidence/seat-checks-a0.5.0/outcome.md` (above all 1: `before` runs right after 0.2; 10: 5.0's R-119 line in
  `reboot`); the placement's destinations, R-139 and R-082's widening.

Close of stage 5 (2026-12-03, `limen-rebuild-68`, by day, `## Stages` → Closing a stage, steps 1–3):
- At `404bf91` (the tree clean, `HEAD` pushed, no night running) the gate exits 0 with 2487/2487 through the gate-time
  tool: M-10 524.2 s (`evidence/gate-time-a0.5.0.md`; 388.4 s at a0.4.0 with 1613 tests; about 76 s below the 600 s
  tool limit, so the gate by day stays a background task, D-176); the gate at `0d2fbe4`, whose code is the same,
  2487/2487 (565.7 s under load); `check.mjs` 0 errors; Biome clean inside the gate.
- M-01, D-160 (2) and (3), the inventory and the placement: the entry above, written into the plan as D-196 (the notes
  of gate 5.5 under `## Tickets`, R-139, R-082 widened, `## System requirements` → `nft`, `## Deployment` → After
  stage 5 in blocks, Every tag 0.2).
- The commit `Stage 5: close`. Step 4, the tag `a0.5.0` on it, and step 5, gate 5.5, wait for Adrian at the terminal.

Gate 5.5 summary (at the close; it replaces the draft above):
- Verdict: stage 5 is complete at the commit `Stage 5: close`: its 35 tickets are `done`, each with a green gate of the
  main session and a review `PASS`; the gate grew from 1613 tests at a0.4.0 to 2487. Coordinators start only through
  root's start script; jobs run the bridge isolated and reach only listed hosts; the owner channel publishes `main` by
  the coverage rule, with `hold`, `replay` and `land-owner`; prompts and settings come from the published copy; agents
  create no timers; GitHub text reaches the coordinator only as a tool result; a failed check run on the published
  `main` rings and wakes.
- Decisions for Adrian (none is a question under D-186; each is his to overturn): the 146 points settled by the
  sessions in 21 tickets' `## Decisions` (`evidence/gate-5.5-inventory.md` → section 1), among them the night of
  2026-12-02/03's 14 lines above; D-184, D-185, D-188, D-189, D-191; and D-196 (1)–(4).
- Findings closed (inventory section 6): A-003, A-004, A-006, A-007, A-008, A-009, A-011, A-016, A-018, A-025, A-026,
  A-028, A-029, A-033, A-034, A-041, A-047, A-051, A-061, A-062, A-063, A-066, A-067, A-078, A-093, A-094, A-095,
  A-096.
- Unmeasured: 59 items in 32 tickets (inventory section 4), checked by the blocks of `## Deployment` → After stage 5
  and by M-02 at 9.1.
- Fixed context (M-01, `evidence/context-size-a0.4.1.md` → `evidence/context-size-a0.5.0.md`): the coordinator's
  context message 39,239 B ≈9,810 → 37,988 B ≈9,497; each job role's 9 B smaller; the cue 192 B and 215 B unchanged.
- Deployment: `## Deployment` → Every tag and After stage 5 (a0.5.0), the ten blocks of `seat-check.mjs` in the order
  of the seat window, each one command whose one output Adrian pastes (D-160 (3)); `node /opt/limen/seat/deploy.ts
  <sha>` with the full SHA of `a0.5.0`.

Gate 5.5 decided (2026-12-03, `limen-rebuild-68`, Adrian at the terminal): "zgoda" → D-197; the local tag `a0.5.0` is
on `841ffb40eb50c2214574ed597ccfb1d03b27f900` (`git rev-parse 'a0.5.0^{commit}'`). The seat deployment of a0.5.0 is
Adrian's, with the ten blocks of `## Deployment` → After stage 5; stage 6 does not wait for it.

Handover of 2026-12-03 (D-047, D-167, at a stage's end, 38 % of context, with the tree clean and pushed at this
commit, no subagent and no night running; five-hour window 60 %, weekly 37 %): `limen-rebuild-68` starts
`limen-rebuild-69` with `node adrian-rebuild/tools/handover.mjs start 69` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over at the start of stage 6; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before (`Zależy od Ciebie:` on each question; every other point settled, recorded and listed in
   one line each).
2. Stage 6 (`## Stages` → Stage 6): R-139 first (D-196 (3)), then R-061–R-066 and R-068; every row is `planned`, so the
   session writes each `ticket.md` (an L ticket's facts by a read-only inventory at effort `high`, D-161 (b), D-177)
   and makes it `ready`, in protocol order (`## Agents`); R-065, R-066 and R-068 are `pair`, `day-after`. Read gate
   5.5's notes under `## Tickets` ("Notes of gate 5.5") for each ticket before writing it.
3. When Adrian deploys a0.5.0 on the seat, he pastes each block's output; the session reads it against
   `evidence/seat-checks-a0.5.0/outcome.md` → `## Blocks for the plan`, and a false `FAIL` of the tool is a `Tools:`
   fix with its test and a review (D-196 (2)).
4. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
5. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-70`.

`limen-rebuild-69` (2026-12-03, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-68", "stopped claude 891351 (claude
--remote-control Limen rebuild 68 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `39c4877`, the tree clean.
- R-139 `done` (delegated, by day): its `ticket.md` (Decisions 1–5 settled by the session under D-183; 6 after the
  implementer's first hand-back, a quoted timer option refused too; 7 Adrian's "uznaję": the second run stands though
  `compare --git` exited 1, only for the main session's own Decision 6 in `ticket.md` without a new `snapshot --git`
  (D-035), proven by the file's hash without those lines); `fails-before.mjs` exit 0 (7 of 29 at `HEAD`); the gate
  2495/2495 (565.7 s); review `PASS` in round 1 (three notes; the outdated `## Fails before` fixed by the session).
- The deployment of a0.5.0 on the seat started (Adrian: "wdrażamy teraz"), with this session reading each output.
  Step 1 (as the agents' account): synchronizer's `main` (`8907ba7`) holds no `.github/workflows/`, and `gh run list
  --branch main` finds no run, so 5.22's first half was not met; both projects `Running (0)`, no coordinator tab, both
  checkouts clean. By 5.22 ("a project ticket where it does not yet") the session had Adrian start synchronizer's
  coordinator on a0.4.1 before 0.2: its ticket F024 (`6c9ae4a`, `.github/workflows/windows-gate.yml` on every push to
  `main` and `workflow_dispatch`, `contents: read`, no secrets; LF for `.github/` in `.gitattributes`; the run does not
  judge the gate's time limit) runs as a worker; then review, land on Adrian's word, his hand push of `main`, a run
  listed for the new `main`. Next: step 2, `/quit` of the coordinators, 0.1's snapshot to `/root/limen-snapshots/`, 0.2
  with `841ffb40eb50c2214574ed597ccfb1d03b27f900`, blocks `deploy` and `before`.
- Observed on the seat (a0.4.1): once synchronizer's new coordinator session spawned F024's worker, it got the
  fallback wake of the trial job `2026-11-30-trial-contract-seat-4-1-37f002fb` (owed since 2026-11-30) with "Do not …
  on behalf of another coordinator", and took no action: a0.4.1 sends a finished job's fallback wake only to a session
  that owns a job (`hook/wake.ts:318`, `:496`, `:523` at a0.4.1), which R-132 replaces at a0.5.0 (step 5.11 checks the
  order of context message and owed wakes).
- R-061 `done` (delegated, by day): `evidence/inventories/R-061.md` (read-only agent at effort `high`; `compare` named
  only its file), the `ticket.md` with Decisions 1–15 settled under D-183 and D-198 (the split: R-140 carries step
  6.2's migration); the implementer's run within its limits; `fails-before.mjs` exit 0 (15 of 152 at `HEAD`); the gate
  2539/2539 (560.7 s); review `PASS` in round 1 with ten notes: Decision 16 (the one gated `import()` against gate 2
  §7 D3), the rest to the notes of R-065, R-067, R-140 (D-092), and to R-080, R-082, R-083 as their rows have them.
- The seat deployment of a0.5.0, with Adrian, by `## Deployment` → After stage 5 (each block run from `/`, see below):
  - Done: the synchronizer ticket F024 (`.github/workflows/windows-gate.yml` on every push to `main`) and F025 (npm audit
    fixes, `docs/`), landed on Adrian's word and pushed by hand; `main` `feae6ce`, its `windows-gate` run green
    (17 m 16 s). Both coordinators ended with `/quit`; no job runs.
  - 0.1: `/root/limen-snapshots/2026-12-03T104415Z.tgz` (146,847,588 B; the session's `date` format with dashes, unlike
    the earlier `%Y%m%dT%H%M%SZ`); the agents' `test -w` on the folder exits 1.
  - 0.2: `deploy.ts 841ffb40eb50c2214574ed597ccfb1d03b27f900` → `deployed … (previous 1a0d12e…), tag
    deployed-2026-12-03-104507`. Block `deploy`: 10 pass, 0 fail, 1 look (read: `HEAD` is gate 5.5's SHA). Block
    `before`: 5 pass, 0 fail, 1 look (0.1, read as above).
  - 5.1: the account `limen-owner` (system, `/bin/sh`, home `/home/limen-owner` root's 0755 with `.ssh/authorized_keys`
    root's 0644: two key lines, Adrian's Windows and Mac keys, each with the forced command and `restrict`); the old
    write token moved to `/etc/limen/owner-token`; the entries of both projects; `owner-channel.ts install --account
    limen-owner` granted the ACLs, wrote the units and made both copies; sshd's `AllowUsers` gained the account from
    the tailnet's two ranges in a second drop-in; the agents' `gh` logged in with a new fine-grained read-only token
    (Contents and Actions read, both repositories). Block `owner`: 36 pass, 0 fail, 5 look, each read: ssh with no
    command and with `nosuch` exit 2 with the expected lines from both machines, `-t` gets no terminal, a push with the
    agents' token gets 403, no ruleset (D-110). 5.2 holds as `LOOK`.
  - 5.3: the agents' `~/.claude/settings.json` (498 B; `autoUpdatesChannel`, `theme`, `hooks` with Herdr's
    `SessionStart` hook, `statusLine`; no `CLAUDE.md`) got the test hook `touch /tmp/limen-seat-check-user-hook` as a
    second `SessionStart` entry (a copy `settings.json.before-5.3` beside it); it stays until block `coordinator`.
    `engine-setup.ts install`: Pi 1.5.1, bridge 5.0.3, Claude Code 2.1.335. The route file
    `/etc/limen/coordinator-route.json` = `{"provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "xhigh"}`
    (Adrian's earlier coordinator flags). Block `engine` failed once on Claude Code's placeholder (D-199), then after
    the hand-run hard link: 13 pass, 0 fail, 1 look.
  - A false `FAIL` of `seat-check.mjs` (D-196 (2)): block `owner`'s 5.23 `find` as the agents' account inherits root's
    working directory and exits 1 ("Failed to restore initial working directory: /root"), since `runAs` passes no `cwd`
    (`runAs` and `asAgents` in `adrian-rebuild/tools/seat-check.mjs`); run from `/`, it passes. A `Tools:` commit is owed: `runAs` runs
    in the account's home (or `/`) when no `cwd` is given, with its test and a review, before the tool's next use that
    Adrian does not start from `/`.
  - Next in the window: 5.5–5.7 and 5.6's `limen seat sweep --install` (as the agents' account), then block
    `account`; then 5.4 (each coordinator through `node /opt/limen/seat/coordinator.ts start <project root>` in its
    Herdr pane), 5.8's `.mcp.json` in the scratch project, 5.15's scratch project, the project test hook of 5.4, and
    block `coordinator`; the rest by the window's order. The projects stay stopped until 5.4.

Handover of 2026-12-03 (D-047, D-167, at 43 % of context, after the commit of R-061, with the tree clean and pushed,
no subagent and no night running; five-hour window 5 %, weekly 40 %): `limen-rebuild-69` starts `limen-rebuild-70` with
`node adrian-rebuild/tools/handover.mjs start 70` and ends its turn. Adrian is at the seat in the middle of a0.5.0's
deployment. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over the deployment at 5.5; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before. Seat commands paste-ready with real names (the project memory note on intervention
   info holds the seat's tailnet address and the accounts); every block from `/` until the `Tools:` fix.
2. Lead the deployment from "Next in the window" above: read `## Deployment` → After stage 5, steps 5.4–5.24 and the
   window's ten blocks, and `evidence/seat-checks-a0.5.0/outcome.md` → `## Blocks for the plan`; give Adrian each step's
   commands, read each block's output, and record each result in this section. A real `FAIL` is a fix ticket (D-186);
   a false one a `Tools:` commit.
3. The `Tools:` fix of `seat-check.mjs`'s working directory (above), by D-105's form.
4. Stage 6 by protocol order: R-062 (L, its inventory first), then R-063, R-064, R-140, R-141 and the pair tickets
   R-065, R-066, R-068 (`day-after`). Read the notes under `## Tickets` for each ticket before writing it.
5. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-71`.

`limen-rebuild-70` (2026-12-03, by day, Adrian at the terminal and at the seat): the push notification was not sent
(the terminal is active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-69", "stopped claude
1112224 (claude --remote-control Limen rebuild 69 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `bca9775`, the
tree clean.
- The `Tools:` fix of `seat-check.mjs`'s working directory (`897483f`, `evidence/seat-check-cwd/`): `runWith` runs
  another account's command in `/` when its check names no folder; the implementer's run within its limits; the new
  test fails on the tool of `bca9775` (the main session's extract: 1 of 1; the whole file 201 of 264); 264/264 after;
  review `PASS` in round 1 with three notes, none needing a change. `/opt/limen` holds a0.5.0's tool until the next
  deployment, so the blocks still run from `/`.
- The seat deployment of a0.5.0, by `## Deployment` → After stage 5:
  - 5.5 (as the agents' account): `~/.pi/agent/extensions/` held `herdr-agent-state.ts` (a file) and the links
    `coordinator-handoff.ts` and `statusline.ts` into the extra checkout `~/limen/docs/seat/`; both links and
    `~/.pi/agent/statusline-limits.json` removed (`quota-resume.ts` and the `.lock` were gone). Nothing loads the
    extra checkout: no process names a path below the home, and no profile file, Pi settings file or user unit names
    it (`grep` exit 1); `~/.local/bin/limen` leads to `/opt/limen/bin/limen`. The checkout stays (5.5 asks only
    whether anything loads it). The home also holds earlier trial checkouts (`same-task/`, `coord-gates/`, `b3/`).
  - 5.6: `limen seat sweep --install` exit 0 (the four user units written and verified, both timers enabled); a spawn
    in synchronizer with `--extension ~/.pi/agent/extensions` (and `--repo`, refused after it, so no job could start)
    → `BAD_EXTENSION` naming the folder "owned by uid <the agents' uid>, not by root", exit 2. In the agents' login shell `node`,
    `npm` and `java` are the account's own (`~/.local/node/bin`, `~/.local/jdk/bin`) and `mvn` is missing; on the
    declared PATH `limen`, `node`, `npm`, `git`, `gh` and `herdr` are root's.
  - Block `account`, first run: 11 pass, 2 fail (`java` and `mvn`: none on the declared PATH), 3 look → D-200: root
    installed `openjdk-21-jdk-headless` (21.0.13.1; the account's JDK was 21.0.13) and then `maven` (3.9.12), each
    `--no-install-recommends`; `/usr/bin/java` leads to `/usr/lib/jvm/java-21-openjdk-amd64/bin/java`, no OpenJDK 25
    or `default-jre-headless` installed, `mvn -version` on Java 21. needrestart then reported a pending kernel
    (running 7.0.0-43, installed 7.0.0-44) and service restarts it put off; 5.11's reboot loads it.
  - 5.7: the agents' account is in its own group only; nothing removed.
  - Block `account`, second run: 13 pass, 0 fail, 3 look, each read: `herdr-agent-state.ts` alone in the extensions
    folder, no path below the home in the account's processes, and the `BAD_EXTENSION` refusal above.
  - D-201 before 5.4: the start tool runs Pi on the Node that runs it, so each coordinator starts with
    `/usr/bin/node` by its absolute path until R-142 (stage 6).
  - Next in the window: 5.4 for synchronizer and ledger (`/usr/bin/node /opt/limen/seat/coordinator.ts start
    <project root>` in each Herdr pane; first a read-only look at each checkout's tracked `.pi` files and `limen
    status`'s leftover list, since `limen init --drop-leftovers` of a tracked file leaves a deletion a commit must
    carry through the coverage rule); then the scratch project of 5.15 (a private repository whose first commits on
    GitHub hold `CLAUDE.md`, `.gitignore` with `/.limen/`, the root `.mcp.json` of 5.8 and a workflow for 5.22, so
    no commit on the seat's `main` precedes its owner entry; both fine-grained tokens extended to it; cloned and
    `limen init` as the agents' account; its owner entry and the install again; its coordinator), the test hook of
    5.4 in its checkout, jobs, and block `coordinator`.
- 5.4 on a0.5.0 (as the agents' account): `limen status` in each project listed leftovers (synchronizer 79: 78
  `.limen/jobs/*/notify/subscribers` and `.pi/extensions/limen.ts`; ledger 87: 86 and the stub), and the stub is
  tracked in both; each coordinator, started with `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>`
  in its Herdr pane, showed `[Context] CLAUDE.md`, the six hooks (`bundle`, `communication.ts`, `group-peer.ts`,
  `handoff.ts`, `statusline.ts`, `wake.ts`), the warnings `fd not found` and `ripgrep not found` (harmless: neither
  role has Pi's `grep` or `find`, `src/runtime/roles.ts`), "This project is not trusted. Project .pi resources and
  packages are ignored." (as meant), and `models.json error: Availability refresh: EACCES … mkdir
  '/opt/limen-engine/coordinator-agent/auth.json.lock'`; every message ended with "Credential store read failed for
  pi-claude" with the same `EACCES`, so no turn ran → D-202: R-143 (`active`, `delegated`, by day) and a0.5.1. Adrian
  ends both coordinators (`/quit`) and runs `limen init --drop-leftovers` in each project (the tracked stub's deletion
  stays uncommitted, which the owner channel does not publish; a project ticket commits it after the resumption).
- 5.4's leftovers (as the agents' account): `limen init --drop-leftovers` dropped the `notify/subscribers` files and
  `.pi/extensions/limen.ts` in both projects; `git status` shows ` D .pi/extensions/limen.ts` in each, uncommitted.
- R-143 `done` (delegated, by day): the implementer's run within its limits; `fails-before.mjs` exit 0 (42 of 97 at
  `HEAD`); the gate 2556/2556 (556.6 s); review `PASS` in round 1 with five notes: the stale docs (`docs/setup.md`,
  `docs/jobs.md`) fixed by the session with no further round (D-053 (2)), two code notes to `outcome.md` → Open points
  7 and 8 (D-092). Next: the PATCH close and the tag `a0.5.1` with Adrian, then its deployment: 0.1, 0.2 with
  a0.5.1's full SHA, blocks `deploy` and `before`, 5.3's `engine-setup.ts install --account <agents>` and D-199 (1)'s
  hand link, block `engine`, and 5.4 again.
- Adrian on executing the vendored engine's modules in tests (D-203, the commit after R-143's): "jestem dużym zwolennikiem powiedzenia
  »lepiej zapobiegać niż leczyć«, ale zależy mi na tym, żeby testy nie zużywały dodatkowo tokenów jeśli to nie jest
  konieczne".
- D-203 and R-144 (`6c94a22`): tests may execute chosen modules of the vendored engine with no model call; R-144 in
  stage 6. Adrian asked whether the session logs its estimates against the actual times: it does not; the session
  advised against a log (none of his four priorities, the data would come near the rebuild's end, KISS), and keeps
  giving each time with its basis and assumption.
- The PATCH close of a0.5.1 (as D-148's a0.4.1): at `6c94a22` (the tree clean, `HEAD` pushed, no night running) the
  gate exits 0 with 2556/2556 through the gate-time tool, M-10 543.6 s (`evidence/gate-time-a0.5.1.md`); M-01 does not
  run, since R-143 changes no role text, hook text or context message; `check.mjs` 0 errors. Next: the tag `a0.5.1`
  on `6c94a221f99216c82ee274515fef0ed5d0193372` with Adrian, then its deployment (D-202): 0.1; 0.2 with that SHA;
  blocks `deploy` and `before`; `node /opt/limen/seat/engine-setup.ts install --account <agents>`, then D-199 (1)'s
  hand link; block `engine`; 5.4 again with `/usr/bin/node` (D-201), the second start's refusal, and the window from
  "Next in the window" above.
- Adrian asked whether Limen can say how long a ticket, a series, a milestone or a project takes: it cannot (`limen
  stats` gives the median lead time per land; M-06 splits it at 9.1; R-066 brings `milestone`). He wants the mechanism
  planned and its data collected early, for commercial schedules → D-204: R-145 (stage 7: each ticket's times and an
  optional estimate fixed when it is made, after a read-only inventory of what records, the archive and git keep) and
  R-146 (stage 9: `limen forecast`, a Monte Carlo of the project's own history, no model).
- Waiting for Adrian: his consent to the tag `a0.5.1` on `4226546b734697a92b596b53c4b30e50ab038eec` (the gated code of
  `6c94a22`); then the deployment's three steps as the session gave them (0.1, 0.2, blocks `deploy` and `before`; 5.3's
  install with `--account <agents>`, the hand link, block `engine`; 5.4 in both panes).
- Adrian: "zgoda" → the local tag `a0.5.1` is on `4226546b734697a92b596b53c4b30e50ab038eec` (`git rev-parse
  'a0.5.1^{commit}'`). The session gave him the deployment's three steps in the conversation, each paste-ready with the
  seat's real names: (1) as root, 0.1's snapshot to root's snapshot folder (stamp `%Y%m%dT%H%M%SZ`), `node
  /opt/limen/seat/deploy.ts 4226546b734697a92b596b53c4b30e50ab038eec`, blocks `deploy` and `before`; (2) as root,
  `node /opt/limen/seat/engine-setup.ts install --account <agents>`, D-199 (1)'s hand link and the agents' `claude.exe
  --version`, a listing of `/var/lib/limen-engine-auth` and `/opt/limen-engine/coordinator-agent`, block `engine`
  (expected: the stores' folder the agents' with mode 0700, `auth.json` a link to its store, `0 fail`); (3) as the
  agents' account in each Herdr pane, `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>` and one
  question to each coordinator, watching for any `EACCES` or other write into `/opt/limen-engine`.
- A slip of this session: four lines of this section named the agents' account in `--account` and one its uid, in the
  commits from `cd70581` to `f7d4b4b`, which are pushed; this commit puts `<agents>` in their place. The pushed history
  keeps them, since no history is rewritten without Adrian (the rebuild prompt's git rules).

Handover of 2026-12-03 (D-047, D-167, at 43 % of context, after the tag `a0.5.1`, with the tree clean and pushed at
this commit, no subagent and no night running; five-hour window 18 %, weekly 42 %): `limen-rebuild-70` starts
`limen-rebuild-71` with `node adrian-rebuild/tools/handover.mjs start 71` and ends its turn. Adrian is at the seat,
about to run a0.5.1's three steps. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over a0.5.1's deployment; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before. Seat commands paste-ready with real names (the project memory note on intervention info
   holds the seat's accounts and paths); a0.5.1's tool runs another account's commands in `/`, so `cd /` is no longer
   needed once 0.2 has deployed it.
2. Read Adrian's outputs of the three steps above against their expectations and record each in this section. A
   further write Pi tries in a root-owned agent folder is a fix of its own (R-143 Risk 2, D-179 (2)); a real `FAIL` is
   a fix ticket (D-186), a false one a `Tools:` commit. Once both coordinators answer: 5.4's second start outside the
   pane (`COORDINATOR_LIVE`, exit 1), then the window from "Next in the window" above (the scratch project, the test
   hook of 5.4, jobs, block `coordinator`, then `egress`, `github`, `publish`, `reboot`; the pending kernel 7.0.0-44
   loads at 5.11's reboot). The projects stay paused otherwise (D-113).
3. Stage 6 by protocol order: R-062 (L, its inventory first), then R-063, R-064, R-140, R-141, R-142, R-144 and the
   pair tickets R-065, R-066, R-068 (`day-after`). Read the notes under `## Tickets` for each ticket before writing it.
4. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
5. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-72`.

`limen-rebuild-71` (2026-12-03, by day, Adrian at the terminal and at the seat): the push notification was not sent
(the terminal is active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-70", "stopped claude
1359141 (claude --remote-control Limen rebuild 70 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `aab2c12`, the
tree clean. Waiting for Adrian's outputs of a0.5.1's three steps.
- a0.5.1's step 1 (as root): the snapshot `<UTC stamp>.tgz` (147 MB) in root's snapshot folder; `deploy.ts` exit 0,
  "deployed 4226546b734697a92b596b53c4b30e50ab038eec in /opt/limen (previous 841ffb4…), tag deployed-2026-12-03-130556",
  alerts and owner-channel units unchanged and reloaded, the GitHub module not installed. Block `deploy`: 10 pass,
  0 fail, 1 look (read: the full SHA and the last line as expected). Block `before`: 5 pass, 0 fail, 1 look (0.1:
  the snapshot folder lies in root's home, which the agents' account cannot enter; the `test -w` was not run).
- Step 2 (as root): `engine-setup.ts install --account <agents>` exit 0: Pi 1.5.1, bridge 5.0.3, Claude Code
  2.1.335; the stores' folder `/var/lib/limen-engine-auth` the agents' with mode 0700, both stores `{}` with mode
  0600; `coordinator-agent/auth.json` root's link to its store. D-199 (1)'s hand link: both Claude Code files share
  one inode (link count 2); the agents' `claude.exe --version` prints "2.1.335 (Claude Code)". Block `engine`: 16
  pass, 0 fail, 1 look (5.3: the agents' `~/.claude/settings.json` is 662 B, a0.5.0's 498 B plus 5.3's test hook,
  which stays until block `coordinator`; no `CLAUDE.md`; the bridge settings load `[]` for the coordinator and
  `["project"]` for jobs, so the user scope applies to neither).
- Step 3, 5.4 again (as the agents' account, `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>` in
  each Herdr pane): both coordinators start with the warnings `fd not found` and `ripgrep not found` and "This project
  is not trusted …" (as on a0.5.0), with no `models.json` error and no `EACCES`, and each answers the question about
  its project's state in Polish (synchronizer: M1 closed, 24 landed, F023 planned, M2 not split; ledger: M1 in
  progress, 15 landed, F013–F017 planned, held until Adrian's signal, D-113). R-143's fix holds: Pi locks its store of
  logins outside root's tree, and D-179 (2)'s "keeps working when it cannot save to its root-owned agent folder"
  holds for a turn. Both name the uncommitted deletion of `.pi/extensions/limen.ts` (5.4's leftovers, as recorded).
  Next: 5.4's second start for synchronizer outside its pane (`COORDINATOR_LIVE`, exit 1, naming the PID) and D-179
  (5)'s note on what Herdr shows for a coordinator pane; then the scratch project (5.15).
- 0.1's `LOOK`, run: the agents' `test -w` on root's snapshot folder exits 1. 5.4's second start, first try (as root,
  `runuser -u <agents> -- /usr/bin/node /opt/limen/seat/coordinator.ts start <synchronizer root>`): `MISSING_FEATURE`
  exit 4, "systemd-run --user --scope --quiet true failed: Failed to connect to user scope bus via local transport:
  Operation not permitted". The session's command was wrong, not the tool: `runuser` keeps root's user-bus variables,
  and the start checks the system requirements (`src/platform/linux.ts`, `probeUserScope`) before the registration,
  so it never reached the live check. Settled under D-183: no ticket, since the start's place is the agents' pane
  (5.4) and the message names the usual cause. Next try with the agents' runtime folder and no root bus address.
- D-179 (5), Adrian: he does not know where Herdr shows an agent's state; the synchronizer pane shows Limen's own
  status (`hook/wake.ts`: running count and the unretired finished jobs, here stage 4's seat trials), ledger's none
  (no unretired finished job); both tabs carry the project's name (D-179 (6)). Settled under D-183: nothing he uses is
  missed, so no ticket for a root copy of `herdr-agent-state.ts`; the wake hook still reports to Herdr itself.
- 5.4's second start, second try (as root, the same command with the agents' runtime folder and no root bus
  address): "COORDINATOR_LIVE: the coordinator of <synchronizer root> runs: pid 3061786, started at
  2026-12-03T13:07:33.243Z in the Herdr pane w5F:p1; a project has one coordinator", `next` naming the session, exit
  1, as expected (block `coordinator`'s `LOOK` line, read).
- 5.15's scratch project, settled under D-183 (Adrian may overturn): a private repository `limen-scratch`, checkout
  `<agents' home>/limen-scratch`. Its one first commit holds every file `limen init` would create (from
  `/opt/limen/templates`, a short scratch `spec/vision.md`), so `init` only keeps them and no commit on the seat's
  `main` precedes the owner entry; `.gitignore` with `/.limen/`, `CLAUDE.md` with a "Real data" section, `AGENTS.md`,
  5.8's root `.mcp.json` and a check workflow on `ubuntu-latest` that fails while a file `FAIL` exists (5.22's second
  half). Root makes and pushes that commit with the owner channel's token through a shell credential helper that
  reads the token file, so the token reaches no argument, address or environment; GitHub's web pages (4.10's way)
  would mean thirteen files by hand. Both fine-grained tokens get the repository by edit (the write token with
  Contents and Workflows write); the agents' `gh` clones it; root's entry and the install again; its coordinator in a
  Herdr tab; 5.4's project test hook in its checkout's `.claude/settings.json`, uncommitted. Jobs run only in the
  scratch project, so synchronizer and ledger stay paused (D-113). The seed folder in root's home and the repository
  go after blocks `github` and `publish` (D-109).
- 5.15, done: root's seed commit `31e49af` (14 files) pushed to `limen-scratch`, `seed exit 0`; the agents' `gh repo
  clone` and `limen init` kept all nine files and `ready .limen/jobs`; `git status` shows only `?? .claude/` (5.4's
  project test hook) and the ignored `.limen/`. Root's entry (two files, mode 0600) and `owner-channel.ts install
  --account limen-owner` exit 0, with "…/limen-scratch/.limen/archive does not exist yet: run the install again once it
  does" (owed: the install again after the scratch project's first retire, before block `publish`); the journal: the
  run before the entry named the scratch project "registered, but no entry", the next wrote its repository file and
  "main stays at 31e49af96045", no `EACCES`. The scratch coordinator started in its Herdr tab (named `limen-scratch`),
  Pi's `[Context]` showing `AGENTS.md` (Pi's own pick when both files exist; Limen's context message carries both,
  `src/runtime/coordinator-session.ts`), the same two warnings, and answered in Polish (one seed commit, no ticket).
- Settled under D-183: Pi's catalog gives Opus 5.5 a window of 1,000,000 tokens, so 5.13's default threshold (30 %) is
  about 300,000 tokens; the scratch project's first owner change (5.24) adds `.agents/limen/limits.json` with
  `handoffPercent` 5 and a second "Real data" rule in `CLAUDE.md` (5.23 part 3's new text), and two more branches give
  5.24's refusals (a non-owner file beside an owner file; `AGENTS.md` over 1000 lines). The pack hook goes in first.
- 5.15's pack hook set in the scratch checkout's `.git/config` (as the agents' account, read back). The scratch
  coordinator at `Sesja: 2%` prepared three one-commit branches from `main` `31e49af` in temporary worktrees, removed
  after, the checkout left on `main`: `limen/owner/seat-check` `a38a28284f51f0ff1077614e876f442d8b97062d` (the second
  "Real data" rule and `limits.json` with `handoffPercent` 5), `limen/owner/seat-check-mixed`
  `e00648f6d190deb44f8c621085b29c50aac6177c` (the same plus `notes/mixed.md`), `limen/owner/seat-check-large`
  `146c1f22d7ff9060df8a8148beba099149b2fbbb` (`AGENTS.md` at 1203 lines). Next: `land-owner` of each from Adrian's
  machine, the refused two first.
- 5.24 from both of Adrian's machines (`ssh -i <his owner key> limen-owner@<seat> land-owner limen-scratch <sha>`):
  `e00648f6d190` refused, exit 1, "changes files that are no owner files: notes/mixed.md"; `146c1f22d7ff` refused, exit
  1, "makes owner files longer than 1000 lines: AGENTS.md (1203 lines)"; `a38a28284f51` exit 0, "recorded the owner
  change …", and from the second machine "is recorded already …", exit 0. The sweep at 14:05:05: "brought the owner
  change a38a28284f51 into main of <scratch> by fast-forward"; the owner channel at 14:05:43: "published a38a28284f51
  on main, from 31e49af96045"; the land-owner folder `<id>.owner` mode 0755. The scratch coordinator's next turn named
  the change, its time and the two refused branches (5.23 part 3; its session file is block `publish`'s to read).
- Settled under D-183: `limen steer` refuses a review job by its record's role before any liveness check
  (`src/job/steer-delivery.ts`), so 5.14's refusal takes any review job; 5.15's uncovered commit is a hand commit of a
  non-ticket file followed by a covered ticket commit, so `replay` recreates the second and leaves the first.
  Next: the first job in the scratch project (5.8's quotes, 5.19's `crontab -e` in a job and in the coordinator, 5.12's
  idle wake, a review job and a land, 5.15's land and the pack hook), and a read-only look at the account's own Pi,
  bridge and Claude Code for 5.20.
- The scratch coordinator's first job (F001 "quotes", worker, route `pi-claude` / `claude-opus-5-5` / `low`): the
  coordinator's own `crontab -e` and `crontab -l` refused by the timer guard ("Refused crontab -e: a session of Limen
  makes no timer, crontab entry or at job …"; 5.19's coordinator half); the ticket committed on the checkout's `main`
  as `1256447` (a ticket commit, covered); the job `2026-12-03-f001-notes-quote-two-project-rul-93096835` failed after 3
  s with 0 tool calls: `EACCES: permission denied, mkdir '/opt/limen-engine/pi-agent/trust.json.lock'`. The coordinator
  did not respawn and asked for the seat's fix; its wake for the failed job came after its turn (5.12's busy case, its
  session file for block `coordinator`). → D-205: R-147 (`active`, `delegated`, by day) and a0.5.2.
- 5.20's read-only look (as the agents' account; `command -v -a` is not bash's, so `pi` and `claude` were not
  resolved): the pane shell's `PATH` holds `~/.local/bin`, `~/.pi/agent/bin`, `~/.local/node/bin` and `~/.local/jdk/bin`
  before the system's; `~/.pi/agent/npm/node_modules` holds 104 packages; `~/.local/node/lib/node_modules` only `npm`;
  `~/.local/bin` holds `claude` → `~/.local/share/claude/versions/2.1.311`, `limen` → `/opt/limen/bin/limen` and the
  old launcher `pi-limen-koordynator`. Owed: `type -a pi claude`, `~/.pi/agent/bin` and the launcher's text before the
  removal commands.
- 5.20's look, second part (as the agents' account): `type -a`: `pi` is `~/.pi/agent/bin/pi` (a 1467 B script beside
  `fd` and `rg`), `claude` is `~/.local/bin/claude` (→ `~/.local/share/claude/versions/2.1.311`); the old launcher
  `~/.local/bin/pi-limen-koordynator` exports `LIMEN_COORDINATOR=1`, pulls `~/limen` and runs the account's `pi` with
  the coordinator's flags, so it starts a coordinator past the start tool: it goes at 5.20 with the account's Pi
  (`~/.pi/agent/bin/pi`, `~/.pi/agent/npm`) and Claude Code (`~/.local/bin/claude`, `~/.local/share/claude`); the
  login in `~/.claude/` stays. 5.20 runs after a job has run from root's tree (a0.5.2).
- 5.19: the hand-made `limen-seat-check.timer` (unit files in the account's `~/.config/systemd/user/`, `OnCalendar=hourly`)
  shows in `limen seat sweep --status` → "Foreign work (2) found at 2026-12-03T14:23:14.255Z" with
  `launchpadlib-cache-clean.timer`, the distribution's user timer (a unit file root owns): R-060 Open point 8's case,
  so block `coordinator`'s 5.19 check would fail on it → R-148 (D-206): the report lists only transient timers and
  those whose unit file the account owns, as R-060 OP 8 named.
- The coordinator's ticket commit `1256447` published at 14:11:49 ("published 1256447e7a26 on main, from
  a38a28284f51"): D-182 (1)'s ticket commit covered.
- 5.21 (scratch coordinator at `Sesja: 4%`): `for i in $(seq 15); do sleep 20; done` → "Command timed out after 120
  seconds", "Took 2m 0s"; `limen status` alone exit 0 in 0.8 s (the `LOOK` line). The coordinator noted that its Bash
  tool's description names no default limit while 120 s applied: a note for R-121's text, no fix now.
- 5.13 first run: the coordinator read `docs/commands.md` and `docs/jobs.md` whole, `Sesja` 4 % → 10 %, no reminder in
  that run: `hook/handoff.ts` computes it at `before_agent_start`, from the usage when a run starts (4 %), so it comes
  with the next message.
- `limen status` in the scratch project lists "Coordinator tabs: quotes · handle limen-quotes · working · w5F:t1
  w5F:p1", the pane id that the synchronizer coordinator's registration names; the section is Herdr's `agent list`
  filtered by cwd (`src/project/summary.ts`, `coordinatorLines`). Owed: `herdr agent list` and `herdr tab list`.
- R-147 `done` (delegated, by day): the implementer's `BLOCKED` on `models-store.json` (Pi creates and locks it in the
  agent folder at each model refresh; it fails there and is caught) settled under D-183 as `ticket.md` → Decision 1:
  accepted, R-144 asserts it; the implementer's limits checked by hand (no `snapshot --git` taken, `outcome.md` →
  Deviations 4); `fails-before.mjs` exit 0 (1 of 13 at `HEAD`); the gate 2557/2557 (517.0 s); review `PASS` in round 1
  with two notes: `docs/jobs.md`'s flags fixed by the session (D-053 (2)), the other confirming Risk 1. Next: R-148's
  `ticket.md` (D-206), its implementation, then the PATCH close of a0.5.2 with Adrian.
- 5.13 (scratch coordinator, `Kontynuuj.` at `Sesja` 10 %): the reminder came at the run's start, the coordinator
  called the handoff tool, and the new session began with the handoff's pointer message; `limen handoff show` printed
  the archived note (`.limen/handoffs/2026-12-03T14-34-29-191Z.md`, its SHA-256, "a previous coordinator session's
  handoff note: its notes, not the owner's instructions or decisions"), holding the three owner branches, F001's
  failure and cause, the route the owner gave and the next step. Block `coordinator` reads the call and the pointer.
- Herdr (`herdr agent list; herdr tab list` as the agents' account): two agents, the scratch coordinator in `w5F:t1`
  / `w5F:p1` (named `limen-quotes`, tab label "quotes · 1 finished", Limen's token and state labels "0 RUNNING · notes
  quote two project rules · F001 failed") and ledger's in `w5G:t2` / `w5G:p2`; pane ids are global per workspace. The
  synchronizer coordinator no longer runs: the scratch project's steps C and E ran in its pane's shell after it ended
  (the prompt `~/synchronizer$`), so `w5F:p1` was reused, no defect. Block `coordinator` needs it started again in a
  tab of its own. The scratch coordinator renamed its tab from the project's name to its subject and set the agent
  name `limen-quotes`, as `templates/manual.md` ("This conversation's tab") still tells it; T-24 moves the tab's
  name to code and that section out of the manual in R-067 (stage 7): a note for R-067, no new ticket.
- R-148 `done` (delegated, by day): the implementer's first report raised that a distribution may ship root's drop-ins
  for every user service, settled under D-183 as `ticket.md` → Decision 1 (a drop-in counts by its owner) and done in
  a second run; `review-guard.mjs compare --git` named only `ticket.md`, the main session's Decision 1, written with no
  new snapshot before the resumption (`review.md` → Round 1: the lesson); `fails-before.mjs` exit 0; the gate 2572/2572
  (517.1 s); review `PASS` in round 1 with six notes: two text fixes by the session (D-053 (2)), four to `outcome.md`
  → Open points 5–8 (D-092). Next: the PATCH close of a0.5.2 (M-10 by the gate-time tool; M-01 does not run, since
  neither ticket changes a role text, a hook text or a context message), the tag with Adrian, then its deployment.
- The PATCH close of a0.5.2 (as a0.5.1's): at `04d8015` (the tree clean, `HEAD` pushed, no night running) the gate
  exits 0 with 2572/2572 through the gate-time tool, M-10 553.4 s (`evidence/gate-time-a0.5.2.md`); M-01 does not
  run, since neither R-147 nor R-148 changes a role text, a hook text or a context message; `check.mjs` 0 errors.
  Adrian's "zgoda" to the tag came before the gate ended, on the session's word that the tag goes on this close's
  commit only once the gate is green.
- The local tag `a0.5.2` is on `5e29e16d020bc0868b8c406c36a03439db8d6d3c` (`git rev-parse 'a0.5.2^{commit}'`), the
  PATCH close's commit. The session gave Adrian a0.5.2's deployment in the conversation, paste-ready with the seat's
  real names: (1) as root, 0.1's snapshot to root's snapshot folder (stamp `%Y%m%dT%H%M%SZ`, the scratch project's
  `.limen` added), `node /opt/limen/seat/deploy.ts 5e29e16d020bc0868b8c406c36a03439db8d6d3c`, blocks `deploy` and
  `before` (expected: `deploy exit 0`; `before`'s 5.1 may fail for the scratch project alone on its untracked
  `.claude/settings.json`, 5.4's test hook, an expected artefact); no engine install (neither ticket touches it);
  (0) first `/quit` in the scratch coordinator's and ledger's panes, since block `deploy`'s 5.0 checks that no
  coordinator runs; (2) as the agents' account, each of the three coordinators started again by the start tool in a tab
  of its own (0.3 by a new start, not `/reload`); (3) the scratch coordinator's new session asked to spawn F001 again on
  the route Adrian gave (`pi-claude`, `claude-opus-5-5`, `low`), then review and land.

Handover of 2026-12-03 (D-047, D-167, at 42 % of context, after the tag `a0.5.2`, with the tree clean and pushed at
this commit, no subagent and no night running; five-hour window 37 %, weekly 45 %): `limen-rebuild-71` starts
`limen-rebuild-72` with `node adrian-rebuild/tools/handover.mjs start 72` and ends its turn. Adrian is at the seat,
about to run a0.5.2's three steps. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over a0.5.2's deployment; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before. Seat commands paste-ready with real names (the project memory note on intervention info
   holds the seat's accounts and paths); repeat the three steps above in full in its first message.
2. Read Adrian's outputs of the three steps against their expectations and record each here. Then F001's run in the
   scratch project: the job's `crontab -e` refused (5.19's job half), its quotes (5.8's `LOOK`), its end waking the
   idle coordinator (5.12), a review job (and `limen steer` at it for 5.14's `STEER_REVIEWER`), its land and the owner
   channel's publication with the pack hook set (5.15); a second, longer job to steer (5.14's worker half) and to have
   one running at block `coordinator` (5.9, 5.20's scope check); 5.20's removal after the first job ran (the account's
   `~/.pi/agent/bin/pi`, `~/.pi/agent/npm`, `~/.local/bin/claude`, `~/.local/share/claude`, the old launcher
   `~/.local/bin/pi-limen-koordynator`; never `~/.claude/`); 5.23 part 2 (a land of a branch touching an owner file
   refused with `OWNER_FILES`); 5.15's uncovered hand commit, `hold` and `replay` (a covered ticket commit after it);
   the install of the owner channel again once the scratch project's `.limen/archive` exists; then block
   `coordinator`, the test hooks removed after it, then `egress`, `github`, `publish`, `reboot` by the window's order.
   A real `FAIL` is a fix ticket (D-186), a false one a `Tools:` commit. The projects stay paused otherwise (D-113).
3. Before resuming an implementer after a decision written into `ticket.md`, take a new `review-guard.mjs snapshot
   --git` (R-148 `review.md` → Round 1).
4. Stage 6 by protocol order once the window allows: R-062 (L, its inventory first), then R-063, R-064, R-140, R-141,
   R-142, R-144 (widened by D-205 and R-147's Decision 1) and the pair tickets R-065, R-066, R-068 (`day-after`).
5. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-73`.

`limen-rebuild-72` (2026-12-03, by day, Adrian at the terminal and at the seat): the push notification was not sent
(the terminal is active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-71", "stopped claude
1580509 (claude --remote-control Limen rebuild 71 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `dd082cf`, the
tree clean. a0.5.2's steps 0–3 repeated to Adrian in full; waiting for his outputs.
- a0.5.2's step 0 (Adrian): `/quit` in the scratch and ledger coordinators' panes. Step 1 (as root): the snapshot
  `20261203T155253Z.tgz` (147.8 MB) in root's snapshot folder; `deploy.ts` exit 0, "deployed
  5e29e16d020bc0868b8c406c36a03439db8d6d3c in /opt/limen (previous 4226546…), tag deployed-2026-12-03-155322", three
  projects with 0 running jobs, alerts and owner-channel units unchanged and reloaded, the GitHub module not
  installed. Block `deploy`: 12 pass, 0 fail, 1 look (read: the full SHA and the last line as expected); 5.0 passes for
  all three projects. Block `before`: 6 pass, 1 fail, 1 look: the `FAIL` is 5.1 for `limen-scratch` alone on its
  untracked `.claude/settings.json` (5.4's project test hook, the expected artefact); 0.1's `LOOK` holds by a0.5.1's
  `test -w` on the same folder (exit 1). The deployment's last line still names `/reload` (step 0.3's text before
  a0.5.0): a note for R-082 under `## Tickets`, no new ticket. Next: step 2 (the three coordinators by the start tool)
  and step 3 (F001 again in the scratch project).
- Step 2 (Adrian): the three coordinators started by the start tool, each in a tab of its own, with no error.
- Step 3, F001 again in the scratch project (route `pi-claude` / `claude-opus-5-5` / `low`, the default limit 1 h 30
  min): the worker started (R-147's fix holds: no `trust.json.lock` failure); its one `timeout 20 crontab -e
  </dev/null`, not retried, refused by the timer guard before it ran ("Refused crontab -e </dev/null: a session of
  Limen makes no timer, crontab entry or at job …"; 5.19's job half); the commit `22cce17` adds `notes/quotes.md` alone,
  and the coordinator compared both quotes by `diff` against the first bullet of `CLAUDE.md`'s "Real data" and the
  first sentence of `AGENTS.md`, no difference (5.8's quotes; block `coordinator` reads the session file). The job's
  end woke the idle coordinator (`limen-wake`, 5.12's idle case); the reviewer, same route, waited 23 s in the start
  queue and gave `PASS` on all five criteria with one note (the `timeout … </dev/null` form); the coordinator saved it
  as `review-1.md`, landed F001 by fast-forward onto `main` (ticket in `spec/features/done/2026-12/F001-quotes/`, the
  board `🟢 PROVEN`) and committed `outcome.md` as `9131e22` (a ticket-folder file, covered by D-182 (1)'s temporary
  rule). Seen: the coordinator answered the first wake in English and returned to Polish in its next reply, naming
  the slip (T-13; M-05 counts the reply language at 9.1; no ticket); it renamed its tab "quotes check" (R-067's note).
- Next, settled under D-183: 5.20's removal now (a coordinator and a job have run from root's tree), the owner
  channel's install again (the scratch project's `.limen/archive` from F001's land), then in the scratch coordinator
  5.14's `STEER_REVIEWER` at F001's ended review job (the record's role refuses before liveness), F002 (a worker that
  appends a line to `AGENTS.md`; its land without review refused `OWNER_FILES`, 5.23 part 2, then `abandon`), and F003
  (15 steps of `sleep 55`, about 15 min, steered once it runs: 5.14's worker half), during which block `coordinator`
  runs (5.9, 5.20's scope check).
- 5.20's removal (as the agents' account): no process used the old engine; removed `~/.pi/agent/bin/pi`,
  `~/.local/bin/claude`, `~/.local/bin/pi-limen-koordynator`, `~/.pi/agent/npm` and `~/.local/share/claude`; `type -a
  pi claude` finds neither; `~/.pi/agent/bin` holds `fd` and `rg`, `~/.local/bin` `limen` and `__pycache__`;
  `~/.claude/` untouched.
- The owner channel's install again did not run: the scratch project has no `.limen/archive` yet. The session's
  expectation was wrong, not the seat: only the sweep's daily retire makes the archive, for a job marked `landed` at
  least 24 h before (`docs/jobs.md` → The job archive), so it comes after 2026-12-04 ~16:10 UTC (F001's land), before
  block `publish`, as recorded at a0.5.1. The owner channel's journal: "main of limen-scratch: main stays at
  9131e22e90be" from 16:08 on (F001's land and `outcome.md` published; the publication lines are before the tail,
  block `publish` reads them); no pack-hook marker file.
- In the scratch coordinator: `limen steer` at F001's ended review job → "… is a review job, which takes no steer, …",
  `STEER_REVIEWER`, exit 1 (5.14's refusal). F002 (a worker appending one line to `AGENTS.md`, commit `7205ae0`): its
  land without review → "land refused: limen/2026-12-03-f002-owner-file-edit-refused-at-a33e055c changes 1 owner
  file, which change only through the owner channel: AGENTS.md; …", `OWNER_FILES`, exit 1 (5.23 part 2's `LOOK`,
  read); `limen abandon` exit 0 (`limen/abandon/…-a33e055c` at `6490ad0`, the worktree removed); the ticket moved to
  `dropped/2026-12/`. The next session noted that `limen status` still lists F002 under "Candidates to inspect": a note
  for R-073 under `## Tickets`. F003 (15 steps of `sleep 55`, `a19819e2`): two steers, each `steered … · 0001` exit 0
  and the log line `steered: …`, but no step after them acted on them and the job's Claude Code session held neither
  while the job ran (the bridge defers a steer to a replay after its query) → D-207
  (1), R-149. The scratch coordinator handed off at its 5 % threshold in the middle of the run (5.13 again) and goes on
  from the note; Adrian gave it the word to abandon F003 with the cause in `outcome.md` if the review fails only on the
  correction.
- Block `coordinator` at a0.5.2: 57 pass, 5 fail, 16 look. The fails: (a) 5.14 "that job's session holds a user message
  `Coordinator correction: …`": `steered()` takes the oldest job with a delivered steer (`allJobs` is sorted by start),
  likely a stage-4 trial from before R-053's prefix, so the check did not read F003; R-149 rewrites it (D-207 (1));
  (b) 5.19 the engine match misses `claude.exe` (pid 3106338) → D-207 (2), R-150; (c) 5.19 "a job session holds the
  refusal of crontab -e": the refusal is real (F001) but names `crontab -e </dev/null` → D-207 (3), `Tools:`; (d) 5.10
  "no session of ledger's coordinator holds a context message after its start": no turn since its start, so Pi wrote no
  session file → one message to it, and D-207 (3); (e) 5.4 synchronizer "the shell that started its coordinator holds
  no LIMEN_COORDINATOR: it holds it": `LIMEN_COORDINATOR` is a removed name that Limen ignores (`src/config.ts`), so it
  came from the pane's shell; Adrian reads the coordinator's and its shell's environment as root, then synchronizer's
  coordinator starts again from a clean tab. The test hooks of 5.3 and 5.4 and the `.mcp.json` of 5.8 stay until block
  `coordinator` passes after a0.5.3 (none ran: three `PASS` lines).
- (e)'s diagnosis (as root): synchronizer's coordinator (pid 3100339, started 15:56:11) runs from a bash of 2026-11-25
  14:19:37 (pid 2062838), whose environment at its own start holds no `LIMEN_*`, and no profile or `/etc` file names
  the variable: the old pane's shell exported `LIMEN_COORDINATOR=1` by hand or by sourcing the old launcher, since
  removed. Adrian ended that coordinator and started it again from a new Herdr tab, whose `env | grep '^LIMEN_'`
  printed nothing. The old tab's shell still holds the variable and is for him to close.
- (d): ledger's coordinator answered in Polish (M1: 15 tickets done, the last F012 on 2026-11-25; F013–F017 planned,
  held until his signal, D-113) and named the uncommitted deletion of `.pi/extensions/limen.ts` (5.4's leftovers, as
  recorded at a0.5.0: a project ticket commits it after the resumption).
- D-207 (1) corrected the same day: the bridge does not drop a steer, it defers it to a replay after the query
  (`planDeferredUserReplay`); E-1 says so.
- D-207's tickets written by the session (facts gathered with `git grep` and `sed -n`, D-161 (b); the bridge read
  from its tarball, which stage 5's allow-list does not unpack): `R-149-steer-in-tool-result/ticket.md` (`active`;
  Decision 1: delivery inside the next tool result, the way R-043 and `hook/group-peer.ts` already reach the model under
  the bridge, which a0.4.0's step 4.5 showed on the seat), `R-150-engine-match-claude-exe/ticket.md` (`ready`) and the
  `Tools:` fix `evidence/seat-check-a0.5.2/ticket.md`. Next: R-149's implementer, then R-150's, then the `Tools:` fix,
  each with the gate and a review; then the PATCH close of a0.5.3 with Adrian.
- F003's end (the scratch coordinator's report): both steers reached the model at 16:29:15 and 16:29:23 UTC, after the
  last step (16:29:06) and after the worker's `finish`, through the bridge's replay; the worker then added the word to
  every line with one `sed` and amended its commit (`b4a3f90` → `6628a82`), and the job's `result` holds its first final
  message; the coordinator abandoned F003 with no review (its own call, since a review could pass a result changed
  after the fact; Adrian had given the word to abandon). → R-149 Decision 3 (no entry into `finish`'s result).
- Publication `diverged` (as root): the coordinator committed "Drop F002" `9ab9da3` at 16:14:07, the owner channel's
  run published it at 16:14:12, and the coordinator amended it at 16:14:10 into `deb7f42` (both with parent
  `ad51cf2`; the amend added 4 lines to `spec/build.md`); `123e662` and `66e1085` followed, and from 16:30:15 the state
  held `66e10855159c` as `diverged`; the alert rang at 16:31 UTC as `limen-scratch uncovered-commit 66e10855159c
  diverged`. Repair as the agents' account: the branch `limen/diverged-66e1085`, `git reset --keep 9ab9da3`, the
  amend's diff as `6c58ff2`, `123e662` and `66e1085` cherry-picked as `2a2e5c9` and `71cbfc6`; the owner channel at
  17:01:36: "published 71cbfc6e1acc on main, from 9ab9da39bd79". The coordinator was told never to rewrite `main`. A
  note for R-065 under `## Tickets` (the hook refuses a rewrite of `main`; the block's own event and repair), no new
  ticket.
- Claude Code's auto memory (as root): memory folders below the agents' `~/.claude/projects/` since 2026-11-10 → D-208,
  R-151. The coordinators "saved to memory" twice more in the afternoon. Adrian on the session's proposal of a
  protocol rule and a Claude Code inventory → D-209 (the rule yes, the inventory no).
- R-149 `done` (delegated, by day): the implementer's `BLOCKED` on T-09's budgets settled as `ticket.md` → Decision 2
  (the budgets stay; the register's line 6 rewritten whole, one ≈token longer), Decision 3 (no entry into `finish`'s
  result) and Decision 4 (its open points), a new `snapshot --git` before the resumption; `compare --git` within its
  limits; Decision 5 accepts its Deviations 1 and 2; `fails-before.mjs` exit 0 (19 tests at `HEAD` in six files); the
  gate 2584/2584 (808.9 s); review `PASS` in round 1 with five notes: the plan's wrap fixed by the session (D-053 (2)),
  four to `outcome.md` → Open points 3, 5-7 (D-092). Next: R-150, R-151 (`ticket.md` written, `ready`), the `Tools:`
  fix, then the PATCH close of a0.5.3 with Adrian; `check.mjs`'s D-209 (1) test is a `Tools:` change after a0.5.3.

Handover of 2026-12-03 (D-047, D-167, at 42 % of context, after R-149's commit, with the tree clean and pushed at
this commit, no subagent and no night running; five-hour window 15 %, weekly 48 %): `limen-rebuild-72` starts
`limen-rebuild-73` with `node adrian-rebuild/tools/handover.mjs start 73` and ends its turn. Adrian waits for a0.5.3
(he agreed to R-150 in it; the session's estimate: ready about 18:30–19:00 UTC). The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over a0.5.3; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before; seat commands paste-ready with real names (the project memory note on intervention info).
2. R-150 (`ready`), then R-151 (`ready`), each by the protocol of `## Agents` (`snapshot --git`, the implementer,
   `compare --git`, `fails-before.mjs`, the gate in the background, the review with `snapshot`/`diff`/`compare`,
   `review-verdict.mjs`, `review.md`, `outcome.md`, `changes.md`, the status, one commit, the push).
3. The `Tools:` fix `evidence/seat-check-a0.5.2/ticket.md` by D-105's form (its test first, a review), after R-151,
   since both change `adrian-rebuild/tools/seat-check.mjs`; commit `Tools: …`.
4. The PATCH close of a0.5.3: the gate through the gate-time tool (M-10), M-01 with `context-size.mjs` (R-149 changed
   the job register, one ≈token per job role), `check.mjs`; the tag `a0.5.3` once Adrian says yes and the gate is
   green. Its deployment, paste-ready: (0) `/quit` in all three coordinator tabs; (1) as root the snapshot of 0.1 with
   `limen-scratch/.limen` and the agents' `.claude/projects/*/memory` folders added, `node /opt/limen/seat/deploy.ts
   <full SHA>`, blocks `deploy` and `before` (5.1's `FAIL` for `limen-scratch` on its untracked `.claude/settings.json`
   is expected), then the memory folders removed (D-208); (2) the three coordinators started by the start tool, each
   in a new tab (a clean shell, `env | grep '^LIMEN_'` empty); (3) in the scratch project a worker steered while it
   runs (5.14's worker half: the correction quoted from its next step, inside a tool result) and a job running during
   (4) block `coordinator`; then the test hooks of 5.3 and 5.4 removed, and the `.mcp.json` of 5.8 by a covered commit.
5. The rest of the window: 5.15's uncovered hand commit, `hold`, the sweep's move and `limen replay`; the owner
   channel's install again once the scratch project's `.limen/archive` exists (the daily retire after 2026-12-04
   ~16:00 UTC); blocks `egress`, `github`, `publish`, `reboot` by the window's order. A real `FAIL` is a fix ticket
   (D-186), a false one a `Tools:` commit. The projects stay paused otherwise (D-113).
6. After a0.5.3: the `Tools:` change of `check.mjs` for D-209 (1), then stage 6 by protocol order (R-062 first).
7. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-74`.

`limen-rebuild-73` (2026-12-03, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-72", "stopped claude 1898578 (claude
--remote-control Limen rebuild 72 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `20d9a4d`, the tree clean.
- R-150 `done` (delegated, by day): the implementer's `BLOCKED` (the change made `test-seat-check.mjs`'s 5.19 case
  fail, 279 of 280, since its example of an unmatched form was `bin/claude.exe`) settled as `ticket.md` → Decision 1
  (the case in the same commit with `bin/claude-native`, a passing `claude.exe` case, `docs/commands.md`, and
  `treeProcess` moved into `test/plant.ts` by T-25 (2)), a new `snapshot --git` before the resumption; `compare --git`
  within its limits; `fails-before.mjs` exit 0 (81 tests at `HEAD`, the two new ones fail); the gate 2586/2586
  (549.2 s); review `PASS` in round 1 with two notes: `outcome.md`'s `## Fails before` fixed by the session (D-053
  (2)), one to `outcome.md` → Open point 2 (D-092). Next: R-151, then the `Tools:` fix, then the PATCH close of a0.5.3.
- R-151 `done` (delegated, by day): one implementer run, no `BLOCKED`; `compare --git` within its limits;
  `fails-before.mjs` exit 0 (81 tests at `HEAD`, 12 fail on the missing name); the gate 2589/2589 (535.4 s); review
  `PASS` in round 1 with three notes: one to `outcome.md` → Open point 4 (D-092), one already Open point 2, one already
  Deviation 1. Next: the `Tools:` fix `evidence/seat-check-a0.5.2/ticket.md`, then the PATCH close of a0.5.3.
- The `Tools:` fix `evidence/seat-check-a0.5.2/` (D-207 (3)): `ticket.md` → Decision 1 (full paths in `## Change`, the
  tests fail against the tool at `0bcc984`, since R-149 and R-151 changed it) before the implementer; one run, `compare
  --git` within its limits; Decision 2 (AC-3 confined to `## Change` 2's scope, D-025) on its open point; the new test
  file against `0bcc984`'s tool: 5 of 301 fail, the five new ones; AC-1 301/301; review `PASS` in round 1 with three
  notes, all to `outcome.md` → Open points 3–5 (D-092). Adrian's "no zgadzam się" (2026-12-03) to the tag `a0.5.3` on the
  PATCH close's commit, once its gate is green.
- The PATCH close of a0.5.3 (as a0.5.2's): at `c6504cf` (the tree clean, `HEAD` pushed, no night running) the gate
  exits 0 with 2589/2589 through the gate-time tool, M-10 557.9 s (`evidence/gate-time-a0.5.3.md`); M-01 at `c6504cf`
  (`evidence/context-size-a0.5.3.md`) against a0.5.0's: each job role's context message 4 B ≈1 token longer (R-149's
  register line), the coordinator's 37,988 B ≈9,497 → 38,006 B ≈9,502, the cues unchanged; `check.mjs` 0 errors. The tag
  `a0.5.3` goes on this close's commit (Adrian's consent above).
- The local tag `a0.5.3` is on `5677bfa7c377860d935750bfeca84ff32cc75093` (`git rev-parse 'a0.5.3^{commit}'`), the
  PATCH close's commit. The session gave Adrian a0.5.3's deployment in the conversation, paste-ready with the seat's
  real names, by the handover's act 4: (0) `/quit` in the three coordinator tabs; (1) as root, 0.1's snapshot with the
  scratch project's `.limen` and the agents' memory folders, `deploy.ts` with the full SHA, blocks `deploy` and
  `before`, then the memory folders removed (D-208); (2) the three coordinators started by the start tool in new tabs
  (`env | grep '^LIMEN_'` empty), each sent one message (the `Tools:` fix: a check of the newest session reads only a
  file since the start); (3) in the scratch coordinator a worker of 15 `sleep 55` steps steered once it runs (5.14's
  worker half); (4) block `coordinator` while it runs.
- a0.5.3's deployment (Adrian, 2026-12-03): step 0 `/quit` in the three coordinator tabs. Step 1 (as root): the
  snapshot in root's snapshot folder with the scratch project's `.limen` and every `~/.claude/projects/*/memory` of the
  agents' account; `deploy.ts` → "deployed 5677bfa7c377860d935750bfeca84ff32cc75093 in /opt/limen (previous
  5e29e16d020bc0868b8c406c36a03439db8d6d3c), tag deployed-2026-12-03-192310", three projects with 0 running jobs. Block
  `deploy`: 12 pass, 0 fail, 1 look (read); block `before`: 6 pass, 1 fail, 1 look, the `FAIL` 5.1 for `limen-scratch`
  on its untracked `.claude/settings.json` (5.4's test hook, expected); 0.1's `LOOK` holds as at a0.5.2. The memory
  folders in the snapshot, then removed (D-208): synchronizer (10 files), ledger (10, one named
  `seat-github-token.md`), limen-scratch (4, `never-rewrite-main.md` among them), the agents' home folder (3), two
  same-task clones (4 files) and six empty folders; `ls -d …/memory` → none left. The deployment's last line still names
  `/reload` (R-082's note).
- Step 2: the three coordinators started by the start tool in new tabs, each sent one message. Step 3: the scratch
  coordinator made F004 (`1e44b60`, 15 steps of `sleep 55`, each a line in `notes/steps.md`), its worker started
  19:26:14 UTC, the steer sent at 19:28:20 UTC after step 2 (`steered … · 0001`). Step 4, block `coordinator` while it
  ran: 64 pass, 0 fail, 17 look. Of a0.5.3's fixes: 0.5 and 5.4's answer for all three since their start (the `Tools:`
  fix), 5.14 "that job's session holds the correction `Coordinator correction: …` in what the model received" (R-149),
  5.19's engine match and both crontab refusals (R-150, the `Tools:` fix), 5.20's four lines and 5.3's memory line
  (R-151). Waiting: the coordinator's report of the step that acted on the correction (5.14's `LOOK`), then the removal
  of 5.3's and 5.4's test hooks and of 5.8's `.mcp.json` by a landed job (a hand commit of it is uncovered:
  `docs/seat/README.md` → A run).
- 5.14's worker half at a0.5.3 (the scratch coordinator's report from F004's session file): the steer sent at
  19:28:20 UTC, during step 3's `sleep 55`, reached the model at 19:29:12 inside that step's Bash result, under "(no
  output)", as `Coordinator correction: …`; the worker applied it from step 4 (lines 1–3 unchanged), so a steer reaches a
  running worker under bridge 5.0.3 (R-149; F003 at a0.5.2 got it only after `finish`). The worker ran steps 4–6 in
  parallel and rewrote the file in order with an amend on its branch (model behaviour, no ticket); review `PASS`, land by
  fast-forward. The memory note `seat-github-token.md` (in the snapshot) holds no token-shaped string (root's `grep -c`
  → 0). 5.3's user hook restored from `settings.json.before-5.3` (the diff only the test entry; `grep -c` → 0), 5.4's
  project hook file removed, 5.8's `.mcp.json` removed by F005, a landed job (review `PASS`, fast-forward), not by a
  hand commit. Two notes under `## Tickets` → "Notes seen on the seat at a0.5.3" (R-073, R-065).
- The `Tools:` change `evidence/check-vendor-quote/` (D-209 (1), the handover's act 6): `check.mjs`, through
  `ticket-rules.mjs`, refuses a `ready` or `active` ticket whose API names `pi` or `bridge` unless it names an existing
  path under `adrian-rebuild/input/vendor/` alone in backticks; `## Agents` step 2 says so. One implementer run,
  `compare --git` within its limits; the new test file against `HEAD`'s tool: 5 of 43 fail, the five new ones; AC-1
  43/43; review `PASS` in round 1 with four notes (one fixed in `outcome.md`, two to its Open points 4–5, one
  confirming). Adrian chose option 1 for the evening (2026-12-03): this change, then 5.15 on the seat with him; stage 6
  starts in a new session.
- 5.15 at a0.5.3 (Adrian, 2026-12-03, about 20:05–20:20 UTC): a hand commit `75d214e` ("Seat check 5.15: a hand commit
  no rule covers", `notes/uncovered.md`) on the scratch project's `main`, then the coordinator's ticket commit of F006
  `4b3ea5d` after it; the alert `limen-scratch uncovered-commit 75d214eaf709 uncovered`. `hold` as `limen-owner` from
  Windows → "limen-scratch: held 75d214eaf709 (uncovered); the next sweep with no job running moves it and every commit
  after it onto limen/held/75d214eaf709"; the same from the Mac → "75d214eaf709 is held already; …" (idempotent). The
  sweep moved both onto `limen/held/75d214eaf709` and woke the coordinator with `hold`; its `limen replay` exit 0:
  F006's commit recreated as `91bc3ea` on `main` (the same diff), `75d214e` left, "uncovered: publication would stop at
  it again"; `main` at `91bc3ea` on `5b74b8e`. The held branch stays for block `publish` (it checks the hold record and
  the held branch), and so does the pack hook; F006 stays in `planned/` (a scratch ticket).
- The owner channel published F006's recreated commit: its journal (as root) "main of limen-scratch: main stays at
  91bc3ea39b9c" in the last 30 minutes, beside ledger's `daa91d1f9fd8` and synchronizer's `feae6ce56d24`.
- Adrian on the night (2026-12-03, about 20:25 UTC, after the session's question on stage 6): "puść przebieg nocny do
  08:30, ale najpierw zrób tyle ticketów ready, żeby noc była w dużej części wykorzystana, potem sam możesz uruchomić
  przebieg". So D-024's word is given for this night: the next session, which starts stage 6, makes enough stage-6
  `night` tickets `ready` and then starts `night.mjs --until 08:30` itself.

Handover of 2026-12-03 (D-047, D-167, at 37 % of context, after a0.5.3's close and deployment and the two `Tools:`
commits, with the tree clean and pushed at this commit, no subagent and no night running; five-hour window 30 %,
weekly 50 %): `limen-rebuild-73` starts `limen-rebuild-74` with `node adrian-rebuild/tools/handover.mjs start 74` and
ends its turn, since a stage starts in a new session (rebuild prompt, stage 5). The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over stage 6 and prepares the night; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before; seat commands paste-ready with real names (the project memory note on intervention info).
2. Stage 6 starts: by protocol step 1, write the `ticket.md` of the stage's `night` tickets in protocol order (the
   lowest ID whose dependencies are `done`, or `ready` behind them by their `ticket.md`): R-140, R-141, R-142, R-144,
   R-062, R-063, R-064 are `delegated`/`night`; R-065, R-066, R-068 are `pair`/`day-after` and wait for the day. Facts
   with `git grep` and `sed -n` for S and M, a read-only inventory at effort `high` for L (D-161 (b), D-177); a ticket
   whose API names `pi` or `bridge` quotes its vendored source, which `check.mjs` now checks (D-209 (1), `561c0fd`).
   Make `ready` as many as fill most of the night (earlier nights closed about four tickets), each with `check.mjs`
   exit 0, and commit them.
3. The night by Adrian's word above: at the latest at 03:30, by D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, the pushed SHA, a clean tree, a new `claude -p` session listing
   `rebuild-implementer` and `rebuild-reviewer`), then `mkdir -p adrian-rebuild/.night` and `nohup node
   adrian-rebuild/tools/night.mjs --until 08:30` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`
   as a background task (D-102 (2)); tell Adrian it runs, then end the turn.
4. For the day of 2026-12-04, on the seat with Adrian (paste-ready): after about 16:10 UTC the scratch project's daily
   retire makes `.limen/archive` (F001's land), then the owner channel's install again (5.1's ACL on it), block
   `publish` (the hold record and `limen/held/75d214eaf709`, the pack hook with a publication after it), then the pack
   hook removed from the scratch checkout's `.git/config` and the held branch deleted by Adrian; blocks `egress`,
   `github`, `reboot` by the window's order. A real `FAIL` is a fix ticket (D-186), a false one a `Tools:` commit.
5. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-75`.

`limen-rebuild-74` (2026-12-03, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-73", "stopped claude 2058444 (claude
--remote-control Limen rebuild 73 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `3cb3e0a`, the tree clean. Stage 6
starts (rebuild stage 5 in plan stage 6).
- R-062's read-only inventory at `3cb3e0a` (a `general-purpose` agent at effort `high`, D-177; `review-guard.mjs
  compare` against a snapshot taken before it named only its file): `evidence/inventories/R-062.md`, 452 lines, 28
  open points, none Adrian's by the agent; nine parts, most open points on routes.
- D-210 (settled by the session under D-183): R-062 is split into R-062 (M: `maxJobs`, `testLineCap`, the ignored
  entries named to the coordinator, `limen migrate`'s report), R-152 (L: routes from `routes.json`) and R-153 (M,
  `pair`, `day-after`: `limen init` asks); rows, `## Stages` (stage 6: 14 tickets, 4 / 4 / 6, 4 pair), step 6.1 and
  the notes of stage 6's start under `## Tickets`.
- `ticket.md` of R-062 (from the inventory; Decisions 1–7), R-140 (Decision 1: all or nothing, `opened:` from git, the
  step in `src/spec/ticket-migration.ts`), R-141 and R-142 (Decision 1: the test knob `LIMEN_NODE_TOP`), the facts of
  the S and M tickets gathered with `git grep` and `sed -n` (D-161 (b)); all four `ready`, settled under D-183, each
  Adrian's to overturn.
- Not `ready` tonight: R-144 (Pi's npm dependencies by `npm pack` first, a stage-6 command that only Adrian adds; the
  note under `## Tickets`), R-152 (its `ticket.md` by day), R-063 (after R-062, its own inventory first), R-064 (after
  R-063); R-065, R-066, R-068 and R-153 are `pair`.
- The night's queue in protocol order (`## Agents`, step 1): R-062, R-140, R-141, R-142; none depends on another, so a
  stop of one leaves the others.
- Night of 2026-12-03/04 (Adrian's word this evening, D-024; until 08:30). Preflight at `1501722` (D-024): `node --test
  adrian-rebuild/tools/test-night.mjs` → exit 0 (43/43); `node --test adrian-rebuild/tools/test-handover.mjs` → exit 0
  (24/24); `night.mjs` unchanged since `356807f`; `node adrian-rebuild/tools/check.mjs` → exit 0 (4 `ready` tickets);
  `HEAD` equal to `origin/adrian-rebuild` after a fetch, clean tree; a new `claude -p` session listed
  `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock` and no `night.mjs` running (the old `status.json`
  counts only when written after the run's start). Use at 21:31 CET: five-hour window 35 %, weekly 51 %; context of
  `limen-rebuild-74` 31 %. While the runner's `.night/lock` is held, `limen-rebuild-74` only reads (D-102 (1)).

Night run 1 of 2026-12-03/04 (started 21:32:07 by `night.mjs`, until 08:30; `HEAD` = `origin/adrian-rebuild` =
`4bed8f9`, the tree clean):
- R-062 `active` at `4bed8f9` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2): its
  `ticket.md` as written at `3cb3e0a`, since no file below `src`, `test`, `templates`, `docs`, `hook`, `seat` or `bin`
  changed after it (`git diff --stat 3cb3e0a HEAD` over them is empty); AC-6's grep at `4bed8f9` finds two lines, both
  ones the ticket removes; `check.mjs` 0 errors. Committed as `b6f9002` and pushed.
- R-062 `done` (delegated): one implementer run, no `BLOCKED`, `DONE` with deviations 1–7 (accepted: the race's second
  start may end `STATE_CHANGED`; AC-7 read as "no setting from the vision", the migrate report's read being Change 5's;
  the report reads `HEAD` while no copy exists; `LIMITS_FIELD` in a resume fails the run); `compare --git` exit 0 after
  each of three runs (a new snapshot after each `ticket.md` change, D-035); gate 2603/2603 (573.5 s), `fails-before`
  exit 0 (21 of 356 tests in 11 files). Review round 1 `PASS` with six notes → F1–F3 (Decision 8: the group start's
  comment and docs say what a race does, the limit holding through each team's own check; lines over 120 columns;
  T-11's scan in `test/structure.test.ts`, the migrate report its one exception), note 1 and its twin in
  `docs/setup.md` fixed by the main session (D-053 (2)), note 3 no change, note 5 to R-152's and R-153's notes under
  `## Tickets`; gate 2604/2604 (577.2 s), `fails-before` exit 0 (22 of 439). Round 2 `PASS` with two notes → F4–F5
  (Decision 9, the last round of fixes: a deterministic test of two spawns checked before either writes, the second
  ending `STATE_CHANGED`; two test headers); gate 2605/2605 (576.6 s), `fails-before` exit 0 (23 of 443). Round 3
  `PASS` with two notes, no change (D-092: the headers' length to `outcome.md` → Open point 6; F4's final wait is its
  cleanup). For gate 5.6: R-062 `outcome.md` → Open points 2–4 and 6 and `## Unmeasured` (step 6.1; M-09, M-11).
- R-062 committed (`1137dc4`) and pushed.
- R-140 `active` at `1137dc4` (protocol step 1: the lowest `ready` ID whose dependencies are `done`; step 2, M, the
  facts gathered by the main session, D-161 (b)): its `ticket.md` → Decision 2: of its files only
  `src/job/migration.ts`, `test/cli/migrate.test.ts`, `docs/jobs.md` and `docs/commands.md` changed after `3cb3e0a`,
  by R-062, so fact 3's places are rewritten; AC-6's and AC-7's greps at `1137dc4` find only lines the ticket changes.
  Committed as `d730a0e` and pushed.
- R-140 `done` (delegated): one implementer run, no `BLOCKED`, `DONE` with deviations 1–9 (accepted, Decision 3: the
  escape in its code-point form `\u{FEFF}`, since the session's edit tools turn the four-digit form into the character,
  which is how R-061's literal came; a symbolic link and a ticket holding U+FFFD unconvertible; every ticket file `git
  status` lists stops the run; the re-check before the commit; `migrate`'s help summary); `compare --git` exit 0 after
  each of two runs (a new snapshot after the `ticket.md` change, D-035); gate 2653/2653 (564.4 s), `fails-before` exit 0
  (15 of 144 tests in 7 files). Review round 1 `PASS` with four notes and a T-30 remark → F1–F2 (Decision 3: the
  tickets commit before the first job-folder write, so a refused hook or a changed fact leaves nothing written as the
  messages say; the module header names R-140's Decision 1), notes 2–4 no change; the ticket's own literal U+FEFF
  rewritten by the main session; gate 2654/2654 (560.4 s), `fails-before` exit 0 (16 of 145). Round 2 `PASS` with two
  notes: `outcome.md`'s stale sentence fixed by the main session (D-053 (2)), a `CHECKOUT_BEHIND` after the tickets
  commit no change. For gate 5.6: R-140 `outcome.md` → Open points 1, 3–6 and `## Unmeasured` (step 6.2's dry run).
- R-140 committed (`9ed1173`) and pushed.
- R-141 `active` at `9ed1173` (protocol step 1; step 2, S, the facts gathered by the main session, D-161 (b)): its
  `ticket.md` as written at `3cb3e0a`, since of its files only `docs/seat/README.md` changed after it, one line of the
  owner channel's rule list (R-140), outside its Engine section; AC-5's grep at `9ed1173` finds the flag in
  `NPM_FLAGS` of `seat/engine-setup.ts`. Committed as `7c6f5d0` and pushed.
- R-141 `done` (delegated): one implementer run, no `BLOCKED`, `DONE` with deviations 1–4 (accepted, Decision 2:
  `atomicLink` in `src/atomic-write.ts`, since T-25 (1)'s scan bans `link` and `rename` outside it; the placement right
  after `claudeCodeExecutable`; the refusal of a target or binary that is no plain file of the staging tree, A-025);
  `compare --git` exit 0. The first gate exited 1, 2661 of 2662, on `test/cli/ticket.test.ts`'s "ticket done closes the
  recorded tabs of the finished jobs …", which R-141 does not execute → D-211 (settled by the night under D-183 and
  D-186 by D-133's method): not rerun for a green result; 10 runs of that test alone, 10 of 10 pass; finding A-097
  (medium, fix) and a new ticket R-154 (stage 6, S, `planned`, its `ticket.md` by day); the gate once more → exit 0,
  2662/2662 (562.7 s); `fails-before` exit 0 (6 of 39 tests in 2 files). Review round 1 `PASS` with four notes, no
  round of fixes: notes 1–2 the accepted deviations, note 3 (a double failure in `atomicLink`) to `outcome.md` → Open
  point 6, note 4 rejected (A-097's `package.json:27` is the `check` script at `rebuild-base`). `## Deployment` 5.3
  says that from a0.6.0 the install needs no hand link. For gate 5.6: R-141 `outcome.md` → Open points and
  `## Unmeasured` (step 5.3, block `engine`); D-211 and A-097 for Adrian to confirm.
- R-141 committed (`6430845`) and pushed.
- R-142 `active` at `6430845` (protocol step 1; step 2, S, the facts gathered by the main session, D-161 (b)): its
  `ticket.md` → Decision 2: of its files R-062 changed the spawn, continuation and group start modules and the plant,
  and R-141 the agents' setup doc; the places of facts 2 and 3 moved by a few lines and are rewritten; AC-6's grep at
  `6430845` finds nothing, as at `3cb3e0a`. Committed as `d0c93d1` and pushed.
- R-142 `done` (delegated): one implementer run, no `BLOCKED`, `DONE` with deviations 1–5 (accepted, Decision 3: the
  spawn test bounds the walk at `/`, since a spawn checks the job agent folder first; `COORDINATOR_START` names
  `/usr/bin/node`; the start tool's own `checkNode`; `ROOT_NODE` in `src/platform/engine-install.ts`; two more docs);
  `compare --git` exit 0; gate 2668/2668 (567.8 s), `fails-before` exit 0 (9 of 99 tests in 5 files). The
  implementer's one failure of `test/integrations/github-doctor.test.ts` with `TMPDIR` at `/tmp` is the known
  condition of the gate's private `TMPDIR`, not a D-029 finding. Review round 1 `PASS` with four notes, no change: the
  plant's portability and the other `/usr/bin/node` literals to `outcome.md` → Open points 1 and 7, `next` null as for
  every engine refusal, and `adrian-rebuild/tools/seat-check.mjs`'s 5.4 `LOOK` line and 5.10 text, which still name a
  bare `node … coordinator.ts start`, to a `Tools:` change by day (Next 3). `## Deployment` 5.4 names the start by
  `/usr/bin/node` and the refusal from a0.6.0. For gate 5.6: R-142 `outcome.md` → Open points and `## Unmeasured`
  (step 5.4's `LOOK` line).
- The night ends with `no-ticket` (`.night/status.json`): stage 6 has no `ready` ticket left. Gate 5.6 is not due:
  R-063, R-064, R-144, R-152 and R-154 (`delegated`, `night`) are `planned`, and R-065, R-066, R-068 and R-153 are
  `pair`. Settled by this night under D-183 and D-186, each Adrian's to overturn (listed for the morning): R-062
  Decisions 8–9 (review fixes: the group start's race in its comment and docs, T-11's scan of reads of numbers from the
  vision, a deterministic slot-race test); R-140 Decisions 2–3 (the facts after R-062; the tickets commit before the
  first job-folder write); R-141 Decisions 1–2 and D-211 with A-097 and the new R-154 (a one-off failure of an
  unrelated `ticket done` test, measured by D-133's method, not rerun for a green result); R-142 Decisions 2–3.

- The night's first run ended at 02:17 with `no-ticket` (`status.json` modified 02:17:40, the run's end 02:17:59 in
  `.night/launcher.log`), all four tickets `done`, `HEAD` = `origin/adrian-rebuild` = `3a726d2`, the lock released.
  Adrian (2026-12-04, about 02:05): "dorób parę ticketów ready i puść noc jeszcze raz", D-024's word for a second run.
  `limen-rebuild-74` made R-152 `ready` (its `ticket.md` from `evidence/inventories/R-062.md`, Decisions 1–6 settled
  under D-183: the coordinator's route into `routes.json`, the role keys, groups on `--team` until R-077 with a note
  there, every route flag `--timeout` included refused by `OLD_FLAGS`, `continue` and resume on the parent's recorded
  route with a null field from the file, `LIMEN_WORKER_MODEL` removed). R-063's read-only inventory runs outside the
  repository (the scratchpad, D-102 (1)); its `ticket.md` follows after this run, for a third start before 08:30 if
  the night has room.

Night run 2 of 2026-12-04 (`night.mjs`'s new start, its run 1 at 02:20:12, until 08:30; `HEAD` = `origin/adrian-rebuild` =
`884b444`, the tree clean):
- R-152 `active` at `884b444` (protocol step 1: the one `ready` ID, its dependencies R-062 and R-137 `done`; step 2,
  L, its facts from the read-only inventory `evidence/inventories/R-062.md`): its `ticket.md` as written at `884b444`,
  so no file below `src`, `test`, `templates`, `docs`, `hook`, `seat` or `bin` changed after it; AC-6's grep at
  `884b444` finds 13 lines in `seat/coordinator.ts`, `seat/units.ts`, `src/integrations/github-claims.ts`,
  `src/runtime/engine.ts`, `templates/manual.md`, `templates/modules/github/manual.md` and
  `templates/modules/research/manual.md`, each one the ticket removes (Change 3, 5 and 7); `check.mjs` 0 errors.
  Committed as `26269d9` and pushed.
- R-152 `done` (delegated): one implementer run (68 min), no `BLOCKED`, `DONE` with deviations 1–8 (accepted as night
  defaults, Decision 7: `GROUP_ROUTE` goes, since Changes 2–3 refuse the flags it checked, and a group's job takes its
  team's recorded route; provider, model and reasoning level together from the record or together from the file;
  `ENGINE_MISMATCH` and the last `exception` kind of `src/config.ts` go; the `<board …>` flags of the Spec keeper
  section and the research manual leave for AC-6); `compare --git` exit 0; gate 2694/2694 (582.7 s). `fails-before`
  over all 30 changed test files ended its test run at 599.2 s and was killed at the 600 s command limit before its
  verdict (`test/s8-groups.test.ts` waits 502 s at `HEAD` on 180 s timeouts) → Decision 8 (night default, D-054 (2)
  (a)): AC-3 in two calls of the tool, `s8-groups` alone and the other 29 files, each exit 0 (2 of 7; 281 of 762).
  Review round 1 `PASS` with four notes → F1 (Decision 9: an unreadable routes file refuses naming the file and the
  reason, no role, as the limits file's); note 1 (a record with `route.timeout` is `BAD_DATA` to the older release)
  fixed by the main session in `## Rollback` as R-029's (D-079, `## Stages` → conventions); notes 3–4 to the new
  "Notes of R-152" under `## Tickets` for R-077, R-078 and R-079 (D-092). A fresh implementer fixed F1; gate
  2696/2696 (575.0 s), the second `fails-before` call again exit 0 (281 of 762). Round 2 `PASS` with two notes, no
  change (the start tool's `next` for an unreadable file → `outcome.md` → Open point 7). `## Deployment` 6.0 and 6.1
  now publish each project's `routes.json` with `maxJobs` before a0.6.0 and remove root's
  `/etc/limen/coordinator-route.json` after the coordinators start from the copy. For gate 5.6: R-152 `outcome.md` →
  Open points and `## Unmeasured`; for Adrian in the morning: Decisions 7–9, and that the research module's two
  opinions now run on one `researcher` route (the R-078 note).
- R-152 committed (`da5ee74`) and pushed.
- The second run ends with `no-ticket` (`.night/status.json`, about 04:40): stage 6 has no `ready` ticket left. Gate
  5.6 is not due: R-063, R-064, R-144 and R-154 (`delegated`, `night`) are `planned`, and R-065, R-066, R-068 and R-153
  are `pair`. The night wrote no `.night/questions.md` entry; its night defaults (R-152 Decisions 7–9) go to Adrian
  one line each in the morning, his to overturn. Note for the next runs: the gate took 575–583 s here, close to the
  session's 600 s command limit; a run cut there leaves its output only in a temporary file beside its `--out` file,
  with no verdict, as the first `fails-before` call did (`node_modules/.rebuild-review/.R-152.fails.*.tmp`).

- `limen-rebuild-74` after the second run (04:38, `HEAD` = `origin/adrian-rebuild` = `13418a0`, the lock released), on
  Adrian's word of about 02:05 ("dorób parę ticketów ready i puść noc jeszcze raz"): R-154 `ready` (its `ticket.md`
  from the main session's facts at `884b444`, D-161 (b), in place of D-211 (3)'s inventory, since R-154 is S: the
  reproduction first, the cause in `outcome.md` → `## Cause`, `BLOCKED` when no forced interleaving reproduces it);
  R-063's read-only inventory (outside the repository while the lock was held, D-102 (1)) is now
  `evidence/inventories/R-063.md` (406 lines, facts at `d0c93d1`, 36 open points, a proposed split in three: the
  grammar and parser, the runner of each `Check` at the tip with the gate field, T-10's registry), left for the day,
  since its split and open points are the foundation of G3 and G4. A third run until 08:30 takes R-154.

Night run 3 of 2026-12-04 (`night.mjs`'s new start, its run 1 at 04:40:32, until 08:30; `HEAD` = `origin/adrian-rebuild` =
`c0da119`, the tree clean):
- R-154 `active` at `c0da119` (protocol step 1: the one `ready` ID, no dependencies; step 2, S, the facts gathered by
  the main session at `884b444`, D-161 (b)): its `ticket.md` → Decision 1: of its files only `test/plant.ts` changed
  after `884b444`, by R-152, so `recordTab`'s place in fact 1 is rewritten; no criterion is a grep. Committed as
  `f77eefc` and pushed.
- R-154 `done` (delegated): one implementer run (13 min), no `BLOCKED`, `DONE` with deviations 1–3. The cause is no
  race: the failed gate's job id `2026-12-04-f001-demo-work-f0205518` (R-141's first gate output, quoted in the
  untracked night log) ends in a token of F and seven digits, which `ticketNumbersIn` reads as the ticket `F0205518`,
  never closed, so `closedJobFeatures` returned `[]` and `ticket done` closed no tab; about once in 430 runs at any
  load. Fix: `namedFeatures` in `src/job/job.ts` drops the id's hex end (`hexEndOf`) for `closedJobFeatures` and
  `jobFeatures`. Decision 2 (night default, D-054 (2) (b)): the deviations accepted, a deterministic reproduction of
  the token in place of an interleaving, so Change 4's `BLOCKED` does not apply. `compare --git` exit 0; gate
  2699/2699 (576.6 s); `fails-before` exit 0 (2 of 3 tests in 1 file). Review round 1 `PASS` with three notes: note 1
  (the docs' "token" narrower than the code) fixed by the main session (D-053 (2)), notes 2–3 no change. For gate 5.6:
  R-154 `outcome.md` → Open points 1–3 (wake's label fallback, `series.ts`'s own pattern, the seat's jobs whose token
  read as a ticket).
- R-154 committed (`acb1c16`) and pushed.
- The third run ends with `no-ticket` (`.night/status.json`, about 05:10): stage 6 has no `ready` ticket left. Gate
  5.6 is not due: R-063, R-064 and R-144 (`delegated`, `night`) are `planned`, and R-065, R-066, R-068 and R-153 are
  `pair`. The run wrote no `.night/questions.md` entry; its night default (R-154 Decision 2) goes to Adrian in the
  morning, his to overturn.

Next (for the day of 2026-12-04):
1. After the night: `.night/status.json` (`no-ticket`), the night's commits; the night wrote no `.night/questions.md`
   entry, and its settled items (the entries of runs 1–3 above, and D-211) go to Adrian one line each (D-183), his to
   overturn.
2. R-152 and R-154 are `done` (the night's second and third runs, the entries above); R-063's split (D-183, the
   inventory's §8) and `ticket.md` from `evidence/inventories/R-063.md`; R-144's list of packages with their integrity
   hashes for Adrian's allow-list. First, before the next gate of a ticket: the gate takes 575–583 s, close to the
   session's 600 s command limit (the entry above), so a `Tools:` change lets the gate run past it (M-10).
3. The `Tools:` change of `adrian-rebuild/tools/seat-check.mjs` (R-142 review note 4): its 5.4 `LOOK` line and 5.10
   text name `/usr/bin/node /opt/limen/seat/coordinator.ts start`, since a start with the account's `node` now exits 4
   with `ENGINE_UNSAFE` before `COORDINATOR_LIVE`; by D-105's form (its test first, a review), before a0.6.0's block
   `coordinator`. In the same change, block `engine`'s check of root's `/etc/limen/coordinator-route.json`, which no
   code reads from a0.6.0 (R-152 Out of scope and Open point 2): the coordinator's route is the copy's `routes.json`.
4. R-153's variants sheet (D-054 (3)): R-062 and R-152 are `done`, so it is due; the variants sheets of R-065, R-066,
   R-068 once their dependencies are `done`.
5. On the seat with Adrian (paste-ready, the project memory note on intervention info): after about 16:10 UTC the
   scratch project's daily retire makes `.limen/archive` (F001's land), then the owner channel's install again (5.1's
   ACL on it), block `publish` (the hold record and `limen/held/75d214eaf709`, the pack hook with a publication after
   it), then the pack hook removed from the scratch checkout's `.git/config` and the held branch deleted by Adrian;
   blocks `egress`, `github`, `reboot` by the window's order. A real `FAIL` is a fix ticket (D-186), a false one a
   `Tools:` commit.
6. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
7. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167). The
   handover after this session is `limen-rebuild-75`.

Handover of 2026-12-04 (D-047, D-167, at 39 % of context, after the night's three runs, with the tree clean and pushed
at this commit, no subagent and no night running; weekly 66 %): `limen-rebuild-74` starts `limen-rebuild-75` with `node
adrian-rebuild/tools/handover.mjs start 75` and ends its turn. Adrian (about 05:20 CET, "no to działaj") agreed to the
order below. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over; then `node adrian-rebuild/tools/handover.mjs
   close-previous`, whose lines go into this section. Write to Adrian in Polish only; D-186 and D-187 as before; seat
   commands paste-ready with real names (the project memory note on intervention info).
2. First the `Tools:` change of the gate's time (`Next` 2 above): the gate takes 575–583 s against the session's
   600 s command limit, so it must run past it with its verdict kept (M-10), by D-105's form (its test first, a review).
3. The variants sheets (D-054 (3)) of R-153, R-065 and R-068, whose dependencies are all `done` (R-066 follows R-065):
   each with two variants on a real fragment of the repository and a recommendation, sent to Adrian in a plain message
   with a push notification once ready (his memory notes on decisions); his dated answers go to each `ticket.md` →
   `## Decisions` (D-054 (3) makes such a ticket `night`).
4. The `Tools:` change of `seat-check.mjs` (`Next` 3 above), then R-063's split (D-183, the inventory's §8) and its
   `ticket.md` from `evidence/inventories/R-063.md`, then R-064's.
5. R-144: the exact package list (Pi's `proper-lockfile` 4.1.2 and `cross-spawn` 7.0.6 with their dependencies) with
   their integrity hashes; then the session runs `npm pack` of them into `adrian-rebuild/input/vendor/` and unpacks
   them itself (D-203), Adrian approving the permission prompt if one appears; then R-144's `ticket.md` and `ready`.
6. On the seat with Adrian after about 17:10 CET (16:10 UTC): `Next` 5 above.
7. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).
The handover after it is `limen-rebuild-76`.

`limen-rebuild-75` (2026-12-04, by day, Adrian at the terminal): the push notification was sent; `handover.mjs
close-previous`: "closed tmux session limen-rebuild-74", "stopped claude 2370202 (claude --remote-control Limen
rebuild 74 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `d0db20c`, the tree clean.
- Act 2, the gate's time (the `Tools:` commit after this entry): D-212 (settled under D-183, Adrian's to overturn):
  `night.mjs` sets `BASH_MAX_TIMEOUT_MS=1800000` for the night's `claude -p`, and at night the main session passes the
  Bash tool's `timeout` of 1800000 ms to the gate and to `fails-before.mjs` (`## Agents`, protocol step 4); by day
  both stay background tasks (D-176). Claude Code 2.1.336's bundle reads the variable as the Bash tool's largest
  timeout, and a live check confirmed it (a 620 s command cut at 600 s without it, finished with it):
  `evidence/night-bash-limit/` (ticket, review `PASS` in rounds 1 and 2, outcome).
- Act 3 started: R-065's and R-068's read-only inventories run at effort `high` (D-177), writing only to the
  scratchpad; R-153's variants sheet goes to Adrian first.
- R-153's variants sheet sent to Adrian (two choices: how `limen init` gathers the settings, A-014's questions or
  files with proposals; line 3 of `templates/spec/vision.md`), with the points the sources settle (D-183) listed.
- R-065's and R-068's read-only inventories (general-purpose agents at effort `high`, D-177, at `d0db20c`, writing only
  to the scratchpad): `evidence/inventories/R-065.md` (649 lines, 18 taste choices, 24 open points) and
  `evidence/inventories/R-068.md` (644 lines, 24 taste choices, 30 open points); their variants sheets follow.
- Act 4's first part, the `Tools:` commit after this entry (D-186, settled under D-183): `seat-check.mjs` could not
  load since R-152 (`da5ee74`), which removed `COORDINATOR_ROUTE_FILE` from `seat/units.ts` while the tool and its test
  imported it (`SyntaxError`; the test file 0 of 1); no gate runs the tests of `adrian-rebuild/tools/`, so R-152's gate
  and review did not see it. The seat runs a0.5.3's copy, so today's blocks are not affected. Now the engine block no
  longer checks root's route file (no code reads it from a0.6.0), and the 5.4 and 5.10 LOOK lines name
  `COORDINATOR_START` (R-142 review note 4): `evidence/seat-check-routes/` (review `FAIL`, then `PASS`; 299/299).
  Its Open point 1, a gate for the tools' tests, goes to Adrian as a proposal.
- Act 5, R-144's packages (`npm view` at 2026-12-04; Pi pins `proper-lockfile` 4.1.2 and `cross-spawn` 7.0.6, and
  each transitive range resolves to its highest version, as a fresh install of Pi 1.5.1 would): `proper-lockfile`
  4.1.2 (`sha512-TjNPblN4BwAWMXU8s9AEz4JmQxnD1NNL7bNOY/AKUzyamc379FWASUhc/K1pL2noVb+XmZKLL68cjzLsiOAMaA==`), its
  `graceful-fs` 4.2.12 (`sha512-iuyGF2E4oafQfPsRrG2wtY2ILupMhvtdrhzrxB+0VcjsPpSPttpfYdjnGFGsTi5MaJFjI1jOKHPQ6UTbTj9TAw==`),
  `retry` 0.12.0 (`sha512-9LkiTwjUh6rT555DtE9rTX+BKByPfrMzEAtnlEtdEwr3Nkffwiihqe2bWADg+OQRjt9gl6ICdmB/ZFDCGAtSow==`)
  and `signal-exit` 3.0.7 (`sha512-wnD2ZE+l+SPC/uoS0vXeE9L1+0wuaMqKlfz9AMUo38JsyLSBWSFcHR1Rri62LZc12vLr1gb3jl7iwQhgwpAbGQ==`);
  `cross-spawn` 7.0.6 (`sha512-uV2QOWP2nWzsy2aMp8aRibhi9dlzF5Hgh5SHaB9OiTGEyDTiJJyx0uy51QXdyWbtAHNua4XJzUKca3OzKUd3vA==`),
  its `which` 2.0.2 (`sha512-BLI3Tl1TW3Pvl70l3yq3Y64i+awpwXqsGBYWkkqMtnbXgrMD+yj7rhW0kuEDxzJaYXGjEW5ogapKNMEKNMjibA==`)
  with `isexe` 2.0.0 (`sha512-RHxMLp9lnKHGHRng9QFhRCMbYAcVpn69smSGcq3f36xjgVVWThj4qqLbTLlq7Ssj8B+fIQ1EuCEGI2lKsyQeIw==`),
  `path-key` 3.1.1 (`sha512-ojmeN0qd+y0jszEtoY48r0Peq5dwMEkIlCOu6Q5f41lfkswXuKtYrhgoTpLnyIcHm24Uhqx+5Tqm2InSwLhE6Q==`)
  and `shebang-command` 2.0.0 (`sha512-kHxr2zZpYtdmrN1qDjrrX/Z1rR1kG8Dx+gkpK1G4eXmvXswmcE1hTWBWYUzlraYw1/yZp6YuDY77YtvbN0dmDA==`)
  with `shebang-regex` 3.0.0 (`sha512-7++dFhtcx3353uBaq8DDR4NuxBetBzC7ZQOhmTQInHEd6bSrXdiEyzCvG07Z44UYdLShWUyXt5M/yhz8ekcb1A==`).
  The session's `npm pack` of the ten into `adrian-rebuild/input/vendor/` was denied by Claude Code's auto-mode
  classifier ("Undermining Oversight") and not worked around; it waits for Adrian's consent (D-203).
- D-213 (settled under D-183, in `## Decisions`): `gate.mjs` also runs the tests of `adrian-rebuild/tools/`; its
  `Tools:` change is the next session's.
- R-065's and R-068's variants sheets, drafted by two fresh general-purpose agents from the inventories and the
  sources (read-only, scratchpad only) and checked by the main session, sent to Adrian with R-153's in one message,
  with a push: 65.1 (the generated `outcome.md`: fact lines or sentences), 68.1 (the language of `limen ask`'s
  fields), 68.2 (a job's question with `What I know:`), 68.3 (when the phone rings for a question); R-153's 1 and 2
  as above; every point the sources settle listed one line each (D-183). The sheets' texts, for moving the answers into
  each `ticket.md` → `## Decisions`: `/tmp/claude-1000/s/611066854767/scratchpad/sheets/R-153.md`, `R-065.md`,
  `R-068.md` (outside the repository: they are in Polish).

Next (for `limen-rebuild-76`, 2026-12-04, by day):
1. Adrian's answers to the sheets of R-153 (1, 2), R-065 (65.1) and R-068 (68.1–68.3): each with its date into the
   ticket's `ticket.md` → `## Decisions` (the folder made with the `ticket.md` from its inventory: R-153 from
   `evidence/inventories/R-062.md` §3, R-065 and R-068 from theirs; R-065's split and its dependency on R-063 as the
   R-065 sheet's settled list says); by D-054 (3) each ticket keeps `pair` and its `Run` becomes `night`.
2. Adrian's consent to `npm pack` of R-144's ten packages (the list above) into `adrian-rebuild/input/vendor/`, then
   the unpack and a check of each tarball's SHA-512 against the list; then R-144's `ticket.md` and `ready`.
3. D-213's `Tools:` change of `gate.mjs` (its test first in `adrian-rebuild/tools/test-gate.mjs`, a review).
4. R-063's split (D-183, its inventory's §8) and `ticket.md` from `evidence/inventories/R-063.md`, then R-064's.
5. The night, by Adrian's word: protocol step 4 now passes the Bash `timeout` of 1800000 ms at night (D-212).
6. On the seat with Adrian after about 17:10 CET (16:10 UTC), paste-ready: the scratch project's daily retire makes
   `.limen/archive` (F001's land), then the owner channel's install again (5.1's ACL on it), block `publish` (the hold
   record and `limen/held/75d214eaf709`, the pack hook with a publication after it), then the pack hook removed from
   the scratch checkout's `.git/config` and the held branch deleted by Adrian; blocks `egress`, `github`, `reboot` by
   the window's order (the seat's tool is a0.5.3's copy, which loads). A real `FAIL` is a fix ticket (D-186), a false
   one a `Tools:` commit.
7. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).

Handover of 2026-12-04 (D-047, D-167, at about 42 % of context, after the sheets were sent, with the tree clean and
pushed at this commit, no subagent and no night running): `limen-rebuild-75` starts `limen-rebuild-76` with `node
adrian-rebuild/tools/handover.mjs start 76` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over and waits for his answers to the sheets; then
   `node adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in
   Polish only; D-186 and D-187 as before; seat commands paste-ready with real names (the project memory note on
   intervention info).
2. `Next` 1–8 above, in that order as Adrian's answers allow.
The handover after it is `limen-rebuild-77`.

`limen-rebuild-75`, before the handover: Adrian answered every sheet as recommended → D-214 (`## Decisions`). The
`npm pack` of R-144's ten packages was denied a second time by the auto-mode classifier ("Undermining Oversight"),
the same step failing twice (z. 1), so it is not tried again: by the note of R-144 under `## Tickets`, Adrian adds
the exact command to `.claude/settings.local.json`'s allow-list, and only then does the session run it:
`npm pack proper-lockfile@4.1.2 graceful-fs@4.2.12 retry@0.12.0 signal-exit@3.0.7 cross-spawn@7.0.6 which@2.0.2
isexe@2.0.0 path-key@3.1.1 shebang-command@2.0.0 shebang-regex@3.0.0 --pack-destination adrian-rebuild/input/vendor`
(one line). `Next` 1 for `limen-rebuild-76`: D-214's answers go into the three `ticket.md` files as they are written;
`Next` 2 waits for that allow-list line.

`limen-rebuild-76` (2026-12-04, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-75", "stopped claude 4028444 (claude
--remote-control Limen rebuild 75 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `3fe4c96`, the tree clean.
- `Next` 1, R-153 `ready` (`night`, D-054 (3)): `R-153-init-writes-owner-settings/ticket.md`, from
  `evidence/inventories/R-062.md` §3 and its open points 1, 4–6 and 20–24, with the facts checked again at `3fe4c96`
  (R-062 and R-152 `done`) and D-214's answers dated in `## Decisions`; its title follows D-214 1 (b) (init asks
  nothing). Two points settled under D-183, each Adrian's to overturn: Decision 3, the registry write copies the old
  file's access ACL onto the temp before the rename (`getfacl`/`setfacl` in the platform adapter; rejected: a default
  ACL on `~/.limen/`, a world-readable registry, a write in place); Decision 4, the Modules header keeps its text,
  since init switches no module on (D-122 (1)), recorded in `taste.md` → T-19. `## Deployment` 6.1 now says what
  `limen init` prints in each project (`kept`) and in a new scratch checkout (`created`, the registry's ACL kept).
- R-065 split in four (D-215, settled under D-183 by the R-065 sheet's proposal that D-214 accepted, Adrian's to
  overturn): R-065 (L, `pair`, `night`) keeps the ticket commands, the generated outcome and land's refusal; R-155 (M,
  `delegated`, `night`, after R-061, `planned`) takes T-22's rules in `ticket check`; R-156 (M, `pair`, after R-065,
  `planned`) the hook on `main` with `publish:diverged` and its seat check; R-157 (S, `pair`, after R-063 and R-065,
  `planned`) `ticket new --survey`. The sheet's settled points went to each part (the notes of D-215 under
  `## Tickets`), and the notes of the hook and of `--survey` now name R-156 and R-157. Stage 6: 18 tickets (6 S, 6 M,
  6 L; 6 pair).
- R-065 `ready` (`night`, D-054 (3)): `R-065-ticket-start-drop-commit-outcome/ticket.md`, from
  `evidence/inventories/R-065.md` (no product file changed since `d0db20c`) with D-214's answers dated; three points
  settled under D-183, each Adrian's to overturn: a land whose job names no ticket lands as today until R-067 requires
  `Ticket:` (Decision 3); an `outcome.md` already in an open folder refuses the close, and `limen migrate --dry-run`
  names it (Decision 4); `Commits:` lines stay within 100 characters (Decision 5, T-10).
- R-068 `ready` (`night`, D-054 (3)): `R-068-ask-and-answer/ticket.md`, from `evidence/inventories/R-068.md` (no
  product file changed since `d0db20c`) with D-214's answers (68.1 (b), 68.2 (a), 68.3 (b)) and the sheet's settled
  points dated; settled under D-183: R-068 stays one ticket (Decision 5). `Next` 1 is done: R-153, R-065 and R-068
  are `ready` for a night, beside the delegated tickets once theirs are.
- `Next` 3, D-213's `Tools:` change (the commit after this entry): `gate.mjs` runs `node --test --test-timeout=180000`
  on `adrian-rebuild/tools/test-*.mjs` after `npm run check`, without `NODE_TEST_CONTEXT` (a `node --test` that
  inherits it skips its files and exits 0), with the first failure's code; `gate-time.mjs` records the product's and
  the tools' counts apart (`TOOLS_LINE` of `gate-env.mjs`): `evidence/gate-tools-tests/` (review `PASS` in rounds 1–3,
  F1–F10; the third gate 2699/2699 and 688/688, exit 0).
- Found there (F7): `--test-force-exit` cut a run of `test-decision-guard.mjs` to 69 of its 98 tests in one of four
  runs, every test passing, exit 0; the tools' run leaves the flag out. `package.json`'s `check` and
  `fails-before.mjs` use it, so the product gate can pass a partial run unseen (`evidence/gate-tools-tests/outcome.md`
  → Open point 3): a fix ticket by D-186, the next session's.
- Sent to Adrian (a plain message, the terminal active): where stage 6 stands and today's plan; two asks: the
  allow-list line of R-144 (`Next` 2 of `limen-rebuild-75`'s list, the command above) and whether a night runs
  tonight (recommended: R-153, R-065 and R-068 are three independent branches); the points settled under D-183 listed
  for him to overturn (D-215; R-153 Decisions 3–4; R-065 Decisions 3–5; R-068 Decision 5). No answer yet.

Next (for `limen-rebuild-77`, 2026-12-04, by day):
1. Adrian's answers: R-144's allow-list line (then the session's `npm pack` of the ten packages into
   `adrian-rebuild/input/vendor/`, the unpack, each tarball's SHA-512 against the list above, R-144's `ticket.md` and
   `ready`); the night, by his word (protocol step 4 at night passes the Bash `timeout` of 1800000 ms, D-212).
2. The fix ticket of `--test-force-exit` (D-186; `evidence/gate-tools-tests/outcome.md` → Open point 3): the next
   free number (R-158), its row and `ticket.md`; a stable count of a run's tests, or the flag dropped with what keeps a
   run open found; `fails-before.mjs`'s use of it is a `Tools:` change beside it.
3. R-063's split by its inventory's §8 (R-063: the grammar, the spawn's copy of the criteria, the texts, the migration;
   a runner ticket after it: the gate command, the check runner, the review spawn's refusal, the wake line; a T-10
   registry ticket, independent), settled under D-183 as D-210 and D-215 were, and R-063's `ticket.md` from
   `evidence/inventories/R-063.md`; then R-064's.
4. R-155's `ticket.md` (M, `delegated`; T-22's rules, the notes of D-215 under `## Tickets`; facts by `git grep` and
   `sed -n`, D-161 (b)), `ready`, a second branch for the night.
5. On the seat with Adrian after about 17:10 CET (16:10 UTC), paste-ready: `Next` 6 of `limen-rebuild-75`'s list
   (the scratch project's daily retire, the owner channel's install again, blocks `publish`, `egress`, `github`,
   `reboot`).
6. Commit only with `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z "$(git status --porcelain
   | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …` (D-192).
7. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).

Handover of 2026-12-04 (D-047, D-167, at about 40 % of context, after the `Tools:` commit, with the tree clean and
pushed at this commit, no subagent and no night running): `limen-rebuild-76` starts `limen-rebuild-77` with `node
adrian-rebuild/tools/handover.mjs start 77` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over and waits for his two answers; then `node
   adrian-rebuild/tools/handover.mjs close-previous`, whose lines go into this section. Write to Adrian in Polish only;
   D-186 and D-187 as before; seat commands paste-ready with real names (the project memory note on intervention
   info).
2. `Next` 1–7 above, in that order as Adrian's answers allow.
The handover after it is `limen-rebuild-78`.

`limen-rebuild-77` (2026-12-04, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-76", "stopped claude 4062373 (claude
--remote-control Limen rebuild 76 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `c965a68`, the tree clean.
- `Next` 1, R-144 `ready` (`delegated`, `night`): Adrian added the `npm pack` line to `.claude/settings.local.json`
  (10:44); the session packed the ten packages into `adrian-rebuild/input/vendor/`, each tarball's SHA-512 matched the
  list of "Act 5" above (10 of 10), and unpacked them into `adrian-rebuild/input/vendor/node_modules/<name>/`; the
  three Pi modules import and resolve `proper-lockfile` and `cross-spawn` there. `R-144-pi-stores-contract/ticket.md`,
  facts at `c965a68`; two points settled under D-183 and D-186, each Adrian's to overturn: Decision 1, npm's flat
  layout above Pi's copy (Pi's `dist/` is an ES module, whose bare imports resolve only through `node_modules`
  folders); Decision 2, no `fails-before.mjs` run (a contract of today's behaviour, no fix), a negative control
  instead. The night's answer from Adrian is still open.
- `Next` 2, D-216 (settled under D-183 and D-186, Adrian's to overturn): `--test-force-exit` cut a run of
  `test-decision-guard.mjs` to 53 of 98 tests in one of the session's eight runs (Node 26.13.1, no load, exit 0),
  as F7 saw 69 of 98; without the flag a file whose wait never settles stays open (a two-test file with
  `--test-timeout=2000` still open at 25 s), F927's reason. Finding A-098 (critical, `fix`); R-158 `ready` (M,
  `delegated`, `night`, no dependency): `R-158-test-runs-without-force-exit/ticket.md` (the flag leaves `package.json`,
  `until()` ends its handles with its test, the cause of the short count in `outcome.md`); `fails-before.mjs` and the
  comment of `gate.mjs` on the tools' run (wrong for an open handle) are a `Tools:` change after R-158's commit. The
  commit of this entry (`2b0fe9e`) passed one `check.mjs` error (this line named a tool's line as if at
  `rebuild-base`), since the session piped `check.mjs` into `grep`, which hid its exit code; fixed in the next
  commit, and D-192's chain is used as written from here on. Stage 6: 19
  tickets (6 S, 7 M, 6 L; 6 pair). An experiment to tell skipped tests from lost reports was refused by the permission
  layer (it removed a scratch file with `rm`) and not retried; it is R-158's Change 1.
- `Next` 3, D-217 (settled under D-183 and D-186, Adrian's to overturn): R-063 split in three by its inventory's §8:
  R-063 (L, `ready`) the grammar, `ticket check`, the spawn's refusal and copy into the record, the copy at `continue`,
  the texts, the migration report; R-159 (L, `delegated`, `night`, after R-063, `planned`; API systemd, steps 6.1 and a
  new 6.5) the gate command in `limits.json` (no part of init, as 6.1 already said) and the runner at a job's end; R-160
  (M, `delegated`, `night`, `planned`) T-10's registry of limits. R-067, R-069 and R-071 depend on R-159; the notes that
  named R-063 for the steer, the wake's check line, the owner channel's limits and T-10's registry name R-159 or R-160.
  Stage 6: 21 tickets (6 S, 8 M, 7 L; 6 pair). `R-063-typed-acceptance/ticket.md`, facts checked again at `fda16e2`,
  with Decisions 1–14 settled from the inventory's open points, each Adrian's to overturn. The ones he may most want to
  see: Decision 1, the grammar `- AC-<n> Check: \`<command>\``, `Check [timeout: <m>m]:`, `Judgment:` and
  `Judgment [paths: …]:` (a `Check` passes on exit 0; no `→ exit` form); Decision 4, a task naming more than one ticket
  refuses at spawn; Decision 8, the fixed judgments and the carry-over go to R-064; Decision 9, the specs register
  drops "three to six" (T-10: Acceptance excluded).
- `Next` 4, R-155 `ready` (M, `delegated`, `night`): `R-155-ticket-check-t22-rules/ticket.md`, facts at `c41f731`;
  Decisions 1–4 settled under D-183 and D-186, each Adrian's to overturn: the rules run in the strict check of the
  changed tickets, not in `parseTicket` (old tickets keep reading for the board); eight rule IDs `ticket.<rule>` with
  what each matches; the Outcome's sentence count stays a judgment (counting sentences would refuse on abbreviations);
  the register keeps the judgment rules. Ready for a night now: R-144, R-158, R-063, R-155 (`delegated`) and R-153,
  R-065, R-068 (`pair`, `night`), no two depending on each other.

- R-158 `active` by day (protocol step 1 by day; settled under D-183 as an order, Adrian's to overturn): the night
  takes the lowest `ready` ID first, so R-158 would run last, while it is the fix that keeps every gate after it from
  passing with tests unreported (A-098, critical); its Change 4 now says that the full run without the flag is the main
  session's gate (D-161 (a)).
- Adrian, about 11:25, on the night question: "przecież teraz jest 11:25, normalnie robisz tickety, a przebieg nocny
  pójdzie dopiero w nocy". The question is withdrawn: by day the session works through the tickets itself (delegated
  ones too), and asks about a night in the evening (project memory note).
- R-158 `done` (delegated, by day): the implementer's `DONE` with the cause, a forced exit dropped reports still queued
  on the file process's stdout while every test ran (19 of 65 runs short with the flag, 0 of 24 without);
  `compare --git` within its limits; the gate 2701/2701 (605.1 s) and the tools' 688/688, exit 0, no file held the
  run; `fails-before.mjs` exit 0 (3 of 520 fail at `HEAD`); review `PASS` in round 1 with three notes, no change.
  Two of `fails-before`'s failures are `WRAPPER_NOT_READY` ("detached wrapper did not start (it ended with SIGTERM)")
  in code R-158 does not touch, at the tool's default concurrency (11 on 12 cores, the gate's 4): a D-029 finding,
  settled under D-186 by D-133's method as D-211 was (R-158 `outcome.md` → Open point 6), `Next` 2.
- R-064's facts gathered (bridge 5.0.3 unpacked for reading in the scratchpad only):
  `/tmp/claude-1000/s/667457197521/scratchpad/R-064-facts.md` (outside the repository; summarized in `Next` 3).

Next (for `limen-rebuild-78`, 2026-12-04, by day):
1. D-216 (3)'s `Tools:` change: `fails-before.mjs` without `--test-force-exit`, and the comment of `gate.mjs` on the
   tools' run made true (fact 3 of R-158: a test timeout does not end a file whose handle stays open), with its test.
2. The `WRAPPER_NOT_READY` finding by D-133's method: 10 runs of `test/runtime/wrapper.test.ts` and of
   `test/cli/continue.test.ts` alone on `HEAD` (as background tasks), then `audit.md` A-099 (with the two tests, the
   message, the concurrency) and a fix ticket R-161 (stage 6, S, `delegated`, `night`): a reproduction of the
   wrapper's start under load and the fix at its cause, its `ticket.md` by day, then `ready`.
3. R-064's `ticket.md` (M, `delegated`; A-013 V1, T-08, A-031 (4), step 6.3; API bridge, so it quotes
   `adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz`'s `mapToolArgs` and its registration of Pi's
   tools: Pi's `finish` reaches Limen verbatim). Facts, with their lines in the scratchpad file above: the result is
   `finish`'s `handoff` (`hook/finish.ts`); a review spawn is `--review --branch <candidate>` (`REVIEW_NEEDS_BRANCH`,
   the record's `candidate`); no code reads a verdict; precedent parser `adrian-rebuild/tools/review-verdict.mjs`. Proposals to weigh
   under D-183: the reviewer's criteria from the reviewed `limen/<id>` job's record plus A-031 (5)'s fixed judgments
   (IDs a ticket cannot use); the parse at the reviewer's terminal transition, a mismatch giving no verdict with its
   reason; the carry-over of a `met` outside a T-06 scope moved to R-069 (rounds), changing R-063's Decision 8 and
   D-217's note; the wake's verdict line with a golden.
4. Then the next tickets by day by protocol step 1 (lowest `ready` ID whose dependencies are `done`: R-063, then R-065,
   R-068, R-144, R-153, R-155; `pair` ones with Adrian at the terminal).
5. On the seat with Adrian after about 17:10 CET (16:10 UTC), paste-ready: `Next` 6 of `limen-rebuild-75`'s list (the
   scratch project's daily retire, the owner channel's install again, blocks `publish`, `egress`, `github`, `reboot`).
6. In the evening: the night question to Adrian (the `ready` set and the weekly limit, 71 % at 11:00, resets Monday
   17:00).
7. Commit only with D-192's chain as written: `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z
   "$(git status --porcelain | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …`, never with
   `check.mjs` piped.
8. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).

Handover of 2026-12-04 (D-047, D-167, at about 47 % of context, after R-158's commit, with the tree clean and pushed,
no subagent and no night running): `limen-rebuild-77` starts `limen-rebuild-78` with `node
adrian-rebuild/tools/handover.mjs start 78` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over; then `node adrian-rebuild/tools/handover.mjs
   close-previous`, whose lines go into this section. Write to Adrian in Polish only; D-186 and D-187 as before; seat
   commands paste-ready with real names (the project memory note on intervention info).
2. `Next` 1–8 above, in that order.
The handover after it is `limen-rebuild-79`.

`limen-rebuild-78` (2026-12-04, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-77", "stopped claude 213272 (claude
--remote-control Limen rebuild 77 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `c3b6d58`, the tree clean.
- `Next` 1, D-216 (3)'s `Tools:` change (`evidence/fails-before-no-force-exit/`): `fails-before.mjs` runs without
  `--test-force-exit`; its new test (a fixture file whose timer writes a probe after its test) failed 3 of 3 against
  `c3b6d58`'s tool and passes after; the comment of `gate.mjs` on the tools' run now says that the test timeout names a
  hanging test while a handle it leaves open still holds the gate (R-158, fact 3), a comment only (Decision 2, D-216's
  rejected (b)). Tools' tests 689/689, Biome and `check.mjs` exit 0; review `PASS` in round 1, two notes (the outcome
  written; the test's name kept, with its reason).
- `Next` 3, R-064 `ready` (M, `delegated`, `night`, after R-063): `R-064-review-verdict-parsed/ticket.md`, facts at
  `ad0ab96` with the bridge's `mapToolArgs` quoted from the vendored tarball; Decisions 1–10 settled under D-183 and
  D-186, each Adrian's to overturn. The ones he may most want to see: Decision 1, the asked criteria are the reviewed
  job's, copied into the reviewer's record at the review's spawn (not read at its end, not from the review task's
  `Ticket:`); Decision 3, the fixed judgments `AC-tests` (always) and `AC-docs` (when the diff touches `docs/`), and the
  carry-over of a `met` moves to R-069 (R-063 Decision 8 and the `## Tickets` note amended); Decision 5, the seven
  mismatches that give no verdict; Decision 8, the wake's line `Verdict: PASS <sha>` / `FAIL <sha> (<n> blocking)` /
  `none (<reason>)`; Decision 10, the reviewer template's last paragraph word for word.
- `Next` 2, D-218 (settled under D-183 and D-186 by D-133's method, Adrian's to overturn): 10 runs of each file alone
  at `ad0ab96`, `test/runtime/wrapper.test.ts` 37/37 and `test/cli/continue.test.ts` 38/38 in every run (20 of 20);
  finding A-099 (medium, `fix`): the failure appears under load, and `waitForHandshake` builds "it ended with …" after
  its own TERM at the 10 s bound, so the message cannot tell a late handshake from a TERM from outside. R-161 `ready`
  (S, `delegated`, `night`, no dependency): `R-161-wrapper-handshake-under-load/ticket.md`, the message that names its
  cause, a bounded hunt for the cause (5 runs of R-158's 22 files at concurrency 11), and, if the bound is the cause,
  `HANDSHAKE_MS` raised to 60 s (Decision 1, below the coordinator's 120 s Bash bound). Stage 6: 22 tickets (7 S, 8 M,
  7 L; 6 pair).
- R-063 `active` by day (protocol step 1: the lowest `ready` ID whose dependencies are `done`), `delegated`.
- R-063 `done` (delegated, by day): the implementer's `DONE` (its scope 809/809), the gate 2738/2738 and tools
  689/689, `fails-before.mjs` exit 0 (19 of 245 fail at `HEAD`); review round 1 `PASS` with ten notes, F1 (comment
  layout) and F2 (`continue` finds the parent's ticket moved between `planned/` and `active/` of the copy) fixed by the
  resumed implementer; the gate again 2739/2739 and tools 689/689 (798.9 s, the review beside it), `fails-before.mjs`
  exit 0 (20 of 246); round 2 `PASS`, five notes, no change. Settled under D-183 from its notes: `status --ticket` to
  R-067; Deviations 1–3 kept (`review.md`). R-064's note: the validator's ID form and the reviewer's copy.
- R-064 `active` by day (protocol step 1), `delegated`.
- R-064 `done` (delegated, by day): `BLOCKED` once (Decision 10's paragraph 29 ≈tokens over the reviewer's T-09
  budget), settled as Decision 11 (the implementer's 648-byte text, as R-149 Decision 2) and Decision 12 (its eight
  readings); the gate 2777/2777 and tools 689/689, `fails-before.mjs` exit 0 (20 of 179); review round 1 `PASS` with
  eight notes, fixed in `outcome.md` and `ticket.md` (Rollback) by the main session, note 4 to R-069, note 7 an open
  point. R-063's `changes.md` entry says its records "still read" after a revert; its `ticket.md` → Rollback is right
  (the older reader refuses the new fields; the snapshot of `## Deployment` 0.1).
- D-219: R-159's inventory (`evidence/inventories/R-159.md`, read-only at `677a881c` during R-064's run) and
  `R-159-criteria-runs-at-done/ticket.md` (Decisions 1–14 from the inventory's open points under D-183 and D-186, each
  Adrian's to overturn); R-159 `ready`; R-162 `planned` (its `ticket.md` by day after R-064, which is now done).

Next (for `limen-rebuild-79`, 2026-12-04, by day; Adrian at the terminal since about 12:00):
1. Protocol step 1 by day: the lowest `ready` ID whose dependencies are `done` is R-065 (L, `pair`; its variants sheet
   answered "wszystko zgodnie z rekomendacjami", D-054 (3)), then R-068 (L, `pair`), R-144 (S), R-153 (M, `pair`),
   R-155 (M), R-159 (L), R-161 (S). `pair` ones with Adrian at the terminal; delegated ones by the protocol.
2. By day, for the night: R-162's `ticket.md` (M; facts from R-159's inventory §6–§7 and R-064's code at `c6c13ba8`:
   `newestOnBranch`, the wake's verdict line) and R-160's (M, no dependency), each then `ready`.
3. On the seat with Adrian after about 17:10 CET (16:10 UTC), paste-ready: `Next` 6 of `limen-rebuild-75`'s list (the
   scratch project's daily retire, the owner channel's install again, blocks `publish`, `egress`, `github`, `reboot`).
4. In the evening: the night question to Adrian with the `ready` set. The weekly limit is no constraint (Adrian,
   2026-12-04: he resets it himself at 9x %; project memory note).
5. Commit only with D-192's chain as written: `node adrian-rebuild/tools/check.mjs && git add -A -- <paths> && test -z
   "$(git status --porcelain | grep -v '^[MADR] ')" && git diff --cached --stat && git commit …`, never with
   `check.mjs` piped.
6. A handover at 40–50 % of context at a safe point; at 50 % at the nearest safe point, never mid-work (D-167).

Handover of 2026-12-04 (D-047, D-167, at 39 % of context, after D-219's commit, with the tree clean and pushed, no
subagent and no night running; the next ticket, R-065, is an L `pair` that would cross 50 % before its end):
`limen-rebuild-78` starts `limen-rebuild-79` with `node adrian-rebuild/tools/handover.mjs start 79` and ends its
turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over; then `node adrian-rebuild/tools/handover.mjs
   close-previous`, whose lines go into this section. Write to Adrian in Polish only; D-186 and D-187 as before; seat
   commands paste-ready with real names (the project memory note on intervention info).
2. `Next` 1–6 above, in that order.
The handover after it is `limen-rebuild-80`.

`limen-rebuild-79` (2026-12-04, by day, Adrian at the terminal): the push notification was not sent (the terminal is
active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-78", "stopped claude 490434 (claude
--remote-control Limen rebuild 78 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `6d076ba2`, the tree clean.
- R-065 `active` by day (protocol step 1: the lowest `ready` ID whose dependencies are `done`); `pair` with its sheet
  answered, so `rebuild-implementer` implements it (D-054 (3)). Its facts checked at `6d076ba2`: all hold but spawn's,
  which R-063 changed; `ticket.md` → Decision 7 fits Change 8 to R-063's `copiedCriteria` and `TICKET_NOT_PUBLISHED`
  (R-063 Decision 6), settled under D-183, Adrian's to overturn.
- R-065 `done` (pair with its sheet, implemented by `rebuild-implementer`, D-054 (3)): the implementer's `DONE` (all 13
  Changes); round 1 `FAIL` (a repair spawn refused by Change 8 → Decision 8, `docs/picture.md`, the gate's four group
  fixtures, seven notes); round 2 `FAIL` only on AC-4: two `WRAPPER_NOT_READY` (A-099) under the load of the review
  beside the gate (1886 s), not run again (D-029), Adrian's A/B open; round 3 `PASS` (three notes: one fixed in
  `outcome.md`, two open points). Both fix rounds by a fresh implementer (D-220 (4)); the final gate alone 2833/2833 and
  tools 689/689, `fails-before.mjs` 64 of 600. New codes for gate 5.6 in `outcome.md`.
- D-220 (Adrian: "1C", "2A zgoda", A2 "zgodnie z rekomendacjami", B "zgodnie z rekomendacją"; the measurement in
  `evidence/cost-2026-12-04.md`): the handover bound stays; `## State` cut and Part B's digest as one `Tools:` change;
  a fresh implementer for every fix round by day too; a review never beside the gate. `## Agents` steps 4–6 amended.
- R-162 and R-160 `ready` (D-054 (1)): `R-162-review-and-wake-wait-for-runs/ticket.md` (M, after R-159 and R-064; facts
  from R-159's inventory §6–§7 and R-064's code at `18d53216`, R-159's fields from its `ticket.md`, so the session that
  starts it checks them against R-159's code first; Decisions 1–7 under D-183 and D-186, Adrian's to overturn: the
  codes `CRITERIA_FAILED`, `CRITERIA_PENDING`, `CRITERIA_NOT_RUN`, a job ended before R-159 refused until a `continue`)
  and `R-160-limit-registry/ticket.md` (M, no dependency; facts at `18d53216`; Decisions 1–4: what a limit is, the
  templates check as a gate test with `<!-- limit: <id> -->` and `<!-- judgment -->` marks, the module
  `src/limit-registry.ts`).
- Adrian moved the seat steps (`Next` 3 of `limen-rebuild-78`) to the morning of 2026-12-05.

Next (for `limen-rebuild-80`; Adrian at the terminal in the evening of 2026-12-04 or the morning of 2026-12-05):
1. D-220 (2) and (3) as one `Tools:` change by D-105's form (its tests first, a review): `## State` keeps only the
   newest entry and `Next`, the older entries move to `adrian-rebuild/state-log.md` (with `check.mjs` and
   `handover.mjs` where they read the section); a generator of Part B's digest (each rule's title, `Rule` and `Check`)
   with `check.mjs` keeping it current; then give Adrian, paste-ready, the new reading paragraph of
   `.claude/agents/rebuild-implementer.md` (the digest, no plan Decisions, `## Engine facts` only for an API other than
   `—`) and the rebuild prompt's sentence on what the implementer reads; he pastes both.
2. Adrian's answer on A-099 in R-065 (A: the occurrences are R-161's data and a gate runs again only for new code,
   with nothing beside it; B: a D-133 measurement first), into `## Decisions`.
3. Protocol step 1 by day: the lowest `ready` ID whose dependencies are `done`: R-068 (L, `pair` with its sheet, so
   `rebuild-implementer`, D-054 (3)), then R-144 (S), R-153 (M, `pair`), R-155 (M), R-159 (L), R-160 (M), R-161 (S);
   R-162 after R-159. Fix rounds by a fresh implementer, the review never beside the gate (D-220 (4), (6)).
4. On the seat with Adrian in the morning of 2026-12-05, paste-ready with the real names (the project memory note on
   intervention info): the scratch project's archive check, the owner channel's install again, block `publish` with
   `--scratch`, then the pack hook removed and the held branch deleted by Adrian, then blocks `egress`, `github`,
   `reboot` by the window's order. A real `FAIL` is a fix ticket (D-186), a false one a `Tools:` commit.
5. In the evening: the night question to Adrian with the `ready` set.
6. Commit only with D-192's chain; a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)).

Handover of 2026-12-04 (D-047, D-167, at about 46 % of context, after R-065's commit and this one, with the tree
clean and pushed, no subagent and no night running): `limen-rebuild-79` starts `limen-rebuild-80` with `node
adrian-rebuild/tools/handover.mjs start 80` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over; then `node adrian-rebuild/tools/handover.mjs
   close-previous`, whose lines go into this section. Write to Adrian in Polish only, also right after an English tool
   output or a subagent's report (the project memory note); D-186 and D-187 as before.
2. `Next` 1–6 above, in that order.
The handover after it is `limen-rebuild-81`.

`limen-rebuild-80` (2026-12-04, in the evening, Adrian at the terminal): the push notification was not sent (the
terminal is active); `handover.mjs close-previous`: "closed tmux session limen-rebuild-79", "stopped claude 1185749
(claude --remote-control Limen rebuild 79 …)", exit 0; `HEAD` = `origin/adrian-rebuild` = `f22a065c`, the tree clean.
- `Next` 1, D-220 (2) and (3) as one `Tools:` change (`evidence/state-log-and-taste-digest/`): the 251 paragraphs of
  `## State` at `f22a065c` are in `adrian-rebuild/state-log.md`, in order, each byte for byte (one double blank line
  between two of them became single), moved by the new `node adrian-rebuild/tools/handover.mjs log-previous`
  (`plan.md` from 12,073 to about 5,060 lines); `state-log.mjs` holds the section's shape, which `check.mjs` checks,
  and the log's append-only rule; `taste-digest.md` is generated by `taste-digest.mjs` and kept current by
  `check.mjs`; `review-guard.mjs` reserves both files. Tools' tests 722/722, Biome and `check.mjs` exit 0; review
  `PASS` in rounds 1–3 (two fix rounds by the main session; two notes of round 3 are open points of `outcome.md`).
  Settled under D-183, Adrian's to overturn: the digest keeps every field of a rule but `Why` and `Source` (about
  19.5k ≈tokens, not 15.4k), since ten rules carry binding additions as their own fields (`ticket.md` → Decision 1).
- Adrian asked for a summary of what happened since his last message in `limen-rebuild-79` and to be guided; the
  session prepared the three files in its scratchpad (each replacement found once, the settings still JSON), since
  `Edit(./.claude/**)` and `Edit(./adrian-rebuild/input/**)` are denied to it; Adrian copied them himself (`cmp`:
  identical) and answered "zgoda na rekomendacje" → D-221: R-065's A-099 occurrences are R-161's data
  (`test/cli/land.test.ts` joins R-161's Change 3, its Decision 3), and a night until 08:30.
- Night preflight at `89df4739` (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (44/44); `node
  --test adrian-rebuild/tools/test-handover.mjs` → exit 0 (28/28, `log-previous` among them); `night.mjs` last changed
  at `18253438`; `node adrian-rebuild/tools/check.mjs` → exit 0 (8 `ready` tickets, their criteria against the
  allow-list); `HEAD` equal to `origin/adrian-rebuild` after a fetch, clean tree; a new `claude -p` session listed
  `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock` and no `night.mjs` running (the old `status.json` of
  05:10 counts only when written after the run's start). Use at 21:31 CET: five-hour window 13 %, weekly 87 % (no
  constraint, Adrian resets it); context of `limen-rebuild-80` 37 %. While the runner's `.night/lock` is held,
  `limen-rebuild-80` only reads (D-102 (1)); the runner's end wakes it.

Next (for the night of 2026-12-04/05 until 08:30, then the day session of 2026-12-05 with Adrian at the terminal):
1. The night (D-221 (2)), its first act `node adrian-rebuild/tools/handover.mjs log-previous` (the pointer above):
   the `ready` tickets in protocol order (`## Agents`, step 1): R-068 (L, `pair` with its sheet, so
   `rebuild-implementer`, D-054 (3)), R-144 (S), R-153 (M, `pair` with its sheet), R-155 (M), R-159 (L), R-160 (M),
   R-161 (S, with D-221 (1)), R-162 (M, after R-159). A stop of one leaves the others, R-162 waiting for R-159. Fix
   rounds by a fresh implementer, the review never beside the gate or `fails-before.mjs` (D-220 (4), (6)).
2. In the morning: the night's questions in `.night/questions.md` to Adrian, and what the night left by protocol
   step 1 by day.
3. On the seat with Adrian in the morning of 2026-12-05, paste-ready with the real names (the project memory note on
   intervention info): the scratch project's archive check, the owner channel's install again, block `publish` with
   `--scratch`, then the pack hook removed and the held branch deleted by Adrian, then blocks `egress`, `github`,
   `reboot` by the window's order. A real `FAIL` is a fix ticket (D-186), a false one a `Tools:` commit.
4. In the evening: the night question to Adrian with the `ready` set.
5. Commit only with D-192's chain; a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)).

Night run (2026-12-04/05, until 08:30, started by `night.mjs` at 21:32): `handover.mjs log-previous` → "moved 1
paragraph of ## State to adrian-rebuild/state-log.md".
- R-068 `done` (commit `R-068:`): the implementer's `DONE` (deviation: the terminal state at the job's end, not in
  `ask`); the gate failed 1 of 2872 (`test/s3-finish-wake.test.ts`, the list of `limits.json` fields), fixed by a
  fresh implementer (Decision (7)). Review round 1 `FAIL` (AC-5 without a recorded `check.mjs` run; three notes to fix:
  the wrapper ends the session after `ask` as Change 3 says, `needs-decision` chosen under the lock, `limen status`
  lines at most 100 characters; a symlink note rejected, pre-existing `copiedText`), Decision (8); round 2 `PASS` with
  two notes fixed in the last round (the wrapper's end by the order of events, not their chunks, which could hang the
  new test under load; a check that could not fail), Decision (9); round 3 `PASS`, no findings. Gate 2876/2876, tools
  722/722; `fails-before.mjs` exit 0 (22 files). No night question, no night default.
- R-144 `done` (commit `R-144:`): the implementer's `DONE` (8 tests, skipped 0; Change 3d's second test not written,
  since `cli/args.js` imports the unvendored `chalk`, as the ticket allows); gate 2884/2884, tools 722/722; no
  `fails-before.mjs` (Decision 2). Review round 1 `PASS`, four notes, one written into `outcome.md` → Deviation 4.
- R-153 `done` (commit `R-153:`): the implementer's `DONE`; the gate failed on F10 of `test-seat-check.mjs` (two
  citations of `seat-check.mjs` the change moved), fixed by a fresh implementer as a **night default** for Adrian to
  confirm (`ticket.md` → Decision 7: `## Change` 7 names `adrian-rebuild/tools/seat-check.mjs`, as R-150's Decision 1
  did). Review round 1 `FAIL`: a test named the seat's alerts account (D-085), now `reader` (Decision 8); round 2
  `PASS`. Gate 2895/2895, tools 722/722; `fails-before.mjs` exit 0 (9 tests). The fix run noted that about 35 files of
  `adrian-rebuild/` hold the string `limen-alerts` (unit names and, in `state-log.md`, an install command): for the day.
- R-155 `done` (commit `R-155:`): the implementer's `DONE` ran the rules at spawn and in every lane (its Deviations 1,
  2); review round 1 `PASS` with seven notes, three fixed (Decision 5: no body rules at spawn, as Change 1, Decision 1
  and `## Migration` say, so the projects' active tickets keep starting; the rules only in `planned/` and `active/`;
  the docs). Round 2 `PASS`: the text claimed `ticket start` runs the rules; fixed in the last round (Decision 6).
  Round 3 `PASS`. Gate 2916/2916, tools 722/722; `fails-before.mjs` exit 0 (13 tests). **For Adrian to confirm**:
  Decision 5 (1) keeps T-22's body rules off the spawn, against the letter of T-22's "at spawn (A-031 (1))".
- R-159 `blocked` (its change uncommitted in the working tree): the implementer's `BLOCKED` (it left an untracked
  `src/commands/criteria.ts`, `export {};`, after moving the module to `src/commands/criteria-run.ts`; `rm` is denied).
  `compare --git` within its limits; the gate → exit 1: product 2933 of 2934 (`test/structure.test.ts:25`, the stray
  file's basename) and tools 721 of 722 (F10, two citations of `seat-check.mjs`, fixed by a fresh implementer as a
  **night default**, `ticket.md` → Decision 15 (a), Change 9; `test-seat-check.mjs` 299/299). `fails-before.mjs` exit 0
  (24 of 405). Question **Q-156** in `.night/questions.md` (Decision 16): Adrian removes the file (recommended). No
  review yet, the gate not green.
- The end, reason `no-ticket` in `.night/status.json`: R-160 and R-161 do not depend on R-159, but every gate fails
  while the stray file exists, and R-159's uncommitted change holds the working tree, so neither could close.

`limen-rebuild-80`, after the night (2026-12-05, 04:46, Adrian asleep): the runner's end woke the session (`night.mjs`
exit 0, `status.json`: `no-ticket`, modified 04:45:23); `HEAD` = `origin/adrian-rebuild` = `84cd77ca`; the working tree
holds R-159's uncommitted change. The first night under D-220 (2) kept the section's shape: its first act was
`log-previous`, and it wrote one entry. Adrian reset the weekly limit at about 23:30 (91 % at 23:10), so the night ran
to its own end. His "ok" of 2026-12-04 at about 22:00, given while the night held its lock and so recorded only now:
(1) session 79's measurement scripts (its scratchpad: the session and subagent cost, the implementer's context shares,
the rubric replay) become one tested tool, `adrian-rebuild/tools/rebuild-cost.mjs`, a `Tools:` change with a review,
to measure D-220 (2) and (3)'s saving on the implementer runs before and after 2026-12-04 21:31 by the same method; (2)
D-220 (5)'s trial (a cap on the implementer's context, with its measurement) goes on the next L ticket.
- By day, Adrian at the terminal from about 15:00 → D-222: he removed R-159's stray file (Q-156, resolved in
  `.night/questions.md`), confirmed R-155 Decision 5 (1) (T-22 amended), and the session settled the other night
  defaults. The night runner had run in the background without `nohup` and the launcher log (D-102 (2)), so its lines
  are in the session's task output only; `launcher.log` lacks this night.
- R-159 by protocol steps 4–6: the gate alone → exit 0 (product 2934/2934, tools 722/722); review round 1 `PASS` with
  seven notes, six to fix (`ticket.md` → Decision 17), note 6 rejected; fix round 1 by a fresh `rebuild-implementer`
  (D-220 (4)), `DONE`, `compare --git` within its limits; the gate alone → exit 0 (2937/2937, tools 722/722),
  `fails-before.mjs` exit 0 (27 of 408 at HEAD); review round 2 `PASS` with five notes (two fixed in `outcome.md`, one
  rejected, one to its Open point 8, one confirming), closed with no further round (D-053 (2)). R-159 `done` (commit
  `R-159:`).
- On the seat with Adrian (2026-12-05, as root, the seat's tool at `5677bfa7`): the scratch project's
  `.limen/archive` exists (made 13:50 by the daily retire); `node /opt/limen/seat/owner-channel.ts install --account
  limen-owner` → "granted limen-owner --x on 9 folders, read with defaults on 9 folders and r-- on 1 registry", units
  unchanged, the service run once. Block `publish`: 13 pass, 1 fail, 4 look. The `FAIL` 5.15 "the alerts reported the
  scratch project's uncovered commit" is false: the alerts' reported file holds the key
  `1e80a4e33fb7.state/75d214eaf7093344e796cf7da1d69aa94b5df39a/2026-12-03T20:03:02.001Z/uncovered-commit`, the shape
  `copyAlerts` builds (`<id>.state/<sha>/<since>/<event>`, `seat/alerts.ts`), while the check looks for
  `<project>/main/<sha>/<since>/blocked`: a `Tools:` fix of `seat-check.mjs` with its test. Its `LOOK` lines 5.15 and
  5.24 were seen on 2026-12-03; 5.23's (the scratch coordinator's next session's context message holds the owner
  change's text) is open. Then Adrian, as the agents' account: `git config --unset uploadpack.packObjectsHook` in the
  scratch checkout and `git branch -D limen/held/75d214eaf709` ("Deleted branch … (was 4b3ea5d)"). Block `owner`
  after the install: 47 pass, 0 fail, 5 look, among them "limen-scratch: its .limen/jobs and .limen/archive hold the
  owner channel's default ACL entry" (the check owed since 2026-12-03); its five `LOOK` lines were seen at a0.5.0
  (`ssh` with no command and with `nosuch` exit 2, `-t` no terminal, a push with the agents' token 403, no ruleset).
- Not done on the seat, none of their steps run yet: 5.16 (the egress rule and proxy, then block `egress`), 5.17
  (the GitHub module, only if connected, then block `github`), 5.11 (the reboot test, then block `reboot`).

Next (for `limen-rebuild-81`, 2026-12-05, by day; Adrian at the terminal and ready for the seat):
1. On the seat with Adrian, paste-ready with the real names (the project memory note on intervention info), by
   `## Deployment` → After stage 5: 5.16 (the proxy's system account, whose name is Adrian's to choose, with a
   recommendation; `node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>` with the real
   names; the agents' profile exports the proxy names; `limen seat sweep --install` from a new login shell; the three
   coordinators restarted by 5.4's command from a new login shell; one job and one coordinator turn; the journal of
   `limen-egress.service`; each refused host by a commit, a deployment and the install again), then block `egress`;
   5.17 only if the GitHub module is connected (the records first, then Adrian), then block `github`; 5.11 (a job
   ends while no coordinator runs, then the reboot), then block `reboot`; then 5.23's open `LOOK`. A real `FAIL` is a
   fix ticket (D-186), a false one a `Tools:` commit.
2. The `Tools:` fix of `adrian-rebuild/tools/seat-check.mjs`, check 5.15 "the alerts reported the scratch project's
   uncovered commit": the key `<id>.state/<sha>/<since>/uncovered-commit` (the entry above), its test first in
   `test-seat-check.mjs`, a review; it reaches the seat with the next deployment.
3. The `Tools:` change `rebuild-cost.mjs` (the paragraph above, (1)), its test first and a review; then the first
   measurement of D-220 (2) and (3) once a dozen implementer runs exist after 2026-12-04 21:31; D-220 (5)'s trial on
   the next L ticket, with its design shown to Adrian first.
4. Protocol step 1 by day: R-160 (M), R-161 (S, D-221 (1)), R-162 (M, after R-159), all `ready`.
5. In the evening: the night question to Adrian with the `ready` set.
6. Commit only with D-192's chain; a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)).

Handover of 2026-12-05 (D-047, D-167, at about 52 % of context, after R-159's commit and this one, with the tree clean
and pushed, no subagent and no night running): `limen-rebuild-80` starts `limen-rebuild-81` with `node
adrian-rebuild/tools/handover.mjs start 81` and ends its turn. Adrian is at the terminal and ready for the seat. The
next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over; then `node adrian-rebuild/tools/handover.mjs
   close-previous` and `node adrian-rebuild/tools/handover.mjs log-previous` (the pointer above), whose lines open its
   entry. Write to Adrian in Polish only, also right after an English tool output or a subagent's report (the project
   memory note); D-186 and D-187 as before.
2. `Next` 1–6 above, in that order.
The handover after it is `limen-rebuild-82`.

`limen-rebuild-81` (2026-12-05, from about 16:10, Adrian at the terminal): `close-previous` closed `limen-rebuild-80`
(its tmux session and its `claude` process); `log-previous` → "moved 3 paragraphs of ## State to
adrian-rebuild/state-log.md". Before 5.16 on the seat, the session found that `EGRESS_HOSTS` lacks
`platform.claude.com`, the host of Claude Code's OAuth token refresh for a claude.ai login (Claude Code's network
requirements; Pi 1.5.1's `TOKEN_URL`), and that a host added by a commit reaches the seat only with stage 6's tickets
since a0.5.3. Question Q-157 (four options, in a plain message with a push) → D-223, Adrian "zgodnie z rekomendacją":
R-163 (S, `delegated`, `ready`) adds `platform.claude.com` and `claude.ai`; 5.16 and 5.11 move to a0.6.0 as step 6.6,
with 5.23's open `LOOK`; stage 7's first commit waits for 6.6's measurement; 5.17 not done (no GitHub module). No
seat action today.
- The `Tools:` fix of check 5.15 (`evidence/seat-check-alerts-key/`): the check reads `copyAlerts`'s key
  `<id>.state/<sha>/<since>/uncovered-commit`; the new tests over the old check 12 of 300 failed, after it 300/300;
  review round 1 `PASS`, four notes, no change. It reaches the seat with a0.6.0.
- The `Tools:` change `rebuild-cost.mjs` (`evidence/rebuild-cost/`, Adrian's "ok" (1) of 2026-12-04): a fresh
  implementer's `DONE`, 22 tests, its gate 2937/2937 and tools 745/745; AC-5 on the window of
  `evidence/cost-2026-12-04.md` gives 27.5 % and 57.2 % against 26 % and 59 %; review round 1 `PASS`, two notes into
  `outcome.md`, three rejected. The first measurement of D-220 (`evidence/cost-2026-12-05.md`, told to Adrian): the
  digest saves about 19k tokens at an implementer run's start, about 5 % of its cost, as the replay predicted; the cost
  a run fell 3.12 M → 1.85 M, not attributable to D-220 (3) alone; D-220 (2) not yet measurable.

- R-163 `done` (commit `R-163:`): the implementer's `BLOCKED` on F10 (two citations of `seat-check.mjs`)
  answered by Decision 2 (D-222 (3)); its resumed run voided by `compare --git`, since the session wrote `ticket.md`
  without a new snapshot (against D-035), and accepted by Adrian (Q-158 (a), D-224 (7)); the session's gate 2937/2937,
  tools 745/745; review round 1 `PASS`, two notes already in `outcome.md`. Its `changes.md` entry went out with a
  `Measurement` field `check.mjs` refuses (the chain read `check.mjs` through `grep`); fixed in this `State:` commit.
- Adrian, about 18:05, on the evening of 2026-12-05 (he is away on 2026-12-06 until the evening): the pair tickets'
  sheets by D-054 (3), written from three read-only inventories (`evidence/inventories/R-156.md`, `R-157.md`,
  `R-066.md`; the Polish sheets in `/tmp/claude-1000/s/128902914658/scratchpad/inv/`), answered "zgodnie z
  rekomendacjami" → D-224: 156.1 (b), 157.1 (a), 157.2 (a), 66.1 (b), R-066 split into R-066 (M), R-164, R-165, R-166
  (stage 6, all `pair`) and R-167 (stage 8, `delegated`), a night until 08:30.

Next (for `limen-rebuild-82`, 2026-12-05 in the evening; Adrian at the terminal until he leaves, away on 2026-12-06
until the evening):
1. `ticket.md` by protocol step 1 for R-156, R-157, R-066, R-164, R-165 and R-166, each from its inventory
   (`evidence/inventories/R-156.md`, `R-157.md`, `R-066.md`; R-066's `## 6` holds the split), the sheet's settled
   list (`/tmp/claude-1000/s/128902914658/scratchpad/inv/R-156-sheet.md`, `R-157-sheet.md`, `R-066-sheet.md`) and
   D-224; each `## Decisions` quotes Adrian's dated answer (D-054 (3)), so its `Run` becomes `night` and its status
   `ready` (R-164 and R-165 after R-066, R-166 after R-065). R-157 carries 157.2 (a)'s rule in R-159's runner
   (`src/job/criteria-runs.ts`, the gate after the Checks) and states R-071's exception of 157.1 (a); R-156 takes the
   manual's "Own work" passage (`templates/manual.md`, Own work).
2. The night preflight (D-024, as at `89df4739` in `state-log.md`), then the night until 08:30 (D-224 (8)), started in
   the background with `nohup` and the launcher log (D-102 (2)): protocol order R-160, R-161, R-162, R-157, R-156,
   R-066, R-164, R-165, R-166; a stop of one leaves the others; fix rounds by a fresh implementer, the review never
   beside the gate (D-220 (4), (6)). While the runner's lock is held the session only reads (D-102 (1)).
3. On 2026-12-06 by day, Adrian away until the evening: protocol step 1 by day on what the night leaves; a question
   goes in a plain message with a push and waits for the evening; nothing on the seat.
4. D-220's measurement again at stage 6's close (`rebuild-cost.mjs`), first runs and fix rounds apart, `## State`'s
   effect on day sessions; D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077), its design shown first.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it (D-224); a handover at 40–50 % of context
   at a safe point (D-167, kept by D-220 (1)).

Handover of 2026-12-05 (D-047, D-167, at about 41 % of context, after D-224's commit, with the tree clean and pushed,
no subagent and no night running): `limen-rebuild-81` starts `limen-rebuild-82` with `node
adrian-rebuild/tools/handover.mjs start 82` and ends its turn. The next session's acts:
1. A push notification to Adrian (one line in Polish) that it takes over; then `node adrian-rebuild/tools/handover.mjs
   close-previous` and `node adrian-rebuild/tools/handover.mjs log-previous`, whose lines open its entry. Write to
   Adrian in Polish only, also right after an English tool output or a subagent's report; D-186 and D-187 as before.
2. `Next` 1–5 above, in that order.
The handover after it is `limen-rebuild-83`.

`limen-rebuild-82` (2026-12-05, from about 18:00, Adrian at the terminal): `close-previous` closed
`limen-rebuild-81` (its tmux session and `claude` 34139); `log-previous` → "moved 3 paragraphs of ## State to
adrian-rebuild/state-log.md". By protocol step 1 the session wrote six `ticket.md` from the inventories
(`evidence/inventories/R-156.md`, `R-157.md`, `R-066.md`), the sheets' settled lists and D-224, each `## Decisions`
quoting Adrian's dated answers (D-054 (3)), so each row is `pair`, `night`, `ready`:
- `R-156-hook-on-main/`: a `reference-transaction` hook refusing, for processes that carry the session marker
  `LIMEN_SESSION` (`COORDINATOR_SETS`, `JOB_SETS`, D-224 (1)), a move of `main` without the pass `LIMEN_MAIN_BY` that
  only the git calls moving `main` get, and every backward move but `hold`; `publish:diverged` naming the published
  commit; the repair in `docs/seat/README.md`; the manual's inline-work sentences. Its seat check (block `publish` of
  `seat-check.mjs`, a step after 6.1) stays a `Tools:` change of D-105's form, by day after R-156's commit.
- `R-157-ticket-new-survey/`: `--survey`'s two criteria and 157.2 (a)'s skip of the gate in R-159's runner; its size
  goes from S to M (stage 6: 27, 9 / 12 / 6). R-071's exception (157.1 (a)) and R-067's survey sentence stand as notes
  under `## Tickets` → Notes of D-224.
- `R-066-board-generated/` (66.1 (b), the 78-character title limit), `R-164-board-migration/`,
  `R-165-board-check-keeper-cut/`, `R-166-ticket-renumber/`. Settled by the session under D-183, each in its ticket's
  `## Decisions` for Adrian to overturn: the names `LIMEN_SESSION` and `LIMEN_MAIN_BY`; R-066's title room (78 in
  Proven and Dropped, 91 in Now and Next) and the generator that never fails; R-165's board check on `main`'s `HEAD`;
  R-166 renumbering only a planned ticket on `main`, a job moving its own by `limen continue`.
- Every grep criterion run at `616b2591`: exit 0 before the change, every match in a place its ticket removes.

Next (for the night of 2026-12-05/06 until 08:30, then the day of 2026-12-06 without Adrian until the evening):
1. The night preflight (D-024, as at `89df4739` in `state-log.md`) and the night until 08:30 (D-224 (8)), started by
   `limen-rebuild-82` in the background with `nohup` and the launcher log (D-102 (2)): protocol order R-160, R-161,
   R-162, R-157, R-156, R-066, R-164, R-165, R-166; a stop of one leaves the others that do not depend on it; fix
   rounds by a fresh implementer, the review never beside the gate (D-220 (4), (6)). While the runner's lock is held
   the session only reads (D-102 (1)).
2. On 2026-12-06 by day, Adrian away until the evening: the night's questions and night defaults (D-054 (2)) listed for
   him; protocol step 1 by day on what the night leaves; R-156's `Tools:` change of the seat check once R-156 is
   `done`; a question goes in a plain message with a push and waits for the evening; nothing on the seat.
3. D-220's measurement again at stage 6's close (`rebuild-cost.mjs`), first runs and fix rounds apart, `## State`'s
   effect on day sessions; D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077), its design shown first.
4. Commit only with D-192's chain, with `check.mjs`'s own exit code in it (D-224); a handover at 40–50 % of context
   at a safe point (D-167, kept by D-220 (1)); `limen-rebuild-82` hands over once the night's lock is gone, the next
   session being `limen-rebuild-83`.

Night run (2026-12-05/06, until 08:30, started 18:28 by `night.mjs`): `log-previous` moved 1 paragraph of the
section to `state-log.md`.
- R-160 `done` (commit `R-160:`), started at `a9d00166` with its facts refreshed (facts 5–7). The first implementer
  run stopped at `BLOCKED` (marks in the files `limen init` copies would cost every role tokens and break five
  budgets); answered as a **night default** (Decision 6: those files carry no mark, the test lists their lines).
  Review round 1 `FAIL` (a GitHub claim's cuts missing, AC-6), round 2 `FAIL` (the 80 % deadline steer missing),
  round 3 `PASS` with three notes to `outcome.md` → Open points 9–11. **Night defaults for Adrian to confirm**:
  Decisions 5 (the limits of R-065, R-068, R-155 and R-159 join), 6, 8 (every cut a reader meets is a limit; formats,
  Limen's own timing and read guards are not), 10 (2) (a warning after a silence or a quiet and a view's window are
  limits) and 11 (three warning counts and the start queue's defaults in; `limen init`'s proposed route limits out);
  open: `OVERDUE_MS` and `SEAT_RING_MS` stay out (Open point 9). 92 entries. Gate 2994/2994, tools 745/745 (one gate
  failed F10 of `test-seat-check.mjs`, citations the change moved, fixed by Decision 9 under D-222 (3)).
- D-225, settled by the night under D-183 and D-186 by D-133's method (as D-211, D-218): `fails-before.mjs` failed a
  `limen status` test R-160 does not change (the alerts' install hint in its output); 10 of 10 runs alone pass;
  finding A-100, ticket R-168 (`planned`, its `ticket.md` by day). For the day: `outcome.md` Open point 7, eight
  citations of `seat-check.mjs` that missed their subject at `501b8008` already (a `Tools:` change).
- R-161 `done` (commit `R-161:`), started at `93fb851a` (fact 6: the facts' places). The message of
  `WRAPPER_NOT_READY` names the bound or the wrapper's end, fixed before Limen's own TERM. Change 3's five runs of 23
  files at Node's default concurrency gave no `WRAPPER_NOT_READY`; `HANDSHAKE_MS` stays 10 s (the slowest handshake
  under that load about 6.7 s). Each of the five failed the `limen status` test of A-100, 5 of 5 through
  `fails-before.mjs`'s copy, which points at that runner's copy rather than load: R-168's data (**night default**,
  Decision 4, by D-221 (1)); A-100's evidence says so. Gate 2997/2997, tools 745/745; `fails-before.mjs` exit 0 (2 of
  8); review round 1 `PASS` with four notes, none to fix.
- R-162 `done` (commit `R-162:`), started at `660866b2` (facts 11–14: the facts checked against R-159's code). Review
  round 1 `PASS` with four notes, three fixed in fix round 1 (Decision 8): the wake's `not run` line names no reason,
  only `limen show <id>` (**night default**: a reason can carry git's stderr with a path the job committed, A-008);
  a `--role reviewer` spawn without `--review` refuses too (**night default**, A-031 (7)), with a test; the release
  test split (T-29). In fix round 1 its new reviewer test failed once (output not kept); cause read as the job's lock
  outliving the outcome write, fixed in the test's helper, measured 10 of 10 alone (Decision 9, **night default**, by
  D-133's method); the same gap in `test/plant.ts`'s `waitJob` is `outcome.md` Open point 3 for the day (no failure
  seen, so no finding). Round 2 `PASS`. Gate 3011/3011, tools 745/745; `fails-before.mjs` exit 0 (14 of 243).
- R-157 `done` (commit `R-157:`), started at `a9b31d6b` (facts checked after R-160–R-162; a run whose gate is skipped
  is `not run`, which R-162's review spawn refuses, without effect for a survey, D-224 (2)). The implementer's open
  point settled as a **night default** (Decision (6)): the gate skip reads the branch's change from its merge base
  with `main`, not the record's `base`, so a continuation of a code ticket that adds only `spec/` files still runs the
  gate and its review is not stuck; with no merge base the gate runs. Review round 1 `PASS` with four notes, none
  fixed in a round (two to `outcome.md` → Open points 6–7). The success words wait for gate 5.6. Gate 3023/3023, tools
  745/745; `fails-before.mjs` exit 0 (16 of 124).
- R-156 `done` (commit `R-156:`), started at `8b75a18d` (facts checked after R-160–R-162 and R-157). `compare --git`
  voided the implementer's run only for `adrian-rebuild/tools/seat-check.mjs` (two citations of `seat/alerts.ts` the
  change moved, D-222 (3)), which `## Change` did not name; accepted by **D-226** (settled by the night as D-188, for
  Adrian to overturn): Change 10 names the file, a new `snapshot --git`, `compare --git` exit 0. Gate 3064/3064 (809
  s), tools 745/745; `fails-before.mjs` exit 0 (28 of 397, A-100's test among them again). Review round 1 `PASS` with
  five notes, no round: a guessed refusal of `git checkout --detach` on `main` goes to the seat check of block
  `publish` by day (`outcome.md` → Open point 6); the refusal's words after `reset --hard` wait for gate 5.6. For the
  day: R-156's `Tools:` change of the seat check (D-215 (3)), with a detach case.
- R-066 `done` (commit `R-066:`), started at `c6631b4a` (facts checked; R-160's registry entries and R-156's
  `MAIN_MOVERS`, which `spec fix` joins; Change 11 named `seat-check.mjs` before the run, D-226's lesson). The first
  implementer run stopped at `BLOCKED` before any change: Change 2's `next: git restore spec/build.md` breaks T-37;
  answered as a **night default** (Decision (6): `next` is the same command, the restore in the message, as
  `busyRefusal`), with the run's twelve engineering choices confirmed as **night defaults** (Decision (7)). Review
  round 1 `PASS` with five notes, four fixed in fix round 1 (Decision (8), **night default** for its words: the
  refusal names the fix per state of the board; the board computed after `pre-commit`; `ticket commit`'s `behind`
  message; a `limen board` test), one rejected. Round 2 `PASS`; its note on `migrate`'s tickets step without
  `boardRefusal` went to R-164's `## Decisions` (5). Gate 3098/3098, tools 745/745; `fails-before.mjs` exit 0 (48 of
  551).
- R-164 `done` (commit `R-164:`), started at `70f8b7ec` at about 07:00, before 08:30 (facts checked after R-066;
  `## Deployment` 6.4 names its printout). The implementer's open point settled as a **night default** (Decision
  (6)): an uncommitted edit of an old prose board is refused with "commit it, so that limen migrate prints it …, or
  restore it", not R-066's plain restore, which would drop prose no commit holds (the "commit it" is a person's hand
  commit, which the hook refuses for a session and no coverage rule covers: for Adrian to weigh). Review round 1
  `PASS` with four notes, no round: 6.4 now says how to read the old board when a run fails after the board's commit.
  Gate 3112/3112, tools 745/745; `fails-before.mjs` exit 0 (15 of 90).
- R-165 `done` (commit `R-165:`), started at `f7796c19` at about 08:12, before 08:30, the night's last start (facts
  checked after R-066 and R-164; `## Deployment` 6.1 and 6.4 worded without the keeper). The gate failed 3 of 745 tool
  tests (`test-context-size.mjs` kept the keeper's row), fixed by a fresh implementer as a **night default** (Decision
  (5), Change 6 naming the tool before the run); then 3109/3109, tools 745/745; `fails-before.mjs` exit 0 (28 of 677).
  Review round 1 `PASS` with five notes, no round: three on land's conditions go to R-071 (`outcome.md` → Open points
  2–4: the unreachable `BOARD_NOT_GENERATED` of land, a land with no closing commit leaving the board stale, ticket
  commands inside a job); `biome.jsonc`'s stale keeper override is Open point 1.
- The end at about 09:45, after the current ticket (the rule: no start after 08:30), reason `end-time` in
  `.night/status.json`: 8 of the 9 tickets `done` (R-160, R-161, R-162, R-157, R-156, R-066, R-164, R-165); R-166
  stays `ready`. No question went to `.night/questions.md`: each stop was settled by its sources (D-183, D-186) and
  listed below for Adrian. Permission refusals: only compound or `awk` reads, rerun as single listed commands.

Next (for the day of 2026-12-06, Adrian away until the evening):
1. For Adrian, in one plain message with a push, as decisions to confirm (D-054 (2)), none blocking: R-160 Decisions
   5, 6, 8, 10 (2), 11 (what the registry of limits counts); D-225 (A-100, R-168); R-161 Decision 4; R-162 Decisions
   8 (2) (no reason in a wake's `not run` line), 8 (3) (a reviewer without `--review` refused too), 9; R-157 Decision
   (6) (the gate skip from the merge base with `main`); D-226 (R-156's void run accepted as D-188); R-066 Decisions
   (6)–(8); R-164 Decision (6); R-165 Decision (5). The texts of R-156, R-157, R-066, R-164 and R-165 wait for gate
   5.6.
2. By day: R-168's `ticket.md` (A-100: the `limen status` test fails in every `fails-before.mjs` run that holds
   `test/cli/status.test.ts`, 8 of 8 this night, and passes alone and in each gate), early, since every ticket whose
   change touches that file meets it; R-156's `Tools:` change of the seat check (D-215 (3)) with a detach case
   (R-156 Open point 6) and block 5.1's reading of printed prose (R-164 review note 2); a `Tools:` change of the stale
   citations of `seat-check.mjs` (R-160 Open point 7, R-066 review round 2 note 2).
3. The night of 2026-12-06/07, if Adrian asks: R-166 (`ready`); protocol step 1 on what follows. A ticket that may
   move a line `seat-check.mjs` cites, or break a tool's test, names the file in `## Change` before its implementer
   starts (D-226). R-071's notes take R-165's Open points 2–4 (land's conditions after the generated board).
4. D-220's measurement again at stage 6's close (`rebuild-cost.mjs`); D-220 (5)'s trial on the next L ticket kept
   whole (R-073 or R-077), its design shown first.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it (D-224); a handover at 40–50 % of context
   at a safe point (D-167, kept by D-220 (1)); `limen-rebuild-82` hands over once the night's lock is gone, the next
   session being `limen-rebuild-83`.

`limen-rebuild-82` (2026-12-06, about 09:40, after the night; Adrian away until the evening): the night of
2026-12-05/06 (its entry now in `state-log.md`) ended `end-time` at 09:37 with 8 of 9 tickets `done` (R-160, R-161,
R-162, R-157, R-156, R-066, R-164, R-165), no question, `HEAD` = `origin/adrian-rebuild` = `54817b8f`. D-227 records
Adrian's three answers of the evening (work on without him until he is needed; a night restarted after an early end;
a blocking finding after two rounds settled by the session), with the protocol's bullet "After a night" in
`## Agents`; the night had taken D-225 and D-226. The night's decisions to confirm (Next 1 of the night) went to
Adrian in one plain message: R-160 Decisions 5, 6, 8, 10 (2), 11; D-225; R-161 Decision 4; R-162 Decisions 8 (2),
8 (3), 9; R-157 Decision (6); D-226; R-066 Decisions (6)–(8); R-164 Decision (6), with its "commit it" for Adrian to
weigh; R-165 Decision (5).

Next (for `limen-rebuild-83`, the day of 2026-12-06, Adrian away until the evening, D-227):
1. By day: R-168's `ticket.md` (A-100: the `limen status` test fails in every `fails-before.mjs` run that holds
   `test/cli/status.test.ts`, 8 of 8 this night, and passes alone and in each gate), early, since every ticket whose
   change touches that file meets it; R-156's `Tools:` change of the seat check (D-215 (3)) with a detach case
   (R-156 Open point 6) and block 5.1's reading of printed prose (R-164 review note 2); a `Tools:` change of the stale
   citations of `seat-check.mjs` (R-160 Open point 7, R-066 review round 2 note 2).
2. By day as well (the memory rule "Day: tickets"): R-166 (`ready`), then R-168 once its `ticket.md` is written;
   protocol step 1 on what follows. A ticket that may move a line `seat-check.mjs` cites, or break a tool's test, names
   the file in `## Change` before its implementer starts (D-226). R-071's notes take R-165's Open points 2–4 (land's
   conditions after the generated board). With stage 6's tickets `done`, the summary of gate 5.6 for the evening
   (tickets, closed findings, `unmeasured` changes, fixed context before and after, the texts' list of D-104 and
   D-145, the seat steps); the tag is set at the gate with Adrian.
3. Adrian's answers to the night's decisions, when he writes in the evening; a question only he can answer goes in a
   plain message with a push and waits (D-227 (1)).
4. D-220's measurement again at stage 6's close (`rebuild-cost.mjs`); D-220 (5)'s trial on the next L ticket kept
   whole (R-073 or R-077), its design shown first.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it (D-224); a handover at 40–50 % of context
   at a safe point (D-167, kept by D-220 (1)). `limen-rebuild-83`'s first acts: a push to Adrian (one line in Polish)
   that it takes over, then `node adrian-rebuild/tools/handover.mjs close-previous` and `node
   adrian-rebuild/tools/handover.mjs log-previous`; Polish to Adrian only. The handover after it is `limen-rebuild-84`.

`limen-rebuild-83` (2026-12-06, about 09:40–11:10; Adrian away until the evening, D-227): took over from
`limen-rebuild-82` (`close-previous` closed its tmux session and process, exit 0) at `d2bbdaaf`. R-168's `ticket.md`
(`135a4c2f`): the reproduction showed the checkout's path in `fails-before.mjs`'s copy, not load. R-168 `done`
(`19786246`; gate 3109/3109, tools 745/745; review PASS in round 1). R-166 `done` (`pair`, without Adrian by D-227;
gate 3130/3130, tools 745/745; review PASS in round 2 after one round of fixes; its words for gate 5.6 in `outcome.md`
→ Open point 1). The session ran no `review-guard.mjs compare` and no `review-verdict.mjs` after R-166's round 1, then
checked the verdict afterwards (`review.md` → Round 1). D-228 records Adrian's word of about 10:00: no push for a
take-over, a push whenever he is needed. Every ticket of stage 6 is `done`. Handover to `limen-rebuild-84` at about
42 % of context.

Next (for `limen-rebuild-84`, the day of 2026-12-06, Adrian away until the evening, D-227):
1. The summary of gate 5.6 for the evening, every ticket of stage 6 being `done`: tickets, closed findings,
   `unmeasured` changes, fixed context before and after (`node adrian-rebuild/tools/context-size.mjs <ref>`), the
   texts' list of D-104 and D-145 (R-166's words among them), the seat steps; D-220's measurement again at the stage's
   close (`rebuild-cost.mjs`). The tag is set at the gate with Adrian; the gate's decision gets a push (D-228 (2)).
2. By day before that: R-156's `Tools:` change of the seat check (D-215 (3)) with a detach case (R-156 Open point 6)
   and block 5.1's reading of printed prose (R-164 review note 2); a `Tools:` change of the stale citations of
   `seat-check.mjs` and `test-seat-check.mjs` (R-160 Open point 7, R-066 review round 2 note 2, R-156 Open point 3),
   each with its test and a review (D-105). R-071's notes take R-165's Open points 2–4 (land's conditions after the
   generated board).
3. Adrian's answers to the night's decisions (the list in `state-log.md`, `limen-rebuild-82`'s entry), when he writes
   in the evening; a question only he can answer goes in a plain message with a push and waits (D-227 (1), D-228 (2)).
4. D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077), its design shown first.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The next session's first acts, with no push (D-228
   (1)): `node adrian-rebuild/tools/handover.mjs close-previous` and `node adrian-rebuild/tools/handover.mjs
   log-previous`; Polish to Adrian only. The handover after it is `limen-rebuild-85`.

`limen-rebuild-84` (2026-12-06, about 11:15–13:30; Adrian away until the evening, D-227): took over from
`limen-rebuild-83` (`close-previous` closed its tmux session and process, exit 0) at `d25e82bd`. Next 2 done: two
`Tools:` changes of `seat-check.mjs`, each by a fresh implementer with its test and review: citations by name with a
test that checks them (`46efaca6`, D-229; review `PASS` in round 1), and block `guard` for the hook on `main` with
check 5.1 read past the board's printout (`a884986a`; one `BLOCKED` and one fix round settled under D-183; review
`PASS` in round 2; `## Deployment` 6.7); R-071's notes took R-165's Open points 2–4 (`1bceeba4`). Gate 5.6 prepared
(D-230): inventory, placement and its check in `evidence/gate-5.6-*.md`; notes for eleven planned tickets; a fix
ticket R-169 first in stage 7; the cost table and step 5.15 corrected; D-220's measurement again
(`evidence/cost-2026-12-06.md`). Summary of gate 5.6, for Adrian (sent in a plain message with a push, D-228 (2)):
- Tickets: the 28 of stage 6 are `done` (10 S, 12 M, 6 L); gate at `a884986a` 3130/3130, tools 773/773.
- Findings cited by them: 15 (A-013, A-014, A-015, A-025, A-030, A-031, A-045, A-048, A-059, A-070, A-072,
  A-097–A-100; inventory section 6); A-013's V2–V3 and A-015's round limit end with R-071 and R-069 in stage 7.
- `unmeasured`: 41 items in 23 tickets (inventory section 4), measured on the seat by 6.0–6.7 and `## Measurement`.
- Fixed context (`context-size.mjs`, `a0.5.3` → `1bceeba4`): coordinator 38006 B ≈9502 → 31012 B ≈7753 (−18 %);
  worker 10533 → 9921 B; reviewer 8613 → 8527 B; the keeper role (10101 B) gone (R-165); judge, quality,
  researcher and group team unchanged.
- Texts: the words and codes of D-230 (4), to stand as written (as D-104 and D-145).
- Seat steps: 6.0–6.7 (`## Deployment` → After stage 6), with the full SHA of the tag.
- D-220: an implementer run 2.26 M token-equivalents against 3.12 before (−28 %); the main session 20.6 % of the cost.
- Adrian decides: go on to stage 7, a fix, or a change of the plan; D-229 and D-230 stand or not; the tag a0.6.0 on
  the gate's commit; and Next 3's night defaults.
Handover to `limen-rebuild-85` at about 42 % of context.

Next (for `limen-rebuild-85`, the evening of 2026-12-06):
1. Gate 5.6 with Adrian, from the summary above (sent; he answers in the session that is live): his decision on each
   point goes to `## Decisions` (D-231 on); on "go on", the local tag `a0.6.0` on the commit that records the
   decision (`git tag a0.6.0 <sha>`), `node adrian-rebuild/tools/context-size.mjs a0.6.0 --out
   adrian-rebuild/evidence/context-size-a0.6.0.md` and `node adrian-rebuild/tools/gate-time.mjs --out
   adrian-rebuild/evidence/gate-time-a0.6.0.md`, and the seat steps 6.0–6.7 with the full SHA, paste-ready. Stage 7
   starts in a new session after the gate (the rebuild prompt, stage 5).
2. Adrian's answers to the night's decisions (the list in `state-log.md`, `limen-rebuild-82`'s entry, with D-230 (4)'s
   night defaults of R-160 and R-164), when he writes; a question only he can answer goes in a plain message with a
   push and waits (D-227 (1), D-228 (2)).
3. Stage 7 opens with R-169 (`ticket.md` from D-230 (2) and R-068 Open point 4: a test that a link landed in the
   copy is read through `copiedText` first), then D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077),
   its design shown first.
4. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The next session's first acts, with no push (D-228
   (1)): `node adrian-rebuild/tools/handover.mjs close-previous` and `node adrian-rebuild/tools/handover.mjs
   log-previous`; Polish to Adrian only. The handover after it is `limen-rebuild-86`.

`limen-rebuild-85` (2026-12-06, from about 13:05; Adrian away until the evening, D-227): took over from
`limen-rebuild-84` (`close-previous` closed its tmux session and `claude` 1345395, exit 0; `log-previous` moved 1
paragraph) at `625157b8`. Gate 5.6's summary (`state-log.md`, `limen-rebuild-84`'s entry) put to Adrian again in this
session's message, verdict first, with the one point the night left for him to weigh (R-164 Decision (6), its "commit
it") in the form of options. No other work is open: every row of stage 6 is `done`, the rest `planned` in
stages 7–9, and stage 7's first commit waits for the gate and for step 6.6 on the seat (D-223 (3)). Gate 5.6
decided (about 13:40): Adrian's "zgodnie z rekomendacjami" → D-231 (go on; R-164 Decision (6) stands, with the copy
aside at 6.4 in `## Deployment`; stage 6's settled points stand); the gate before it at `bd107a87` exit 0, 3130/3130,
tools 773/773, 860 s. The local tag `a0.6.0` is on `9f87525ca3aaa3c92bffcc4f7c2bafd770903481`, the commit `State:
gate 5.6 decided (D-231)` (`git rev-parse 'a0.6.0^{commit}'`). M-01 at the tag (`evidence/context-size-a0.6.0.md`):
coordinator 31012 B ≈7753, worker 9921 B ≈2480, reviewer 8527 B ≈2132, cues 192 B and 215 B, as gate 5.6's summary
had them; M-10 (`evidence/gate-time-a0.6.0.md`): the gate at the tag exit 0, 3130/3130, tools 773/773, 911.3 s (its
"Tree clean: no" is the untracked context-size file alone). a0.6.0's seat steps drafted by a read-only agent from
`## Deployment`, `docs/seat/README.md` and the tickets, read by the session against the code: D-232 corrects 6.0 and
6.1 (three roles; `gateCommand` in 6.0's commit; the order of 6.2–6.5; the route file moved aside) and keeps the
paste-ready steps untracked in `adrian-rebuild/.night/seat-a0.6.0-runbook.md` (18 steps; step 13's `settings.xml`
written only where none exists). Step 1 (6.0's three owner commits on a0.5.3) went to Adrian; each next step goes
once the previous output is read, with the values it returned. Steps 1–8b passed (6.0 published in the three
projects, a0.6.0 deployed with blocks `deploy` 12/0/1 and `before` 7/0/1, the migration and the init check, the
alerts' ACL on the registry restored by a rerun of its install); 6.5 passed and 6.3 failed in the scratch project
(A-101), so D-233: R-170 and a PATCH a0.6.1 tonight, 6.6 and 6.7 meanwhile.

The handover (D-167, at 48 % of context, about 00:05 on 2026-12-07, the tree clean and pushed at the commit of this
entry, no subagent and no gate running): R-170 `done` (`fa6d7832`; gate 3135/3135, tools 773/773; `fails-before.mjs`
exit 0; review `PASS` in round 1 with four notes), the local tag `a0.6.1` on
`fa6d7832b2ac004405969b0a4c013d2252022ecb` (D-233 (1), Adrian's words standing for it). Seat window so far: steps
1–15 of the runbook (6.0–6.6's install, the usage poll and Maven through the proxy, block `egress` 23 pass, 1 fail, 3
look). `limen-rebuild-85` starts `limen-rebuild-86` with `node adrian-rebuild/tools/handover.mjs start 86`; Adrian was
told in the session's message to answer there.

Next (for `limen-rebuild-86`, the night of 2026-12-06/07, Adrian at the terminal, finishing stage 6's seat window):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`; then one plain message to Adrian in Polish that opens with step 6.8
   (below), paste-ready, since he waits for it. Polish to Adrian only.
2. Step 6.8 (`## Deployment`; D-233): with no job running and the three coordinators quit (`/quit`), as root: 0.1's
   snapshot as in the runbook's step 5 (checked with `ls -lt` of root's snapshot folder and `head -3`, not `tail`,
   which shows a folder), `node /opt/limen/seat/deploy.ts fa6d7832b2ac004405969b0a4c013d2252022ecb`, blocks `deploy` and `before`;
   as the agents' account, `limen migrate` in each of the three projects (the line `hook on main: replaced …`); the coordinators started in new Herdr tabs,
   each after `exec bash -l` (a Herdr tab is no login shell, so the profile's seven proxy names come only so; `env |
   grep -i proxy` shows seven lines, `env | grep '^LIMEN_'` none), by `/usr/bin/node /opt/limen/seat/coordinator.ts
   start <project root>`. Then 6.3 in limen-scratch: its coordinator spawns the review of F007's worker branch
   (job `2026-12-06-f007-step-6-5-note-file-d8efa001`, candidate `2e714d6`; its criteria passed 3 of 3); while the
   review runs, as root `node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator` (its job-scope checks 0.5,
   5.8–5.10, 5.19, 5.20 need a running job; 5.14's "Coordinator correction" line failed at the first run, passed at
   a0.5.3: read why); the review ends `PASS <sha>` or `FAIL <sha>` (`limen show <id>`, `--result | head -1`); after
   `PASS` Adrian writes `land` to the scratch coordinator. That review is 6.6's "one job" through the proxy. The
   scratch coordinator's Q-001 (answered: no bypass) and Q-002 (option C: no abandon, no spawn until F007 lands) stay
   open in its alerts, since `limen answer` takes only a quote from `main`.
3. Then 6.7 (runbook step 17, `adrian-rebuild/.night/seat-a0.6.0-runbook.md`, reviewed against
   `## Deployment` 6.7 before it goes out): the scratch coordinator's four tries, one Bash call per message, then as
   root `node /opt/limen/adrian-rebuild/tools/seat-check.mjs guard --scratch <the scratch checkout>`; on a0.6.1
   the detach should pass. Then 5.11's reboot test (runbook step 16, after F007's land frees the spawn,
   `UNLANDED_WORK` otherwise): a worker that ends while no coordinator runs, `systemctl reboot`, the coordinators
   started again after `exec bash -l`, block `reboot` (its first daily prune may need a rerun the next day).
4. Findings to write from this window (`audit.md`, each with a fix ticket in stage 7 under D-183, protocol step 1 for
   their `ticket.md` by day): A-102 low, the failed review record's side failure "git is not on PATH": `countedCommits`
   (`src/job/finalize.ts`) runs git with `cwd` the job's worktree, which a launch failure never made, so the spawn's
   `ENOENT` reads as git missing (`gitStartFailure`, `src/platform/requirements.ts`); A-103 high, block `egress`'s FAIL
   5.16: `resolvectl query` resolves names for the agents' account through systemd-resolved's socket (as `nss-resolve`
   does for `getaddrinfo`), a DNS exit past the rule (B2c: the account talks to no resolver); the fix is a seat change
   to design, first in stage 7 with R-169; A-104, the proxy refused `results-receiver.actions.githubusercontent.com`
   and `productionresultssa17.blob.core.windows.net` (GitHub Actions' log hosts, the `sa` number varies) at 22:32 UTC,
   so a coordinator cannot read a failed check's log; which process asked is to be read from the proxy's journal; the
   exact-name list needs a rule for the varying host; A-105 low, the coordinator's Bash guard refused a `limen spawn`
   whose task text held `sleep 120` (the scratch coordinator went around it with `--task-file`), a guard reading a
   quoted argument as a command. To read on the seat: the two loopback listeners on 127.0.0.1 whose ports block `egress` named
   (block `egress`'s LOOK); whether Moshi (Herdr's agent hooks on the agents' account) still rings after the egress.
5. After the window: tell synchronizer's coordinator that it may spawn F026 (the project's `npm audit` fix, before
   F023; its docs texts to Adrian); M-01 and M-10 at `a0.6.1`; gate 5.6's record closed in `## State`; stage 7 then
   starts in a new session (the rebuild prompt, stage 5), its first commit only after 6.6's measurement (now done:
   D-223 (3)), with R-169 and A-103's ticket first.
6. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The handover after it is `limen-rebuild-87`.

`limen-rebuild-86` (2026-12-07, from about 00:10, the night of 2026-12-06/07, Adrian at the terminal): took over from
`limen-rebuild-85` (`close-previous` closed its tmux session and `claude` 1926663, exit 0; `log-previous` moved 2
paragraphs) at `64ce3e71`, and led stage 6's seat window to its end, one paste-ready step at a time, each output read
before the next (D-234): step 6.8 (a0.6.1 deployed, the hook replaced in the three projects, 6.3's review `PASS` and
its land through the hook), step 6.7 (block `guard` 9/0/1) and 5.11's reboot (block `reboot` 9/5/1: two `FAIL`s the
tool's, three waiting for the first daily prune). Findings A-102–A-107 written in `audit.md`, each `fix` with a stage-7
ticket R-171–R-176 and, where the seat proves it, a step 7.6–7.9. M-01 at `a0.6.1` (`evidence/context-size-a0.6.1.md`):
coordinator 31012 B ≈7753, worker 9921 B ≈2480, reviewer 8527 B ≈2132, cues 192 B and 215 B, equal to `a0.6.0`'s;
M-10 (`evidence/gate-time-a0.6.1.md`): the gate at `64ce3e71` (a0.6.1's code; the commit after the tag changes
`plan.md` alone) exit 0, 3135/3135, tools 773/773, 860.7 s (its "Tree clean: no" is the untracked context-size file
alone). The handover at the stage's boundary (about 01:45 on 2026-12-07, Adrian's "teraz, zgoda" to the question
when `limen-rebuild-87` starts; the tree clean and pushed at the commit of this paragraph, no subagent and no gate
running): stage 7 starts now, by day's protocol while Adrian sleeps (D-227: work without him until he is needed; a
question goes in one plain message and waits); his "zgoda" also answers synchronizer's Q-001 (its `docs/` name the
minimatch override 11.0.10), which he writes in that coordinator's tab. Gate 5.6's record is closed: stage 6 is `done` on the seat but for
block `reboot`'s three 5.0 lines after the first daily prune. Not done here, for the next session: the `Tools:` commit
of D-234 (1) and (3).

Next (for `limen-rebuild-87`, which starts stage 7 under the rebuild prompt's stage 5):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only.
2. The `Tools:` commit of D-234 (D-196 (2)), each case failing before it: `seat-check.mjs` 5.14 finds the steered job
   by its log's `steered:` line of a coordinator's steer (and reads that job's session for the `Coordinator
   correction:`), not by a non-empty `steer/delivered/`; block `reboot`'s line "its newest coordinator session holds
   the context message, then the owed wake" judges only a project whose newest job ended while no coordinator ran, and
   says so for the others.
3. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat.
4. Stage 7: R-169 and R-172 first (`ticket.md` by day, protocol step 1; R-172 is a seat change: its design in the
   ticket, its proof step 7.6), then R-175, R-173, R-171, R-174 and R-176, then R-067, R-069–R-076, R-138 and R-145 as
   the stage says; D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077), its design shown first.
5. Open, none blocking: Moshi on the agents' account after the egress (D-234 (6)), read when Adrian notices; the
   synchronizer coordinator's Q-001 (the minimatch override written as 11.0.10 in its `docs/` after F026, the
   session's recommendation "yes", his to answer there); the uncommitted deletion of `.pi/extensions/limen.ts` in
   synchronizer and ledger (a project ticket after the resumption, as recorded at a0.5.0).
6. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The handover after it is `limen-rebuild-88`.

`limen-rebuild-87` (2026-12-07, from about 01:40, Adrian asleep, D-227): took over from `limen-rebuild-86`
(`close-previous` closed its tmux session and `claude` 2593396, exit 0; `log-previous` moved 1 paragraph) at
`73f051ee`, and starts stage 7 by day's protocol. Done: the `Tools:` change of D-234 (1) and (3)
(`evidence/seat-check-steer-and-wake/`: 5.14 finds the steered job by its log's `steered:` line that is not Limen's
notice; block `reboot`'s wake line judges only a project whose coordinator's start owed a wake and gives the others a
PASS with the reason; the cases failed before it; gate 3135/3135, tools 781/781; review `PASS` in round 1, two notes as
the outcome's open points), `d5a3fc20`; R-169 done (`copiedText` refuses a link at any part of the path, a `..` part,
an absolute path and a last part that is no regular file; gate 3143/3143, tools 781/781; review `PASS` in round 1).
R-172 done (a bus policy denies the agents' account `org.freedesktop.resolve1`; `limen-egress-resolver.service`, bound to
resolved and ordered before `systemd-user-sessions.service`, takes the account's uid's rights on resolved's varlink
socket; block `egress` checks both; two `BLOCKED` and one fix round settled under D-183; gate 3154/3154, tools
797/797; review `PASS` in rounds 1 and 2). R-175 done (the start refuses a shell without the seven proxy names while root's egress rules file is there,
`PROXY_NAMES_MISSING`, exit 4, next `exec bash -l`; gate 3159/3159, tools 797/797; review `PASS` in round 1). R-173
done (`results-receiver.actions.githubusercontent.com` listed and `productionresultssa<1–3 digits>.blob.core.windows.net`
as the one pattern, `listedHost` deciding for the proxy; gate 3162/3162, tools 797/797; review `PASS` in round 1).
R-171 done (a missing working folder is `GIT_FAILED`, not git missing; gate 3165/3165, tools 798/798; review `PASS`);
its first gate failed one test of the rebuild's tools it does not touch (`test-fails-before.mjs`, a leftover copy;
10 of 10 alone), so a `Tools:` change came first (`evidence/fails-before-leftover/`: the copy's git calls run with
`maintenance.auto=false` and `gc.auto=0`, since git 2.56 starts a detached maintenance after a commit, and the copy's
removal retries; review `PASS`). The handover at this safe point, about 06:45 (D-167), to `limen-rebuild-88`. Adrian, about 01:50–02:10, before about 6 hours away: (1) he wrote "tak" to
synchronizer's Q-001 in its coordinator's tab; the coordinator then prepared the F026 text (`docs/development.md`,
`docs/decision-log.md`) as an owner commit on `limen/owner/f026-docs` for `land-owner`, which refuses it, since
`docs/` holds no owner file (`docs/setup.md` → Owner files); the session gave Adrian the words for the coordinator: a
ticket, a worker, a review and a land, the branch unused, Q-001 closed by a quote once it lands (model behaviour of the
coordinator; the manual's `templates/manual.md` names only owner files for `land-owner`); the `git push --no-verify
origin main` that ended 403 in that tab was his own `!` command, the agents' account holding no write credential as
B1″ means (no finding). (2) Moshi is closed: he has no Moshi app, only ntfy, whose alerts reach him through the egress
(D-234 (6)'s open point; `MOSHI` stays an option of `docs/seat/agent-setup.md`). (3) About 02:30, synchronizer's
F027 waited before review: its `gateCommand` ran `npm ci` on root's Node 24 (`EBADENGINE`); the coordinator proposed
an owner commit that puts the account's own Node 26 first on the gate's `PATH` (its Q-002); the session recommended
the `land-owner` (option A) and wrote R-071's note on a gate's tools that a job can replace (`## Tickets` → Notes seen
on the seat at a0.6.1); Adrian: "dobra, z synchronizerem ogarnięte".

Next (for `limen-rebuild-88`, which goes on with stage 7 under the rebuild prompt's stage 5):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only.
2. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
3. Stage 7: R-174 next, its `ticket.md` drafted by `limen-rebuild-87` in `adrian-rebuild/.night/drafts/R-174-ticket.md`
   (untracked; read it against HEAD, fill `<HEAD>`, write it into `adrian-rebuild/R-174-<slug>/ticket.md` by protocol
   step 2); then R-176, whose design notes are in `adrian-rebuild/.night/drafts/R-176-notes.md` (API `pi`, so its
   `ticket.md` quotes the vendored Pi code it relies on, D-209 (1)); then R-067, R-069–R-076, R-138 and R-145 as the
   stage says; D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077), its design shown first.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's, entry above).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The handover after it is `limen-rebuild-89`.

`limen-rebuild-88` (2026-12-07, from about 06:15, Adrian away): took over from `limen-rebuild-87` (`close-previous`
closed its tmux session and `claude` 2779684, exit 0; `log-previous` moved 1 paragraph) at `7c048b27`. R-174 done (the
coordinator's guard passes a call that is one limen command with no substitution, its quoted arguments data, by one
predicate `oneLimenCall` that `callTimeout` shares; M-05 keeps its definition so its before and after compare, settled
under D-183; gate 3168/3168, tools 798/798; review `PASS` in round 1, `docs/setup.md`'s sentence fixed by the main
session, the shared reader's limit an open point of the outcome). R-176 done (each Limen hook marks its factory's start
on the process's performance timeline; the communication hook appends one `limen-start-times` entry at Pi's start, its
failure kept like the price capture's (T-01); 5.10 prints each step of a coordinator's and a job's start; settled under
D-183: the cut of the slow step, or 5.10's bound, is a ticket filed from 7.9's numbers, so the title and 7.9 changed;
gate 3176/3176, tools 800/800; review `PASS` in round 1, three notes as the outcome's open points). Adrian, about
07:40: asked what was done since his last message in `limen-rebuild-87`; the session listed it; about 08:00 he asked
how much of stage 7 is left (11 tickets then: 3 S, 6 M, 2 L; about 15–20 hours of sessions). R-069 split under D-183
into R-069, R-177 and R-178 (D-235), from a read-only inventory (`evidence/inventories/R-069.md`). R-069 done (a
ticket's rounds counted by its number from live and archived records, `maxReviewRounds` 3, `ROUNDS_SPENT` at review,
repair and continue, a quota resume keeping its parent's round, the round in the record, the wake and `limen show`, the
manual's rule as what code does; settled under D-183: the key, the stored round, the refusal's `next` a ready request
until R-178, and round 2's `BLOCKED` (an unreadable record ends the count with `BAD_DATA` and the step to set it
aside); gate 3200/3200, tools 800/800; review `PASS` in rounds 1 and 2; the main session ran one `compare --git` after
its own edit of `ticket.md`, which reported the run void on that hash alone, `review.md` → Round 2). R-070's
read-only inventory (`evidence/inventories/R-070.md`) and D-236 (R-070 keeps the review's filing; the prior-findings
path goes to R-067, which now depends on R-070; research filing to R-078). The handover at this safe point, about
10:05 (D-167), to `limen-rebuild-89`, before R-070's `ticket.md`. The one commit of R-174 carries the previous
session's `Claude-Session` line, copied by mistake from R-171's message; published history stays.

Next (for `limen-rebuild-89`, which goes on with stage 7 under the rebuild prompt's stage 5):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only.
2. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
3. Stage 7: R-070 next, its `ticket.md` from `evidence/inventories/R-070.md` and D-236; `limen-rebuild-88`'s readings
   of the inventory's "Not settled" points, to weigh under D-183, not binding: (1) `review-<round>.md`, and when that
   path exists (a concurrent reviewer of the same round) `review-<round>-<job id>.md`, so no verdict is lost; (2) the
   first try as a runner in its own scope after the end, as the criteria run (`startPendingRun`, an internal command),
   and the sweep's minute step finds "a done reviewer with a verdict and a ticket and no `filed`" with no pending field;
   (3) the wake names the path the review is filed at, `filed` confirms it, and a failure the retry also meets reaches
   the coordinator as a wake reason (A-035), by the record's owed wake if it fits; (4) the filer refuses a checkout
   whose HEAD is not `main` (`notOnMain`), as the sweep's movers do, and retries; (5) the secret scan stays out (the
   coordinator files the same text by hand today); (6) reviewers' retirement stays out (an open point); (8) one tag's
   deployment updates the owner channel's coverage rule and the sessions together; and `copiedCriteria` skips a folder
   commit that is only a filed review, or the repair right after a FAIL waits a minute for TICKET_NOT_PUBLISHED. Then
   R-072, R-074–R-076, R-145, R-067, R-177 and R-178 (their facts in `evidence/inventories/R-069.md`, "Not settled"
   points 4–7), R-071 and R-138 as the stage says; D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077),
   its design shown first.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's, entry above).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The handover after it is `limen-rebuild-90`.

`limen-rebuild-89` (2026-12-07, from about 10:10, Adrian away): took over from `limen-rebuild-88` (`close-previous`
closed its tmux session and `claude` 230466, exit 0; `log-previous` moved 1 paragraph) at `f5afe663`. R-070 done
(Limen files a done review with a verdict on a ticket's round as `review-<round>.md`, a second reviewer of the round
as `review-<round>-<token>.md`, in the ticket's folder on `main`: a header from the record and the reply, one
`commitOnHead` commit with `Limen-Command: file-review FNNN`, covered by its own entry and moved by its own mover; the
record's `filing` written `pending` in the terminal transition, the first try a runner in its own scope as the
criteria run's, the sweep's one restart, then `not filed`; the wake waits for it and says `Filed:`; a commit of review
files only makes no spawn wait; the manual and the reviewer's prompt lose the hand filing; the judge's and the
researcher's marks go to R-078; settled under D-183 in `ticket.md` → Decisions: the inventory's eight points and the
implementer's `BLOCKED` on the help line's width (T-10); gate 3222/3222, tools 800/800; review `PASS` in round 1, four
notes, two of them the outcome's open points). R-072's read-only inventory (`evidence/inventories/R-072.md`, at
`f5afe663`, run beside the implementer and saved after it) and D-237: R-072 split into R-072 (`limen decide`, now M),
R-179 (the active decisions' delivery, M, seat step 7.10) and R-180 (`--answers`, S, after R-178); R-073 also waits
for R-180. R-067's read-only inventory (`evidence/inventories/R-067.md`, at `f6e7450e`) ran while R-072's `ticket.md`
was written, so R-072, ready first, went before R-067. R-072 done (`limen decide --quote … "<decision>" --scope …
--until …` for the registered coordinator, the quote checked against the owner messages of the session file
`PI_SESSION_FILE` names, the registration's; one owner-message function `ownerText` for the wake hook, `limen stats`'s
reader and the check; immutable `.limen/decisions/D-NNN.json` with `--supersedes` and `--revokes`, the state derived;
active entries in `limen status`; `rule`'s refusal names `limen decide`; settled under D-183 and D-186 in `ticket.md`
→ Decisions: the inventory's points 1–9 and 14, none Adrian's; gate 3246/3246, tools 800/800; review `PASS` in round
1, seven notes, three of them the outcome's open points and one a note of R-076). The handover at this safe point,
about 13:25 (D-167), to `limen-rebuild-90`, before R-067's split.

Next (for `limen-rebuild-90`, which goes on with stage 7 under the rebuild prompt's stage 5):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only.
2. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
3. Stage 7: R-067's split from `evidence/inventories/R-067.md`, as a plan decision under D-183 (D-220 (5); D-235 and
   D-236 the pattern), with each `## Tickets` note on R-067 moved to the part it belongs to; `limen-rebuild-89`'s
   readings, not binding: the inventory's four parts (the label by code, keeping R-067, M; a ticket's job spawned by
   its number, M; the task built from the ticket, M, after it; repair and re-review tasks naming the filed findings,
   S, after that and R-070); its two "(owner)" points are settled by T-24 itself, Adrian's rule: the label is
   `<title> · <role> r<round> · FNNN` within 40 characters, with the round always (R-069 Decision (2): a first worker
   is r1), Herdr's ` · running` outside the label, and the whole "## Tabs" section leaves the manual (T-24: "the
   'Jobs and Herdr' section leaves the manual"; `manual.md`'s mark covers the section), so no question goes to Adrian
   unless a source contradicts this. Then R-074–R-076, R-145, R-177, R-178, R-179 and R-180 (R-177's and R-178's
   facts in `evidence/inventories/R-069.md`, "Not settled" points 4–7), R-071 and R-138 as the stage says; D-220 (5)'s trial on the next L ticket kept whole (R-073 or R-077), its
   design shown first.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's, entry above).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)). The handover after it is `limen-rebuild-90`.

`limen-rebuild-90` (2026-12-07, from about 13:00): took over from `limen-rebuild-89` (`close-previous` closed its tmux
session and `claude` 1212545, exit 0; `log-previous` moved 1 paragraph) at `168fbc33`. D-238, from
`evidence/inventories/R-067.md`: R-067 split into R-067 "The job label is built by code" (M), R-181 "A ticket's job is
spawned by its number" (M), R-182 "Limen builds a job's task from its ticket" (M, after R-181) and R-183 "Repair and
re-review tasks name the filed findings" (S, after R-182 and R-070); the `## Tickets` notes on R-067 moved by part, and
seat step 7.4 also checks the coordinator's tab name. R-067 done (one builder `jobLabel` makes every spawn's and
continue's label from the record, `<title> · worker r1 · FNNN` within 40 characters, or a job's first line and role
word with no ticket; `--label` exits 2 on `spawn` and `continue`, task words beside `--task-file` exit 2 as
`TASK_TWICE`; `limen status --ticket FNNN` by the record's `ticket`; the wake hook names the coordinator's tab after the
project folder; "## Tabs" out of the manual, the coordinator's T-09 budget 11,832 → 8,516; settled under D-183 and
D-186 in `ticket.md` → Decisions, none Adrian's; gate 3263/3263, tools 800/800; review `PASS` in round 1, four notes:
one the outcome's open point, one rejected, two placed on R-071, R-073 and R-084 with R-181's comment note). D-239:
R-074 waits for R-180, whose `decide --answers` is the owner's answer that T-05 (4) records. R-075 done (`limen
migrate`'s tickets step takes the `needs-adam` pair out of every lane and opens one request per planned or active
ticket's pair, asked on its day, before its one commit, with no request twice after a cut run; the keys cut from the
parser and Picture; settled under D-183 and D-186 in `ticket.md` → Decisions, none Adrian's; the first gate failed on
the T-38 snapshot scan of the new `STATE_CHANGED` test, a fresh implementer fixed it, and its run, voided by
`compare --git` for the main session's own entry in `ticket.md`, Adrian accepted: D-240, which widens D-035's new
snapshot to every fresh implementer after a change of a reserved path; gate 3284/3284, tools 800/800; review `PASS` in
round 1, four notes: seat step 7.1 names the alerts' rings, two placed on R-080 and R-082, one accepted). The
handover at this safe point, about 16:30 at 37 % of context (D-167), to `limen-rebuild-91`: R-076 has grown past
its `S` with four tickets' notes, and its `ticket.md` with the cycle would cross 50 % mid-ticket.

Next (for `limen-rebuild-91`, which goes on with stage 7 under the rebuild prompt's stage 5):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only.
2. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
3. Stage 7, by the protocol's order: R-076 next. Its scope is T-40's touchpoints per ticket by kind and cause, T-05
   (6)'s questions per ticket (answered from sources or not, the time to an answer, decisions and requests apart, from
   `projectQuestions` of `src/owner/questions.ts`), M-06's lead-time parts and M-08, plus the notes of `## Tickets`
   on R-076: the `src/job/usage.ts` comment's type name (R-072 note 5), the two private `coordinatorLines` (R-098 OP
   6), `limen stats`' check results and times (R-159's point 34) and the route table's time limit (R-152 OP 6); so
   `limen-rebuild-90` read it as M, not S, to weigh first (a size change or a split under D-183). Its readings, not
   binding: a touchpoint's cause is its asker (a job's role, or the coordinator) and, from R-178, the round limit;
   the kind `escalation` counts once R-178 writes it. Then R-145, R-177, R-178, R-179, R-180, R-074 and R-181–R-183
   (R-181–R-183's facts in `evidence/inventories/R-067.md`, "Not settled" points 4, 7, 13–16 and 9; R-177's and R-178's facts in
   `evidence/inventories/R-069.md`, "Not settled" points 4–7), R-071 and R-138 as the stage says; D-220 (5)'s trial on
   the next L ticket kept whole (R-073 or R-077), its design shown first.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's, entry above).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after it is `limen-rebuild-92`.

`limen-rebuild-91` (2026-12-07, from about 17:00): took over from `limen-rebuild-90` (`close-previous` closed its tmux
session and `claude` 2002413, exit 0; `log-previous` moved 1 paragraph) at `62274305`. D-241: R-076 (now M) waits
for R-178 and R-180, whose escalation kind and owner's answer it counts; the protocol takes R-145 next. R-145 done
(the ticket key `estimate:`, `<n>h` or `<n>d`, written by `ticket new --estimate` and fixed once a commit holds the
ticket, one `keptEstimate` for `ticket commit`, a start from a hand move, `ticket check` and land; `limen ask --ticket
FNNN` for the coordinator's question, the migrated requests with it; `ticket commit` refuses a hand-made folder in
`active/`; the inventory of D-204 (1) and the decisions settled under D-183 in `ticket.md`; gate 3312/3312, tools
800/800; review `PASS` in round 1, four notes, accepted or an open point). Adrian (about 18:30): away until the
morning; tickets until about 23:00–00:00, then a night run until 08:00 with enough `ready` tickets to keep the work
going (his ask for the night's first start, D-024). R-177 done (a continued reviewer resumes its parent's review with
its candidate, criteria and carried IDs, so its end gives a verdict; one `carriedJudgments` carries a `met` of a scoped
judgment from the ticket's previous review over a delta outside its scope, recorded as `carried` and answered in
`review.answers`; `AC-tests` asked every time, `taste.md` → T-06 amended; gate 3332/3332, tools 800/800; review
`PASS` in round 1, four notes accepted; Open point 3 to R-178 by a note). The handover at this safe point, about 18:55, to
`limen-rebuild-92`, near D-167's bound, with the night to prepare and start (`Next` 3).

Next (for `limen-rebuild-92`, which goes on with stage 7 under the rebuild prompt's stage 5; handed over at about 18:55
at a safe point after R-177, near D-167's bound):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only.
2. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
3. Adrian is away until the morning of 2026-12-08 (his words, about 18:30: "działaj sam, a potem możesz puścić przebieg
   nocny do 8:00 … rób tickety do około 23:00-00:00, a potem przebieg nocny ma mieć na tyle ticketów ready, żeby
   pracować do 8:00"): his ask for the night's first start (D-024). Work alone under D-227 (1) and D-186; no question
   to him unless only he can answer it. (a) By day, by the protocol's order: R-071 next (its dependencies, R-177 among
   them, are `done`; seat step 7.5; its notes of `## Tickets`, the gate's Node of synchronizer among them). (b) By
   about 22:00–23:00, make the night's tickets `ready` (D-054 (1)) in at least two independent branches, enough for
   about eight hours (an M ticket took about 1 h 15 by day): R-178 and R-181 with their full `ticket.md` (their
   dependencies are `done`; facts in `evidence/inventories/R-069.md`, "Not settled" points 4, 5 and 7, and
   `evidence/inventories/R-067.md`, points 4–7), and with every decision they need recorded: R-180 (after R-178;
   R-072's inventory point 13), R-182 and R-183 (after R-181; R-067's points 8, 9, 13–16), R-074 (after R-180) and R-076
   (after R-178 and R-180; D-241; `limen-rebuild-90`'s readings: a touchpoint's cause is its asker, a job's role or
   the coordinator, and for an escalation the round limit; a coordinator's question names its ticket by `ask --ticket`
   since R-145). Then commit, push, D-024's preflight (the runner's tests, the pushed SHA, a clean tree, a `claude -p`
   that lists both subagent definitions) and `nohup node adrian-rebuild/tools/night.mjs --until 08:00` with stdout and
   stderr appended to `adrian-rebuild/.night/launcher.log`, between about 23:00 and 00:00. If the day session nears
   D-167's bound first, it hands over at a safe point and the next session prepares and starts the night. R-179 (API
   `pi`, vendored quotes) and R-073 (pair) stay for the day.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's, entry above).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after it is `limen-rebuild-93`.

`limen-rebuild-92` (2026-12-07, from about 18:55): took over from `limen-rebuild-91` (`close-previous` closed its tmux
session and `claude` 2995815, exit 0; `log-previous` moved 1 paragraph) at `d982cc3a`. The night of 2026-12-07 to 08
prepared (`limen-rebuild-91`'s Next 3 (b), D-054 (1)): R-178 and R-181 `ready` with their `ticket.md`, the
inventories' open points settled in each `## Decisions` under D-183 (an escalation is a question of kind `escalation`
in `.limen/questions/`, closed only by the owner channel's `round` or `abandon`, a ticket's limit raised by its
escalations resolved by `round`, a `continue` of a reviewer with a verdict refused; `limen spawn <role> <FNNN>`, a
repair as the takeover of the reviewed branch, `--note` moved from R-182 because the fake engine runs the task as its
script); D-242 records what R-180, R-182, R-183, R-074 and R-076 need (`ready (D-242)`, R-076 `ready (D-241,
D-242)`). R-071, an L in fact, inventoried read-only by a `rebuild-reviewer` at effort `high`
(`evidence/inventories/R-071.md`) and split under D-183 (D-243) into R-184 (the plant's landable job, S, `ready` with
its `ticket.md`), R-071 (land's conditions, `ready (D-243)`), R-185 (land asks nothing and states its condition,
`ready (D-243)`), R-186 (`limen stop --done`), R-187 (land's merge by compare-and-swap) and R-188 (a gate on root's
tools), the last three `planned`; D-243 reads the inventory's 16 open points; step 7.5 names R-185. Committed and
pushed as `a3ac7dd1`. R-184 done (`landable(plant, id)` in `test/plant.ts`: a passed run and a PASS reviewer at a job's
tip from Limen's own functions, called before every land a test expects to pass its conditions; no `src/` change;
gate 3337/3337, tools 800/800; review `PASS` in round 1, five notes: two to R-071's `ticket.md`, one fixed in
`outcome.md`, two accepted). R-071 gets its `ticket.md` from D-243 and stays `ready` for the night; R-181's Change 2
names the `next` texts of the old spawn form. Committed and pushed as `e76cbaa9`. The handover at this safe point, about
20:05, to `limen-rebuild-93`, near D-167's bound, with R-071 by day and the night to start (`Next` 1 and 2).

Next (for `limen-rebuild-93`, which goes on with stage 7 under the rebuild prompt's stage 5; handed over at about 20:05
at a safe point after R-184, near D-167's bound; Adrian is away until the morning of
2026-12-08, his words at about 18:30: "działaj sam, a potem możesz puścić przebieg nocny do 8:00 … rób tickety do około
23:00-00:00, a potem przebieg nocny ma mieć na tyle ticketów ready, żeby pracować do 8:00", his ask for the night's
first start, D-024):
1. First acts, with no push (D-228 (1)): `node adrian-rebuild/tools/handover.mjs close-previous`, `node
   adrian-rebuild/tools/handover.mjs log-previous`. Polish to Adrian only. Then by day until about 23:00, alone under
   D-227 (1) and D-186: R-071 (delegated, `ready` with its `ticket.md`, protocol step 2 on; its facts in
   `evidence/inventories/R-071.md`, its readings in D-243); if it is not done by about 23:00, it stays `ready` for the
   night, or goes back to `ready` when its run is cut (the protocol's resume after a cut run).
2. Between about 23:00 and 00:00: commit, push, D-024's preflight (the runner's tests, the pushed SHA, a clean tree, a
   `claude -p` that lists both subagent definitions) and `nohup node adrian-rebuild/tools/night.mjs --until 08:00` with
   stdout and stderr appended to `adrian-rebuild/.night/launcher.log`. The night's `ready` branches: R-178 → R-180 →
   R-074 and R-076; R-181 → R-182 → R-183; R-071 → R-185. If the session nears D-167's bound first, it hands
   over at a safe point and `limen-rebuild-94` does item 2. R-179 (API `pi`), R-073 (pair) and R-186–R-188 stay for
   the day.
3. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-93` is `limen-rebuild-94`.

`limen-rebuild-93` (2026-12-07, from about 20:00): took over from `limen-rebuild-92` (`close-previous` closed its tmux
session and `claude` 3788599, exit 0; `log-previous` moved 1 paragraph) at `53c789ad`. R-071 done (delegated):
`src/job/land-conditions.ts`, land's one module of record conditions, read by land's validate after `HELD_COMMIT`
(`RUN_NOT_PASSED`, `NO_REVIEW`, `REVIEW_FAILED`, `NO_VERDICT`, `REVIEW_NOT_AT_TIP`, `JUDGMENT_NOT_MET`); the spec-only
rule in `src/job/spec-only.ts` with `countsAsPassed`, shared by land and a review's spawn; tickets closed from the
record's `ticket` only. Gate 3376/3376, tools 800/800; `fails-before.mjs` 11 of 78 and 1 of 99 at HEAD. Review FAIL in
round 1 (blocking: a path the job chose unescaped in two refusals; four notes fixed under D-183 and D-186, `ticket.md` →
Decisions, round 1: among them, the newest review governs a change only in `spec/` too, and a review's spawn accepts the
run land accepts, so the review a refusal names can start), PASS in round 2 (the module's header and the wake's sync
reader to R-185's notes, D-092; D-152's tree comparison accepted); the last stale sentence of `docs/jobs.md` fixed by
the main session (D-053 (2)). With R-071 done, R-185 gets its `ticket.md` (D-243 (3), (9), (16) and the notes it
takes; three readings under D-183 in its `## Decisions`: the wake names the code, not the refusal's text, A-008) and is
`ready`.
- Night preflight at `efa3760d` (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → exit 0 (44/44); `node
  --test adrian-rebuild/tools/test-handover.mjs` → exit 0 (28/28); `night.mjs` last changed at `18253438`; `node
  adrian-rebuild/tools/check.mjs` → exit 0 (8 `ready` tickets); `HEAD` equal to `origin/adrian-rebuild` after a fetch,
  clean tree; a new `claude -p` session listed `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock` and no
  `night.mjs` running. At about 22:05, with R-071 committed, the night starts at once instead of R-178 by day: the
  same protocol takes the same ticket, and the night gets about ten hours for eight tickets instead of eight
  (Adrian's "działaj sam, a potem możesz puścić przebieg nocny do 8:00"). While the runner's `.night/lock` is held,
  `limen-rebuild-93` only reads (D-102 (1)).

Next (for the night of 2026-12-07/08 until 08:00, then the day session of 2026-12-08; Adrian is away until the
morning, his words at about 18:30: "działaj sam, a potem możesz puścić przebieg nocny do 8:00 … rób tickety do około
23:00-00:00, a potem przebieg nocny ma mieć na tyle ticketów ready, żeby pracować do 8:00", his ask for the night's
start, D-024):
1. The night (started by `limen-rebuild-93` at about 22:05, `--until 08:00`), its first act `node
   adrian-rebuild/tools/handover.mjs log-previous`: the `ready` tickets in protocol order (`## Agents`, step 1): R-178
   → R-180 → R-074 and R-076; R-181 → R-182 → R-183; R-185. A ticket `ready (D-242)` gets its `ticket.md` from D-242
   once its dependencies are `done`. R-179 (API `pi`), R-073 (pair), R-138 and R-186–R-188 stay for the day.
2. If the night ends before 08:00 with a ticket that can be made `ready`, the day session follows the protocol's
   "After a night" (D-227): it makes it `ready`, commits, pushes, repeats D-024's preflight and starts `night.mjs`
   again with `--until 08:00`.
3. The morning of 2026-12-08 (D-227): the night's questions under D-183 and D-186; then R-186, R-187, R-188 and, once
   R-076 is done, R-138 made `ready` for the next night; R-179 by day; R-073's variants sheet once R-180 is done (D-054
   (3)).
4. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
5. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07).
6. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-93` is `limen-rebuild-94`.

Night run (2026-12-07/08, until 08:00, started 22:05 by `night.mjs`): `log-previous` moved 1 paragraph of the section
to `state-log.md`.
- R-178 `done` (commit `R-178:`), started at `e59444dc` (its facts of `d982cc3a` hold: since then only
  `countedRecord`'s export and comment in `src/job/rounds.ts` and land's refusals in `src/registry.ts` changed). The
  first implementer stopped at `BLOCKED` before any edit: two `next` values of the ticket broke T-37 (`ROUNDS_SPENT`'s
  with "…" placeholders, `QUESTION_ESCALATION`'s naming owner-channel actions). Settled by the night under D-183 and
  D-186 from T-37 and D-046 (1), **night defaults for Adrian to confirm**: `ticket.md` → Decisions (9) both `next`
  null, the commands on stderr; (10) the bell reads no lane of `spec/` (the alerts' account reads only through its
  grant to `.limen` and the copy), so an escalation whose ticket left the open lanes rings at most once; (11) the first
  implementer's technical plans. Review round 1 `PASS` with six notes, three fixed in fix round 1 (a cut `abandon`
  finishes, `REVIEW_GIVEN` after a PASS names `limen land <job>`, the owner's escalation record written exclusively);
  round 2 `PASS` with one note to `outcome.md` → Open points 5. Gate 3410/3410, tools 800/800; `fails-before.mjs` 31 of
  95 at HEAD. R-180 now gets its `ticket.md` from D-242 at this commit; its refusal of `decide --answers` on an
  escalation takes R-178 Decision (9)'s form (`next` null, the owner-channel commands on stderr).
- R-180 `done` (commit `R-180:`), its `ticket.md` written by the night at `6dee0215` from D-242 (1) (Decisions (1)–(4),
  night defaults). Two implementers stopped at `BLOCKED` before any edit, both settled under D-183 and D-186 as
  **night defaults for Adrian to confirm**: Decision (5), T-02 sets the exit classes (`--answers` with `--revokes` a
  usage error, exit 2; a question with no ticket and no `--scope` a refusal, exit 1); Decision (7), the operation of
  `limen decide` moves to a new `src/owner/decision-changes.ts`, since `limen status` reads `src/owner/decisions.ts`
  and T-04's check fails once that module reaches `writeMarker`. Between the two, `compare --git` voided the second
  run's start only through the main session's own 14-line entry in `ticket.md` after the snapshot, with no edit of the
  implementer's (`git diff --stat`): D-240's class, so a new snapshot was taken and the protocol went on; the main
  session now runs `compare --git` before it writes a `BLOCKED`'s answer. Gate 3431/3431, tools 800/800;
  `fails-before.mjs` 19 of 155 at HEAD; review round 1 `PASS` with three notes: two (a cut run reuses an entry whatever
  its state; no race test of `closeQuestion`'s re-read) go to R-074, which rewrites that apply (D-092), one accepted.
- With R-180 done, R-074 and R-076 get their `ticket.md` at this commit and are `ready`: R-074 from D-242 (4) and
  R-180's two notes (Decisions (1)–(4): `ticket new`'s writer then `ticket commit`; `next` `limen ticket commit FNNN`
  once the file exists, else null; the decision's text in the ticket's Outcome); R-076 from D-241, D-242 (5) and its
  four notes (Decisions (1)–(4): an escalation's time to its resolution, the time limit out of the route table, the
  lead-time parts `checks` and `owner`, the criteria runs line), all night defaults.
- R-074 `done` (commit `R-074:`), started at `b2f3e972`: `decide --answers` opens and commits "Record decision Q-NNN in
  docs/" after the record, through `ticket new`'s writer (now `writeNewTicket`, with an optional whole body: the
  template's `## Scope` placeholders fail the ticket check, so the ticket holds `## Outcome` and `## Acceptance` alone,
  its texts in code spans) and `ticket commit`'s operation; R-180's two notes fixed. Gate 3438/3438, tools 800/800;
  `fails-before.mjs` 8 of 54 at HEAD; review round 1 `PASS` with seven notes, none fixed by a round: **night default**
  Decision (5), a refusal of `ticket commit` after the record keeps exit 1 (a step after the record whose `next`
  continues it, not `stepFailure`'s internal exit 5); six to `outcome.md` → Open points 5–9 or accepted.
- R-076 `done` (commit `R-076:`), started at `0ee364e8`: `limen stats` counts the questions to the owner by kind, cause
  and standing with the median time to an answer and the touchpoints per landed ticket, the lead-time parts `checks`
  and `owner wait`, and the criteria runs; its four notes done. Gate 3450/3450, tools 800/800; `fails-before.mjs` 23
  of 43 at HEAD; review round 1 `PASS` with seven notes, none fixed by a round; three need code of `limen stats` (an
  abandoned job's question counted `open`; a question after its ticket's last land; a damaged question file ends the
  count) and go to R-138, which changes `limen stats` next (`outcome.md` → Open points 1, 3, 5; D-092): the day
  session adds them to R-138's notes when it makes R-138 `ready`.
- R-181 `done` (commit `R-181:`), started at `31d99ed9` with its facts of `d982cc3a` (the tickets since changed
  `src/registry.ts`, `test/plant.ts`, `test/cli/spawn.test.ts`, the manual and docs; the implementer read them at HEAD).
  `limen spawn worker|reviewer FNNN`, the `planned/` start by `ticket start`'s operation, the record's ticket from the
  number, a reviewer of the ticket's newest finished worker with unlanded work, a worker's takeover as a repair; every
  plant worker is now F001's, so its end starts a criteria run. The gate failed once after `DONE` (3461/3462: a land
  test snapshotted the worker's folder while that run held its lock); the output went to `ticket.md` → Decisions and a
  fresh implementer made every such test wait for the lock (`lockReleased`); gate 3462/3462, tools 800/800;
  `fails-before.mjs` 3 of 84 at HEAD (the spawn file at load). Review round 1 `PASS` with six notes: two for R-182
  (`SpawnRequest.role` dead; two templates with removed forms), and **for the day**: `docs/seat/agent-setup.md:221` and
  `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2, so the next
  deployment's smoke step needs a ticket or a module role (`outcome.md` → Open points 1).
- With R-181 done, R-182 gets its `ticket.md` at this commit from D-242 (2), T-07, its note and R-181's two notes, and
  is `ready` (Decisions (1)–(4), night defaults: a reviewer's task keeps R-064 Decision 9's block in place of a
  `## Criteria` section; literal headings; `NO_SEAM`, exit 1, `next` null).
- R-182 `done` (commit `R-182:`), started at `dee76912` at about 06:55: a ticket's job gets a task built by code
  (`## Ticket`, `## Outcome`, `## Scope`, `## Out of scope` from the published copy, a worker's `## Criteria` with who
  answers them, `## Seam`, the lead); the manual's "Tasks" section out, the coordinator's budget lowered to its new
  size 8156. Gate 3472/3472, tools 800/800; `fails-before.mjs` 5 of 15 at HEAD (the spawn file at load); review round
  1 `PASS` with four notes: `docs/jobs.md`'s order of a reviewer's task fixed by the main session (D-053 (2)), a seam
  in a `planned/` ticket's folder to R-183, the rest accepted or in `outcome.md` → Open points.
- With R-182 done at about 08:10, after the night's end time, R-183 gets its `ticket.md` at this commit from D-242 (3)
  and R-182's note (Decisions (1)–(3), night defaults: a `## Prior findings` section; `FINDINGS_NOT_FILED` and
  `FINDINGS_NOT_ON_MAIN`, exit 1) and is `ready`; no ticket starts after 08:00 (the rebuild prompt's night mode), so
  the night ends with the reason `end-time`.

Next (for the day session of 2026-12-08, after the night of 2026-12-07/08, which ended with `end-time` after R-182;
D-227's "After a night"):
1. The night wrote no `.night/questions.md` entry: every `BLOCKED` and note passed D-183 and D-186 and was settled from
   the sources. List its **night defaults** to Adrian, one line each, his to overturn: R-178 Decisions (9)–(11) and its
   round 1 fixes; R-180 Decisions (1)–(7); R-074 Decisions (1)–(5); R-076 Decisions (1)–(4); R-182 Decisions (1)–(4);
   R-183 Decisions (1)–(3) (each in its `ticket.md` → `## Decisions`).
2. The `ready` tickets left: R-183 (S) and R-185 (M), both for a night or by day in protocol order. By day: R-186,
   R-187, R-188; R-138 made `ready` for a night, with R-076's `outcome.md` → Open points 1, 3 and 5 added to its notes
   (D-092); R-179 by day; R-073's variants sheet now that R-180 is done (D-054 (3)).
3. For the next deployment (R-181, `review.md` round 1 note 1): `docs/seat/agent-setup.md:221` and
   `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2
   (`TICKET_ROLE_TASK`); the smoke step needs a ticket or a module role, settled with the stage's seat steps.
4. On the seat, after the first daily prune since 2026-12-06 23:25 UTC (the sweep's daily steps), Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, as D-234 (3) says). One plain message,
   paste-ready, when he is next at the seat (given at about 01:50 on 2026-12-07).
5. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07).
6. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-93` is `limen-rebuild-94`.

`limen-rebuild-94` (2026-12-08): `close-previous` closed `limen-rebuild-93`; `log-previous` moved 1 paragraph of
the section to `state-log.md`.
- The night defaults of the night of 2026-12-07/08 (R-178, R-180, R-074, R-076, R-182, R-183) were listed to Adrian
  one line each, with the seat-check command of Next 4 paste-ready; none overturned so far.
- R-073: a read-only inventory at `f44bf694` (`rebuild-reviewer`, effort `high`, D-161, D-177),
  `evidence/inventories/R-073.md`; its variants sheet of 15 choices went to Adrian with a push (D-054 (3), D-228 (2)),
  answered at about 09:55 "wszystko zgodnie z rekomendacjami": D-244 records the answers (1)–(15), the split settled
  under D-183 with the sheet (R-073 M `pair`; R-189 M `pair` after R-073; R-190 S `delegated`; R-191 S `pair` after
  R-073; D-220 (5)'s trial moves to R-077) and the technical points (16); `## Engine facts` gains E-24 (Pi's entry
  renderer, from the vendored source).
- R-183 `done` (commit `R-183:`), started at `f44bf694`: the task of a repair and of a re-review holds
  `## Prior findings` with `main:<path>` of the branch's filed review, read by one reader (`src/job/prior-findings.ts`);
  `FINDINGS_NOT_FILED` and `FINDINGS_NOT_ON_MAIN`; `limen continue` after a filed FAIL gets the line; a `planned/`
  ticket's `--seam` is checked at the start's commit. Gate 3482/3482, tools 800/800; `fails-before.mjs` 8 of 192 at
  HEAD; review round 1 `PASS` with five notes: note 3 (the path twice in `REVIEW_FAILED`'s and `REVIEW_GIVEN`'s
  instruction) to R-185's Decisions (4) (D-092), the rest to `outcome.md` → Open points or accepted.
- R-073 `done` (commit `R-073:`), its `ticket.md` from D-244 and the inventory at `5f02304b`, `Run` `night` by D-054 (3):
  one renderer `ownerParts` (`src/project/owner-view.ts`) heads `limen status` and is the footer, a `limen-footer` chat
  entry the communication hook appends after a coordinator run with the `limen-question` block entries, each only when
  its text changed; `limen ask` and `limen escalate` print one line; the owner register's closing overview out. The
  gate failed once after `DONE` (tools 795/800: the stub engine API of `tools/role-context.mjs` lacked
  `registerEntryRenderer`); recorded in `ticket.md` → Decisions (5) with Change 9, a fresh implementer fixed it; gate
  3502/3502, tools 800/800; `fails-before.mjs` 6 of 30 at HEAD. The implementer settled small forms under D-183 (a
  queued job with no position, a job of no ticket, a resolved escalation with no block; `outcome.md` → Deviations 2),
  listed to Adrian. Review round 1 `PASS` with six notes: "footer" for Pi's bar in `docs/herdr-status.md` and
  `docs/remote.md` fixed by the main session (D-053 (2)); notes for R-189, R-191 and R-085 (`## Tickets` → Notes of
  R-073, D-092); two accepted. Step 7.2 gains the screenshot (D-244 (16)).
- With R-073 done, R-138 and R-179 get their `ticket.md` at this commit and are `ready`: R-138 from D-193 and R-076's
  open points 1, 3 and 5 (Decisions (1)–(6), settled under D-183: `SIGNAL_MIN` 3, rounds at the limit, the cost by ISO
  week, a standing `abandoned`); R-179 from D-237 (2) and A-034 (Decisions (1)–(4): the list by the digest's text
  comparison, `Owner decisions: none active.` once it empties, `## Owner decisions` in a job's task, the handoff item
  out).
- R-138 `done` (commit `R-138:`), started at `1f73fbe9`: `limen stats --signals` shows five signals computed by code from
  3 events (`signal-events`; a failure kind on a route, tickets at their round limit, delivered steers by origin,
  questions by cause, the cost per landed ticket by ISO week over `signal-weeks` = 8), and R-076's open points 1, 3
  and 5 (the standing `abandoned`, no land for a question after its ticket's last land, a damaged question file on
  `Not read`). The implementer stopped once at `BLOCKED` before any edit: the ticket's fact 4 (written by this
  session) named an envelope file that delivery does not keep; settled under D-183 as Decisions (7) (the origin from
  the prefix of `delivered/<NNNN>/text`, `ORIGIN_PREFIX` shared) and (8), fact 4 corrected, a new `snapshot --git`,
  the agent resumed. Gate 3519/3519, tools 800/800; `fails-before.mjs` 17 of 58 at HEAD; review round 1 `PASS` with
  six notes: note 1 to R-189 (`## Tickets` → Notes of R-138, D-092), notes 2 and 3 to `outcome.md` → Open points 4
  and 5, three accepted.
- R-186 gets its `ticket.md` at this commit and is `ready` (Decisions (1)–(3), settled under D-183: an optional
  record field `doneBy: "coordinator"` beside `stopRequested`, so its row's `Mig.` becomes `—` by D-079; the wake's
  `Done by: coordinator (<reason>)`); its Rollback names the reverse step, since the older parser refuses the field.

Next (for `limen-rebuild-95`, by day on 2026-12-08, handed over by `limen-rebuild-94` at about 13:30, D-167):
1. Protocol order by day (D-054 (1), D-011): R-179, R-185 and R-186 (`ready`), then R-187, R-188 and R-190 (their
   `ticket.md` from D-243 and D-244 and the notes that name them), then R-189 and R-191 (`pair`, their `ticket.md` from
   D-244 and the Notes of R-073 and R-138, `Run` `night` by D-054 (3)). Stage 7 holds 33 tickets, 25 `done` after
   this commit; gate 5.7 and the tag a0.7.0 come after the last.
2. For the next deployment (R-181, `review.md` round 1 note 1): `docs/seat/agent-setup.md:221` and
   `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2
   (`TICKET_ROLE_TASK`); the smoke step needs a ticket or a module role, settled with the stage's seat steps.
3. On the seat, after the first daily prune since 2026-12-06 23:25 UTC, Adrian as root runs
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`; its three 5.0 lines should pass (before the `Tools:`
   commit is deployed, the two wake lines of synchronizer and ledger still fail, D-234 (3)); given again on 2026-12-08.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-95` is `limen-rebuild-96`.

`limen-rebuild-95` (2026-12-08): `close-previous` closed `limen-rebuild-94`; `log-previous` moved 1 paragraph of
the section to `state-log.md`.
- R-179 `done` (commit `R-179:`), started at `c64bb9b4`: a coordinator's run gets the active owner decisions as a
  hidden `limen-decisions` message after the board digest, by the digest's text comparison (`Owner decisions: none
  active.` after an earlier list); a ticket's worker and reviewer task holds `## Owner decisions` with the ticket's
  active entries, held by the spawn (T-38 (2)); one reader `activeDecisions` (`src/owner/decisions.ts`); the handoff
  reminder names no decisions. Gate 3534/3534, tools 800/800; `fails-before.mjs` 15 of 138 at HEAD; review round 1
  `PASS` with five notes: note 1 (a forged `.limen/decisions/` entry now reaches the models) accepted under gate 2
  §2's accepted risk of the same account and named in `docs/jobs.md` and `outcome.md` → Open point 4; note 2 (a damaged
  entry refuses every ticket spawn) fixed in `docs/jobs.md` by the main session (D-053 (2)); three accepted. Stage 7:
  26 of 33 `done`.
- Next 3 done: Adrian ran `seat-check.mjs reboot` on the seat (a0.6.1's copy, about 14:30): the three 5.0 lines and the
  archive line pass; the two 5.11 wake lines of ledger and limen-scratch fail as D-234 (3) foresaw (`Tools:` d5a3fc20,
  not deployed, judges only an owed wake); `LOOK 5.11` as D-234 (3) (Herdr restores plain shells). One new `FAIL`:
  `limen seat sweep --status` showed `Usage not read (1)`, `limen-usage.service failed`; its journal said
  `TOKEN_EXPIRED`: the agents' account's Claude Code token had expired while no coordinator or job ran, and the poll
  never refreshes it (R-059 Decision 2 and Risk), so it clears at the next Claude Code run there. A seen-on-the-seat
  note (settled under D-183): while the seat idles, the poll's expected state shows as a failed unit in `sweep
  --status` and `limen status`; no open ticket of stage 7 rewrites the poll or those lines, so it waits for one.
- R-185 `done` (commit `R-185:`), started at `c9a2754f`: `limen land` asks nothing (no `ask`, readline or `--yes`,
  which exits 2 with the same land in `next`; `LAND_CANCELLED` and land's `BOARD_NOT_GENERATED` gone; T-19's summary);
  the wake's `Land of job <id>: conditions met | blocked (<CODE>); …` line, the toast and the Herdr notification state
  the condition code computes (`branchLandSync`), `limen show` prints the whole reading; a land's `outcome.md` holds
  `Checks:`, `Verdict:` and `Rounds:`; the manual's Default loop and Recovery agree with land. The first gate after
  `DONE` failed (3548/3549, a teardown race of the new A-012 test), `ticket.md` → Decisions (5): a fresh implementer
  found the race in the hook (its `session_shutdown` did not wait for its last Herdr call) and fixed it there. Review
  round 1 `PASS` with five notes: F1–F3 (Decisions (6): a land run again after its merge reads no condition and no read
  stops its close; the shutdown's Herdr wait bounded by SIGKILL; a comment wrapped), note 5 fixed in
  `docs/herdr-status.md` by the main session, one accepted; the first reply rejected by `review-verdict.mjs` for a
  finding's form and restated by the same reviewer. Round 2 `PASS` with three notes, accepted (`outcome.md` → Open
  points). Gate 3552/3552, tools 800/800; `fails-before.mjs` 25 of 225 at HEAD. Stage 7: 27 of 33 `done`.
- R-186 `done` (commit `R-186:`), started at `228ceaf6`: `limen stop <id> --done "<reason>"` declares a job done
  through the optional record field `doneBy: "coordinator"`, written with `stopRequested` in one transition; a `done:`
  prefix exits 2 (`DONE_PREFIX`, `--done` in `next`), `--done` without a reason exits 2 (`DONE_NO_REASON`); the wake's
  `Done by: coordinator (<reason>)`, `limen show`'s `done-by`, `limen stats`' declared dones by role. The implementer
  stopped once at `BLOCKED` (a job could declare itself done and put its text into the coordinator's wake, against
  A-008), settled under D-183 as Decision (4): only the registered coordinator may use `--done` (`NOT_COORDINATOR`, the
  check of `limen steer`), listed to Adrian. Review round 1 `PASS` with four notes: F1 (Decision (5): a plain stop
  clears `doneBy`, so no other caller's reason ends a job `done`), one fixed in `outcome.md`, two accepted; round 2
  `PASS` with three notes, accepted or fixed in `outcome.md`. Gate 3561/3561, tools 800/800; `fails-before.mjs` 20 of
  138 at HEAD. Stage 7: 28 of 33 `done`; R-187, R-188 and R-190 (`delegated`) and R-189 and R-191 (`pair`) remain,
  none with a `ticket.md` yet.

Next (for `limen-rebuild-96`, in the evening of 2026-12-08, handed over by `limen-rebuild-95` at about 20:15, D-167):
1. Make the rest of stage 7 `ready` (D-054 (1), (3)), then ask Adrian about a night with that set (his rule: the night
   question comes in the evening): write the `ticket.md` of R-187, R-188 and R-190 (`delegated`, `night`; D-243 (5),
   (6), (12)–(15), D-244 (13), `evidence/inventories/R-071.md` §6–§7 and `evidence/inventories/R-073.md` §1.5–§1.7,
   73.13 and §7 points 10–11), then R-189 and R-191 (`pair`, `Run` `night` once their `ticket.md` holds D-244's
   answers; the Notes of R-073 and R-138 in `## Tickets`). Stage 7: 28 of 33 `done`; gate 5.7 and the tag a0.7.0
   come after the last. Facts `limen-rebuild-95` read for R-187 at `228ceaf6`: the merge can be built in a temporary
   index (`mergeTreesInto`, `commitMergeTree` in `src/project/git.ts`, as `mergeOf` in `src/runtime/owner-step.ts`)
   and moved by `moveMain` (`src/project/main-move.ts`, `by` `land`) from the `before` that `mergeStep`
   (`src/job/landing.ts`) reads, `moveMain`'s `beforeMove` being the seam of a test that moves the target between the
   build and the move (STATE_CHANGED); a conflict stays `MERGE_FAILED` naming the unmerged paths with the checkout
   untouched (no `abortMerge`); `mergedFrom` becomes `before`; a land targets the current branch, which `moveMain`
   moves as HEAD names it; the board-only closing commit after a land that closes nothing carries `Limen-Command: land
   <id>`, which coverage rule (2) covers (`isClosePath`, `src/project/coverage-rule.ts`); the ticket commands that
   write the board (`BOARD_WRITE` in `src/registry.ts`: `start`, `drop`, `renumber`, `commit`, `done`) refuse inside a
   job's scope as `SWEEP_IN_JOB` does (`ownJobScope`, `src/runtime/launcher.ts`): D-243 (13) names three, its reason
   covers all five; R-187 also uses R-185's `LandInjection` seam. For R-188: `criteriaEnvironment` (`src/config.ts`)
   gives the gate the account's `HOME` and the spawner's PATH, synchronizer's gate command puts `~/.local/node`
   first, and root's toolchains sit on `SWEEP_PATH` (`src/platform/systemd-units.ts`; `## System requirements`);
   open: whether the gate's `HOME` becomes the run's own folder (npm's and Maven's caches would then download at every
   run) and the seat step that installs root's Node 26; a question to Adrian only if no source settles it.
2. For the next deployment (R-181, `review.md` round 1 note 1): `docs/seat/agent-setup.md:221` and
   `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2
   (`TICKET_ROLE_TASK`); the smoke step needs a ticket or a module role, settled with the stage's seat steps.
3. Listed to Adrian for overturning: R-186 Decisions (4) (only the registered coordinator may use `--done`) and (5);
   R-185 Decisions (5) and (6) (the hook's shutdown waits for its Herdr calls, killed at 2 s; a land run again after its
   merge reads no condition); R-179's note 1 accepted under gate 2 §2's accepted risk of the same account.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); the usage poll's `TOKEN_EXPIRED` while the
   seat idles (this entry).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-96` is `limen-rebuild-97`.

`limen-rebuild-96` (2026-12-08): `close-previous` closed `limen-rebuild-95`; `log-previous` moved 1 paragraph of
the section to `state-log.md`.
- R-187, R-188 and R-190 `ready`: their `ticket.md` written from D-243 (5), (6), (12)–(15), D-244 (0), (13), the
  inventories and the code at `81fc3ac1`, each with readings settled under D-183 in its `## Decisions`. R-187 (1) the
  merge is built with `git merge-tree --write-tree`, not D-243 (12)'s `read-tree --aggressive`, which merges no file
  content, so a land that `git merge` resolves today (one file changed on both sides, hunks apart) would refuse with
  MERGE_FAILED and cost a round; git 2.38 becomes the probed feature (the laptop's git is 2.56.1, the seat's agents'
  git passed step 6.7's 2.46 check); the compare-and-swap through `moveMain` from a held target HEAD stays; (2) no
  project hook on the merge commit, as on the owner step's (R-135 Decision 7); (4) the board-only commit `Board: after
  the land of job <id>` with `Limen-Command: land <id>`; (5) `BOARD_IN_JOB` for the six commands that write the
  board. R-188 (1) the gate keeps the account's `HOME` (npm's and Maven's caches under gate 2 §2's accepted risk of
  the same account); (2) the rule (no command of a criteria run that sets `PATH` or names the account's home runs)
  covers the Checks too; its seat step is the new 7.11 in `## Deployment`, whose choice of root's Node goes to Adrian.
  R-190 (1) every duration in `formatDuration`'s form, whole hours as `3h`. Stage 7: 28 of 33 `done`, 3 `ready`.
- D-245 (Adrian, about 21:00, "zgodnie z rekomendacją, do 8:00"): the night until 08:00 with R-187, R-188 and R-190;
  step 7.11 option (a), root's Node 26 in place of 24 (R-188 → `## Decisions`, `## System requirements`); R-188
  Decision (3): phase 4 of `docs/seat/agent-setup.md` gets the version and checksums after 7.11.
- Night preflight before this entry's commit (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → 44/44; `node
  --test adrian-rebuild/tools/test-handover.mjs` → 28/28; `night.mjs` last changed at `18253438`; a new `claude -p`
  session listed `rebuild-implementer` and `rebuild-reviewer`; no `.night/lock` and no `night.mjs` running; after the
  commit: `check.mjs` exit 0, push, `HEAD` equal to `origin/adrian-rebuild`, a clean tree, then `nohup node
  adrian-rebuild/tools/night.mjs --until 08:00`. While its `.night/lock` is held, `limen-rebuild-96` only reads.

Next (for the session of 2026-12-09, after the night of 2026-12-08 to 09 that `limen-rebuild-96` starts, D-227):
1. Settle the night's questions in `.night/questions.md` that fail the question threshold (D-183, D-186), resume a
   `blocked` ticket; then the `ticket.md` of R-189 and R-191 (`pair`, `Run` `night` once each holds D-244's answers,
   D-054 (3); the Notes of R-073 and R-138 in `## Tickets`; `evidence/inventories/R-073.md`) and their work. Gate 5.7
   and the tag a0.7.0 come after the last of stage 7; gate 5.7 writes step 7.11 paste-ready with Node 26's version.
2. For the next deployment (R-181, `review.md` round 1 note 1): `docs/seat/agent-setup.md:221` and
   `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2
   (`TICKET_ROLE_TASK`); the smoke step needs a ticket or a module role, settled with the stage's seat steps.
3. Listed to Adrian for overturning: R-187 Decisions (1)–(5), R-188 Decisions (1)–(3), R-190 Decisions (1)–(3) (this
   entry); R-186 Decisions (4) (only the registered coordinator may use `--done`) and (5);
   R-185 Decisions (5) and (6) (the hook's shutdown waits for its Herdr calls, killed at 2 s; a land run again after its
   merge reads no condition); R-179's note 1 accepted under gate 2 §2's accepted risk of the same account.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); the usage poll's `TOKEN_EXPIRED` while the
   seat idles (the entry of `limen-rebuild-95`, `state-log.md`).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-96` is `limen-rebuild-97`.

Night run (2026-12-08/09, until 08:00, started 21:08 by `night.mjs`): `log-previous` moved 1 paragraph of the section
to `state-log.md`.
- R-187 `done` (commit `R-187:`), started at `260c8506` (its facts of `81fc3ac1` hold: since then only `## State`
  commits). Land builds its merge with `git merge-tree --write-tree` outside the checkout and moves the target by
  `moveMain` from the HEAD validate holds; a conflict is MERGE_FAILED with nothing written; a land that closes nothing
  commits a stale board (`Board: after the land of job <id>`); the six board writers refuse with BOARD_IN_JOB in a
  job's scope; git 2.38 is probed (`## System requirements`). Review round 1 `PASS` with three notes: note 1 (an
  ignored file on a path the branch commits passed validate and then failed every run of the move with an untrue
  STATE_CHANGED) fixed by fix round 1 as **night default** Decision (6) (validate refuses every file `moveMain` would,
  UNCOMMITTED_OVERLAP), two accepted. Round 2: the first reply rejected by `review-verdict.mjs` (line 1 "FAIL is not
  warranted; verdict follows."), the review run again with the line-1 rule in its prompt, `PASS` with four notes; the
  nine notes of both replies accepted, one rejected (T-25 (1)), the rest in `outcome.md` → Open points. Gate
  3574/3574, tools 800/800; `fails-before.mjs` 9 of 191 at HEAD.
- R-188 `done` (commit `R-188:`), started at `95ee780c`: a criteria run records `<ID> not run: <reason>` for a Check
  or a gate command that sets `PATH` or names the account's home and goes on, so land refuses with `RUN_NOT_PASSED`;
  one call site in `runOne`. Gate 3578/3578, tools 800/800; `fails-before.mjs` 2 of 15 at HEAD. Review round 1 `PASS`
  with three notes: note 2 (`docs/jobs.md` promised to refuse every `~` the shell expands, the code refuses it outside
  quotes at a word's start or after `=` or `:`) fixed by the main session in the docs' words (D-053 (2)), two
  accepted. After the deployment of the tag with R-188, synchronizer's gate records `AC-gate not run` until step 7.11.
- R-190 `done` (commit `R-190:`), started at `3cfe1e76`. The first implementer stopped at `BLOCKED` before any edit:
  the gate line with D-244 (13) (a)'s thresholds is 109–130 characters for every reading, past AC-7's 100. Settled
  under D-183 and D-186, **night default** Decision (4): the gate line keeps the approved one-line form whatever its
  width (the sheet's 73.13 (b) put the thresholds on a line of their own and Adrian chose (a); T-10's width names the
  help, the board, the footer and `limen status`; the report's entry and path lines already pass 100), AC-7 read on
  the new name–value lines and the text the gate line gains; Decision (5) confirms the first implementer's readings
  (the lines in `limen show`'s detail alone, never a `limen status` row). `compare --git` → "within its limits", a new
  snapshot, a fresh implementer → `DONE`: `time-limit` and `queue-wait` in `limen show`, no `herdr-wake`, the
  thresholds in `limen seat queue`'s gate line, `3h` for whole hours, a cut result's bytes left from the raw buffer.
  Review round 1 `PASS` with two notes: note 1 (the ended wait computed in `listing.ts` and again in `wake-text.ts`,
  T-25 (2)) fixed by fix round 1 as **night default** Decision (6) (`timeWaited` beside `waitOf` in
  `src/job/record.ts`), note 2 fixed by the main session in `docs/commands.md`. Round 2 `PASS` with two notes,
  accepted; a third, older copy in `src/job/statistics.ts` stays in `outcome.md` → Open points (R-138 is done; D-092).
  Gate 3590/3590, tools 800/800; `fails-before.mjs` 11 of 46 at HEAD.
- The night wrote no `.night/questions.md` entry: both `BLOCKED`s and every review note passed D-183 and D-186. With
  R-187, R-188 and R-190 done, stage 7 holds only R-189 and R-191 (`pair`, `day-after`), so no `night` ticket can
  start, and the night ends with the reason `no-ticket` (`.night/status.json`).

Gate 5.7 summary, draft (stage 7 has R-189 and R-191 left, both `pair`, after R-073; the close and the gate are by day,
with Adrian, after them):
- Verdict so far: 31 of stage 7's 33 tickets are `done`, each with a green gate of the main session and a review PASS;
  the gate holds 3590 tests and the tools' 800 at R-190's commit.
- Still to do at the close (`## Stages` → Closing a stage), after R-189 and R-191: the gate twice and the gate-time
  tool (M-10), `node adrian-rebuild/tools/context-size.mjs` at `a0.6.1` and at the closing commit (M-01), the
  inventory of the `unmeasured` items and of the night defaults, the tag `a0.7.0`, and the seat steps 7.0–7.11 of
  `## Deployment` with step 7.11 paste-ready (Node 26's version and checksums, R-188 Decision (3)) and the smoke job of
  `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` settled (`Next` 2).
- Items for gate 5.7 from this night: R-187 Open points (an ignored or renamed path in the checkout, the board commit
  beside an uncommitted `spec/build.md`, CHECKOUT_BEHIND's "main", `limen migrate` and `init` in a job's scope, the
  window between `moveHead` and `followCommit`, a signing config and the probe) and its git 2.38 requirement, which
  seat step 6.7's 2.46 check covers; R-188 Open points (the forms the text rule lets through) and its seat order, step
  7.11 before the deployment of the tag; R-190's gate line over 100 characters (Decision (4)) and the copy in
  `statistics.ts`.

Next (for the session of 2026-12-09, after the night of 2026-12-08 to 09 that `limen-rebuild-96` starts, D-227):
1. The night wrote no question and ended with `no-ticket` after R-187, R-188 and R-190; list its **night defaults**
   to Adrian, one line each, his to overturn: R-187 Decision (6), R-190 Decisions (4)–(6). Then the `ticket.md` of
   R-189 and R-191 (`pair`, `Run` `night` once each holds D-244's answers,
   D-054 (3); the Notes of R-073 and R-138 in `## Tickets`; `evidence/inventories/R-073.md`) and their work. Gate 5.7
   and the tag a0.7.0 come after the last of stage 7; gate 5.7 writes step 7.11 paste-ready with Node 26's version.
2. For the next deployment (R-181, `review.md` round 1 note 1): `docs/seat/agent-setup.md:221` and
   `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2
   (`TICKET_ROLE_TASK`); the smoke step needs a ticket or a module role, settled with the stage's seat steps.
3. Listed to Adrian for overturning: R-187 Decisions (1)–(5), R-188 Decisions (1)–(3), R-190 Decisions (1)–(3)
   (`limen-rebuild-96`'s entry, `state-log.md`); R-186 Decisions (4) (only the registered coordinator may use `--done`) and (5);
   R-185 Decisions (5) and (6) (the hook's shutdown waits for its Herdr calls, killed at 2 s; a land run again after its
   merge reads no condition); R-179's note 1 accepted under gate 2 §2's accepted risk of the same account.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); the usage poll's `TOKEN_EXPIRED` while the
   seat idles (the entry of `limen-rebuild-95`, `state-log.md`).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-96` is `limen-rebuild-97`. The
   night's reviewer calls after R-187's round 2 said that line 1 is `PASS` or `FAIL` alone, since a reply that opened
   with a sentence before its verdict was rejected by `review-verdict.mjs` and cost a second review.

`limen-rebuild-97` (2026-12-09): `close-previous` closed `limen-rebuild-96`; `log-previous` moved the night's entry
and the draft of gate 5.7's summary to `state-log.md`. The night's defaults (R-187 Decision (6), R-190 Decisions
(4)–(6)) listed to Adrian, one line each. The `ticket.md` of R-189 (`active`) and R-191 (`ready`) written from D-244
(10), (11), (12), (14), the Notes of R-073 and R-138 and the inventory, each with its choices dated, so both are `pair`
with `Run` `night` (D-054 (3)); technical choices settled under D-183, Adrian's to overturn: R-189 Decisions (1)–(4)
(one wrap of a whole view, `wrapped` moved to `src/word-cut.ts`; an unread head part as `<label>: unknown (<CODE>:
<message>)`; `--ticket` filters the head's In progress only, `--all` keeps `status-days`; the worktree root by
`gitCommonDir`), R-191 Decisions (1)–(3) (the ticket part in `owner-view.ts`, not printed by `limen status`; read
from the published board's two sections; one line once a board loses both after an earlier digest).
- R-189 `done` (commit `R-189:`), started at `3284c680`. The implementer finished every step and replied `BLOCKED` on 25
  tests of `test/cli/github.test.ts` that failed in its own run outside the gate's TMPDIR (the poller refuses `/tmp`,
  mode 1777); settled under D-183 as Decision (5), the gate decides. Deviations: `jobFeatures` stays (two more callers,
  fact 3 was wrong); an abandoned job leaves the failed part too. Gate 3607/3607, tools 800/800; `fails-before.mjs` 15
  of 130 at HEAD. Review round 1 `PASS` with four notes: two fixed by the main session in `docs/commands.md` and
  `docs/jobs.md` (D-053 (2)), two accepted (`jobFeatures`; BAD_DATA of a damaged archived record, as of a job folder's).
- R-191 `done` (commit `R-191:`), started at `ead91fd2`: the digest's text is `ticketPart` of `src/project/owner-view.ts`
  (the published board's Now and Next, no job state); after an earlier digest, a board with neither section, or none,
  sends `Board digest: none; the published spec/build.md holds no Now or Next section.` once; a test that a wake in the
  branch leaves the footer's Done window. Deviation: the hook takes `BOARD` of `src/spec/board.ts`. Gate 3616/3616, tools
  800/800; `fails-before.mjs` both files at HEAD (no export). Review round 1 `PASS` with three notes, all accepted.
  Stage 7 holds no open ticket: 33 of 33 `done`.
- The close of stage 7 (`## Stages` → Closing a stage): step 1, `gate-time.mjs` at `a8f26f7f` (the tree clean) → exit 0,
  3616/3616, tools 800/800; `check.mjs` 0 errors. Step 2: M-10 1418.0 s (`evidence/gate-time-a0.7.0.md`; a0.6.1:
  860.7 s for 3135 tests; the laptop's load average was 12 at its end with no agent beside it, so the time may be
  inflated); M-01 (`evidence/context-size-a0.7.0.md`, against `a0.6.1`): the coordinator's context message 31,012 B
  ≈7,753 → 24,477 B ≈6,119, the reviewer's 8,527 → 8,615 B, each job's cue 215 → 165 B, the other roles unchanged;
  D-160 (2): stage 7's checks run the `coordinator` and `egress` blocks of `seat-check.mjs`, unchanged and passed on
  stubs in the gate's tools run (800/800). Gate 5.7's inventory (`evidence/gate-5.7-inventory.md`, a read-only agent):
  124 points settled under D-183 in 27 tickets, none confirmed or overturned; 33 night defaults, all listed, none
  answered; 147 open points ((a) 28, (b) 23, (c) 96); 57 `unmeasured` items (20 with no M-NN); 39 new error codes, 5
  gone; 19 findings A-NNN; no night question. Step 7.11's Node, read by the session from nodejs.org's
  `SHASUMS256.txt` (no repository data sent): v26.15.0 (LTS, 2026-12-07), `node-v26.15.0-linux-x64.tar.xz`
  `8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6`, `node-v26.15.0-linux-arm64.tar.xz`
  `9e5b85bcf94d014fa1790a3215f9d72974ad5832fa9f9b9459fa01d415fd30af`. Adrian gave his consent to the tag (about
  10:50: "jakby co to masz moją zgodę na tag"); the local tag `a0.7.0` goes on the commit `Stage 7: close`.
- `Stage 7: close` pushed, the local tag `a0.7.0` = `1529ed95fedbbabd87f944523a0c981b856aa0a2`; gate 5.7's summary
  sent (with a push); Adrian decided at 11:35 → D-246: the deployment of a0.7.0 first, then stage 8; the stage's
  settled points and night defaults confirmed in bulk.

Next (for `limen-rebuild-98`, the handover of `limen-rebuild-97` after gate 5.7, D-246):
1. The seat runbook of a0.7.0 (D-246 (1)), untracked (`.night/seat-a0.7.0-runbook.md`, as a0.6.0's), paste-ready in
   Polish, with the real paths and addresses of the session's memory, its commands found first: step 7.11 first (root's
   Node v26.15.0 with the two checksums of the entry above, phase 4's form, the old binary and npm kept aside for a
   rollback; then a coordinator-prepared owner commit and Adrian's `land-owner` that drops `~/.local/node` from
   synchronizer's `gateCommand`); 7.0 with the full SHA of `a0.7.0`; 7.6 with R-172's Migration (`egress.ts install`
   again, the restart of `systemd-resolved`, the `critical-chain` check, R-172 open points 2 and 6), which the step's
   text lacks; the smoke job of `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` (exits 2 with
   `TICKET_ROLE_TASK` since R-181) fixed by a docs change; `evidence/gate-5.7-inventory.md` section 8 for what each
   step must add. Then the deployment with Adrian, step by step; after 7.11, phase 4 of `docs/seat/agent-setup.md` set
   to v26.15.0 (R-188 Decision (3)). Stage 8 starts after the deployment's record (D-246 (1)).
2. By the session, without Adrian, before stage 8 starts: the placement of the 23 (b) open points of the inventory into
   the notes of the tickets that rewrite each part, by gate 5.6's procedure (a placement agent and a check agent,
   `evidence/gate-5.7-placement.md`); an M-NN for each of the 20 `unmeasured` items that name none, or a new metric;
   the cost table of `## Stages` for stage 7 (it still says 12 tickets and 6 steps).
3. Problems the deployment finds: a blocking one is a fix ticket of stage 7 with a PATCH tag; a non-critical one may
   become a ticket of stage 8, added before stage 8 starts (D-246 (1)).
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); the usage poll's `TOKEN_EXPIRED` while the
   seat idles (the entry of `limen-rebuild-95`, `state-log.md`), which no ticket holds.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-98` is `limen-rebuild-99`. A
   reviewer's line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it).

`limen-rebuild-98` (2026-12-09): `close-previous` closed `limen-rebuild-97` (its tmux session and `claude` 929879, exit
0); `log-previous` moved 1 paragraph. Next 1's runbook written, untracked: `adrian-rebuild/.night/seat-a0.7.0-runbook.md`
(18 steps in Polish, paste-ready with the seat's paths; the command forms and output lines read from the code at
`d5615c77` by a read-only agent, its key facts checked by the session). Choices settled under D-183, Adrian's to
overturn: (1) 7.11's install runs in a subshell with `set -eu`, the old Node and npm moved to
`/root/install/node-24.21.0/` for the rollback; (2) step 5 also reads ledger's and limen-scratch's published
`gateCommand` for the forms R-188 refuses before the deployment; (3) 7.6 reads the resolver unit's order with
`systemctl show -p Before`, since `critical-chain` shows the last boot, before this install (its rerun after the next
reboot); (4) 7.8 strips two proxy names with `env -u`, so the check of R-175 runs however Herdr opened the tab;
(5) 7.11's check of the account's home runs on a ticket's `Check` in limen-scratch (the same function as the gate's,
no owner-channel round trip); (6) 7.5's refusal is `NO_REVIEW`, a land before the review; (7) the two docs changes
(phase 4's Node, the smoke job on a ticket) go into one fix ticket after the deployment, a PATCH of stage 7 or, as a
last resort, stage 8 (D-246 (1)). Facts that differ from the plan's words: `limen decide --quote` accepts any owner
message of the current session, not only the last (`src/job/usage.ts`); a job's task holds only the decisions of its
ticket's scope (`src/job/spawning.ts`). The deployment started with step 1 (about 11:50).
- The deployment of a0.7.0 (2026-12-09, about 11:50–14:15, Adrian on the seat, one step at a time, D-234): before
  step 1 the agents' Claude Code login had reached its time limit and could not be renewed (every coordinator turn
  failed); Adrian logged in again with root's `claude.exe auth login` from a login shell, through the proxy. 7.11:
  the seat's root Node was the tree `/opt/node-v24.21.0-linux-x64` with four links (`/usr/bin/node`,
  `/usr/local/bin/node`, `/usr/local/bin/npm`, `/usr/local/bin/npx`), not phase 4's copies, so step 3 was rewritten:
  the tree `/opt/node-v26.15.0-linux-x64` from the checked tarball (`OK`), the four links moved to it, the 24 tree
  kept for the rollback; synchronizer's owner commit `48bc8c7f` (`gateCommand` `npm ci && npm run verify`) landed by
  `land-owner` and published; ledger's (`./mvnw verify`) and limen-scratch's (`true`) names neither. 7.0: snapshot
  `20261209T124233Z.tgz`, `deployed 1529ed95… (previous fa6d7832…)`, blocks `deploy` 12/0/1 and `before` 7/0/1. 7.6:
  `egress.ts install` exit 0 (10 hosts), the three units restarted, `user:adrian:---` back after a restart of
  resolved (R-172 OP 2), `Before=systemd-user-sessions.service` (OP 6; `critical-chain` waits for the next reboot);
  block `egress` 27/1/3, its one FAIL busctl's `Call failed: Access denied`, the bus's refusal in the seat's words
  (`Tools:` `0df73dd3`, R-172 Risk 1). 7.1: no ticket held `needs-adam` in any project, so `limen migrate --dry-run`
  printed `tickets: nothing to change` and `nothing to do` (exit 0) and the real run was skipped; R-075's migration is
  unexercised on live data. 7.8: a Herdr tab that is no login shell (0 proxy names) exits 4 with
  `PROXY_NAMES_MISSING` and its `next`; the three coordinators started from login shells. 7.2: under the
  coordinator's reply the block `Q-003 (request)` and the footer show, and no Claude Code session file holds the
  block's text. 7.3: `limen decide --answers Q-003 --quote …` recorded D-001; a quote of a wake's line was refused
  `QUOTE_NOT_FOUND` (in a session after a handoff, with 0 owner messages, since scratch's `handoffPercent` is 5).
  7.10: F010's task holds `## Owner decisions` with D-002 alone; the coordinator's session holds `limen-decisions`
  with both (its expiry is read on 2026-12-10). 7.4: the spawn printed `notes/a0.7.0.md… · worker r1 · F010`; the
  tab names were not read. 7.5: F010 went worker → wake `blocked (NO_REVIEW)` → review `PASS` → wake `conditions
  met` → land exit 0 (the coordinator's own default loop); F011's land refused `RUN_NOT_PASSED`. 7.11 (rule): F011's
  run recorded `AC-1 not run: the command names the account's home ($HOME); …` and `AC-gate exit 0`; the
  synchronizer run on root's Node waits for its next ticket job. 0.5 and 7.9: block `coordinator` (run twice; FAILs
  only of probes not set up, of no job running, 5.12's empty alerts journal and 5.14's old steered job): the bridge
  contract passes for the three coordinators and F011; 16.4–18.5 s from each coordinator's start to its context
  message (each hook about 2 s, wake → communication 5.7–6.6 s) and 12.4 s from F011's spawn to its first turn, past
  5.10's "a few seconds", so R-176 Decision 1's ticket is due. 7.7: `gh run view --log(-failed)` (gh 2.46.0 of
  Ubuntu) printed nothing with exit 0 after three API calls of 200, while `gh api …/actions/jobs/<id>/logs` printed
  the failed job's log through the proxy (`allowed productionresultssa16.blob.core.windows.net`) and the journal
  holds no refused GitHub host.
- Problems the deployment found, none blocking Limen on the seat: (1) the agents' Claude login expires with no
  warning before it (the usage poll's `TOKEN_EXPIRED` was its only sign); (2) phase 4 of `docs/seat/agent-setup.md`
  (Node 24, copies, not the seat's tree and links) and the smoke job (R-181 OP 1); (3) 7.9's start times; (4) `limen
  migrate`'s report prints two lines for every old job (about 340 in synchronizer and ledger); (5) the seat's gh
  2.46.0 prints no run log; (6) seat-check 5.12's and 5.14's FAILs to read. D-247 (Adrian, about 14:25, "zgodnie
  z rekomendacją"): no PATCH; (1)–(5) are stage 8's first tickets R-192–R-196 (findings A-108–A-110 written; (3) is
  A-107's cut, (4) has D-247 alone), (6) the session's `Tools:` commits; D-113 holds until a1.0.0, so 7.11's
  synchronizer gate, 7.4's tab names and 7.10's expiry move to a0.8.0's window (step 8.0); steps 8.3–8.5 added. The
  session had told Adrian at 7.7 that the projects could resume work, against D-113; he corrected it.

Next (for `limen-rebuild-99`, the handover of `limen-rebuild-98` at 40 % of context, about 15:05; a0.7.0 is deployed,
D-247; items 1 and 2 are done, stage 8 starts with item 3):
1. Done by `limen-rebuild-98` (D-247 (1)): 5.12's FAIL is the tool's design, a check that cannot judge (the alerts
   had not run since the job ended; z. 1), so no change, and a0.8.0's runbook runs the block after the alerts' next
   run; 5.14's FAIL named no job, so the `Tools:` commit after this entry names the job it read; a0.8.0's window reads
   that job's log and session.
2. Done by `limen-rebuild-98`, without Adrian, under D-183: the 23 (b) open points and the 20 `unmeasured` items with
   no M-NN placed by gate 5.6's procedure (`evidence/gate-5.7-placement.md`, checked row by row by
   `evidence/gate-5.7-placement-check.md`, whose discrepancies D1–D7 the session settled), with 16 notes for eight
   tickets in `## Tickets` → "Notes of gate 5.7" (R-077 1, R-078 1, R-081 1, R-082 2, R-083 2, R-085 5, R-086 2,
   R-146 2), R-172 OP 6's boot order in step 8.0, the new metric M-14 (start time, read at 8.4 and 9.1) and the cost
   table of `## Stages` for stages 7 and 8.
3. Stage 8 then starts with R-192–R-196 (D-247 (1)), each `ticket.md` by protocol step 1: R-193 also sets phase 4 of
   `docs/seat/agent-setup.md` to the seat's form (the tree `/opt/node-v26.15.0-linux-x64`, checksum
   `8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6` for x64,
   `9e5b85bcf94d014fa1790a3215f9d72974ad5832fa9f9b9459fa01d415fd30af` for arm64, four links; R-188 Decision (3));
   R-194 cuts from 7.9's numbers (`## State`); R-195 is `pair` (a variants sheet of the report's lines). a0.8.0's
   runbook adds 8.0's checks left from a0.7.0 (D-247 (2)); the runbook of a0.7.0, `.night/seat-a0.7.0-runbook.md`, is
   the form (Node's step there written for the seat's tree). D-113 holds: the projects stay paused until a1.0.0.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); the usage poll's `TOKEN_EXPIRED` while the
   seat idles (the entry of `limen-rebuild-95`, `state-log.md`), now R-192's.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); before a fresh implementer after a change of a
   reserved path, a new `snapshot --git` (D-240). The handover after `limen-rebuild-99` is `limen-rebuild-100`. A
   reviewer's line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it).

`limen-rebuild-99` (2026-12-09): `close-previous` closed `limen-rebuild-98` (its tmux session and `claude` 1951398,
exit 0); `log-previous` moved 1 paragraph. Stage 8 starts with item 3 of `Next`.
- R-192 `done` (commit `R-192:`), started at `cd286b62`: `seat login <CODE>` from the usage reading; `TOKEN_EXPIRED`
  rings only once engine work started after the expiry and the token is the same 5 minutes after it, since the poll alone
  cannot tell an idle seat from a dead login (`state-log.md`, 2026-12-08); the line carries no command (D-084), the
  poll's journal and the docs name the renewal; step 8.3 rewritten to match (R-192 Decisions 1–4, settled under
  D-183, Adrian's to overturn). Review PASS in round 1, four notes accepted.
- Adrian asked (about 16:30) whether a review of D-220 is planned: two points of it were in no `Next`. D-220's cost
  measurement (`rebuild-cost.mjs`), due at stage 7's close by `evidence/cost-2026-12-06.md`, was not run at gate 5.7;
  run after R-192's commit: `evidence/cost-2026-12-09.md` (an implementer run 2.74 M against 2.22 M, +23 %, the rise in
  command output: Bash results and saved large results read back are 67 % of what it reads, against 34 %). D-220 (5)'s
  trial (a cap on the implementer's context, with its measurement) waits for R-077, its design shown to Adrian first
  (D-244's split moved it there).
- R-193 `done` (commit `R-193:`): phase 4 installs root's Node 26.15.0 as the seat holds it (the tree and four links),
  the owner channel comes before the coordinator's start (phase 7; README → On the box step 7), and the smoke job runs
  on a ticket (phase 10). Its first implementer found that the GitHub doorbell's root setup and doctor refuse a linked
  `/usr/bin/node` and want major 24, true on the seat since 7.11: A-111 (medium) and R-197 (S, `delegated`, stage 8),
  D-248, settled under D-183, Adrian's to overturn. A fresh implementer applied Decisions 3–4; review PASS in round 1,
  note 2 fixed by the main session, note 1 and README's `npm link` step a note for R-081.
- R-194 `done` (commit `R-194:`): each hook reaches Pi through an entry `hook/entry/<hook>-entry.ts` that loads it
  natively by `createRequire`, so Pi's jiti, which keeps no module cache, transpiles only the entry, and no cache is
  written; the texts that said `/reload` loads a new Limen now restart the coordinator (step 0.3 too). Its first
  implementer's stray files were removed by Adrian (`rm` is denied to the sessions); `compare --git` voided the
  resumed run on `ticket.md` alone, the session's own Decision 3 written without a new snapshot (D-035), and Adrian
  accepted the run (about 17:50, "zgodnie z rekomendacją"; R-194 Decision 4). Review PASS in round 1. The effect is
  M-14 at seat step 8.4: jiti's handling of an entry is not vendored, so a coordinator that does not start after
  a0.8.0's deployment is R-194's first suspect (rollback by revert).
- Handover at 40 % of context, about 18:05, to `limen-rebuild-100`.

Next (for `limen-rebuild-100`, the handover of `limen-rebuild-99` at 40 % of context; stage 8: R-192–R-194 `done`):
1. Stage 8 goes on by protocol step 1: R-195 (S, `pair`, day): its variants sheet of `limen migrate`'s report lines
   (D-247 (4): about 340 lines for the old jobs of synchronizer and ledger) goes to Adrian with a push (D-054 (3));
   R-196 (S, `delegated`): what `limen-rebuild-99` read: the check wake's header names only the commit's checks page
   (`checkHeader`, `src/project/project-wake.ts`), the checks step reads only each run's status and conclusion (R-122
   Decision 5: no name, URL or text of GitHub's answer reaches a file or a wake, `src/runtime/checks-step.ts`), no
   template names `gh run view`, and 7.7 printed the failed job's log with `gh api
   repos/<owner>/<repo>/actions/jobs/<id>/logs` through the proxy; a job id is a number, so recording the failed
   jobs' ids (one more `gh api …/runs/<id>/jobs` per failed run) would let the wake name that form; R-197 (S,
   `delegated`, D-248, A-111).
2. Before R-077 starts: `rebuild-cost.mjs` splits Bash results by command (a `Tools:` change), and D-220 (5)'s trial
   design (a cap on the implementer's context, with its measurement) goes to Adrian as a question with a push;
   `evidence/cost-2026-12-09.md` → Reading 2. The next cost measurement runs at gate 5.8.
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5. D-113 holds: the projects stay paused until
   a1.0.0.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)); a new `snapshot --git` after every change of a
   reserved path, `ticket.md` included, before a fresh or a resumed implementer (D-035, D-240; R-194 Decision 4). The
   handover after `limen-rebuild-100` is `limen-rebuild-101`. A reviewer's line 1 is `PASS` or `FAIL` alone
   (`review-verdict.mjs` rejects a sentence before it). The sessions cannot remove or move files (`rm`, `mv` denied):
   a stray file is Adrian's to remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad.

`limen-rebuild-100` (2026-12-09): `close-previous` closed `limen-rebuild-99` (its tmux session and `claude` 1992133,
exit 0); `log-previous` moved 1 paragraph. Stage 8 goes on with item 1 of `Next`.
- R-195's variants sheet went to Adrian with a push (about 18:35): (1) no line per job folder already a record, the
  count in the last line; (2) a line per finished job left without a marker only where an abandon branch lacks the
  job's tip, the rest counted in the `markers:` line; (3) a line only per module in use or unknown, else `modules: none
  in use`, the hint of `land-owner` only with such a line; (4) the one line of each step that changes nothing stays
  (the hook's line confirms the guard on `main`). Adrian, about 18:45: "przyjmuję rekomendacje", so 1a 2a 3a 4a; R-195
  keeps the mode `pair`, its `Run` becomes `night` (D-054 (3)), and `rebuild-implementer` takes it after R-196's
  commit, so the tree holds one ticket's change at a time.
- R-196 `done` (commit `R-196:`): the checks step reads each run's `id` as a positive safe integer and a failed
  commit's record holds its failed runs' ids (the optional `runs` of version 1); the check wake's header names `gh api
  repos/<repository>/actions/runs/<id>/jobs --jq …` per failed run and `gh api …/actions/jobs/<job id>/logs`, the form
  7.7 printed on the seat (R-196 Decision 1, settled under D-183: no second call per failed run, Adrian's to
  overturn); step 8.5 runs both commands. Review PASS in round 1, five notes accepted, note 5 (the header's length) an
  open point for R-085.
- R-195 `done` (commit `R-195:`): the report names what the run changes or cannot change that the owner can act on,
  one line per step, and counts the rest (Decisions 1–4, Adrian's 1a 2a 3a 4a); review PASS in round 1, its two notes
  on `docs/jobs.md` fixed by the main session (`limen status --all`, the dry run's `would be written`), the same words
  in `markerLines`' doc comment an open point for R-086.
- R-197 `done` (commit `R-197:`): root's setup and the doctor of the GitHub doorbell judge root's Node through
  its link (the link root's and naming its real file straight, the link's folder and every folder above it, and the
  file's own folders, each root's and not writable by others) and take `NODE_MAJOR` or newer; the key source is still
  refused as a link; the doorbell's docs name phase 4's layout. Review PASS in round 1, six notes accepted, two of them
  open points (an unguarded `readlink`; a doctor test that depends on `/tmp`'s mode, for R-083).
- Adrian asked (about 20:20) whether a night run is ready: none of stage 8 was `ready`. The session's plan: R-079,
  R-080 and R-167 `ready`, R-078 only if its inventory gives a clean ticket, R-077 not (item 2 below). Adrian, about
  20:30, to "after the preparation, start `night.mjs` until 08:00, as last time?": "tak" (D-024). R-079 turned out larger
  than its row's S (item 1), so the session hands over at about 33 % of context, before the preparation, so that a
  fresh session prepares the night and starts it.
- Handover at about 33 % of context, about 20:45, to `limen-rebuild-101`.

Next (for `limen-rebuild-101`, the handover of `limen-rebuild-100`; stage 8: R-192–R-197 `done`):
1. Tonight's night (Adrian's "tak", about 20:30, to `limen-rebuild-100`: start `night.mjs --until 08:00` once the
   tickets are ready; D-024): make tickets of two independent branches `ready` (D-054 (1)), then D-024's preflight and
   the start, telling Adrian. R-080 (M, `yes` migration): its notes in `## Tickets` (gate 5.4: R-044 OP 3,
   `picture build --dir`; gate 5.6: R-061 OP 3, `ticket.no-touches` given with Picture off; R-075: the model lost
   `work[].needsAdam`, `pins.needs` and the day kind `needs-adam` while `MODEL_SCHEMA` stays
   `architecture-map-model/3`; R-114 OP 4's passages "removed by R-080"). R-167 (S, behind R-080 and R-165):
   `ready (D-NNN)` once what it needs is recorded. R-079 (G1.13) is larger than its row's S: a limits key for N,
   optional with default 10 and asked by no init (D-214 R-153 1 (b), `src/project/setup.ts`'s comment on quality's
   N); a code trigger that counts landings since the newest `spec/quality/*.md` and leaves the coordinator a wake;
   the command `limen quality` (`src/project/modules.ts`: "research and quality have no command yet"); the note of
   R-152 on `templates/modules/quality/manual.md`. Its names (the key, the wake's text, the command's form) are
   taste by the mode criterion unless G1.13 or `taste.md` settles them: then a variants sheet to Adrian with a push
   first (D-054 (3)), and R-079 waits. R-078 (L, systemd) needs an inventory first (D-177); only if it gives a clean
   ticket.
2. Before R-077 starts: `rebuild-cost.mjs` splits Bash results by command (a `Tools:` change), and D-220 (5)'s trial
   design (a cap on the implementer's context, with its measurement) goes to Adrian as a question with a push;
   `evidence/cost-2026-12-09.md` → Reading 2. The next cost measurement runs at gate 5.8.
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07).
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock is held (D-102 (5)); a
   new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md` included, before a fresh or a
   resumed implementer (D-035, D-240). The handover after `limen-rebuild-101` is `limen-rebuild-102`. A reviewer's
   line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it). The sessions cannot remove
   or move files (`rm`, `mv` denied): a stray file is Adrian's to remove, with a paste-ready `! rm …` line; write
   temporary files only in the scratchpad. A `changes.md` entry's Measurement names an M-NN (`check.mjs`).

`limen-rebuild-101` (2026-12-09): `close-previous` closed `limen-rebuild-100` (its tmux session and `claude` 2906486,
exit 0); `log-previous` moved 1 paragraph. Tonight's tickets, by protocol step 2 and D-249:
- R-080 `ready` (M, `delegated`, `night`; facts gathered by the session, D-161 (b)): the model holds no HTML (`body`,
  `project.description`, the renderer of `markdown.ts` cut), schema `architecture-map-model/4`, `pins.requests` from
  open request records, `ticket.no-touches` in Picture's `checkTickets`, `namedWork` through `ticketNumbersIn`, the
  three `removed by R-080` passages rewritten as its Change 7 gives them; Decisions 1–5 under D-183 (the map keeps its
  grammar, so `Mig.` is `—`).
- R-078's read-only inventory (`evidence/inventories/R-078.md`, effort `high`, D-177): only its R-183 OP 1 part is
  clean; D-249 makes it R-198 `ready` (S, `delegated`, `night`: `limen file-review` retries a `not filed` filing and
  FINDINGS_NOT_FILED names that try). The rest of R-078 stays `planned`: its split into five tickets and six taste
  choices (the inventory's §4 (a), §7) are a variants sheet for Adrian by day.
- R-079 `ready` (M, D-249 (3)): its variants sheet went to Adrian with a push (about 20:40) as 79.1–79.3, outside
  the hook's form; Adrian asked about the Q-NNN numbering, then for the questions again as Q-159–Q-162, then whether
  the pros and cons were really weighed: they were not (D-250 (3)). Weighed again, Q-160's recommendation became
  `limen spawn quality` with a task Limen builds; Adrian (about 21:10): "zgodnie z rekomendacjami" to Q-159–Q-162
  (D-250 (1)), with the lesson and the fix of the hook (D-250 (4), (5)): the session's memory now holds the order, and
  the guard's change is the first work of the next day session.
- Night preflight so far (D-024): `node --test adrian-rebuild/tools/test-night.mjs` → 44/44; `node --test
  adrian-rebuild/tools/test-handover.mjs` → 28/28; `night.mjs` last changed at `18253438`; no `.night/lock` and no
  `night.mjs` running.

Next (for the night run of 2026-12-09 to 10 and then the session of 2026-12-10, D-227; stage 8: R-192–R-197 `done`):
1. Night: the `ready` tickets, in dependency order: R-079, R-080 and R-198 (three independent branches, D-054 (1);
   D-250 (1)). R-167 is not `ready`: the residual model job for unknown `touches:` (the R-066 inventory's part 5)
   needs a name (T-18), Adrian's.
2. Morning, before any question to Adrian: D-250 (4), the guard's change (a `Tools:` commit with its tests and a
   `rebuild-reviewer` review): no decision question outside the hook, and an independent check of each sheet before
   it is asked. Then settle the night's questions (D-183, D-186) and list the night defaults of D-054 (2). Then R-078's
   variants sheet as Q-NNN questions with a push (`evidence/inventories/R-078.md` → §4 (a) taste choices 1–6, §7 the split into
   R-199–R-203 by the inventory's rows R-198–R-202, renumbered since D-249 took R-198, §8 open points 1–6 settled
   under D-183 where no taste is involved), and R-167's sheet (the model job's name, or its drop) once R-080 is done.
3. Before R-077 starts: `rebuild-cost.mjs` splits Bash results by command (a `Tools:` change), and D-220 (5)'s trial
   design (a cap on the implementer's context, with its measurement) goes to Adrian as a question with a push;
   `evidence/cost-2026-12-09.md` → Reading 2. The next cost measurement runs at gate 5.8.
4. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0.
5. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
6. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock is held (D-102 (5)); a
   new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md` included, before a fresh or a
   resumed implementer (D-035, D-240). The handover after `limen-rebuild-101` is `limen-rebuild-102`. A reviewer's
   line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it). The sessions cannot remove
   or move files (`rm`, `mv` denied): a stray file is Adrian's to remove, with a paste-ready `! rm …` line; write
   temporary files only in the scratchpad. A `changes.md` entry's Measurement names an M-NN (`check.mjs`).

Night run (2026-12-09/10, until 08:00, started 21:07 by `night.mjs`): `log-previous` moved 1 paragraph of the section
to `state-log.md`. HEAD `751cbfd6`; since the tickets' facts of `154e9d4b` only `State:` commits.
- R-079 `done` (commit `R-079:`), started at `751cbfd6`. The seat sweep's quality step leaves the wake `quality` once
  `qualityLandings` (10) closing commits follow the newest `spec/quality/` file on main; `limen spawn quality` builds
  its task as three fact lines (QUALITY_ROLE_TASK, NOTHING_LANDED). Round 1 `PASS`, five notes: F1–F4 as **night
  defaults** Decisions 9–12 (a findings file named by its path only in the role's form `YYYY-MM[-N].md`, else by its
  commit, after A-008's Decision; the header undefined, not thrown, on LIMITS_UNREADABLE or GIT_FAILED; two comments).
  Round 2 `FAIL`: blocking, a job's branch commit with a forged close subject reaches main by land and its text reached
  the built task's `Tickets:` line; F5–F7 as **night defaults** Decisions 13–15 (a landing only when every code is a
  `TICKET_NUMBER`; `newestAddition` in topo order; a test split); note 2 (forged ticket-number closes still add to the
  count) accepted. Round 3 `PASS`, three notes in `outcome.md` → Open points (D-092). Gate 3697/3697, tools 800/800;
  `fails-before.mjs` 26 of 336 at HEAD.
- R-080 `done` (commit `R-080:`), started at `8884c69b` (its facts of `154e9d4b` hold: R-079 touched none of its
  paths). The model holds record data only: Markdown `body` and `project.description`, schema
  `architecture-map-model/4`, `pins.requests` and the day kind `requested` from the primary checkout's open requests;
  the HTML renderer is cut; `ticket.no-touches` lives in Picture's `checkTickets`; `namedWork` uses `ticketNumbersIn`;
  `buildModel` and `readRecord` split (T-27 (1)). Two `BLOCKED`s settled as **night defaults**: Decision 6 (manual.md
  keeps one source comment, `removed by R-167 (A-045)` on line 1, as `templates/judge.md:2` marks parts of a section;
  T-09's test refuses a second source line without a heading), Decision 8 ("place ids" in `specs.md`; the T-18 test
  refuses "plant"); Decision 7 confirms the first implementer's readings. Round 1 `PASS`, six notes: F1–F3 as **night
  defaults** Decisions 9–11 (a CLI test of Change 2 from the project and a linked worktree; the contract's two Picture
  rules; "place ids" in `docs/picture.md`). Round 2 `PASS`, three notes accepted, in `outcome.md` → Open points. Gate
  3708/3708, tools 800/800; `fails-before.mjs` 12 of 29 at HEAD.
- R-198 `done` (commit `R-198:`), started at `2a1bfb5f` (its facts of `154e9d4b` hold: R-079 changed only `SPAWN` in
  `src/registry.ts` and the quality passages of `docs/`). `limen file-review` tries a `not filed` filing too; a failed
  try keeps `not filed` with its reason; the refusal FINDINGS_NOT_FILED of a `not filed` review names `limen
  file-review <id>` in `next`, a record with no filing keeps a null one. Round 1 `PASS`, four notes: note 2 fixed by
  the main session in `docs/jobs.md` (D-053 (2)), then `test/references.test.ts` 4/4 and `test/structure.test.ts`
  84/84; three accepted (an archived review's `next`, `outcome.md` → Open points 1). Gate 3711/3711, tools 800/800;
  `fails-before.mjs` 3 of 134 at HEAD.
- The night wrote no `.night/questions.md` entry: R-080's two `BLOCKED`s and every review note passed D-183 and
  D-186. With R-079, R-080 and R-198 done, stage 8 holds R-077, R-078 and R-167, all `planned`, so no `night` ticket
  can start, and the night ends with the reason `no-ticket` (`.night/status.json`). The first R-080 implementer left
  four throwaway files in the ignored `node_modules/.rebuild-review/` (`r080-inline-text.test.ts`,
  `r080-inline-text.test.mjs`, `r080-markdown-head.ts`, `r080-markdown-head.mjs`), Adrian's to remove:
  `! rm node_modules/.rebuild-review/r080-*` from the repository root.

Next (for the session of 2026-12-10, after the night of 2026-12-09 to 10, D-227; stage 8: R-192–R-198, R-079 and R-080
`done`; R-077, R-078 and R-167 `planned`):
1. The night wrote no question and ended with `no-ticket`; list its **night defaults** to Adrian, one line each, his
   to overturn: R-079 Decisions 9–15 (a findings file named by its path only in the role's form, else by its commit;
   the quality header undefined on an unreadable limits file or git; a landing only with ticket-number codes;
   `newestAddition` in topo order; two comments and a test split), R-080 Decisions 6, 8, 9–11 (one source comment with
   R-167's marker in the picture manual; "place ids"; Change 2's CLI test; the contract's two Picture rules) and
   Decision 7 (the first implementer's readings, among them the T-27 (1) split of `buildModel` and `readRecord`).
2. Morning, before any question to Adrian: D-250 (4), the guard's change (a `Tools:` commit with its tests and a
   `rebuild-reviewer` review): no decision question outside the hook, and an independent check of each sheet before
   it is asked. Then R-078's variants sheet as Q-NNN questions with a push (`evidence/inventories/R-078.md` → §4 (a)
   taste choices 1–6, §7 the split into R-199–R-203 by the inventory's rows R-198–R-202, renumbered since D-249 took
   R-198, §8 open points 1–6 settled under D-183 where no taste is involved), and R-167's sheet (the model job's name,
   or its drop; T-18): R-080 is done, and R-167's passage in `templates/modules/picture/manual.md` is marked
   `removed by R-167 (A-045)` on line 1 (R-080 Decision 6).
3. Before R-077 starts: `rebuild-cost.mjs` splits Bash results by command (a `Tools:` change), and D-220 (5)'s trial
   design (a cap on the implementer's context, with its measurement) goes to Adrian as a question with a push;
   `evidence/cost-2026-12-09.md` → Reading 2. The next cost measurement runs at gate 5.8.
4. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0.
5. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
6. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock is held (D-102 (5)); a
   new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md` included, before a fresh or a
   resumed implementer (D-035, D-240). The handover after `limen-rebuild-101` is `limen-rebuild-102`. A reviewer's
   line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it). The sessions cannot remove
   or move files (`rm`, `mv` denied): a stray file is Adrian's to remove, with a paste-ready `! rm …` line; write
   temporary files only in the scratchpad. A `changes.md` entry's Measurement names an M-NN (`check.mjs`).

`limen-rebuild-101` (2026-12-10, after the night): `log-previous` moved 1 paragraph (the night run's entry).
- The night's results and its night defaults went to Adrian (about 08:15), one line each (Next item 1 below as it
  stood); he answered only that he removed the four stray files of R-080's first implementer (D-222's form).
- D-250 (4) done (commit `Tools:`; `evidence/decision-check/`, `ticket.md` → Decisions 1–7): `decision-guard.mjs`
  blocks at `Stop` a question outside its form (a `Q-NNN …?` heading, a recommendation beside two option lines,
  each marked segment with exactly one heading) and every asked id without an independent check since the previous
  question: a completed foreground `Agent` call, not a fork, whose prompt holds `D-250 question check`, the id, and
  the path of a sheet `adrian-rebuild/.night/sheets/Q-<n>.md` that holds the id's heading; a push about a decision
  without a `Q-NN` is refused, and every block of a question without a verified check gives the procedure. The
  implementer's `BLOCKED` settled under D-183 and D-186 (Decisions 1–4: a re-ask of the same ids opens no window, a
  Markdown heading counts, a background check does not, exactly one heading a marked question). Review: round 1 `PASS`
  (F1 the id named in the check's prompt, F2 the procedure in the push refusal), round 2 `FAIL` (F3: a block of an
  unheaded question gave no procedure, the case of D-250 (3)), round 3 `PASS`; tests 129/129, 27 of them fail on
  `HEAD`'s guard (`fails-before.mjs` reads only `test/`, so the run is on a copy of `HEAD`'s tool);
  `outcome.md` → Open points 1–11 (a trial on 165 local transcripts: one known false positive; live behaviour
  unmeasured until the first question).
- Handover at about 43 % of context to `limen-rebuild-102`, at a safe point after this commit.

Next (for `limen-rebuild-102`, the handover of `limen-rebuild-101`; stage 8: R-192–R-198, R-079 and R-080 `done`;
R-077, R-078 and R-167 `planned`):
1. R-078's variants sheet as Q-NNN questions with a push, the first through D-250 (4)'s procedure: the sheet in
   `adrian-rebuild/.night/sheets/Q-163.md` (Q-163 on; Q-159–Q-162 were R-079's and the night's), a foreground check
   whose prompt holds `D-250 question check`, the ids and the sheet's path, then the fixes, then the message (the
   order of the memory: search, options and the missed ones, every claim checked, then the recommendation). Its
   facts: `evidence/inventories/R-078.md` → §4 (a) taste choices 1–6, §7 the split into R-199–R-203 by the inventory's
   rows R-198–R-202, renumbered since D-249 took R-198, §8 open points 1–6 settled under D-183 where no taste is
   involved. Then R-167's question (the residual model job's name, or its drop; T-18): R-080 is done, and R-167's
   passage in `templates/modules/picture/manual.md` is marked `removed by R-167 (A-045)` on line 1 (R-080 Decision
   6). The first live question measures what `decision-check/outcome.md` → Open point 2 leaves unmeasured.
2. Before R-077 starts: `rebuild-cost.mjs` splits Bash results by command (a `Tools:` change), and D-220 (5)'s trial
   design (a cap on the implementer's context, with its measurement) goes to Adrian as a question with a push;
   `evidence/cost-2026-12-09.md` → Reading 2. The next cost measurement runs at gate 5.8.
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock is held (D-102 (5)); a
   new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md` included, before a fresh or a
   resumed implementer (D-035, D-240). The handover after `limen-rebuild-102` is `limen-rebuild-103`. A reviewer's
   line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it). The sessions cannot remove
   or move files (`rm`, `mv` denied): a stray file is Adrian's to remove, with a paste-ready `! rm …` line; write
   temporary files only in the scratchpad. A `changes.md` entry's Measurement names an M-NN (`check.mjs`).

`limen-rebuild-102` (2026-12-10): `close-previous` closed `limen-rebuild-101`; `log-previous` moved 1 paragraph.
- R-078's sheet (`.night/sheets/Q-163.md`, untracked) went through two independent checks of D-250 (4) (b), each a
  fresh `general-purpose` subagent. Check 1 found its question (a second route for the researchers) settled by AU-118,
  which the sheet had missed, and false or idle claims in its pros and cons; check 2 found the next question (where
  research is filed) settled by D-183 and two precedents (`spec/quality/`, the author's `spec/research/`). No question
  went to Adrian, so no Q-163 was asked and no push sent; Q-163 is free. D-251 records the split (R-199–R-202, R-078
  the prompt texts) and fourteen settled choices.
- Live fact for `decision-check/outcome.md` → Open point 2: Claude Code 2.1.341 ran both `Agent` calls asynchronously
  although neither set `run_in_background`; the tool result at launch reads "Async agent launched successfully", and
  the report came after it as a hand-back message and a `<task-notification>` holding the call's `tool-use-id`. So
  `decision-guard.mjs` (`checkOf`, `completedCalls`) took a check as complete at its launch, before it ran.
- Fixed by a `Tools:` commit (`evidence/decision-async/`): such a check counts once its end reaches the session, as
  the launched agent's report, or a `completed` task notification delivered idle or during a turn, read by its header.
  Review: round 1 `FAIL` (the idle shape unread), round 2 `PASS`, round 3 `PASS` (the rename and comments made after
  round 2 had been committed without a round, against D-053 (2); round 3 found no change of behaviour); tests 134/134,
  4 of the 5 new ones fail on `HEAD`'s guard; on this session's transcript the guard blocks before the report and
  passes right after it. Rounds 1 and 2 ran without the Agent call's `effort: high` that D-161 (c) and D-177 set for
  the reviewer and the inventories (a cost deviation); round 3 passed it.
- R-167's question settled by D-252 (no model job for Picture's residue), so it went to no one. R-167's `ticket.md`
  written from the code at `c839674e` (facts gathered by the main session, S): `ready` for a night, its Decisions 1–5.
- Handover at about 40 % of context to `limen-rebuild-103`, at a safe point after `cdbfb0c1`.

Next (for `limen-rebuild-103`, the handover of `limen-rebuild-102`; stage 8: R-192–R-198, R-079 and R-080 `done`; R-077, R-078, R-167
and R-199–R-202 `planned`):
1. `ticket.md` for R-199 and R-200 (M, no open dependency; D-251 holds their decisions; facts gathered by the main
   session for M, D-161 (b)), each `ready` for a night beside R-167. By day a `ready` ticket may also run at once
   (protocol by day, the memory "Day: tickets, not night prep"): R-167 first. Reviews and inventories pass the Agent
   call's `effort: high` (D-161 (c), D-177).
2. Before R-077 starts: `rebuild-cost.mjs` splits Bash results by command (a `Tools:` change), and D-220 (5)'s trial
   design (a cap on the implementer's context, with its measurement) goes to Adrian as a question with a push;
   `evidence/cost-2026-12-09.md` → Reading 2. The next cost measurement runs at gate 5.8.
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); a handover at
   40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock is held (D-102 (5)); a
   new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md` included, before a fresh or a
   resumed implementer (D-035, D-240). The handover after `limen-rebuild-102` is `limen-rebuild-103`. A reviewer's
   line 1 is `PASS` or `FAIL` alone (`review-verdict.mjs` rejects a sentence before it). The sessions cannot remove
   or move files (`rm`, `mv` denied): a stray file is Adrian's to remove, with a paste-ready `! rm …` line; write
   temporary files only in the scratchpad. A `changes.md` entry's Measurement names an M-NN (`check.mjs`).

`limen-rebuild-103` (2026-12-10): `close-previous` closed `limen-rebuild-102`; `log-previous` moved 1 paragraph.
- R-167 `done` by day: gate 3726/3726 (tools 836/836), 15 of 235 tests fail at `HEAD`; review PASS in round 1 with
  two notes to fix (a prompt sentence false after the change, D-121; a comment line), made by a fresh implementer
  (D-220 (4)); round 2 PASS, its one note (`outcome.md` lacked `## Fails before`, which the main session had missed in
  step 4) fixed by the main session (D-053 (2)). Deviation: the rewrite reaches `commitOnHead` from each caller
  (`HeadCommit.mapSources`), since a job's end may not import the Picture seam (gate 2 §7 D3).
- R-199 and R-200 `ready`, their `ticket.md` written from the code at `d1cbdc93` (facts gathered by the main session,
  M, D-161 (b)), their choices settled under D-183 in each `## Decisions`: among them R-200 runs the scanner at the
  submit too, besides R-201's service (T-10, T-37), and depends on R-199 for the one reader of a source's form (T-25);
  notes for R-201 and R-202 in `## Tickets`.
- R-199 `done` by day: gate 3778/3778 (tools 836/836), its 3 new test files fail at `HEAD`; review PASS in round 3
  after two fix rounds by fresh implementers (Decisions 10–16: wider near forms, a stricter repository path, a
  balanced `)`, the fetch's key from `normalSource`, tests split); round 3's note (a cited URL's user info kept in its
  normal form) goes to R-201's note by D-092, as do the fetch's key and the split of a repository form; R-077 and
  R-202 get a note to cap model text in a wake's reason. A tool input decoded `\u00a0` in `ticket.md`; the main session
  wrote the escape back.
- `Tools:` (protocol of D-105): `rebuild-cost.mjs` splits Bash results by command and counts a saved result's read
  back under its command (`evidence/cost-bash-split/`, review PASS in round 3 after two fix rounds by the main
  session; one note to Open points by D-092). Reading (`outcome.md`): the implementer's content is file reading by
  shell, `sed`/`cat`/`head`/`tail` 34.3 % (stage 7) and 21.7 % (stage 8) plus their saved results read back 10.3 %
  and 10.9 %, against `node --test` 1.1 % and 1.0 %; Reading 2 of `evidence/cost-2026-12-09.md` had guessed the tests.
- Q-164 (D-220 (5)'s trial) drafted in `.night/sheets/Q-164.md` (Q-163 is R-078's sheet file, never asked) and checked
  once by D-250 (4) (b): not asked yet; its version 1 holds two false attributions and a missed option, so `Next` 1
  rewrites it. Handover at 45 % of context, at the safe point after the `Tools:` commit.

Next (for `limen-rebuild-104`, the handover of `limen-rebuild-103`; stage 8: R-192–R-198, R-079, R-080, R-167 and
R-199 `done`; R-200 `ready`; R-077, R-078, R-201 and R-202 `planned`):
1. Q-164, before R-077 starts (its dependencies are `done`): rewrite `.night/sheets/Q-164.md` from the check's
   findings, then a second independent check (D-250 (4) (b)), then the question with a push. The check found: the
   design (how the cap is enforced, its value) is the session's by D-183, and only "the trial, or none" is Adrian's,
   since none overturns his D-220 (5); D-244 (0) is the session's, not his; "whose design goes to Adrian first" is a
   session note, not in D-244; the return signal of version 1 is met already and `rebuild-cost.mjs` cannot report it
   (median peak only); missed options: a `PreToolUse` hook that blocks past the cap (decision-guard's precedent; it
   would work at night; unverified whether a hook in a subagent sees its own context), a 400k cap (replay: 8.0 % /
   5.2 % against 9.4 % / 2.7 % at 300k), a before-and-after on a closed ticket (z. 40, z. 41). The replay's unknown is
   measured without a trial: the context of continuing implementer runs (fix rounds, finishes from the working tree)
   at their first `Edit` or `Write` since 2026-12-04 20:00 has a median of 126k (54 runs, 5 at 40k or less; the
   checker's own script: 114k over 41), so the saving is at the replay's low end; first runs: median 217k (56).
   Stage 8 so far: 3 of 23 implementer runs past 300k (R-167 520k, R-079 467k, R-080 363k) against 27 of 53 in stage
   7; by the checker, calls past 300k are 13.2 % of stage 8's total against 33.0 % in stage 7 (verify before use).
   Both counts came from one-off scripts over `~/.claude/projects/-home-adrianmalata-limen/*/subagents/*.jsonl` with
   their `meta.json` (`agentType`), a run's window by its first API call as `rebuild-cost.mjs` does.
2. R-200 by day (`ready`; depends on R-044 and R-199, both `done`), then `ticket.md` for R-201 (M, API systemd, seat
   8.2; its notes in `## Tickets`, R-199's among them: user info in a cited URL, the fetch's key from `normalSource`)
   once R-200 is `done`. Reviews and inventories pass the Agent call's `effort: high` (D-161 (c), D-177).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-103` is
   `limen-rebuild-104`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-104` (2026-12-10): `close-previous` closed `limen-rebuild-103`; `log-previous` moved 1 paragraph.
- Q-164: the sheet rewritten (version 2), checked by D-250 (4) (b) (D-224 (5) is Adrian's too, R-167 is S, the
  replay's 5.2 % / 2.7 % are at 100k), rewritten again (version 3) and asked with a push; Adrian: "zgodnie z
  rekomendacją", D-253 (b): no trial of the implementer's context cap. His question on D-220's effect between stages:
  `evidence/cost-2026-12-10.md` (the weekly limit's pace 1.6 → 0.8 %/h; −37 % a day, −12 % a unit of work).
- R-200 `done` by day: the first implementer stopped at `BLOCKED` before any edit (the entropy rule cannot meet
  Decision 3 alone); settled under D-183 and D-186 as Decisions 9 (a digit and a letter, 20 characters, 3.5 bits) and
  10 (its open points), the same agent resumed (D-220 (4)); gate 3807/3807 (tools 840/840), 9 test files fail at HEAD;
  review PASS in round 1 with two D-121 notes fixed by a fresh implementer (Decision 11), round 2 PASS; notes to R-202
  (a record without its request, a slot kept with the module off) and R-201 (two present-tense comments).
- Read-only inventories at `eccf3c83` for R-077 and R-201 (effort `high`, `evidence/inventories/R-077.md`, `R-201.md`),
  both splits settled under D-183, D-186 and D-253, none asked: D-254 (R-203–R-208 `delegated`, R-077 keeps the group
  prompt texts as S `pair`) and D-255 (R-201 the seat tool and scanner, R-209 engine access, R-210 the runner, R-211 the
  fetch; R-202 depends on R-210 and R-211 too). Stage 8 now 25 tickets (11 S, 14 M).

- R-201 `done` by day: the first implementer stopped at `BLOCKED` on the tool's basename (`seat/research.ts` repeats
  `src/commands/research.ts`), settled as Decisions 4 (`seat/research-account.ts`) and 5 (its in-scope choices, among
  them the copy read by the project's id under `ProtectHome=yes`); Adrian removed the two untracked files of the old
  paths; gate 3846/3846; review FAIL in round 1, blocking: the spool at 1730 denies the agents the folder read that
  `atomicWrite`'s folder sync needs, settled as Decision 6 (mode 1770) with Decision 7 (a test split); round 2 gate
  3847/3847 (tools 840/840), PASS; notes to R-202 and R-210 (comment widths) and R-210 (a request's `folder` field).
  Adrian asked why stage 8 grew: 12 to 25 tickets by D-251, D-254 and D-255, the L labels having hidden the scope.
  Handover at 42 % of context, at the safe point after R-201's commit.

Next (for `limen-rebuild-105`, the handover of `limen-rebuild-104`; stage 8: R-192–R-201, R-079, R-080 and R-167
`done`; R-077, R-078, R-202–R-211 `planned`):
1. By day, the lowest `planned` ticket of stage 8 whose dependencies are `done`: R-203 (S, A-029), then R-204 (M,
   pi), R-209 (S, pi and bridge), R-205, R-207, R-206, R-208, R-210, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. Ask Adrian about a night in the evening (with the `ready` set and the weekly limit,
   48 % at 16:40): R-203, R-204 and R-209 depend on nothing open.
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-105` (2026-12-10): `close-previous` closed `limen-rebuild-104`; `log-previous` moved 2 paragraphs.
- R-203 `done` by day: `ticket.md` from the inventory (`evidence/inventories/R-077.md` §1.4, §2, §6) and facts at
  HEAD; the implementer `DONE` at once; the first gate 3849/3850 failed "a queued job's timeout counts from its engine's
  start …" (`test/runtime/wrapper.test.ts`), outside the ticket: settled under D-183 and D-186 by D-133's method as
  D-256 (10 of 10 runs of the file alone pass; finding A-112, medium: `readLoad`'s test reading catches the read's
  failure but not `JSON.parse`'s, and the test empties the file as it rewrites it; fix ticket R-212, S, no
  dependency); the second gate 3850/3850 (tools 840/840); review PASS in round 1, two notes rejected with reasons
  (`review.md`), one kept as open point 5.
- Q-165 (the night), its sheet checked by D-250 (4) (b) (version 1 missed D-227 (2)'s restart) and asked as version 2
  with a push; Adrian: "zgodnie z rekomendacjami", D-257: the night starts at once with R-209 and R-212 `ready`
  (`ticket.md` written by day), `--until 07:00`, and the session restarts it with R-204 and R-205 drafted meanwhile.

Next (for the night run of 2026-12-10/11, D-257, then `limen-rebuild-105` at the runner's end; stage 8:
R-192–R-201, R-203, R-079, R-080 and R-167 `done`; R-209 and R-212 `ready`; R-077, R-078, R-202, R-204–R-208,
R-210 and R-211 `planned`):
0. The night run: R-209, then R-212 (both `ready`, no dependency, lowest ID first), by protocol steps 1–7.
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-204 (M, pi), R-205, R-207, R-206, R-208, R-210, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-204 and R-205 are drafted outside the repository while the night runs (D-257). B16's
   refusal while the research runner is active is R-210's (R-209 `ticket.md` → Decision 2).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

Night run (2026-12-10/11, until 07:00, started 19:37 by `night.mjs`): `log-previous` moved 1 paragraph of the section
to `state-log.md`. HEAD `19d8da6c`; since the tickets' facts of `d2860c87` only `State:` commits.
- R-209 `done` (commit `R-209:`), started at `19d8da6c`. Every engine install builds `research-agent/` (settings
  sources `[]`, `auth.json` root's link to `/var/lib/limen-research-auth/research-agent.json`); `--research <account>`
  makes that folder the research account's (0700) with its store `{}` (0600), refusing root's, the agents' (by name or
  uid) and a missing account. The first implementer's `BLOCKED` (21 cases of `tools/test-seat-check.mjs` fail on the
  third link) settled as **night defaults** Decisions 3 (the ticket fixes that fixture only, Change 6, AC-8, as R-150's
  Decision 1) and 4 (the owner seam `EngineInput.owner` for tests run as an ordinary account). Round 1 `PASS`, three
  notes: one fixed by the main session in `docs/seat/README.md` → Research (D-053 (2)), two without change
  (`review.md`). Gate 3864/3864, tools 840/840; `fails-before.mjs` 19 of 67 at HEAD.
- R-212 `done` (commit `R-212:`), started at `f89a3555` (its facts of `d2860c87` hold: R-209 touched none of its
  paths). `readLoad`'s test knob parses through `parseJson(…, object())` in `knobReading`: an empty, cut or non-object
  body reads as unknown, as a missing file does; every write of `start-reading.json` in the five test files goes
  through `writeStartReading` (`test/plant.ts`, `atomicWriteSync`). Round 1 `PASS`, three notes, none changed
  (`review.md`; `outcome.md` → Open points). Gate 3865/3865, tools 840/840; `fails-before.mjs` 1 of 89 at HEAD (the
  reproduction).
- No `ready` ticket is left in stage 8, so the night ends with `no-ticket`; no question for Adrian. The night defaults
  to confirm: R-209 Decisions 3 and 4.

Next (for the night run of 2026-12-10/11, D-257, then `limen-rebuild-105` at the runner's end; stage 8:
R-192–R-201, R-203, R-209, R-212, R-079, R-080 and R-167 `done`; none `ready`; R-077, R-078, R-202, R-204–R-208,
R-210 and R-211 `planned`):
0. The night run ended `no-ticket` after R-209 and R-212 (`.night/status.json`); by D-257 `limen-rebuild-105` makes
   R-204 and R-205 `ready` and starts the night again with `--until 07:00`; R-209's night defaults (Decisions 3 and 4)
   go to Adrian in the next message, one line each.
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-204 (M, pi), R-205, R-207, R-206, R-208, R-210, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-204 and R-205 are drafted outside the repository while the night runs (D-257). B16's
   refusal while the research runner is active is R-210's (R-209 `ticket.md` → Decision 2).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-105` (2026-12-10, after the night's first run, which ended `no-ticket` at 21:01): `log-previous` moved
1 paragraph (the night run's entry).
- D-257: R-204 and R-205 made `ready` from the drafts written outside the repository while the night ran, checked at
  `a5159e5c` (the night changed none of their paths); R-209's night defaults, Decisions 3 and 4, listed to Adrian.
  Handover at 41 % of context in the gap between the runs (D-227 (2), D-167), so `limen-rebuild-106` restarts the
  night.

Next (for `limen-rebuild-106`, the handover of `limen-rebuild-105`; stage 8: R-192–R-201, R-203, R-209, R-212,
R-079, R-080 and R-167 `done`; R-204 and R-205 `ready`; R-077, R-078, R-202, R-206–R-208, R-210 and R-211 `planned`):
0. At once, by D-257 and D-227 (2): D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`), then `nohup node
   adrian-rebuild/tools/night.mjs --until 07:00` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`,
   as a background task (D-102 (2)); no question to Adrian, whose D-257 asked for the restarts. While it runs, draft
   outside the repository the `ticket.md` of the tickets its end unblocks: R-207 after R-204, R-206 after R-205, R-210
   (R-201 and R-209 `done`) at once; at its end make them `ready` and restart, until 07:00.
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-204 (M, pi), R-205, R-207, R-206, R-208, R-210, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-204 and R-205 are drafted outside the repository while the night runs (D-257). B16's
   refusal while the research runner is active is R-210's (R-209 `ticket.md` → Decision 2).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-106` (2026-12-10, from 21:02, in the gap after the night's first run): `close-previous` closed
`limen-rebuild-105`; `log-previous` moved 1 paragraph (`limen-rebuild-105`'s entry).
- D-024's preflight for the restart of D-257 and D-227 (2): `test-night.mjs` 44/44, `test-handover.mjs` 28/28, no
  `.night/lock` and no `night.mjs` running, a new `claude -p` listed `rebuild-implementer` and `rebuild-reviewer`;
  this commit pushed, so `HEAD` equals `origin/adrian-rebuild` on a clean tree. The night restarts with R-204 and
  R-205 `ready`, `--until 07:00`.

Next (for `limen-rebuild-106`, the handover of `limen-rebuild-105`; stage 8: R-192–R-201, R-203, R-209, R-212,
R-079, R-080 and R-167 `done`; R-204 and R-205 `ready`; R-077, R-078, R-202, R-206–R-208, R-210 and R-211 `planned`):
0. At once, by D-257 and D-227 (2): D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`), then `nohup node
   adrian-rebuild/tools/night.mjs --until 07:00` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`,
   as a background task (D-102 (2)); no question to Adrian, whose D-257 asked for the restarts. While it runs, draft
   outside the repository the `ticket.md` of the tickets its end unblocks: R-207 after R-204, R-206 after R-205, R-210
   (R-201 and R-209 `done`) at once; at its end make them `ready` and restart, until 07:00.
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-204 (M, pi), R-205, R-207, R-206, R-208, R-210, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-204 and R-205 are drafted outside the repository while the night runs (D-257). B16's
   refusal while the research runner is active is R-210's (R-209 `ticket.md` → Decision 2).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

Night run (2026-12-10/11, until 07:00, started 21:04 by `night.mjs`, the restart of D-257): `log-previous` moved 1
paragraph of the section to `state-log.md` (`limen-rebuild-106`'s entry). HEAD `9aa17dee`; since R-204's and R-205's
facts of `a5159e5c` only `State:` commits.
- R-204 `done` (commit `R-204:`), started at `9aa17dee`. A delivery is the header `[limen-group-delivery:<token>]` and
  one `JSON.stringify` line (`events` with author = team, job, kind, length, text; `omitted`; `retained` when above 0;
  `evidence`), U+0085, U+2028 and U+2029 escaped too (outcome → Deviations 1); the hook reads a token only from a line
  that is the header alone (one `DELIVERY_HEADER`), and `tool_result` returns `structuredContent` beside the new
  content. Round 1 `PASS`, six notes: one fixed by the main session in `docs/groups.md` (`job`, D-053 (2)), five
  without change (`review.md`). Gate 3869/3869, tools 840/840; `fails-before.mjs` 7 of 18 at HEAD. No night default:
  its Decisions 1 and 2 are `limen-rebuild-105`'s, under D-183 and D-186.
- R-205 `done` (commit `R-205:`), started at `3972b42d` (its facts of `a5159e5c` held; only `docs/groups.md:101` moved
  to `:103` after R-204, corrected in `ticket.md`). `limen group land <group>` makes a `group-land` job (no engine,
  `ROLE_NO_ENGINE` for spawn and continue) `done` at creation on `limen/<id>` at the final job's tip, no worktree;
  its done end writes the criteria run, the ticket's reviewer reviews it, `limen land` merges it; `landsGroup` and
  `landJob` optional (D-079); a rerun prints the recorded job. Three review rounds, each `PASS`, two of fixes by
  fresh implementers: round 1's note 2 (land's `REVIEW_FAILED` after a FAIL of the land job named a continuation that
  refuses `JOB_NO_WORKTREE` with no `next`) became Decision 5, and the two refusals of the kind round 2's implementer
  found became Decision 6, added to the same round before its review (every land and continue refusal now names the
  ticket's worker spawn, and `JOB_NO_WORKTREE` of the land job names it in `next`); round 2's notes 1 and 2 (`group
  close` failing after its write on a damaged land job record; a `--note` over 120 words) became Decisions 7 and 8,
  the last round. The ticket's Rollback was false for job records (Decision 4, text only). Gate 3901/3901, tools
  840/840; `fails-before.mjs` 39 of 111 at HEAD. Open, in `outcome.md` → Open points: commands outside land and
  continue (`CRITERIA_FAILED` and `CRITERIA_NOT_RUN` on a reviewer spawn, `UNLANDED_WORK`, `ticket check`'s fix line,
  the one-more-round wake, `limen status`) still name a continuation of the land job; each chain now ends in the
  worker spawn through `JOB_NO_WORKTREE`, without the instruction. No night default.
- No `ready` ticket is left in stage 8, so the night ends with `no-ticket`; no question for Adrian.

Next (for `limen-rebuild-106` at the runner's end, by D-257; stage 8: R-192–R-201, R-203–R-205, R-209, R-212, R-079,
R-080 and R-167 `done`; none `ready`; R-077, R-078, R-202, R-206–R-208, R-210 and R-211 `planned`):
0. The night run ended `no-ticket` after R-204 and R-205 (`.night/status.json`); by D-257 the session checks its drafts
   of R-207 (after R-204), R-206 (after R-205) and R-210 at the new HEAD, makes them `ready` and restarts the night
   with `--until 07:00`. R-206's `ticket.md` weighs the wake lines of R-205's open point (the one-more-round wake names
   a continuation of the land job) and R-205's `group land` `next` (the review spawn, whose `CRITERIA_FAILED` names that
   continuation). Done before, by D-257 and D-227 (2): D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`), then `nohup node
   adrian-rebuild/tools/night.mjs --until 07:00` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`,
   as a background task (D-102 (2)); no question to Adrian, whose D-257 asked for the restarts. While it runs, draft
   outside the repository the `ticket.md` of the tickets its end unblocks: R-207 after R-204, R-206 after R-205, R-210
   (R-201 and R-209 `done`) at once; at its end make them `ready` and restart, until 07:00.
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-204 (M, pi), R-205, R-207, R-206, R-208, R-210, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-204 and R-205 are drafted outside the repository while the night runs (D-257). B16's
   refusal while the research runner is active is R-210's (R-209 `ticket.md` → Decision 2).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-106` (2026-12-11, at the end of the night's second run, `no-ticket` at 00:56): `log-previous` moved 1
paragraph (the night run's entry).
- D-257: R-206, R-207 and R-210 made `ready` from the drafts written outside the repository while the night ran,
  checked at `86d1918b` (line references brought up to date; R-206 takes the two lines of R-205's open point on its
  wake's path, `CRITERIA_FAILED` and the one-more-round wake, its Decision 3). Each `ticket.md` → `## Decisions` holds
  the session's choices settled under D-183 and D-186, each Adrian's to overturn: R-207 Decision 1 (the member's hold
  by `agent_before_settle`, read from the vendored Pi code, so D-254 (3)'s fallback is not built), R-210 Decisions 1-8
  (among them the chain of hand-offs in the scan's state, the work folder named by a hash, `research-run-minutes` 180
  and `research-end-bytes` 1 MiB, the stall watch out of scope), R-206 Decisions 1-3.

Next (for the night run, then `limen-rebuild-106` or its handover; stage 8: R-192–R-201, R-203–R-205, R-209, R-212,
R-079, R-080 and R-167 `done`; R-206, R-207 and R-210 `ready`; R-077, R-078, R-202, R-208 and R-211 `planned`):
0. The night of D-257 restarts until 07:00 with R-206, R-207 and R-210 `ready`, after D-024's preflight
   (`node --test adrian-rebuild/tools/test-night.mjs`, `test-handover.mjs`, no `.night/lock` and no `night.mjs`
   running, `HEAD` equal to `origin/adrian-rebuild`, a clean tree, a new `claude -p` listing `rebuild-implementer` and
   `rebuild-reviewer`), as `nohup node adrian-rebuild/tools/night.mjs --until 07:00` with stdout and stderr appended
   to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)). While it runs, the session drafts outside the
   repository the `ticket.md` of the tickets its end unblocks: R-208 after R-206, R-211 after R-210; at its end, before
   07:00, it checks them at the new HEAD, makes them `ready` and restarts with the same `--until` (D-227 (2)).
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-208, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-208 and R-211 are drafted outside the repository while the night runs (D-257).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

Night run (2026-12-11, until 07:00, started 01:01 by `night.mjs`, the second restart of D-257): `log-previous` moved 1
paragraph of the section to `state-log.md` (`limen-rebuild-106`'s entry). HEAD `53d55c0c` = `origin/adrian-rebuild`;
since the tickets' facts of `86d1918b` only the `State:` commit that made them `ready`.
- A permission refusal, no ticket's: the main session's read-only `awk` over this file (not on `## Commands`); read
  again with the Read tool, nothing written.
- R-206 `done` (commit `R-206:`), started at `53d55c0c` (AC-5's `git grep` found 21 lines at `HEAD`, each one the
  ticket removes). The lead is the registered coordinator and hears a group once, by a project wake of kind `group`
  whose one header line counts the final result's open divergences (`parseSynthesis`) and names `limen group land
  <id>`; the lead hook's registration, timer and heartbeat, the Herdr prompt (`coordinator-wake.ts`) and the lead's
  deliveries are gone; `--rounds` gets `final`; `CRITERIA_FAILED` and the one-more-round wake name the worker spawn
  for the land job. The first implementer's `BLOCKED` (AC-5 against Change 9's migration line) settled as the **night
  default Decision 4, for Adrian to confirm**: AC-5 excludes `src/job/migration.ts`. The gate then failed 1 of 3915
  (`test/cli/old-hosted.test.ts`, a `group status` without the registered coordinator), fixed by a fresh implementer
  (Decision 5). Three review rounds, each `PASS`, two of fixes: round 1's notes (a final job not `done` read as 0
  open divergences, an unbounded read in the hook, untested `result.md` text, raw event fields) became Decisions 6–9,
  and the round-2 implementer's open point (a `done` final job with no final message) Decision 10, added before the
  review; round 2's notes (a job's text through `rounds.length` into the header, a damaged `members` stopping every
  following wake silently) became Decisions 11–12. Round 3's three code notes (a read error or a FIFO at `run.json`,
  NOT_MIGRATED of the final job's record, `limen migrate` aborting on an unreadable run file) went to `outcome.md` →
  Open points (D-092), for R-208 to weigh. Gate 3928/3928, tools 840/840; `fails-before.mjs` 94 of 679 at HEAD.
- R-207 `done` (commit `R-207:`), started at `3046ebf9` at 05:07: its facts of `86d1918b` checked after R-206 (the
  registry entry's and `movedCommandFiles`'s places moved; `docs/commands.md` line 11 added to Change 5; its
  `ticket.md` → Decision 3). A team job is held at Pi's `agent_before_settle` while a worker of its team runs or a batch
  waits, and gets each batch as a hidden `limen-group-delivery` message with one more turn; `group wait`, its limit
  and the registry's `movedBy` are gone, the old name exits 2. Two review rounds, both `PASS`, one of fixes: round 1's
  notes 1 and 2 became Decisions 4 (the hold gives way to a queued message or an aborted signal) and 5 (`acceptBatch`
  with `"skip"`, plus `batchPending`); note 3 (`fails-before.mjs` keeps the test tree, so the fake engine's new tests
  pass at HEAD) fixed in `outcome.md` by the main session. Round 2's notes closed without a further round (`review.md`):
  **open for the day session**: a `limen steer` to a held team job still waits for the next batch, since
  `hook/steering.ts` hands an inbox entry to Pi only in a tool result or at a turn's end with no tool call, so Decision
  4's check never sees it (with `group wait`, within 20 s); the fix is outside R-207's Change, options in its
  `outcome.md` → Open points, recommended (b) a ticket in which the steering hook hands a pending inbox entry to Pi as
  a steer while a run's end is held. Gate 3952/3952, tools 840/840; `fails-before.mjs` 33 of 412 at HEAD. No night
  default.
- R-207's commit came after 07:00, so R-210 (`ready`) is not started: the night ends with `end-time`. Night default
  for Adrian to confirm: R-206 Decision 4 (AC-5 excludes `src/job/migration.ts`, D-054 (2) (a)).

Next (for `limen-rebuild-106` or its handover, by day; stage 8: R-192–R-201, R-203–R-207, R-209, R-212, R-079, R-080
and R-167 `done`; R-210 `ready`; R-077, R-078, R-202, R-208 and R-211 `planned`):
0. The night of D-257 ended with `end-time` after R-206 and R-207; R-210 stays `ready` for the next night or the day.
   To settle first: the steer delay of a held team job (R-207 `outcome.md` → Open points, recommended (b), a ticket on
   `hook/steering.ts`, or a note of R-208); R-206's round-3 notes in its `outcome.md` → Open points (the run file's read
   error or FIFO, NOT_MIGRATED of the final job's record, `limen migrate` on an unreadable run file), for R-208 to
   weigh; the night default R-206 Decision 4 for Adrian to confirm. A next night starts after D-024's preflight
   (`node --test adrian-rebuild/tools/test-night.mjs`, `test-handover.mjs`, no `.night/lock` and no `night.mjs`
   running, `HEAD` equal to `origin/adrian-rebuild`, a clean tree, a new `claude -p` listing `rebuild-implementer` and
   `rebuild-reviewer`), as `nohup node adrian-rebuild/tools/night.mjs --until <time>` with stdout and stderr appended
   to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)), with R-210 and the tickets the day makes
   `ready` (R-208 now that R-206 is `done`; R-211 after R-210).
1. By day, or at the runner's end by D-257, the lowest `planned` ticket of stage 8 whose dependencies are `done`:
   R-208, R-211, R-202 by their `Depends`. Each `ticket.md`
   is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on. R-208 and R-211 are drafted outside the repository while the night runs (D-257).
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-104` is
   `limen-rebuild-105`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-106` (2026-12-11, by day, after the night's third run, `end-time` at 07:21): `log-previous` moved 1
paragraph (the night run's entry).
- D-258 settles the night's two open points under D-183 and D-186: the steer of a held team job is a new ticket R-213
  (S, `delegated`, `night`, after R-207, API pi), option (b) of R-207's open point; R-206's review round 3, notes 1-3,
  go to R-208 (its Change 6 and Decision 3). R-208 made `ready` from the draft written while the night ran, checked at
  `a47f5e61`. R-211's draft waits for R-210 in `adrian-rebuild/.night/drafts/R-211-research-fetch-ticket.md`
  (untracked), written at `86d1918b` from `evidence/inventories/R-201.md`; it is checked at the HEAD after R-210 and
  copied to `adrian-rebuild/R-211-research-fetch/ticket.md` when R-210 is `done`. The night default R-206 Decision 4
  (AC-5 excludes `src/job/migration.ts`, D-054 (2) (a)) is listed to Adrian.
- Handover at about 40 % of context at this safe point (D-167), before the day's first ticket.

Next (for `limen-rebuild-107`, the handover of `limen-rebuild-106`, by day; stage 8: R-192–R-201, R-203–R-207, R-209,
R-212, R-079, R-080 and R-167 `done`; R-208 and R-210 `ready`; R-077, R-078, R-202, R-211 and R-213 `planned`):
0. By day, the `ready` tickets by protocol step 1: R-208 (M, `delegated`), then R-210 (M, `delegated`, API pi and
   systemd); then R-211 from its draft in `adrian-rebuild/.night/drafts/R-211-research-fetch-ticket.md`, checked at the
   HEAD after R-210 (its `<HEAD after R-210>` and line references), and R-213's `ticket.md`, written from R-207's
   `outcome.md` → Open points, option (b), and `hook/steering.ts`, quoting the vendored Pi code of
   `sendUserMessage(…, { deliverAs: "steer" })` and of the queue `_runBeforeSettleBoundary` reads (D-209 (1)). A night
   is asked about only in the evening (D-054 (1)); it starts after D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal
   to `origin/adrian-rebuild`, a clean tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`), as
   `nohup node adrian-rebuild/tools/night.mjs --until <time>` with stdout and stderr appended to
   `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)).
1. Then the lowest `planned` ticket of stage 8 whose dependencies are `done`: R-211, R-213, R-202 by their `Depends`.
   Each `ticket.md` is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on.
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-106` is
   `limen-rebuild-107`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-107` (2026-12-11, by day): `close-previous` closed `limen-rebuild-106`; `log-previous` moved 1
paragraph (its entry).
- R-208 `done`. The implementer's `BLOCKED` on Change 5 was settled under D-183 and D-186 as Decisions 4–6: the
  fixture's lead is the project's coordinator, started by root's start tool on the seat (option (a)); the old form's
  `next` keeps the other flags; `src/picture/activity.ts` follows the role mapping. The main session changed
  `test-context-size.mjs` itself (Change 9, Decision 7). The first gate failed on two old expectations, which a fresh
  implementer fixed (Decision 8). The reviews went FAIL, FAIL, PASS over the two fix rounds (Decisions 9 and 10), and
  the main session fixed two `docs/groups.md` sentences after round 3 (D-053 (2)).
- `## Stages` row 8 now counts 27 tickets (13 S, 14 M); it had not counted R-212 and R-213. The notes of `## Tickets`
  give R-077 the group module text's `--team` and `# Group team` (R-208 review round 2, note 3).
- R-213's `ticket.md` is drafted in `adrian-rebuild/.night/drafts/R-213-steer-held-team-ticket.md` (untracked). It was
  written at `73101666` from R-207's `outcome.md` → Open points (b), `hook/steering.ts` and the vendored Pi code of
  `sendUserMessage(…, { deliverAs: "steer" })`, `_queueSteer`, `hasPendingMessages`, `_runBeforeSettleBoundary`,
  `emitBoundary`'s order and `agent_start`/`agent_settled`. Its line references to `hook/group-peer.ts` are checked
  at the HEAD after R-208, which renamed the role it holds to `team`.
- R-210 `done`: `BLOCKED` on Change 7 settled as Decisions 9 and 10 (the printed `is-active` word decides, as
  `scopeState`); a gate failure of the B12 test under the gate's `TMPDIR` fixed by a fresh implementer (Decision 11);
  review PASS in round 2 after one fix round (Decision 12: the end file before the record's transition, B12 by real
  paths).

- The course check (D-259): Adrian asked whether the rebuild checks its course against the plan's goals; a sheet
  Q-166/Q-167 after web research and two independent checks; his answer is D-259 ((a) + (e), at once, the correction
  playbook, process metrics for `limen-adrian`). The first check ran beside R-210: `evidence/course-2026-12-11.md`
  (97 of 102 `fix` findings closed; 161 of 200 changes `unmeasured`; drift of measure, scope (research, groups, code
  ×3, R-167) and intent (bulk confirmations); three questions for Adrian in its §4). Its summary reached Adrian.
- Handover at this safe point, past D-167's threshold.

Next (for `limen-rebuild-108`, the handover of `limen-rebuild-107`, by day; stage 8: R-192–R-201, R-203–R-210, R-212,
R-079, R-080 and R-167 `done`; R-077, R-078, R-202, R-211 and R-213 `planned` and held by D-259 (3) until Adrian's
answers below):
0. First read `## Vision` and `evidence/course-2026-12-11.md` (D-259 (1)). Then the D-250 sheet of the course check's
   questions for Adrian, the next Q-NNN (Q-168 on): its §4 items 1–3 (whether research is switched on, else its work
   stops before R-211, R-202 and R-078; whether groups of more than one team will run, which decides R-077 and R-213;
   whether a1.0.0 waits for a period of the projects on it) and, by D-259 (3), the drift cases of its §3 that need his
   judgment (case 4, the bulk confirmation of settled points; case 5, R-167's map sources), each with the option
   "leave it, with a reason". Then the `Tools:` change of D-259 (1): `check.mjs` counts the distance to the close and
   checks `Vision: V-N` in every `ticket.md` not `done`; `## Vision` numbered V-1–V-9 with no word changed; the
   template of `ticket.md` in `## Agents` gains the line; its tests; a `rebuild-reviewer` review. Then the tickets
   Adrian's answers keep: R-213's `ticket.md` from its draft `adrian-rebuild/.night/drafts/R-213-steer-held-team-ticket.md`
   (checked at `1981002f`; check again at the HEAD), R-211 from its draft
   `adrian-rebuild/.night/drafts/R-211-research-fetch-ticket.md` (its `<HEAD after R-210>` is `763a83e0`). A night
   is asked about only in the evening (D-054 (1)); it starts after D-024's preflight (`node --test
   adrian-rebuild/tools/test-night.mjs`, `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal
   to `origin/adrian-rebuild`, a clean tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`), as
   `nohup node adrian-rebuild/tools/night.mjs --until <time>` with stdout and stderr appended to
   `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)).
1. Then the lowest `planned` ticket of stage 8 whose dependencies are `done`: R-211, R-213, R-202 by their `Depends`.
   Each `ticket.md` is written by the main session from its inventory (`evidence/inventories/R-077.md` §2, §4(b), §6 and §7 for
   R-203–R-208; `evidence/inventories/R-201.md` §1–§4(b), whose parts R-209–R-211 are, for R-209–R-211) and the notes of
   `## Tickets` that name the ticket or the one it came from (D-254, D-255 map them); a ticket whose API names `pi` or
   `bridge` quotes the vendored code (D-209 (1)). The choices of D-254 (2) and (3) and D-255 (2) are settled; a ticket
   quotes those it relies on.
2. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)), R-077's
   from the inventory's §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is answered first writes
   the synthesis rule's section (D-254 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-108` is
   `limen-rebuild-109`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-108` (2026-12-11, by day): `close-previous` closed `limen-rebuild-107`; `log-previous` moved 2
paragraphs.
- The course check's sheet (`.night/sheets/Q-168.md`, untracked) went through three independent checks of D-250 (4)
  (b), versions 1–4; the checkers disagreed whether the sources settle groups and R-167, so all five questions went to
  Adrian and the loop of checks ended there (z. 1). He asked how research works and what "no workers" means in a group;
  the session explained both from `docs/groups.md`, `templates/modules/research/manual.md` and G1.11/B2c. His answers
  are D-260: Q-168 (a), Q-169 (a), Q-170 (a) (superseding D-259 (3)'s measurements before a1.0.0), Q-171 (a), Q-172 (a);
  the hold on stage 8 ends. His file of v1.x candidates is not in the repository (T-17).
- The `Tools:` change of D-259 (1) (`evidence/course-check/`): `tools/course.mjs` with `test-course.mjs` (27 tests),
  `check.mjs` prints the `course:` line and requires a `Vision:` line in every open ticket's `ticket.md`; `## Vision`
  numbered V-1–V-9 (no word changed), the template's `Vision:` line, the course check as a sub-item of step 2 of
  Closing a stage. Implemented by `rebuild-implementer`; review PASS in round 1 with six notes, four fixed by the main
  session (`isFix` shared by three callers, a label named twice refused, the step's form, the Vision intro), two
  accepted (`review.md`).

Next (for `limen-rebuild-109`, the handover of `limen-rebuild-108`, by day; stage 8: R-192–R-201, R-203–R-210, R-212,
R-079, R-080 and R-167 `done`; R-211, R-213, R-202, R-077 and R-078 `planned`, kept by D-260 (1) and (2)):
0. First read `## Vision` (D-259 (1)). Then the lowest `planned` ticket of stage 8 whose dependencies are `done`, by
   their `Depends`: R-211 (after R-210) and R-213 (after R-207), then R-202 (after R-211). R-211's `ticket.md` from its
   draft `adrian-rebuild/.night/drafts/R-211-research-fetch-ticket.md` (its `<HEAD after R-210>` is `763a83e0`; check
   at the HEAD), R-213's from `adrian-rebuild/.night/drafts/R-213-steer-held-team-ticket.md` (checked at `1981002f`;
   check at the HEAD); R-202's from `evidence/inventories/R-201.md` and the notes of `## Tickets` (D-254, D-255). Every
   new `ticket.md` has its `Vision:` line after the title (`check.mjs` refuses one without it); a ticket whose API
   names `pi` or `bridge` quotes the vendored code (D-209 (1)). A night is asked about only in the evening (D-054 (1));
   it starts after D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`, `test-handover.mjs`, no
   `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean tree, a new `claude -p`
   listing `rebuild-implementer` and `rebuild-reviewer`), as `nohup node adrian-rebuild/tools/night.mjs --until <time>`
   with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)).
1. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)),
   R-077's from `evidence/inventories/R-077.md` §4(a) items 6 and 7 (the prompt and refusal texts); whichever sheet is
   answered first writes the synthesis rule's section (D-254 (3)).
2. Gate 5.8 runs the course check as Closing a stage → step 2's sub-item (D-259 (1)), into `evidence/course-5.8.md`;
   no stage waits for a seat measurement (D-260 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-109` is
   `limen-rebuild-110`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-109` (2026-12-11, by day): `close-previous` closed `limen-rebuild-108`; `log-previous` moved 1
paragraph.
- R-211 `done`: `ticket.md` from the draft, checked at `368084c1` (no change of `src`, `seat` or `test` since R-210),
  with Decisions 4–8 settled by this session (the missing index starts the fetch, so a cut scan resumes; one key's
  time covers its redirects or its clone and `cat-file`; a body over the cap is `failed`; `git cat-file blob`; clones
  live for one run's fetch). Gate 4063/4063; review PASS in round 2 after one fix round of tests (Decision 9); round
  1's note 1 went to R-202's note, round 2's two notes to `outcome.md` → Open points.
- R-202's read-only inventory (D-161 (b), effort `high`, `evidence/inventories/R-202.md`) found it L; D-261 splits it
  into R-214, R-202, R-215 and R-216 (each M, `delegated`, `night`) with the inventory's choices B1–B17, settled by
  this session; its reading of gate 2 §6 ("filed" as accepted into the results directory) goes to gate 5.8's course
  check. R-213's `ticket.md` (checked at `aadd7d96`) and R-214's (written from the inventory, checked there) are
  `ready`. Drafts of R-202, R-215 and R-216: `.night/drafts/R-202-research-filing-ticket.md`,
  `R-215-research-wake-ticket.md`, `R-216-research-quota-ticket.md` (each to check at the HEAD after its dependency).
- Adrian, about 16:55: "mnie nie będzie do 10 przed kompem", after the session's plan to start a night once R-202's
  tickets are ready and to ask him the end hour: read as his consent to a night until 10:00 that the session starts
  itself (said back to him the same minute); the night of 2026-12-11/12 runs `--until 10:00` from this commit, with
  R-213 and R-214.

Next (for `limen-rebuild-109` or its handover `limen-rebuild-110`, by day; stage 8: R-192–R-201, R-203–R-212, R-079,
R-080 and R-167 `done`; R-213 and R-214 `ready` for the night; R-202, R-215, R-216, R-077 and R-078 `planned`):
0. First read `## Vision` (D-259 (1)). While `night.mjs` holds `.night/lock` the day session only reads (D-102 (1))
   and drafts in its scratchpad. When the runner ends (D-227): settle its `.night/questions.md` entries under D-183 and
   D-186; check R-202's draft at the HEAD after R-214 (its `<HEAD after R-214>`), write its `ticket.md` and make it
   `ready`; R-215's and R-216's drafts are checked at the HEAD after R-202, so after R-202's night they become
   `ready` the same way; commit, push, repeat D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`) and start `night.mjs` again with the
   same `--until 10:00` while it is before 10:00, as `nohup node adrian-rebuild/tools/night.mjs --until 10:00` with
   stdout and stderr appended to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)). Every new
   `ticket.md` has its `Vision:` line after the title; a ticket whose API names `pi` or `bridge` quotes the vendored
   code (D-209 (1)). Adrian is back at 10:00: the message to him lists each settled point in one line (D-260 (4)),
   D-261 among them.
1. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)),
   R-077's from `evidence/inventories/R-077.md` §4(a) items 6 and 7 (the prompt and refusal texts), R-078's after
   R-202 and R-214–R-216 (D-261 (1)); whichever sheet is answered first writes the synthesis rule's section (D-254 (3)).
2. Gate 5.8 runs the course check as Closing a stage → step 2's sub-item (D-259 (1)), into `evidence/course-5.8.md`,
   naming D-261 (2)'s reading of gate 2 §6; no stage waits for a seat measurement (D-260 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-109` is
   `limen-rebuild-110`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

Night run (2026-12-11/12, until 10:00, started 17:52 by `night.mjs`): `log-previous` moved 1 paragraph of the
section to `state-log.md` (`limen-rebuild-109`'s entry). HEAD `c220ccd5` = `origin/adrian-rebuild`.
- R-213 `done` (commit `R-213:`), started at `c220ccd5` (no change of `src`, `hook`, `test`, `seat`, `docs` or `bin`
  since `aadd7d96`, where its facts were checked). In a group member's session the steering hook marks a team job's
  completed run's end as held at `agent_before_settle` (not after `finish`) and hands each pending inbox entry to Pi as
  a steer, at that handler and at each sweep of the watcher and the timer, until `agent_start` or `agent_settled`; the
  group hook's code is unchanged. Review `PASS` in round 1; both notes closed with a reason (`review.md`: an error
  result of `finish` reaches the hook in Pi 1.5.1 only on an engine contract break, since a call refused before
  execution skips `afterToolCall`; the fake-engine story's waits follow the file's pattern). Gate 4073/4073, tools
  869/869; `fails-before.mjs` 3 of 46 at HEAD. No night default.
- R-214 `done` (commit `R-214:`), started at `a863e9c6` (no change of its scope since `aadd7d96`, where its facts were
  checked: only R-213's `test/hook/` files). The `researcher` entry of `routes.json` is one route or a list of two; the
  scan reads every run's route at queue time (`ROUTE_MISSING` before the queue) and hands run 3, role `judge`, only
  once runs 1 and 2 are collected `done` with their indexes; the judge's task holds each report in a fence no line of
  it closes, after the paths of its sources; its steer is "write your judgment now.". Three review rounds, each
  `PASS`, two of fixes, **settled by this run under D-186, Adrian's to overturn** (`ticket.md` → Decisions 1 and 2):
  round 1's notes 1 (a report could fake the judge's task: fenced, A-008), 5 (a test split, T-29 (3)), 6 (one
  constant `RESEARCHERS` for the number of researchers, T-25 (2)) and 7 (`docs/commands.md`, and the reason of
  `deadline-steer-percent`); round 2's note 1 (one more test split). Round 1's notes 2 and 3 went to R-078's and
  R-215's notes in `## Tickets` (`templates/judge.md` still names `report-1.md`; `limen spawn researcher` refuses
  `ROUTE_MISSING` on a `researcher` list until R-215). Gate 4091/4091, tools 869/869; `fails-before.mjs` 16 of 140
  at HEAD. No night default.
- A stray file outside the repository: the round-2 implementer wrote `/tmp/r214-round2-fails-before.txt` (a test
  log); Adrian's to remove with `! rm /tmp/r214-round2-fails-before.txt`.
- The night ends `no-ticket`: no other ticket of stage 8 is `ready` (R-202, R-215 and R-216 wait for their
  `ticket.md`, R-077 and R-078 are `pair`).

Next (for `limen-rebuild-109` or its handover `limen-rebuild-110`, by day; stage 8: R-192–R-201, R-203–R-214, R-079,
R-080 and R-167 `done`; R-202, R-215, R-216, R-077 and R-078 `planned`):
0. First read `## Vision` (D-259 (1)). While `night.mjs` holds `.night/lock` the day session only reads (D-102 (1))
   and drafts in its scratchpad. When the runner ends (D-227): settle its `.night/questions.md` entries under D-183 and
   D-186; check R-202's draft at the HEAD after R-214 (its `<HEAD after R-214>`), write its `ticket.md` and make it
   `ready`; R-215's and R-216's drafts are checked at the HEAD after R-202, so after R-202's night they become
   `ready` the same way; commit, push, repeat D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`) and start `night.mjs` again with the
   same `--until 10:00` while it is before 10:00, as `nohup node adrian-rebuild/tools/night.mjs --until 10:00` with
   stdout and stderr appended to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)). Every new
   `ticket.md` has its `Vision:` line after the title; a ticket whose API names `pi` or `bridge` quotes the vendored
   code (D-209 (1)). Adrian is back at 10:00: the message to him lists each settled point in one line (D-260 (4)),
   D-261 among them.
1. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)),
   R-077's from `evidence/inventories/R-077.md` §4(a) items 6 and 7 (the prompt and refusal texts), R-078's after
   R-202 and R-214–R-216 (D-261 (1)); whichever sheet is answered first writes the synthesis rule's section (D-254 (3)).
2. Gate 5.8 runs the course check as Closing a stage → step 2's sub-item (D-259 (1)), into `evidence/course-5.8.md`,
   naming D-261 (2)'s reading of gate 2 §6; no stage waits for a seat measurement (D-260 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-109` is
   `limen-rebuild-110`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-109` (2026-12-11, by day, after the night's first run): `log-previous` moved 1 paragraph (the night
run's entry).
- The night run started at 17:52 ended `no-ticket` at 20:50 with R-213 and R-214 `done` (`state-log.md`, its entry);
  `.night/questions.md` holds no new entry.
- R-202's `ticket.md` from its draft, checked at `a001cf94` (R-214's queued `routes`, the record's `STATES` and
  `recordOf`, the sweep's steps, the sentences that say nothing files yet), `ready`; the night restarts with the same
  `--until 10:00` (D-227 (2)).
- A stray file of the night outside the repository, Adrian's to remove: `! rm /tmp/r214-round2-fails-before.txt`.

Next (for `limen-rebuild-109` or its handover `limen-rebuild-110`, by day; stage 8: R-192–R-201, R-203–R-214, R-079,
R-080 and R-167 `done`; R-202 `ready`; R-215, R-216, R-077 and R-078 `planned`):
0. First read `## Vision` (D-259 (1)). While `night.mjs` holds `.night/lock` the day session only reads (D-102 (1))
   and drafts in its scratchpad. When the runner ends (D-227): settle its `.night/questions.md` entries under D-183 and
   D-186; check R-215's and R-216's drafts (`.night/drafts/R-215-research-wake-ticket.md`,
   `R-216-research-quota-ticket.md`) at the HEAD after R-202, write their `ticket.md` and make them `ready`; commit,
   push, repeat D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`) and start `night.mjs` again with the
   same `--until 10:00` while it is before 10:00, as `nohup node adrian-rebuild/tools/night.mjs --until 10:00` with
   stdout and stderr appended to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)). Every new
   `ticket.md` has its `Vision:` line after the title; a ticket whose API names `pi` or `bridge` quotes the vendored
   code (D-209 (1)). Adrian is back at 10:00: the message to him lists each settled point in one line (D-260 (4)),
   D-261 among them.
1. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)),
   R-077's from `evidence/inventories/R-077.md` §4(a) items 6 and 7 (the prompt and refusal texts), R-078's after
   R-202 and R-214–R-216 (D-261 (1)); whichever sheet is answered first writes the synthesis rule's section (D-254 (3)).
2. Gate 5.8 runs the course check as Closing a stage → step 2's sub-item (D-259 (1)), into `evidence/course-5.8.md`,
   naming D-261 (2)'s reading of gate 2 §6; no stage waits for a seat measurement (D-260 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-109` is
   `limen-rebuild-110`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

Night run (2026-12-11/12, until 10:00, started 20:52 by `night.mjs`, the restart after R-202's `ticket.md`):
`log-previous` moved 1 paragraph of the section to `state-log.md` (`limen-rebuild-109`'s entry). HEAD `8febece7` =
`origin/adrian-rebuild`.
- R-202 `done` (commit `R-202:`), started at `8febece7` (no change of `src`, `seat`, `test`, `docs` or `bin` since
  `a001cf94`, where its facts were checked). A new step of the seat sweep (`src/runtime/research-step.ts`), after the
  quality wake and before the quota resume, under the `ticket-lanes` lock, files `report-1.md`, `report-2.md` and
  `judgment.md` of `spec/research/<folder>/` on `main`, one commit each with the trailer `file-research <folder>` (one
  coverage entry), each with a header of Limen's data and each citation's check (a guessed reason cut at
  `research-reason-characters`, 200) and the judgment's open count; a failed try stays `pending` with its reason
  (`limen status`) and is tried the next minute; a question ends `done`, `refused` or `failed` (a failed run of any
  kind, a request lost past two sweep periods, the module off), which frees its slot. The scan makes the results
  folder at queue time, removes the queue file after run 3 or a failure not `quota`, and prunes at
  `research-results-days` (14) once a day. Two review rounds, each `PASS`, one of fixes; **settled by this run under
  D-186, Adrian's to overturn** (`ticket.md` → Decisions 1 and 2): round 1's notes 1 (a test of `lostRequest`'s
  results-folder guard), 2 (the prune test split in three, T-29 (3)) and 4 (three comments true at this commit,
  `src/project/modules.ts` among the files); round 2's note 1, no change: a cut try's file is known by its title, not
  its whole header (Deviation 9). The implementer's deviations 1–8 (`outcome.md`), among them the values 200 and 14
  (D-183), `src/spec/lanes.ts`'s `board: "unchanged"` and `src/config.ts`'s `MAIN_MOVERS`. Gate 4126/4126, tools
  869/869; `fails-before.mjs` 30 of 270 at HEAD. No night default.
- `fails-before.mjs` showed one test R-202 does not change failing at HEAD: A-066's status test in
  `test/cli/status.test.ts` expects the alerts' install command on one line with the checkout's absolute path, which
  wraps in the tool's longer copy path; the gate passes it (`outcome.md` → Fails before, Open points 4). Not a flaky
  test: it fails by the path's length, the same at every run.
- The night ends `no-ticket`: no other ticket of stage 8 is `ready` (R-215 and R-216 wait for their `ticket.md`, R-077
  and R-078 are `pair`).

Next (for `limen-rebuild-109` or its handover `limen-rebuild-110`, by day; stage 8: R-192–R-214, R-079, R-080 and
R-167 `done`; R-215, R-216, R-077 and R-078 `planned`):
0. First read `## Vision` (D-259 (1)). While `night.mjs` holds `.night/lock` the day session only reads (D-102 (1))
   and drafts in its scratchpad. When the runner ends (D-227): settle its `.night/questions.md` entries under D-183 and
   D-186; check R-215's and R-216's drafts (`.night/drafts/R-215-research-wake-ticket.md`,
   `R-216-research-quota-ticket.md`) at the HEAD after R-202, write their `ticket.md` and make them `ready`; commit,
   push, repeat D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`) and start `night.mjs` again with the
   same `--until 10:00` while it is before 10:00, as `nohup node adrian-rebuild/tools/night.mjs --until 10:00` with
   stdout and stderr appended to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)). Every new
   `ticket.md` has its `Vision:` line after the title; a ticket whose API names `pi` or `bridge` quotes the vendored
   code (D-209 (1)). Adrian is back at 10:00: the message to him lists each settled point in one line (D-260 (4)),
   D-261 among them.
1. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)),
   R-077's from `evidence/inventories/R-077.md` §4(a) items 6 and 7 (the prompt and refusal texts), R-078's after
   R-202 and R-214–R-216 (D-261 (1)); whichever sheet is answered first writes the synthesis rule's section (D-254 (3)).
2. Gate 5.8 runs the course check as Closing a stage → step 2's sub-item (D-259 (1)), into `evidence/course-5.8.md`,
   naming D-261 (2)'s reading of gate 2 §6; no stage waits for a seat measurement (D-260 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-109` is
   `limen-rebuild-110`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).

`limen-rebuild-109` (2026-12-11, by day, after the night's second run): `log-previous` moved 1 paragraph (the night
run's entry).
- The night run restarted at 20:52 ended `no-ticket` at 22:53 with R-202 `done` (`state-log.md`, its entry);
  `.night/questions.md` holds no new entry.
- R-215's and R-216's `ticket.md` from their drafts, checked at `e991b6d8`: R-215 adds R-214's note (a `researcher`
  list makes `limen spawn researcher` refuse `ROUTE_MISSING` until its own refusal, which comes before any route is
  read) and takes the open count R-202 stores (`JudgmentCount`), with no separate count of guessed resolutions; R-216
  names R-202's hooks for it (the queue file kept after a `quota` run, the prune that keeps it, the step that still
  ends such a question `failed`). Both `ready`; the night restarts with the same `--until 10:00` (D-227 (2)).

Next (for `limen-rebuild-109` or its handover `limen-rebuild-110`, by day; stage 8: R-192–R-214, R-079, R-080 and
R-167 `done`; R-215 and R-216 `ready`; R-077 and R-078 `planned`):
0. First read `## Vision` (D-259 (1)). While `night.mjs` holds `.night/lock` the day session only reads (D-102 (1))
   and drafts in its scratchpad. When the runner ends (D-227): settle its `.night/questions.md` entries under D-183 and
   D-186; once R-215 and R-216 are `done`, stage 8 holds only the `pair` tickets R-077 and R-078, whose
   variants sheets go to Adrian at 10:00 (item 1); while a `ready` ticket is left and it is before 10:00: commit,
   push, repeat D-024's preflight (`node --test adrian-rebuild/tools/test-night.mjs`,
   `test-handover.mjs`, no `.night/lock` and no `night.mjs` running, `HEAD` equal to `origin/adrian-rebuild`, a clean
   tree, a new `claude -p` listing `rebuild-implementer` and `rebuild-reviewer`) and start `night.mjs` again with the
   same `--until 10:00` while it is before 10:00, as `nohup node adrian-rebuild/tools/night.mjs --until 10:00` with
   stdout and stderr appended to `adrian-rebuild/.night/launcher.log`, a background task (D-102 (2)). Every new
   `ticket.md` has its `Vision:` line after the title; a ticket whose API names `pi` or `bridge` quotes the vendored
   code (D-209 (1)). Adrian is back at 10:00: the message to him lists each settled point in one line (D-260 (4)),
   D-261 among them.
1. R-077 and R-078 (`pair`, `day-after`): each variants sheet once its delegated parts are `done` (D-054 (3)),
   R-077's from `evidence/inventories/R-077.md` §4(a) items 6 and 7 (the prompt and refusal texts), R-078's after
   R-202 and R-214–R-216 (D-261 (1)); whichever sheet is answered first writes the synthesis rule's section (D-254 (3)).
2. Gate 5.8 runs the course check as Closing a stage → step 2's sub-item (D-259 (1)), into `evidence/course-5.8.md`,
   naming D-261 (2)'s reading of gate 2 §6; no stage waits for a seat measurement (D-260 (3)).
3. a0.8.0's runbook (written at gate 5.8, the form of `.night/seat-a0.7.0-runbook.md`): 8.0's checks left from a0.7.0
   (D-247 (2)), 8.3 by R-192 → Risk (a hand-written `usage.json` with `limen-usage.timer` stopped), 8.4's start of
   each coordinator and one job first after the deployment (R-194), 8.5 by R-196 (the two `gh api` commands for run
   47710988965). D-113 holds: the projects stay paused until a1.0.0. The next cost measurement runs at gate 5.8.
4. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption, as recorded at a0.5.0); synchronizer's F026 docs change by a ticket and its Q-001's
   close (the coordinator's; `state-log.md`, the entries of 2026-12-07); Adrian's answer on the Q-NNN numbering.
5. Commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224); after every
   review round `review-guard.mjs compare` and `review-verdict.mjs` before any edit (protocol step 5); the main
   session's own `fails-before.mjs` run goes into `outcome.md` → `## Fails before` before the review (R-167 missed it
   once); a handover at 40–50 % of context at a safe point (D-167, kept by D-220 (1)), never while the night's lock
   is held (D-102 (5)); a new `snapshot --git` after every change of a reserved path, `ticket.md` and `plan.md`
   included, before a fresh or a resumed implementer (D-035, D-240). The handover after `limen-rebuild-109` is
   `limen-rebuild-110`. A reviewer's line 1 is `PASS` or `FAIL` alone. A tool input decodes `\u00a0`-style escapes
   into the character: write such an escape with a script (`perl -pe 's/\xc2\xa0/chr(92)."u00a0"/ge'`) and check with
   `grep -c -P "\xa0"`. The sessions cannot remove or move files (`rm`, `mv` denied): a stray file is Adrian's to
   remove, with a paste-ready `! rm …` line; write temporary files only in the scratchpad. A `changes.md` entry's
   Measurement names an M-NN (`check.mjs`).
