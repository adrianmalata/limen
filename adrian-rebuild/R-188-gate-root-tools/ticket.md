<!-- PL: Ticket R-188 (G2, A-025, T-28; D-243 (6), (15)): bramka projektu (`gateCommand`) i Checki ticketu działają na
zadeklarowanym PATH folderów roota, ale komenda może sama dopisać do PATH Node z domu konta agentów (tak zrobił
synchronizer 7.12), a ten plik może podmienić każdy job, poza swoim diffem, więc zaliczona bramka da się sfałszować.
Zmiana: jedna reguła w kodzie: komenda przebiegu kryteriów, która zmienia PATH albo nazywa dom konta, nie jest
uruchamiana, a przebieg zapisuje powód (land wtedy odmawia); dokumentacja i krok seata, który daje rootowi narzędzia
projektu (krok 7.11: Node 26 roota zamiast 24, D-245). Stan: done, tryb delegated; recenzja PASS w rundzie 1. -->

# R-188 A project's gate runs only root's tools

## Problem

D-243 (6), quoted from `plan.md`: "R-188 (S) "A project's gate runs only root's tools", with a seat step that installs
them (the note seen on the seat at a0.6.1)"; its reading (15): "the gate's tools are root's (stage 5's "only root-owned
code for agents", R-142), and R-188 names the seat step".

The note seen on the seat at a0.6.1 (`## Tickets`, settled under D-183 by `limen-rebuild-87`): "synchronizer's
`gateCommand` (6.0, D-232 (2)) ran `npm ci` on root's Node 24, which the project's engines refuse (`EBADENGINE`), so
every check of a change outside `spec/` failed and no review started (F026, F027); on 2026-12-07 the coordinator
proposed, and Adrian took through `land-owner` (his "z synchronizerem ogarnięte"), a gate command that puts the agents'
account's own Node 26 (`~/.local/node`) first on its `PATH`. That Node, like the account's home the gate already runs
with (`criteriaEnvironment`, `src/config.ts`), is a file any job of the account can replace outside its diff, so a
passed `AC-gate` can be forged unseen by review."

A-025's Decision, quoted from `audit.md`: "fix — All code run by agents comes from root-owned directories, loaded by
absolute paths … `accepted-risk` (G2): shell start-up files of the agents' account." Gate 2 §2's accepted risk (same
account): "deliberate tampering by a job with Limen's own files on the agents' account (records, markers, another job's
`result`, inbox, transcripts, cgroup moves, shell start-up files)". `## System requirements`, row "Each project's
toolchain": "root's alone on the declared PATH (`SWEEP_PATH`), which coordinators and jobs run with: synchronizer's npm
(root's Node), ledger's JDK 21 and Maven". D-201 (2) for Pi: "refuse to start Pi on a Node that is not root's alone,
naming root's, … never replaced in silence".

Facts at `81fc3ac1` (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. A criteria run (`src/job/criteria-runs.ts`, `eachResult`) runs each Check of the ticket, then the gate, each with
   `sh -c` in the job's worktree and the environment `criteriaEnvironment` (`src/config.ts`): the job's allow-listed
   environment, whose `PATH` is the declared PATH of root's folders (R-128) and whose `HOME` is the account's, with
   `TMPDIR` the run's own folder.
2. The gate command is `gateCommand` of the published copy's limits file (`gateCommand`, `src/project/limits.ts`), "one
   command that `sh -c` runs"; when there is none, `gateOf` records `AC-gate not run: <why>` among the run's reasons,
   and a Check whose scope does not start records `<ID> did not start: …` (`runOne`). Land refuses a run that did not
   pass (`RUN_NOT_PASSED`) unless its only reason is the spec-only one (D-243 (5)).
3. Nothing reads the command's text: a command that sets `PATH` or runs a program from the account's home runs as
   written.
4. Root's Node on the seat is 24.21.0, installed by `docs/seat/agent-setup.md` phase 4 at `/usr/bin/node` and
   `/usr/local/bin/node`, with its npm at `/usr/local/bin/npm`; the agents' account has its own Node 26 in
   `~/.local/node` (D-201).

Rules: A-025, G2, T-28, T-01 (loud: a skipped command records why), T-03 (no silent default), z. 14.

## Change

1. Tests first, failing at `81fc3ac1`:
   - `test/job/criteria-runs.test.ts`: a gate command that sets `PATH` (`PATH=…`, `export PATH=…`, `env PATH=…`), or
     names the account's home (`~/…`, `$HOME`, `${HOME}`, or the home's absolute path), does not run: the run records
     `AC-gate not run: <reason>`, where the reason names what the command does and that a criteria run uses only
     root's tools on the declared PATH; a Check that does the same records `<ID> not run: <reason>` and the run goes on
     with the next; a command with `~` inside quotes or as part of a word (`a~b`), or a variable whose name ends in
     `PATH` (`MANPATH=…`), runs.
   - `test/cli/land-refusals.test.ts` (or the land-conditions test that covers `RUN_NOT_PASSED`): a job whose run
     recorded such a reason refuses to land with `RUN_NOT_PASSED`.
2. `src/job/criteria-runs.ts` (or a small module beside it): one function that returns the reason a command of a
   criteria run must not run, or undefined; `gateOf` gives that reason as the gate's `missing`, and `eachResult` gives
   it as a Check's `notRun` before its scope starts. The account's home is the `HOME` of `criteriaEnvironment`.
3. `docs/jobs.md` (Criteria runs) and `docs/setup.md` where it describes `gateCommand`: a criteria run runs each command
   on the declared PATH of root's folders and refuses one that changes `PATH` or names the account's home; the
   project's toolchain is root's (words replace words, T-09).

## Out of scope

- The account's caches under its home (npm's `~/.npm`, Maven's `~/.m2`): they stay, under gate 2 §2's accepted risk of
  the same account (A-025's pattern for the shell start-up files), since a run with its own home would download every
  dependency at every run; Decision (1).
- `limen spawn --prepare`'s command: not a criteria run.
- Changing a project's gate command: the owner's, through the owner channel's `land-owner`.
- Phase 4 of `docs/seat/agent-setup.md` (root's Node): it pins a version and its checksums, which no session here can
  read; the session sets them after step 7.11 (Decision (3)).

## Acceptance

- AC-1: `node --test test/job/criteria-runs.test.ts` → exit 0.
- AC-2: `node --test test/cli/land-refusals.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-188.fails
  test/job/criteria-runs.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-188.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/job/criteria-runs.ts test/job/criteria-runs.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): no command of a criteria run that changes `PATH` or names the account's home runs, and each such
  command leaves its reason in the run.

## Migration

None in the code: no format on disk changes. On the seat, synchronizer's gate command puts `~/.local/node` first on its
`PATH` since 2026-12-07, so after this ticket every synchronizer run records `AC-gate not run` until the seat step in
`## Decisions` is done; the step comes before the deployment of the tag that carries this ticket.

## Risk

- The rule reads a shell command's text, not what the shell runs: a script the command calls can still set `PATH`.
  Such a script is in the job's diff (review reads it) or is the owner's; the rule closes the case seen on the seat, a
  command that reaches the account's files outside every diff.

## Rollback

`git revert $(git log --format=%H --grep='^R-188:' adrian-rebuild)`; the seat step needs no reverse step.

## Decisions

- 2026-12-08 (settled by `limen-rebuild-96` under D-183 while writing this ticket, Adrian's to overturn): (1) the gate
  keeps the account's `HOME`, so npm's and Maven's caches stay under gate 2 §2's accepted risk of the same account: a
  home of its own per run would download every dependency at every run (priority 4) and would still leave the account's
  other files in reach of a job; the tools themselves are root's (A-025). (2) The rule covers every command of a
  criteria run, the ticket's Checks as well as the gate, since a gate refused for `~/.local/node` would otherwise move
  the same prefix into the Checks; a command it refuses records why and the run goes on (T-01), so land refuses through
  `RUN_NOT_PASSED`.
- 2026-12-08 (Adrian, D-245 (2): "zgodnie z rekomendacją"): the seat step is 7.11, option (a): root installs Node 26 in
  place of 24 at `/usr/bin/node` and `/usr/local/bin/node`, with its npm, as phase 4 of `docs/seat/agent-setup.md`
  installs 24, so one Node of root's runs Limen, Pi and every project's toolchain; then Adrian's `land-owner` drops the
  `~/.local/node` prefix from synchronizer's `gateCommand`. Rejected: (b) root stays on 24 and synchronizer accepts
  Node 24 in its `engines`.
- 2026-12-08 (settled by `limen-rebuild-96` under D-183, Adrian's to overturn): (3) this ticket leaves phase 4 of
  `docs/seat/agent-setup.md` as it is: the phase pins Node's version and its checksums, which neither the implementer
  nor the main session can read without the network; gate 5.7 writes step 7.11 with the version, each file checked
  against the release's `SHASUMS256.txt`, and after the step the session sets phase 4 to what root installed.
