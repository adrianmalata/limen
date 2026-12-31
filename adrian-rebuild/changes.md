<!-- PL: Dziennik zmian przebudowy Limena: jeden wpis na zamknięty ticket R-NNN, tylko dopisywany, najnowszy na dole,
z plikami, źródłami (A-NNN, T-NN), dowodem, stanem pomiaru, commitem (po temacie „R-NNN:”, D-009) i wycofaniem. Wstęp
mówi, jak czytać wpisy: wyjątki od jednego commitu, pełne wycofanie w `ticket.md` i snapshot 0.1 przy zmianie formatu,
znaczenie `measured` i miejsce dowodów. Stan na 20.12.2026: 273 wpisy, od R-008 do R-273, wszystkie tickety etapów 1–9
zamknięte; poprawka a1.0.1 zrobiona (zielony przebieg CI, tag a1.0.1, `main` na nim). -->

# Changes

Append-only log of the rebuild, newest entry last. One entry per closed ticket, committed in that ticket's own commit
(D-009), in this format:

```
## YYYY-MM-DD R-NNN <title>
- What: <files, modules>
- Why: <A-NNN, T-NN>
- Proof: <command → exit 0>
- Measurement: measured | unmeasured (plan.md → Measurement: M-NN)
- Commit: R-NNN
- Rollback: git revert $(git log --format=%H --grep='^R-NNN:' adrian-rebuild --) (+ reverse migration, if any)
```

`Commit` names the ticket, whose commit is the only one on `adrian-rebuild` with the subject `R-NNN:`; the SHA is
computed when it is read. `check.mjs` checks both (`tools/changes-entries.mjs`).

Reading the entries (written at the close, 2026-12-19, after the cold read of `evidence/cold-read-5.9.md`; the
entries below stay as they were committed):
- **Exceptions to one commit.** R-130 has two `R-130:` commits, and its Rollback reverts both (D-192). R-045's and
  R-105's Rollbacks select their commit with `awk`, since a `State:` and a `D-NNN` commit also hold a line starting
  `R-045:` and `R-105:` (D-138).
- **The ticket's Rollback is the full one.** An entry's Rollback is the Git part; the ticket's `ticket.md` →
  `## Rollback` holds the rest, and where the two differ the ticket's holds: for example R-201's scanner timer, R-163's
  egress units (three since R-172), R-033's alert units (`limen-alerts.service` and `.timer`; the revert brings back
  the old bell, which stays uninstalled) and R-196's records. A change of an on-disk format, a record field included,
  rolls back by the snapshot of `plan.md` → `## Deployment` 0.1, not a reverse script (`## Stages` → Conventions): a
  record written with a field the reverted code does not know is `BAD_DATA` (D-079). That holds for R-026 (`scope`),
  R-029 (`rateLimit`, `refusal`), R-031 (`landed`), R-032 (`stuck`), R-035 (`queueWait`), R-066, R-178, R-180, and for
  R-063, whose own line says the reverse, as R-064's entry notes.
- **After a1.0.0** a revert is a commit on a new branch, released through `main` (D-282 (3)); each Rollback was written
  for the state right after its ticket, so reverting an early ticket at a later tip meets the tickets built on it.
- **`measured`** means the entry's Proof is its whole check. Until the close the label described the ticket's main
  change only: an item its `outcome.md` lists as `unmeasured` is counted by that stage's gate inventory
  (`evidence/gate-5.N-inventory.md` → Unmeasured, from stage 3; for stage 9, 41 items in 31 tickets, among them R-228's
  doctor on an `EACCES` read), which is the list of what waits for the seat.
- **Proof.** A Proof's `--out` file under `node_modules/.rebuild-review/` is not kept; the kept proof is the ticket's
  `outcome.md` (→ `## Proof`, `## Fails before`) and `review.md`, and rerunning the command at the commit is the check.
  Where `fails-before.mjs` proved nothing for a change of tests only (R-246, R-247, R-248, R-256, D-276 (4)), the
  implementer's in-tree runs in `outcome.md` are the proof.
- **Names.** "Decision n", "OP n", N1, M1, U1, B12 and the like read as `plan.md` → `## Terms` → "In ticket notes and
  entries" says; R-082's entry names the lint configuration and the parser split, which landed in R-254 (D-278).
  R-160's and R-203's commits also add A-100 and A-112 to `audit.md`, so their reverts remove those findings.
- **Dates.** A heading's date is the day the session wrote the entry; around midnight it may differ by one from its
  commit's (R-062, R-118, R-160, R-170, R-202, R-239).

## 2026-11-17 R-008 Cut the macOS branches
- What: `src/runtime/contain.ts`, `src/runtime/proc-pidinfo.rb` (deleted), `src/runtime/start-queue.ts`, `src/integrations/herdr.ts`, `src/runtime/reap.ts`, `src/job/group-cabinet.ts`, `test/u9-process-identity.test.ts`, `package.json`, `.github/workflows/check.yml`, `README.md`, `docs/setup.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/jobs.md`, `docs/remote.md`, `docs/seat/README.md`
- Why: A-083 (the LaunchAgent installer stays for R-032, ticket → `## Decisions`)
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (83/83); `git grep -n -i -E 'darwin|osascript|memory_pressure|pidinfo|/usr/bin/ruby' -- src hook bin package.json .github` → no output
- Measurement: measured
- Commit: R-008
- Rollback: git revert $(git log --format=%H --grep='^R-008:' adrian-rebuild --)

## 2026-11-17 R-010 The author's working history leaves the tree; Limen's own test-line cap goes
- What: `spec/` (865 files), `docs/reviews/`, `docs/diagrams/`, `docs/vps.md` and `.pi/settings.json` deleted; `test/structure.test.ts` (the cap test); `README.md` (`## History` pointer); `docs/remote.md`, `docs/seat/README.md`, `docs/finish-webhooks.md` (links); `biome.jsonc`
- Why: T-39, T-11, gate 2 §6
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (82/82: the baseline's 83 minus the cap test); `git ls-files spec docs/reviews docs/diagrams docs/vps.md .pi/settings.json` → no output; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-010
- Rollback: git revert $(git log --format=%H --grep='^R-010:' adrian-rebuild --)

## 2026-11-18 R-011 The same-task runner and the gate-time tool
- What: new in `adrian-rebuild/tools/`: `same-task.mjs` (run, evaluate, report), `same-task-session.mjs`, `pi-rpc.mjs` (the only module of Pi's RPC protocol), `fake-pi-rpc.mjs`, `test-same-task.mjs`, `gate-time.mjs`, `test-gate-time.mjs`
- Why: H-21, T-11, T-41, §2, D-021
- Proof: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0 (35/35); `node --test adrian-rebuild/tools/test-gate-time.mjs` → exit 0 (4/4); `node adrian-rebuild/tools/gate.mjs` → exit 0 (82/82)
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-011
- Rollback: git revert $(git log --format=%H --grep='^R-011:' adrian-rebuild --)

## 2026-11-18 R-001 Leftover files of cut features are listed and can be dropped
- What: new `src/project/leftovers.ts` (the registry `LEFTOVERS`, `listLeftovers`, `dropLeftovers`); `src/project/inherit.ts` (`TRACKED` exported); `src/commands/status.ts` (the `Leftover files` section); `src/commands/init.ts` (`--drop-leftovers` through the module); `package.json` (the test glob `'test/**/*.test.ts'`); new `test/project/leftovers.test.ts`, `test/cli/status.test.ts`, `test/cli/init.test.ts`; `docs/commands.md`, `docs/setup.md`
- Why: A-042, D-025
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (96/96); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `git grep -q '"templates/agents.md"' -- src/project/leftovers.ts src/commands/status.ts src/commands/init.ts` → exit 1 (no match)
- Measurement: measured
- Commit: R-001
- Rollback: git revert $(git log --format=%H --grep='^R-001:' adrian-rebuild --)

## 2026-11-18 R-088 The same-task runner leaves no job running after an attempt
- What: `adrian-rebuild/tools/same-task.mjs` (Pi stopped before the jobs; a second stop once a job has `state` and `pid`; comments), `adrian-rebuild/tools/fake-pi-rpc.mjs`, `adrian-rebuild/tools/test-same-task.mjs`
- Why: D-027, D-021
- Proof: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0 (39/39); `node adrian-rebuild/tools/gate.mjs` → exit 0 (96/96)
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-088
- Rollback: git revert $(git log --format=%H --grep='^R-088:' adrian-rebuild --)

## 2026-11-18 R-002 Cut finish webhooks, coordinator signals and the finish ping
- What: deleted `src/integrations/finish-webhook.ts`, `webhook-queue.ts`, `finish-receipt.ts`, `finish-turn.ts`, `src/commands/webhook.ts`, `bin/tony-finish-ping.sh`, `docs/finish-webhooks.md`, `test/s7-webhooks.test.ts`, `test/u2-webhook-trust.test.ts`; `src/integrations/coordinator-signal.ts` → `coordinator-registration.ts` (the registration `limen rule` reads); new `src/old-names.ts` (the table of old command names, T-18); `LEFTOVERS` gets four paths; call sites in `src/`, `hook/`, templates, tests and docs; `.gitignore` ignores `.*.swp` (D-032)
- Why: G1.3, A-027, A-060, A-076, A-085, D-031, D-032
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (92/92: 96 − 9 removed with the cut + 5 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -E '…'` → exit 1 (no match)
- Measurement: measured
- Commit: R-002
- Rollback: git revert $(git log --format=%H --grep='^R-002:' adrian-rebuild --) (the leftover files stay until `limen init --drop-leftovers`)

## 2026-11-18 R-003 Cut Devin and the Linear mirror
- What: deleted `src/runtime/devin.ts`, `test/s11-devin.test.ts`, `src/commands/linear.ts`, `templates/linear.md`; `src/runtime/engine.ts` (engines `pi` and `omp` only), `src/commands/spawn.ts`, `src/runtime/wrapper.ts`, `src/commands/stop.ts`, `src/commands/continue.ts` (the recorded engine checked before the transcript), `src/commands/group.ts`, `src/main.ts`; `src/old-names.ts` (the `linear` entry, `OLD_ENGINES` and `removedEngine`); `LEFTOVERS` gets three Linear paths; `templates/agents.md` and its history, `.gitignore`, `README.md`, `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`; tests in `test/s1-spawn.test.ts`, `test/cli/old-names.test.ts`, `test/cli/continue.test.ts`, `test/cli/status.test.ts`
- Why: G1.5, G1.6, A-049, T-18
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (95/95: 92 − 2 removed with the cut + 5 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -i -E 'devin|linear' -- …` → exit 1 (no match)
- Measurement: measured
- Commit: R-003
- Rollback: git revert $(git log --format=%H --grep='^R-003:' adrian-rebuild --) (the leftover files stay until `limen init --drop-leftovers`)

## 2026-11-18 R-004 Cut the OMP engine
- What: deleted `.omp/extensions/limen.ts`; `src/runtime/engine.ts` (Pi only; OMP's skill configuration, bridge route and bridge path go), `src/runtime/wrapper.ts`, `src/runtime/supervisor.ts`, `src/runtime/worker-extensions.ts` and its callers in `src/commands/spawn.ts`, `continue.ts`, `group.ts`; `src/job/session-commands.ts` (OMP's persistent shell); `hook/communication.ts` (multi-file edit, read selector), `hook/finish.ts` (`session_stop`); `src/picture/activity.ts`, `src/project/picture-watch.ts`, `src/commands/init.ts`, `src/main.ts`; comments in `spawn.ts`, `watch.ts`, `group-cabinet.ts`, `wake-text.ts`, `github-review.ts`, `hosted-binding.ts`; `src/old-names.ts` (`omp` in `OLD_ENGINES`); `LEFTOVERS` gets `.omp/extensions/limen.ts`; templates and their history; `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/` (with the seat runbook, variant a); tests and fixtures
- Why: G1.7, A-049, T-18
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (96/96: 95 − 2 removed with the cut + 3 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -i -E '\bomp\b|oh-my-pi|LIMEN_OMP|\.omp/' -- …` → exit 1 (no match)
- Measurement: measured
- Commit: R-004
- Rollback: git revert $(git log --format=%H --grep='^R-004:' adrian-rebuild --) (the leftover file stays until `limen init --drop-leftovers`)

## 2026-11-18 R-005 Cut hosted `--tab` jobs; the GitHub module and groups run detached
- What: deleted `src/runtime/supervisor.ts`, `src/runtime/hosted-binding.ts`, `src/runtime/hosted-uncertainty.ts`, `hook/hosted.ts`; renamed `test/s2-hosted.test.ts` → `test/s2-herdr.test.ts`; `src/integrations/herdr.ts` (the hosted Herdr calls), `src/commands/spawn.ts`, `continue.ts`, `stop.ts`, `jobs.ts`, `status.ts`, `sweep.ts`, `rule.ts`, `group.ts`, `group-rounds.ts`, `github.ts`; `src/runtime/engine.ts`, `reap.ts`, `recovery.ts`, `wrapper.ts`; `src/job/job.ts`, `group-cabinet.ts`, `publication.ts`, `record.ts`, `view.ts` (`noteKind` goes; the note is `advisory`), `wake-delivery.ts`; `src/integrations/github-review.ts` and `github-poller.ts` (a GitHub job is detached; no `hosted` or `started` check); `src/picture/activity.ts`; `hook/finish.ts`, `hook/wake.ts`; `src/main.ts`; `src/old-names.ts` (`OLD_FLAGS`, `removedFlag`, `refuseRemovedFlags`: `--tab` on `spawn`, `continue`, `group start`); templates and their history, `README.md`, `CONTRIBUTING.md`, `docs/`; tests, with the new `test/cli/old-hosted.test.ts`
- Why: G1.8, A-023, T-18
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (102/102: 96 − 4 removed with the cut + 10 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -i -E 'hosted|--tab\b|…|noteKind' -- …` → exit 1 (no match)
- Measurement: unmeasured (plan.md → Measurement: M-01 at the close of stage 1; seat steps 1.2 and 1.3)
- Commit: R-005
- Rollback: git revert $(git log --format=%H --grep='^R-005:' adrian-rebuild --)

## 2026-11-18 R-006 Cut private planning, `highlight`, `ticket-author`, `wait`, `ticket series`, `continue --review` and `group status --json`
- What: deleted `src/commands/planning-source.ts`, `highlight.ts`, `ticket-author.ts`, `wait.ts`; `src/project/planning.ts` (committed mode only), `src/project/series.ts` (no series), `src/project/git.ts` (`ticketAuthor`), `src/project/lanes.ts`; `src/commands/spawn.ts`, `continue.ts` (no `--review`), `group.ts` (no `--json`), `ticket.ts`, `land.ts`; `src/job/group-packet.ts`, `group-cabinet.ts`, `publication.ts`; `src/integrations/herdr.ts` (highlight helpers); `hook/wake.ts` (the `/limen` refusal of removed words), `hook/communication.ts`; `src/main.ts`; `src/old-names.ts` (five `OLD_NAMES`, two `OLD_FLAGS`, `refuseRemovedWords`); `LEFTOVERS` gets `.limen/planning-source`; templates and their history, `README.md`, `docs/`; `test/plant.ts` (`waitJob` watches `state` in a child process) and tests
- Why: G1.12, T-18, T-37, A-079
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (108/108: 102 − 1 removed with the cut + 7 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -i -E 'highlight|ticket-author|…|continue --review' -- …` → exit 1 (no match)
- Measurement: unmeasured (plan.md → Measurement: M-01 at the close of stage 1)
- Commit: R-006
- Rollback: git revert $(git log --format=%H --grep='^R-006:' adrian-rebuild --) (the leftover file stays until `limen init --drop-leftovers`)

## 2026-11-19 R-007 Cut the Picture viewer and the map jobs
- What: deleted `picture/viewer/*`, `src/picture/html.ts`, `src/project/picture-tick.ts`, `src/project/picture-watch.ts`, `templates/picture.md` and its history; `src/picture/picture-build.ts` (no page; the model only with `--json`), `src/picture/picture-serve.ts` (only `/activity.json` and `/events`, no map), `src/commands/picture.ts` (build and serve; the jobs of the primary checkout); `src/old-names.ts` (`picture tick`, `picture watch`, `picture build --out`, `picture serve --dir`, the new `OLD_ROLES` with `removedRole`), `src/commands/spawn.ts` (`resolvePreamble` refuses a removed role); `src/project/leftovers.ts` (entries with a `marker`, the watch hook under `.git/hooks/`, four `.limen` paths); `src/main.ts`, `src/runtime/wrapper.ts`, `package.json`, `biome.jsonc`; templates and their history, `templates/picture/CONTRACT.md`, `README.md`, `docs/`; `test/plant.ts` (`waitJob` waits for `pid` to go, A-088) and tests
- Why: G1.4, §6, A-048, A-088, D-034
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (127/127: 108 − 1 removed with the cut + 20 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -i -E 'pictureTick|pictureWatch|…|tick\.lock' -- …` → exit 1 (no match)
- Measurement: unmeasured (plan.md → Measurement: M-01 at the close of stage 1)
- Commit: R-007
- Rollback: git revert $(git log --format=%H --grep='^R-007:' adrian-rebuild --) (the leftover files stay until `limen init --drop-leftovers`)

## 2026-11-19 R-009 Cut the scout role and the `jg` cue
- What: deleted `templates/scout.md`; `src/job/wake-text.ts` (no scout wake), `src/old-names.ts` (`OLD_ROLES` gets `scout`); `hook/communication.ts` (no `jg --help` probe, no Search cue, no `node:child_process`); `templates/agents.md` (no scout shape, table or escalation line), `templates/communication.md` (no `## Cue: Search`) and their history; `CONTRIBUTING.md`; new `test/hook/communication.test.ts` (T-36: the same context with and without a `jg` on PATH, which never runs), `test/cli/old-names.test.ts` (four scout refusals), `test/u3-turn-signal.test.ts`
- Why: T-33, T-36, A-081
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (133/133: 127 − 0 removed with the cut + 6 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; the ticket's `git grep -q -I -i scout -- …` and `git grep -q -I -i -E '\bjg\b|jevgrep|Cue: Search' -- …` → exit 1 (no match)
- Measurement: unmeasured (plan.md → Measurement: M-01 at the close of stage 1)
- Commit: R-009
- Rollback: git revert $(git log --format=%H --grep='^R-009:' adrian-rebuild --)

## 2026-11-19 R-012 A root deployment script for a pinned SHA
- What: new `seat/deploy.ts` (refuses while a job of any registered project runs, fetches `origin adrian-rebuild`, refuses a SHA off the branch and a changed checkout, checks out detached, compares HEAD, runs the verifications from the new checkout, returns to the previous SHA with exit 4 on any failure after the checkout, tags `deployed-<UTC time>` last; control characters escaped in its output; git without the repository-location variables); `tsconfig.json` (`seat/**/*.ts`); `test/structure.test.ts` (no `.sh` in `seat/` and `bin/`, no dynamic `import(` in `src/` and `hook/`); new `test/seat/deploy.test.ts` (14 tests on fixture repositories); `docs/seat/agent-setup.md` (`## Upgrade`)
- Why: D-008, D-010, §7 (D3)
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (149/149: 133 + 16 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `git grep -q -E '\bimport\(' -- src hook` → exit 1 (no match)
- Measurement: measured
- Commit: R-012
- Rollback: git revert $(git log --format=%H --grep='^R-012:' adrian-rebuild --)

## 2026-11-19 R-013 One error type, exit codes as failure classes, a final JSON line
- What: new `src/outcome.ts` (`LimenError`, the six classes with exit codes 0–5, `finalLine`, `failureOf`, the client `readOutcome`, one job-id pattern for every form Limen wrote); `src/main.ts` (the only place that sets the exit code; one final line per command process; unknown command `usage`); `src/commands/flags.ts` (`BAD_FLAG`, exit 2); commands return their result (`ids.job` for `spawn`, `continue`, `keeper`, `github review`, `github work`; `ids.ticket` for `ticket new`); `ticket check`, `picture build --strict`, `github poll` (by cause, a rate-limited 403 is class 3) and `group wait` (no `process.exit` from a timer) throw typed errors; `bin/limen` (exit 4 on an old Node); scans in `test/structure.test.ts` (T-02, T-26 (4), the T-01 ratchets); new `test/outcome.test.ts`, `test/cli/{ticket,picture,github,group}.test.ts`; every test caller reads the final line through `readOutcome`; `docs/commands.md`, `docs/jobs.md`, `docs/groups.md`, `docs/seat/agent-setup.md`, `templates/agents.md` and its history
- Why: T-01, T-02, D-022, D-028
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (198/198: 149 + 49 new); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `git grep -q -E 'stdout\.trim\(\)\.split\(' -- src test` → exit 1 (no match)
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-013
- Rollback: git revert $(git log --format=%H --grep='^R-013:' adrian-rebuild --)

## 2026-11-19 R-014 One command registry, a shared parser and generated help
- What: new `src/registry.ts` (45 entries: object, kind, visibility, summary, schema, `ids` keys, example, `movedBy`, handler), `src/parser.ts` (one schema-driven parser, `BAD_ARGUMENT` with the usage line; replaces `src/commands/flags.ts`, removed), `src/help.ts` (the golden `limen --help`, `limen <cmd> --help`, the two generated sections of `docs/commands.md`), `src/commands/show.ts`; `src/commands/queue.ts` → `src/commands/seat-queue.ts`, `src/commands/jobs.ts` → `src/job/listing.ts`; `src/main.ts` dispatches through the registry and refuses undeclared `ids`; `src/old-names.ts` (old names exit 2 `REMOVED`, `jobs` and `queue` added); `spawn` requires its four route flags (D-043); `status --all` lists every job (D-038); `group wait` member-only (D-042); every command file takes parsed values; docs, `templates/agents.md` and the tests on the new forms; new `test/registry.test.ts`, `test/parser.test.ts`, `test/help.test.ts`
- Why: T-19, T-18, T-26, T-37, D-028, D-037–D-044
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (244/244; 198 at the parent); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `git grep -n -E 'limen (jobs|queue)\b' -- src hook templates docs` → exit 1
- Measurement: unmeasured (plan.md → Measurement: M-05, M-01)
- Commit: R-014
- Rollback: git revert $(git log --format=%H --grep='^R-014:' adrian-rebuild --)

## 2026-11-19 R-090 The deployment script names what it checked; a registry without a project refuses
- What: `seat/deploy.ts` (stdout opens with the list of every registry and registry line it checked, each project root with its running jobs; registries that hold no project refuse with exit 4 before the fetch); `test/seat/deploy.test.ts` (seven new tests, ELOOP included); `test/structure.test.ts` (the basename test counts only the files git knows that exist in the working tree, so the ignored `adrian-rebuild/input/vendor/` cannot fail the gate)
- Why: D-045, D-046, §7 D3, D-008
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (253/253; 244 at the parent); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node --test test/seat/deploy.test.ts` → exit 0
- Measurement: measured
- Commit: R-090
- Rollback: git revert $(git log --format=%H --grep='^R-090:' adrian-rebuild --)

## 2026-11-19 R-091 The same-task runner refuses an unmarked Pi event and states its touchpoint definition
- What: `adrian-rebuild/tools/pi-rpc.mjs` (the header cites the Pi 1.5.1 sources; `MARKS` marks each of the 26 types Pi writes in RPC mode `handled` or `skipped`, `UI_METHODS` the extension requests by method, `RESPONSES` the responses by command; a waiting request, an unmarked type, method or command, an unknown disposition or a line that is not JSON raise a `PiError` that carries the raw line; the run ends at `agent_settled`); `adrian-rebuild/tools/same-task.mjs` (a prompt answered `handled` waits for no run; `extensionErrors`, `touchpointsDefinition` and `transcript` in `result.json`; `protocol-error.json` on a protocol error, exit 4; the report prints the definition); `adrian-rebuild/tools/fake-pi-rpc.mjs` (Pi's vocabulary: `agent_settled`, `willRetry`, `data.disposition`, the steps `write`, `extensionError`, `retry`); `adrian-rebuild/tools/test-same-task.mjs` (18 new tests)
- Why: D-045, D-046, D-021, H-21
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (253/253); `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0 (57/57; at HEAD's runner exit 1, 15 failing)
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-091
- Rollback: git revert $(git log --format=%H --grep='^R-091:' adrian-rebuild --)

## 2026-11-20 R-015 One configuration reader; settings come only from owner files
- What: new `src/config.ts` (`ENVIRONMENT`, the 48 `LIMEN_*` names with their kinds `transport`, `test`, `exception`, `removed`; the readers `transport`, `testKnob`, `exception`, `setTestKnob`; the builders `wrapperEnvironment`, `engineEnvironment`, `groupAdvanceEnvironment`; `ignoredSettings`); every `process.env.LIMEN_*` read of `src/`, `hook/` and `bin/` goes through it (27 files and `bin/limen-group-fixture.mjs`); `src/project/limits.ts` (the file only, the new `toolCalls`); `src/runtime/start-queue.ts` (`start-gate.json` only, `"off"`); `src/runtime/wrapper.ts`, `src/commands/spawn.ts`, `src/commands/continue.ts`, `src/job/group-cabinet.ts` (environments from the registry, which closes the leaks of `LIMEN_TIMEOUT_MS` and `LIMEN_CONTINUE`); `src/commands/status.ts` (the two environment sections); `docs/jobs.md`, `docs/commands.md`, `docs/setup.md`, `templates/agents.md`; tests `test/config.test.ts`, `test/project/limits.test.ts`, `test/runtime/start-queue.test.ts`, `test/cli/spawn.test.ts` and the helpers `test/known-files.ts`, `test/environment.ts` (new), `test/cli/continue.test.ts`, `test/cli/status.test.ts`, `test/plant.ts`, `test/s3-finish-wake.test.ts`, `test/structure.test.ts`; `plan.md` (D-052, the stage-2 row and step 2.4)
- Why: T-03, D-052
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (277/277); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eight test files fail at HEAD); `node --test test/config.test.ts` → exit 0 (11/11)
- Measurement: measured
- Commit: R-015
- Rollback: git revert $(git log --format=%H --grep='^R-015:' adrian-rebuild --)

## 2026-11-20 R-016 One boundary parsing module with validators; the cast ratchet
- What: new `src/boundary.ts` (hand-written validators, `parseJson`, `checkValue`, `eachField`, the typed `BAD_DATA` error with `file`, `field` and `expected`, escaping of control characters and line terminators); `src/outcome.ts` (`readOutcome` and `finalLine` through the module); `src/project/limits.ts` and `src/runtime/start-queue.ts` (`plantLimits` and `startGate` through the module, `ignored` as typed errors); `src/runtime/job-setup.ts` (the log line); tests `test/boundary.test.ts` (new), `test/structure.test.ts` (the `JSON.parse` and cast ratchets, the `as unknown as` ban, the T-25 name scan), `test/outcome.test.ts`, `test/project/limits.test.ts`, `test/runtime/start-queue.test.ts`, `test/s3-finish-wake.test.ts`; `plan.md` (the R-021 note)
- Why: T-27
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (310/310); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (six test files fail at HEAD); `node --test test/boundary.test.ts` → exit 0 (24/24)
- Measurement: measured
- Commit: R-016
- Rollback: git revert $(git log --format=%H --grep='^R-016:' adrian-rebuild --)

## 2026-11-20 R-018 One atomic-write module
- What: new `src/atomic-write.ts` (`atomicWrite` and `atomicWriteSync` with `mode` and `exclusive`, `atomicRename` and `atomicRenameSync`, the temp-name pattern `TEMPORARY_NAME`, `temporaryWriter`, `temporaryPath`); every write and rename of `src/`, `hook/` and `seat/` through it (the eight copies of the temp-and-rename policy and about 60 direct writes; `writeAtomic` of Picture removed; `github resolve` writes its outcome with a plain `atomicWrite` behind its gate; the transcript copy keeps the source's mode); the five folder readers skip the module's temps (`deliveredSlots`, `seatEvent`, `leadSession`, `jobEnding`, `finalizeJob`); tests `test/atomic-write.test.ts` (new), `test/structure.test.ts` (the write scan with its exception list, fixture self-test and staleness test), `test/job/{wake-delivery,group-cabinet,wake-text,record}.test.ts` (new), `test/cli/sweep.test.ts` (new), `test/cli/continue.test.ts`, `test/cli/github.test.ts`; `plan.md` (notes for R-021 and R-025)
- Why: A-022, T-25
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (340/340); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (nine test files fail at HEAD); `node --test test/atomic-write.test.ts` → exit 0 (20/20)
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-018
- Rollback: git revert $(git log --format=%H --grep='^R-018:' adrian-rebuild --)

## 2026-11-20 R-017 One Pi API adapter with type guards, checked against Pi's real types
- What: new `src/runtime/pi-api.ts` (`PiApi`, `PiEvents`, `PiContext`, the handler results; the guards `piEvent`, `piSettleEvent`, `piContext`, `piToolInput`, `piCommandArgs`, each returning the value itself or throwing BAD_DATA that names the event and the field); `src/boundary.ts` (`refusedValue`); the five hooks `hook/{communication,finish,group-peer,steering,wake}.ts` declare no Pi types and read every payload, context field, tool parameter and command argument through a guard; the `tool_call` guard of `group-peer` runs only inside a group, since Pi 1.5.1 rethrows a `tool_call` handler's error; the dead code Pi 1.5.1 lacks removed (`before_subagent_spawn`, the three `context.agent?.kind` checks; `CoordinatorSession` in `src/integrations/coordinator-registration.ts` is a `Pick` of the adapter's context, D-058); `attribution` and the `await` of `sendMessage` dropped, the command handler `async`; tests `test/runtime/pi-api.test.ts`, `test/runtime/pi-contract.ts` with `test/runtime/pi-contract.test.ts` (the type contract on fixtures and on the vendor copy of Pi 1.5.1, D-055 (1)), `test/hook/group-peer.test.ts`, `test/hook/wake.test.ts` (new), `test/structure.test.ts` (the T-32 scan and its self-test), `test/boundary.test.ts`, the doubles `test/fake-engine.mjs`, `test/u14-task-note.test.ts`, `test/integrations/coordinator-registration.test.ts`; `plan.md` (D-058, a note for R-029)
- Why: T-32, D-055, D-058
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (377/377, skipped 0); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eight test files fail at HEAD); `node --test test/runtime/pi-contract.test.ts` → exit 0 (7/7, the vendor test ran)
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-017
- Rollback: git revert $(git log --format=%H --grep='^R-017:' adrian-rebuild --)

## 2026-11-20 R-020 A Linux platform adapter and declared system requirements
- What: new `src/platform/platform.ts` (the interface `Platform`: process identity and table, command name, liveness and signals of a process and a group, CPU times, memory), `src/platform/linux.ts` (its one implementation, with the code moved from `src/runtime/contain.ts`, `stalled-tool.ts`, `start-queue.ts`, `src/job/publication.ts` and `src/project/seat.ts`; one `ps` process table), `src/platform/requirements.ts` (Node ≥ 24, git with `worktree list --porcelain -z` probed through `--git-dir`, `tar`, `ps`, `pi`, Herdr inside a pane; Pi 1.5.1, bridge 5.0.3 and Herdr 0.9.3 as data; refusals of class `environment`, exit 4, naming the tool); `limen init` and `limen workspace init` run the check first; the central `git()` types only start errors and drops the `/opt/homebrew` fallback; `bin/limen` prints the adapter's Node message; callers moved to `platform`; `docs/setup.md`; tests `test/platform/{linux,requirements}.test.ts`, `test/project/git.test.ts`, `test/cli/workspace.test.ts` (new), `test/cli/init.test.ts`, `test/structure.test.ts` (the A-083 scan and its self-test), `test/plant.ts` and `test/plant.test.ts` (a plant links the runner's git, D-060), `test/u9-process-identity.test.ts`
- Why: A-083, T-12, T-32, D-060
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (401/401); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eight test files fail at HEAD); `node --test test/cli/init.test.ts` → exit 0 (10/10, outside the gate)
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-020
- Rollback: git revert $(git log --format=%H --grep='^R-020:' adrian-rebuild --)

## 2026-11-21 R-019 One lock module with process identity and a bounded wait
- What: new `src/lock.ts` (the one lock module: a lock is one file holding its owner's record, pid, start time, boot id, token and time, created through `atomicWrite` with `exclusive`; the owner is gone on another boot id, another start time or no process; the takeover of a dead lock runs under a claim on the dead record and re-reads it before the rename, A-087; a 60 s bounded wait ending in `LOCK_TIMEOUT`, class `transient`; `LOCK_LOST` on a release that finds its lock replaced; the old pid-only forms read as D-056 (3) says); `src/platform/platform.ts` and `src/platform/linux.ts` (`bootId()`, `parseBootId`, `BOOT_ID`); every lock through the module: `src/job/group-cabinet.ts` (`groupLock`, with the launch, prune and start-queue locks), `src/project/seat.ts` (the seat registry, async, under the module's lock through `atomicWrite`), `src/integrations/github-poller.ts` (`withPollLock`, also used by `src/commands/github.ts` for `disconnect`), `src/project/series.ts` (ticket numbers under a lock, A-055), `src/commands/sweep.ts`, `src/commands/ticket.ts`; `src/config.ts` (the test knob `LIMEN_LOCK_WAIT_MS`); `docs/groups.md`, `docs/remote.md`, `docs/commands.md`; tests `test/lock.test.ts` and `test/project/seat.test.ts` (new), `test/platform/linux.test.ts`, `test/cli/ticket.test.ts`, `test/cli/github.test.ts`, `test/config.test.ts`, `test/structure.test.ts` (the R-019 write exceptions gone, the T-25 lock-name scan and its self-test), `test/s9-housekeeping.test.ts` (the barrier follows the new first touch); `plan.md` → `## Agents` step 4 (D-031's exception gone)
- Why: A-017, A-018, A-055, A-058, A-087, T-25, D-029, D-056
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (429/429); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eight test files fail at HEAD); `node --test test/lock.test.ts` → exit 0 (21/21)
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-019
- Rollback: git revert $(git log --format=%H --grep='^R-019:' adrian-rebuild --)

## 2026-11-21 R-021 One `record.json` per job, written only by the transition function
- What: `src/job/record.ts` (the record module: schema version 1, async and sync reads with `O_NOFOLLOW`, a regular file of at most one name and a size cap through `src/boundary.ts`; the one writer `transition` under R-019's per-job lock with compare-and-swap, nothing after a terminal state and the exclusive `terminal` claim; `publishRecord`; `progress.json` outside the transition; the poller's `readJobFile`), new `src/job/finalize.ts` (`finalizeJob`, side failures in `sideFailures`), new `src/job/migration.ts` and `src/commands/migrate.ts` (`limen migrate [--dry-run]`, `change`, irreversible; `.limen/unmigrated/`; older ids and token collisions in the report; `MIGRATE_JOBS_RUNNING`), `src/registry.ts` (`irreversible`), `src/boundary.ts` (`nullOr`, `boolean`, `arrayOf`; the cut keeps escapes, surrogate pairs and astral escapes whole; `\p{Cf}` escaped); every writer and reader moved onto the record (`src/commands/*`, `src/job/*`, `src/runtime/{reap,wrapper,start-queue,engine,worker-extensions}.ts`, `src/integrations/*`, `src/picture/activity.ts`, `src/project/{planning,series}.ts`, `hook/wake.ts` with its damage guard and the `NOT_MIGRATED` refusal, `seat/deploy.ts`); a running record with an unknown identity is never live (A-056); `limen stop` on a starting job finalizes only from `starting`; `docs/seat/bell.sh` runs the new `docs/seat/bell.ts`; `templates/agents.md` (+ `templates/.history/agents.md`), `docs/jobs.md`, `docs/commands.md`, `docs/seat/README.md`, `docs/herdr-status.md`, `README.md`; tests `test/cli/migrate.test.ts`, `test/cli/stop.test.ts`, `test/job/finalize.test.ts`, `test/integrations/coordinator-wake.test.ts`, `test/seat/bell.test.ts` (new), `test/job/record.test.ts`, `test/u9-process-identity.test.ts`, `test/boundary.test.ts`, `test/structure.test.ts` (the job-file scan with its self-test; `JSON_PARSE` 38 → 34, `CASTS` 75 → 60), `test/plant.ts` and the tests that made or read job files by hand
- Why: S1+, A-019, A-053, A-056, T-20, T-25, T-28, D-056, D-057
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (484/484); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (32 test files fail at HEAD); `node --test test/cli/migrate.test.ts` → exit 0 (18/18)
- Measurement: unmeasured (plan.md → Measurement: M-10, M-01)
- Commit: R-021
- Rollback: git revert $(git log --format=%H --grep='^R-021:' adrian-rebuild --) (+ the snapshot of `## Deployment` 0.1 for every migrated project)

## 2026-11-21 R-022 Exact job references through one resolver
- What: new `src/job/reference.ts` (`resolveJob`: only a full id or an 8-hex token that exactly one id owns, from the folder names; every other form exits 2, class `usage`, with `JOB_NOT_FOUND`, `JOB_TOKEN_SHARED` or `JOB_NOT_EXACT`, the candidates in the message and `next` the command with the one candidate's token or `limen status --all`; a damaged record is a candidate only when the word matches its id; `JOB_OTHER_TEAM` for a group member's control; `withNewJobId` draws the token under `.limen/jobs.lock` against `.limen/jobs/` and `.limen/unmigrated/` until the job's folder exists), new `src/job/id.ts` (the one form of the job id and token); `src/job/lookup.ts` removed, `resolveJobId` out of `src/job/job.ts`; the ten job-typed commands resolve through the module (`src/commands/{continue,diff,keeper,land,open,show,steer,stop,watch}.ts`), `spawn` and `continue` name jobs through `withNewJobId`; `src/parser.ts` (`commandWith`), `src/registry.ts`, `src/outcome.ts`, `src/job/migration.ts` and `src/job/record.ts` (`jobFolderNames`); `docs/commands.md`, `docs/jobs.md`, `templates/agents.md` (+ `templates/.history/agents.md`); tests `test/job/reference.test.ts`, `test/job/id.test.ts`, `test/cli/land.test.ts` (new), `test/cli/stop.test.ts`, `test/structure.test.ts` (the job-matcher scan, the registry-derived resolver scan, the T-25 id-form and listing scans, `UNTYPED_THROWS` 222 → 218), `test/u7-job-ids.test.ts`, `test/outcome.test.ts`, `test/help.test.ts`
- Why: T-20, T-25, D-061, D-063
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (504/504); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eight test files fail at HEAD); `node --test test/job/reference.test.ts` → exit 0 (11/11)
- Measurement: unmeasured (plan.md → Measurement: M-05, M-01)
- Commit: R-022
- Rollback: git revert $(git log --format=%H --grep='^R-022:' adrian-rebuild --)

## 2026-11-21 R-093 The round-3 notes of R-019 and R-021: the migration keeps `born`, guarded hook reads
- What: new `src/system-error.ts` (`hasCode`, the one error-code helper, importing nothing because of the load cycle through `src/lock.ts`), its copies gone from `src/lock.ts`, `src/job/record.ts`, `src/platform/linux.ts` and `src/job/steer-inbox.ts` (`isExist`); `src/job/migration.ts` (a `born` with no usable `pid` keeps its file, `kept born: no usable pid`); `hook/wake.ts` (the damaged map keyed by the job folder and cleared at a session start, every per-tick record and progress read through the damage guard, the damage line "a file of job … is damaged"); `src/job/wake-text.ts` (`advisoryWake` takes its caller's record, `completionWake` an optional progress reader); `templates/agents.md` (+ `templates/.history/agents.md`; `starting` without "or no pid yet"); `test/plant.ts` (`writeRecord` and `editRecord` through `atomicWrite`); tests `test/plant.test.ts`, `test/lock.test.ts`, `test/cli/migrate.test.ts`, `test/hook/wake.test.ts`, `test/job/wake-text.test.ts`
- Why: T-25, T-02, T-30, T-29, D-062, D-063
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (511/511); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (five test files fail at HEAD); `node --test test/cli/stop.test.ts` → exit 0 (2/2)
- Measurement: unmeasured (plan.md → Measurement: M-01)
- Commit: R-093
- Rollback: git revert $(git log --format=%H --grep='^R-093:' adrian-rebuild --)

## 2026-11-21 R-094 A queued wrapper ends when its job folder is gone; tests stop their wrappers
- What: `src/runtime/start-queue.ts` (`waitForStart` returns `QueueEnd`: `started`, `stopped` or `gone`; a job whose `record.json` is missing, its folder removed or recreated empty by the lock, ends the wait at its next poll, leaves the queue and writes nothing into the folder); `src/runtime/wrapper.ts` (at `gone` the wrapper returns before `finalizeJob`, setup and the engine); `docs/jobs.md` ("Stop and loss"); `test/plant.ts` (`cleanup` kills every process with the plant's own `LIMEN_HOME` through `platform.signalProcess` and lists again until none is left, before `pkill -f` and the removal); tests `test/runtime/start-queue.test.ts`, `test/runtime/wrapper.test.ts` (new), `test/plant.test.ts`, `test/s3-finish-wake.test.ts` (the queue test proves that a timeout counts from engine start by intervals that load can only lengthen)
- Why: T-01, T-29, D-063
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (515/515); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (four test files fail at HEAD); `node --test test/runtime/wrapper.test.ts` → exit 0 (1/1)
- Measurement: measured
- Commit: R-094
- Rollback: git revert $(git log --format=%H --grep='^R-094:' adrian-rebuild --)

## 2026-11-21 R-089 The final line's `code` and `next` are a value or `null`; `next` is always a command
- What: `src/outcome.ts` (`code` a string or `null`, `null` exactly on `ok`; `next` a `limen …` command or `null`, enforced by `LimenError` and the validator; `Success.text` for a text line before the final line), `src/main.ts` (`commandOf`, the dispatch the tests' reader shares), `src/parser.ts` (`limenCommand` and `Parsed.commandLine`, one shell-quoting builder of a concrete `next`), `src/registry.ts`, `src/old-names.ts` (`next` only for a fixed successor), `src/boundary.ts`, `src/lock.ts`, `src/platform/requirements.ts`, `bin/limen` (`null` for every blank `next`), `src/commands/{continue,github,group,migrate,picture,spawn,ticket}.ts` (`JOB_STARTED` as a text line; `group wait` past its limit exits 0 with the call as made; concrete `next` for `TICKET_CHECK_FAILED`, `PICTURE_INVALID`, `GROUP_WAIT_MEMBERS_ONLY`), `src/integrations/github-poller.ts` (`GITHUB_NETWORK` names `limen github poll`, the reset time on stderr), `hook/wake.ts` (`notMigratedNotice`); `docs/commands.md`, `docs/groups.md`, `docs/seat/agent-setup.md`; new `test/final-line.ts` (the tests' reader: every non-null `next` through `main`'s parser), `test/imports.ts` (one syntax-tree reader of a file's imports), `test/final-line.test.ts`; 23 test files moved to the reader or to the new values
- Why: T-37, T-02, T-25, D-045, D-046
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (572/572); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (24 test files fail at HEAD); `git grep -n -E 'next: ""|"next":""|code: 0\b|"code":0' -- src hook bin docs` → exit 1
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-089
- Rollback: git revert $(git log --format=%H --grep='^R-089:' adrian-rebuild --)

## 2026-11-21 R-023 Commands are thin adapters over domain operations
- What: the logic of the commands without `movedBy` moves out of `src/commands` into new domain modules (`src/job/{spawning,continuation,stopping,watching,steer-delivery,landing,detail,group-control}.ts`, `src/project/{ticket-check,ticket-folders,summary,board-jobs,setup}.ts`, `src/integrations/{hunk,github-claims}.ts`, `src/picture/picture-check.ts`, `src/runtime/pruning.ts`); `git mv` of `src/commands/group-rounds.ts` → `src/job/group-rounds.ts` and `src/commands/github-doctor.ts` → `src/integrations/github-doctor.ts`; `group wait` whole into `src/commands/group-wait.ts`; every command file a thin handler; `src/main.ts` and `src/outcome.ts` (`CommandText`: the wrapper holds a command's text and prints it at its end, so `spawn`'s early id line goes; `land`'s terminal question carries its notes); `src/runtime/launcher.ts` (the one module that starts Limen's own CLI, `runLimen` reading the final line through `readOutcome`; `wrapper.ts`, `group-cabinet.ts`, `rule.ts` and `github-poller.ts` go through it); `src/parser.ts`, `src/old-names.ts`, `src/registry.ts` (command words read only in the parser, `dropsDashes`, the import cycle gone; `jobs` with a flag names `limen status --all`); `gitText` in `src/project/git.ts`; `bin/limen-group-fixture.mjs`; `docs/commands.md`, `docs/jobs.md`, `docs/seat/agent-setup.md`, `CONTRIBUTING.md`, `templates/agents.md` with its history line; the scans of imports, prints, CLI launches and command words in `test/structure.test.ts`, new `test/runtime/launcher.test.ts` and `test/job/landing.test.ts`, and nine changed test files
- Why: T-26, T-19, D-044, D-045, D-046, D-061
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (588/588); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eleven test files, the tests that pass at HEAD named in `outcome.md`); `git grep -n -E 'from "\./[a-z-]+\.ts"' -- src/commands` → exit 1; `git grep -n 'commands/' -- src/runtime src/job src/project src/integrations hook bin` → exit 1
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05)
- Commit: R-023
- Rollback: git revert $(git log --format=%H --grep='^R-023:' adrian-rebuild --)

## 2026-11-21 R-095 The round-3 notes of R-022 and R-094: the shared-token report, `keeper`'s de-duplication, the record check
- What: `src/job/migration.ts` (a token one job of `.limen/jobs/` shares only with folders of `.limen/unmigrated/` gets its own report line, the dry run counts the folders it would move), `src/commands/keeper.ts` (each job read once, by its resolved id), `src/runtime/start-queue.ts` (only `ENOENT` means a gone record; any other error ends the wait with `QUEUE_RECORD_UNREADABLE`, its cause in the job's log, and neither a failed log line nor a failed removal of the queue entry replaces it), `test/plant.test.ts` (the `after` hook signals through `platform.signalProcess`), `test/final-line.test.ts` (`fileOf` resolves as Node does); `docs/jobs.md`; the tests in `test/cli/migrate.test.ts`, the new `test/cli/keeper.test.ts`, `test/runtime/start-queue.test.ts`; R-022's `## Migration` corrected
- Why: T-01, T-29, T-30, D-065, D-066
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (598/598); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (five test files, the tests that pass at HEAD named in `outcome.md`); `git grep -n 'existsSync(recordPath' -- src/runtime/start-queue.ts` → exit 1
- Measurement: measured
- Commit: R-095
- Rollback: git revert $(git log --format=%H --grep='^R-095:' adrian-rebuild --)

## 2026-11-21 R-096 One wake per event: the extra wake of the held-gate queue test, found and removed
- What: `test/fake-engine.mjs` (a run takes the batches queued during its turns and ends with one `agent_settled`, as Pi 1.5.1 does; the header names the engine process), the new `test/fake-engine.test.ts` (a wake sent during a held turn enters the same run and is heard once), `test/runtime/start-queue.test.ts` (`waitFailure` says how a wait ended that did not reject; the opening line names the failed record check); the cause, the load runs before and after, and R-094's open point 5 in `outcome.md` → `## Cause`
- Why: T-29, D-067, D-068, D-069
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (599/599); `node adrian-rebuild/tools/fails-before.mjs test/fake-engine.test.ts` → exit 0; `node --test test/s3-finish-wake.test.ts` → exit 0
- Measurement: measured
- Commit: R-096
- Rollback: git revert $(git log --format=%H --grep='^R-096:' adrian-rebuild --)

## 2026-11-22 R-092 A refusal leaves no trace: `validate` then `apply`
- What: the new `src/operation.ts` (a domain operation's `validate` gets a read view with no write method and returns a plan or a typed refusal; the runner's `apply` re-reads the held facts under the lock and ends with `STATE_CHANGED`, exit 3, before its first write; a failure after the first write is a step's, never a refusal; `CHECK_FAILED` for a plain `Error` in `validate`; `cleanedUp` keeps the first error); spawn, continue, stop, ticket done, picture build, group start, group stop, github review and github work go through it (`src/commands/{spawn,continue,stop,ticket,picture,group,github}.ts`, `src/job/{spawning,continuation,stopping,group-control,group-cabinet,reference,job,watching}.ts`, `src/project/{git,lanes,ticket-folders}.ts`, `src/picture/{picture-build,picture-check,dataset}.ts`, `src/runtime/{engine,start-queue,worker-extensions}.ts`, `src/integrations/{github-claims,github-review}.ts`, `src/outcome.ts`); their refusals and usage errors typed with their own codes, `requireGit` as `GIT_FAILED`; group start's teams as recorded steps a rerun continues (`startFailure` in `run.json`, `activation-error.json` gone); the GitHub handoff gate as spawn's first write; `docs/commands.md`, `docs/groups.md`, `docs/remote.md`, `docs/picture.md`; the shared `test/snapshot.ts` with `test/snapshot.test.ts`, the type, race and rerun tests in the new `test/operation.test.ts` and `test/integrations/github-claims.test.ts`, the T-38 ratchet and `UNTYPED_THROWS` 218 → 106 in `test/structure.test.ts`, and the refusal tests of 16 test files on the shared snapshot
- Why: T-38, T-01, T-02, D-061, D-070
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (676/676); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (18 test files, the tests that pass at HEAD named in `outcome.md`); `npx tsc --noEmit` → exit 0
- Measurement: measured
- Commit: R-092
- Rollback: git revert $(git log --format=%H --grep='^R-092:' adrian-rebuild --)

## 2026-11-22 R-024 `limen stats` over records and transcripts
- What: the new read command `limen stats` (`src/registry.ts`, `src/commands/stats.ts` over the new domain module `src/job/statistics.ts`): a table by route and role (jobs, done, failed, run time, the four token classes), `Failed by kind: …` and `Not read: …` naming every skipped folder, record, transcript line and unknown run time (D-073); `src/job/usage.ts`, the one transcript reader, through the validators of `src/boundary.ts`, counting every entry that carries a Pi usage (compactions included, E-13) from the job's recorded start, which it derives itself, and returning the lines it could not read; `src/job/listing.ts` (`limen show` names the requested model while no assistant turn served one); `docs/commands.md`, `docs/jobs.md`; the new `test/cli/stats.test.ts`, `test/job/usage.test.ts`, `test/job/statistics.test.ts`, the golden help in `test/help.test.ts`, the T-27 ratchets in `test/structure.test.ts` (`JSON.parse` 34 → 33, casts 60 → 56)
- Why: H-01, H-20, §2, T-33, T-04, T-25, T-26, T-27, D-072, D-073
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (690/690); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (five test files); `node --test test/cli/stats.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-07, M-11, M-06; `## Deployment` 2.3 and B.3)
- Commit: R-024
- Rollback: git revert $(git log --format=%H --grep='^R-024:' adrian-rebuild --)

## 2026-11-22 R-025 Test coverage derived from the command registry
- What: `src/registry.ts` (every entry declares `refuses`, its own refusal and usage codes, through named groups of the domain functions it calls; `status` and `show` are `change` until R-032), `src/operation.ts` (`SHARED_CODES`, the codes every command line can hit, declared once); the new `test/coverage.ts` (readers over the TypeScript syntax tree: the codes the code throws, by the language's scopes; the tests and whether each takes the shared snapshot before and after); `test/registry.test.ts` (scans: every refusal code declared, each declared code with a `CODE:` test, each `CODE:` test of a change command or a shared code comparing the snapshot, each command with a `limen <command>: …` success test, as ratchets of 70 codes, 35 tests and 29 commands for R-082 and R-083; `UNKNOWN_CLASS` by site; the T-04 test that every read command leaves a plant with a finished job and the seat folder unchanged, with each read's expected end); `test/known-files.ts` and `test/structure.test.ts` (the walks read only files git knows); `test/snapshot.ts`, `test/snapshot.test.ts`; 17 success tests renamed `limen <command>: …` and two test headers in `test/`
- Why: T-28, T-29, T-38, D-045, D-075, D-076
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (710/710); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (17 test files); `node --test test/registry.test.ts` → exit 0
- Measurement: measured
- Commit: R-025
- Rollback: git revert $(git log --format=%H --grep='^R-025:' adrian-rebuild --)

## 2026-11-22 R-097 A failure on the subscription limit is `quota`, in the migration and at finalize
- What: `src/job/record.ts` (`failureKind`, which the migration and `finalizeJob` share: an engine stop reason, `error: …` or `aborted: …`, that says a subscription limit was hit, `SUBSCRIPTION_LIMIT`, is `quota`; the 429 rule in `isRateLimit`; the reset time stays `null`); tests in `test/cli/migrate.test.ts` (the session and weekly limit texts migrate as `quota`), `test/job/finalize.test.ts` and `test/job/record.test.ts` (four matched texts, seven engine errors that stay `engine-error`)
- Why: A-016, D-057, D-071
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (714/714); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (three test files); `node --test test/cli/migrate.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-11; `## Deployment` 2.3)
- Commit: R-097
- Rollback: git revert $(git log --format=%H --grep='^R-097:' adrian-rebuild --)

## 2026-11-22 R-099 The round-3 notes of R-092: a stale handoff gate, the class of an incomplete stop, the snapshot's git
- What: `src/integrations/github-claims.ts` (`github review` and `github work` take over, under the jobs lock, a handoff gate with no job record of the claim, no job in the claim's copy and no no-job answer; the copy's job printed only in the form of a job id; a failed start leaves its gate under that lock; `github resolve` makes its gate and answer in one hold of it; `checkedClaimJob` and `startCheckedClaim`); `src/integrations/github-review.ts` (`markedJob`, the one scan for the claim's marker); `src/job/spawning.ts` (the review's branch is made after the job record, in `launchChecked`); `src/job/group-control.ts` (`GROUP_STOP_INCOMPLETE` takes its cause's class: `transient` while a rerun can stop each member, `environment` with `limen sweep` for a member with no pid, the step class otherwise; `incompleteStop`, `stopCause`, `stopMemberJob`); `src/registry.ts` (a comment); `test/snapshot.ts` (`git()` throws on a git failure, except `symbolic-ref -q HEAD` on a detached HEAD); `templates/picture/CONTRACT.md:91`; `docs/remote.md`, `docs/groups.md`, `docs/commands.md`; tests in `test/cli/github.test.ts`, `test/cli/group.test.ts`, `test/integrations/github-claims.test.ts`, `test/job/group-control.test.ts` (new), `test/snapshot.test.ts`, `test/registry.test.ts`, with `pullRequestOrigin` in `test/plant.ts`
- Why: T-38, T-02, D-077
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (733/733); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (six test files); `node --test test/cli/group.test.ts` → exit 0; `node --test test/snapshot.test.ts` → exit 0
- Measurement: measured
- Commit: R-099
- Rollback: git revert $(git log --format=%H --grep='^R-099:' adrian-rebuild --)

## 2026-11-22 R-026 Every job runs in its own systemd user scope
- What: `src/runtime/launcher.ts` (every wrapper starts in `limen-job-<id>.scope` through `platform.startInScope`; `startLimen` runs the group advance and a rule's timer in `limen-run-<token>.scope` and rejects with the failure); `src/runtime/wrapper.ts` (the cgroup check before anything runs; exhaustion waits for the engine and falls back to its group KILL when the scope end fails); `src/job/finalize.ts` (the winner of every terminal transition reads the scope's readings, then ends the whole scope in a `finally`, `endJobScope`); `src/platform/linux.ts`, `src/platform/platform.ts` (`startInScope`, `endScope` with `gone` from `is-active` exit 3 or a missing cgroup folder, `scopeReadings`, `systemUnitProperty`, `systemUnitState`), `src/platform/requirements.ts` (`systemd-run`); `src/job/record.ts` (optional `scope`), `src/job/view.ts` (`limen show` prints the readings); `src/runtime/contain.ts` removed, `waitForProcessGroup` to `src/runtime/reap.ts`; `src/job/stopping.ts`, `spawning.ts`, `continuation.ts`, `listing.ts`, `group-cabinet.ts`, `group-control.ts`, `src/integrations/herdr.ts`, `src/integrations/github-doctor.ts`, `src/commands/rule.ts`, `src/config.ts`; the fakes of `systemd-run` and `systemctl` in `test/plant.ts`, the engine word `deaf` in `test/fake-engine.mjs`; tests in `test/runtime/`, `test/job/`, `test/platform/`, `test/cli/` (`show.test.ts` new), `test/s2-herdr.test.ts`, `test/s8-groups.test.ts`, `test/s9-housekeeping.test.ts`, `test/structure.test.ts` (the A-083 scan bans `systemd-run`, `"systemctl"` and `/sys/fs/cgroup` outside `src/platform/`), `test/u9-process-identity.test.ts`; `docs/jobs.md`, `docs/setup.md`, `docs/commands.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `CONTRIBUTING.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-029, A-052, T-43
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (752/752); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node --test test/s9-housekeeping.test.ts` → exit 0; `node --test test/job/finalize.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-09; `## Deployment` 3.2, 3.7, 3.8)
- Commit: R-026
- Rollback: git revert $(git log --format=%H --grep='^R-026:' adrian-rebuild --)

## 2026-11-22 R-030 Unlanded work survives: `limen abandon`, a guarded prune, a refusing spawn
- What: `src/job/unlanded.ts` (new: the one reading of unlanded work and of what resolves it, with the repair spawn's take-over, `takesOver`); `src/job/abandoning.ts` and `src/commands/abandon.ts` (new: `limen abandon <id>`, an irreversible change command through the runner, which saves the worktree's whole state on `limen/abandon/<id>` through a temporary index and a create-only ref, removes the worktree only when the branch holds all of it and prune could remove it, and closes the job's Herdr tab); `src/runtime/pruning.ts` (prune decides deepest first and keeps every worktree that is dirty, holds unlanded work, holds a registered worktree below it or a nested repository whose commit the project lacks, one `kept <worktree> (job <id>): <reason>` line each; land and `prune --retire` keep by the same checks); `src/project/git.ts` (`worktreeChanges`, `unsavedGitlink`, `hasObject`, the save's plumbing); `src/job/spawning.ts` (worker spawns refuse `UNLANDED_WORK` under the jobs lock); `src/project/summary.ts` (`limen status` → Unlanded work); `src/registry.ts`, `src/commands/prune.ts`, `src/job/landing.ts`, `src/job/publication.ts`, `src/boundary.ts` (`shownField` exported for the escaped paths); tests in `test/cli/` (`abandon.test.ts` new), `test/s9-housekeeping.test.ts`, `test/s1-spawn.test.ts`, `test/s3-finish-wake.test.ts`, `test/s5-land.test.ts`, `test/registry.test.ts`, `test/help.test.ts`, `test/structure.test.ts`, `test/plant.ts`; `docs/jobs.md`, `docs/commands.md`, `docs/herdr-status.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-001, T-28, T-18, T-19, T-04, D-087, D-088
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (787/787); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node --test test/cli/abandon.test.ts` → exit 0; `node --test test/s9-housekeeping.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, M-06; `## Deployment` 3.6)
- Commit: R-030
- Rollback: git revert $(git log --format=%H --grep='^R-030:' adrian-rebuild --)

## 2026-11-22 R-033 Alerts from their own account: failures and escalations only
- What: `seat/alerts.ts` (new: `run` reads every registered project's records read-only and sends one line `<project base name> failed:<kind> <job id>` to ntfy, the topic only from the systemd credential, the first run sending nothing and a run that reads no project failing with its cause; `install` as root grants traverse and read ACLs, refuses root, an agents' account and a seat with no project, writes, verifies and enables the units; `units` re-renders them, with a reload every time); `seat/units.ts` (new: the typed unit definitions); `seat/registries.ts` and `seat/tool-outcome.ts` (new: the registry lookup and the failure type both seat tools share); `seat/deploy.ts` (runs the new checkout's units step when the alerts are installed); `src/project/summary.ts` with `src/platform/platform.ts` (`limen status` warns when the timer is not active or the service failed); `src/config.ts` (the test knob `LIMEN_ALERTS_URL`); `docs/seat/bell.sh`, `docs/seat/bell.ts`, `docs/seat/limen-bell.service`, `docs/seat/limen-bell.timer`, `test/seat/bell.test.ts` removed; tests in `test/seat/` (`alerts.test.ts`, `units.test.ts` new; `deploy.test.ts`), `test/cli/status.test.ts`, `test/config.test.ts`, `test/structure.test.ts`; `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/remote.md`, `docs/jobs.md`
- Why: A-066, A-054, T-18, T-01, T-25, D-084, D-085, D-089, D-090
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (834/834); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node --test test/seat/alerts.test.ts` → exit 0; `node --test test/seat/units.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, M-08; `## Deployment` 3.3)
- Commit: R-033
- Rollback: git revert $(git log --format=%H --grep='^R-033:' adrian-rebuild --) (+ on the seat before the revert's deployment: disable the timer, remove both units, `systemctl daemon-reload`)

## 2026-11-22 R-027 The reaper ends a job only after its process group is gone
- What: `src/runtime/reap.ts` (a dead wrapper's job keeps `running` until its scope, or for a record without one its wrapper's process group, is gone: the scope's readings first, then TERM, the grace, KILL and a read of the state; only then `failed` with `process group gone: <checks>`, naming the wrapper's pid, why it is dead, how the scope or group ended and every signal call that failed; a scope or group not ended, or unreadable, leaves one `reap: … not ended: …` line per attempt; `STOP_GRACE_MS` with `stopGraceMs()` and `KILL_WAIT_MS`, the one grace and the one wait after a KILL; `ownerState` without its unused parameter); `src/platform/platform.ts`, `src/platform/linux.ts` (`scopeState`, `signalScope`; `endScope` built on them); `src/job/finalize.ts` (`readScope` exported, the `readings` option); `src/job/stopping.ts`, `src/runtime/wrapper.ts`, `src/job/spawning.ts` (the shared grace and wait); `src/config.ts` (the test knob `LIMEN_STOP_GRACE_MS`); `src/runtime/pruning.ts` (a comment); `test/u9-process-identity.test.ts` moved to `test/runtime/reap.test.ts`, with new tests; `test/platform/linux.test.ts`, `test/s9-housekeeping.test.ts` (the reaped job's engine is dead), `test/plant.ts` (the fake `systemctl` takes SIGTERM; `scopeProcess`), `test/fake-engine.mjs` (its pid as an event), `test/config.test.ts`, `test/job/finalize.test.ts`, `test/runtime/wrapper.test.ts`; `docs/jobs.md`, `docs/herdr-status.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-005, A-056, T-01, T-25, T-29, T-31
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (846/846); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (six test files); `node --test test/runtime/reap.test.ts` → exit 0; `node --test test/s9-housekeeping.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-11, M-10; `## Deployment` 3.2)
- Commit: R-027
- Rollback: git revert $(git log --format=%H --grep='^R-027:' adrian-rebuild --)

## 2026-11-23 R-028 SIGTERM reaches the engine; a signal without a stop request is a failure
- What: `src/runtime/wrapper.ts` (the TERM handler forwards one TERM to the wrapper's process group, keeps every limit armed and KILLs the engine's pid after the grace; whether a TERM came is taken once, when the engine's outcome resolves; the end is decided in `signalledEnding`: a recorded stop request ends as `limen stop` asked, any other TERM or signal ends `failed`, `killed by <SIGNAL>`, with ` while queued` or ` during setup` before the engine; each signal's result and the engine's own end, `engine exited with code <n>`, in the log; the test knob's end gate); `src/job/stopping.ts` (`stopRequested` written for every running job before its TERM); `src/job/finalize.ts` (`oom` in place of `signal` or `reaped` when the scope counted an OOM kill); `src/job/record.ts` (the pattern `killed by SIG…` → `signal`); `src/runtime/reap.ts` (the grace is 10 s); `src/config.ts` (the test knob `LIMEN_END_GATE`); `test/fake-engine.mjs` (exit 143 on TERM after a `sigterm` event, `die <SIGNAL>`, `tools-on-term <n>`, `block` through a pipe handle); tests in `test/runtime/wrapper.test.ts`, `test/cli/stop.test.ts`, `test/job/finalize.test.ts`, `test/job/record.test.ts`, `test/config.test.ts`; `docs/jobs.md`, `docs/seat/README.md`
- Why: A-020, A-052, A-019, E-17, T-01, T-29, T-31
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (858/858); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (five test files); `node --test test/runtime/wrapper.test.ts` → exit 0; `node --test test/cli/stop.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-11, M-10; `## Deployment` 3.8)
- Commit: R-028
- Rollback: git revert $(git log --format=%H --grep='^R-028:' adrian-rebuild --)

## 2026-11-23 R-031 `landed` and `abandoned` markers; retire moves records to the archive
- What: `src/job/record.ts` (the optional `landed` and `abandoned` fields; `writeMarker`, the one write after a terminal state, once, under the job's lock, refusing `MARKER_NOT_FINISHED` and `MARKER_DIFFERS`; `archivedJobs`, `archiveMonth`); `src/job/landing.ts` (land writes `landed` right after its merge unless the record holds it; `ticket done`'s jobs read before its commit and marked after it); `src/project/ticket-folders.ts`, `src/project/lanes.ts` (the land reason and its parser); `src/job/abandoning.ts` (`abandoned` once no worktree is left and the save holds the job's tip, `ABANDON_BRANCH_LACKS_WORK`; a nested repository's branches, tags, stash or reflog the project lacks keep the worktree; a rerun on a marked job changes nothing); `src/job/unlanded.ts` (resolved by the marker); the new `src/runtime/retiring.ts` and `src/commands/prune.ts` (`prune --retire` moves only marked jobs with no unlanded work, one `rename` under the jobs lock, into `.limen/archive/<YYYY-MM>/<id>/`; its dry run names only those); `src/atomic-write.ts` (`makeDurableFolder`); `src/runtime/pruning.ts`; `src/job/reference.ts`, `src/job/statistics.ts`, `src/integrations/github-review.ts`, `src/integrations/github-poller.ts`, `src/integrations/github-claims.ts` (the archive's readers: the token draw, `limen stats`, the claim lookup and the poller's evidence); `src/project/summary.ts`, `src/project/git.ts` (`limen status` lists each `limen/abandon/<id>` branch, in a workspace of every child repository); `src/job/migration.ts` (the marker step); `src/registry.ts`; `hook/wake.ts` (a comment); tests in `test/cli/prune.test.ts` (new), `test/integrations/github-poller.test.ts` (new), `test/cli/abandon.test.ts`, `land`, `ticket`, `migrate`, `stats`, `status`, `github`, `test/job/record.test.ts`, `test/job/reference.test.ts`, `test/atomic-write.test.ts`, `test/help.test.ts`, `test/registry.test.ts`, `test/structure.test.ts`, `test/s9-housekeeping.test.ts`; `docs/jobs.md`, `docs/commands.md`, `docs/herdr-status.md`, `docs/remote.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-002, A-001, §6, D-057, D-079, D-080, D-088, T-20, T-25, T-28, T-30
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (900/900); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (16 test files); `node --test test/cli/prune.test.ts` → exit 0; `node --test test/cli/migrate.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-03, M-06, M-07, M-11; `## Deployment` 3.6)
- Commit: R-031
- Rollback: git revert $(git log --format=%H --grep='^R-031:' adrian-rebuild --), then restore `.limen/` from the snapshot of `## Deployment` 0.1 if the migration ran

## 2026-11-23 R-035 Start-queue thresholds: a diagnosis at 30 min, a failure at 2 h
- What: `src/runtime/start-queue.ts` (the gate file's `diagnoseAfter`, 30 min, and `failAfter`, 2 h, read by `duration`, a pair out of order refused as one bad value; `atThresholds` in the poll: past the first the diagnosis goes once into the record's `queueWait` and `advisory`, past the second the wait ends `{ failed: "queued for <wait> without a start: …" }`); the new `src/runtime/queue-diagnosis.ts` (the gate reading and the three largest units of the user manager by memory and by CPU over the reading's window, `job <id>` or `unattributed`, unit names and read errors quoted as data); `src/runtime/wrapper.ts` (a `failed` end of the wait ends the job unless the record holds a stop request); `src/runtime/launcher.ts` (`jobOfScope`); `src/job/record.ts` (the optional `queueWait {since, diagnosedAt, diagnosis, leftAt}`, `waitOf`, `queueLeft`, the pattern `queued for … without a start` → `queue`); `src/job/finalize.ts`; `src/platform/platform.ts`, `src/platform/linux.ts` (`userUnits`: `memory.current` and `cpu.stat` of each unit of the user manager); `seat/alerts.ts` (the event `queue`, `<project> queue <job id>`; the list `projects` of read projects, whose first read records the present events as reported and sends none; an unreadable root counted once); `seat/units.ts`; `src/project/summary.ts`; tests in `test/runtime/start-queue.test.ts`, `test/runtime/queue-diagnosis.test.ts` (new), `test/runtime/wrapper.test.ts`, `test/platform/linux.test.ts`, `test/job/record.test.ts`, `test/job/finalize.test.ts`, `test/seat/alerts.test.ts`, `test/seat/units.test.ts`, `test/cli/status.test.ts`, `test/plant.ts`; `docs/jobs.md`, `docs/commands.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-036, A-066, A-054, A-001, D-072, D-079, D-084, D-090, T-28, T-29, T-31
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (926/926); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (nine test files); `node --test test/runtime/start-queue.test.ts` → exit 0; `node --test test/seat/alerts.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-09, M-06; `## Deployment` 3.8)
- Commit: R-035
- Rollback: git revert $(git log --format=%H --grep='^R-035:' adrian-rebuild --)

## 2026-11-23 R-100 One definition of the ISO time, the 429 rule, the error-code check and the jobs listing
- What: `src/boundary.ts` (`isIsoTime`, the form and a round trip through `Date`, so out-of-range times are refused, and the validator `isoTime`); `src/job/record.ts`, `src/lock.ts`, `src/job/usage.ts`, `src/job/migration.ts` (their own ISO patterns and `isoTime` gone); `src/job/record.ts` (`isRateLimit` exported) and `src/job/listing.ts` (`stopSummary` calls it); `src/system-error.ts` (`hasCode`'s comment) and the seven inline checks through it in `src/job/migration.ts`, `src/job/watching.ts`, `src/platform/requirements.ts`, `src/project/git.ts`, `src/runtime/recovery.ts`, `src/integrations/herdr.ts` (`errorCode` gone); `seat/deploy.ts` (lists through `jobFolderNames`: a hidden folder is skipped, a file at the `jobs` path is exit 4); tests in `test/boundary.test.ts`, `test/system-error.test.ts` (new), `test/seat/deploy.test.ts`, `test/structure.test.ts` (scans of the ISO pattern, the 429 rule and the code checks with fixture cases, the ratchet `ERRNO_TYPED` of 17 lines for R-082, `JOB_FOLDER_READERS` with `seat/deploy.ts` and `seat/alerts.ts`)
- Why: T-25, D-080, A-022, T-27, T-29
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (946/946); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (four test files); `node --test test/structure.test.ts` → exit 0; `node --test test/seat/deploy.test.ts` → exit 0
- Measurement: measured
- Commit: R-100
- Rollback: git revert $(git log --format=%H --grep='^R-100:' adrian-rebuild --)


## 2026-11-24 R-029 One recorded failure cause per job
- What: `src/job/record.ts` (the kinds `launch` and `internal`; `DetectedFailure`; `limitReset`, the reset time from `errorMessage`'s `resets <hour> (<zone>)` or `resets <month> <day>, <hour> (<zone>)`; the optional fields `rateLimit` and `refusal`, D-079; `recordRefusal`; the text patterns kept for the migration only); `src/job/finalize.ts` (`finalizeJob` takes the detector's failure, the `oom` rule unchanged); `src/runtime/wrapper.ts` (every detector passes its kind; a recorded refusal ends `engine-error` unless the end has its own kind; the exhaustion's TERM logs its result; the TERM flag at the engine's `exit`); `src/runtime/reap.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `src/job/stopping.ts` (their kinds); `src/runtime/pi-api.ts` (the event bus `events`, the rate-limit guard, `recorded`, which writes a guard's refusal before Pi sees it); the new `hook/rate-limit.ts` (`kendex:rate-limit` into the record and a log line); `hook/wake.ts`, `hook/communication.ts`, `hook/group-peer.ts`, `hook/steering.ts`, `hook/finish.ts` (every handler through `recorded`); `src/integrations/coordinator-registration.ts` (`writeCoordinatorRefusal`, into the session folder matched by pid and `born`; `coordinatorRefusals`; `coordinatorProject`); `src/project/summary.ts` (the escaped warning line in `limen status`); `src/job/view.ts`, `src/job/listing.ts` (`limen show` prints the kind and the reset time); tests in `test/fake-engine.mjs`, `test/job/record.test.ts`, `test/job/finalize.test.ts`, `test/runtime/wrapper.test.ts`, `test/runtime/pi-api.test.ts`, `test/runtime/pi-contract.test.ts`, `test/s3-finish-wake.test.ts`, `test/cli/status.test.ts`, `test/cli/show.test.ts`, `test/seat/alerts.test.ts`, `test/hook/group-peer.test.ts`, `test/integrations/coordinator-registration.test.ts`, `test/structure.test.ts` (`SWALLOWED` 18); `docs/jobs.md`, `docs/commands.md`
- Why: A-016, E-9, T-31, T-32, D-055, D-095
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (971/971); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (twelve test files); `node --test test/runtime/wrapper.test.ts` → exit 0; `node --test test/cli/status.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-11; `## Deployment` 3.4)
- Commit: R-029
- Rollback: git revert $(git log --format=%H --grep='^R-029:' adrian-rebuild --)

## 2026-11-24 R-032 `limen seat sweep` runs on a timer; read commands never write or wait
- What: the new `src/runtime/sweeping.ts` (`limen seat sweep` through `operationHandler`: every registered project's reap, the end of terminal jobs' leftover scopes, dead coordinator registrations and the Herdr ring, each step and each record failing alone, once per run the start queue's dead entries; `SWEEP_IN_JOB` inside a job scope; `NO_USER_MANAGER`); the new `src/platform/systemd-units.ts` (the unit model and renderer moved from `seat/units.ts`, the sweep's units with `TimeoutStartSec=300`, `placeUnitFiles` as the one placement policy, `--install` with the linger check `NO_LINGER`, `--uninstall`, `--status`); the new `src/runtime/queue-report.ts` (`seat queue`'s report, which removes nothing); the new `seat/sweep-units.ts` (deploy's check of the new checkout's units); `src/runtime/reap.ts` (`stuck` written per failed attempt and escalated from the third, `endLeftoverScopes`, `holdsProcesses` from `cgroup.events`); `src/job/record.ts` (`stuck`, `writeStuck`); `src/platform/linux.ts`, `src/platform/platform.ts` (`deactivating` not ended, the user manager of the process's own uid, linger, user-unit probes, `cgroupPopulated`); `src/platform/requirements.ts` (`systemd-analyze`); `src/config.ts` (`LIMEN_LINGER_DIR`); `src/project/summary.ts`, `src/job/detail.ts`, `src/job/job.ts`, `src/job/view.ts` (no reap; `wrapper dead; limen-sweep will finalize`; the sections `Jobs the sweep cannot end` and `Sweep not working`); `src/runtime/start-queue.ts`, `src/commands/seat-queue.ts`, `src/commands/sweep.ts`, `src/registry.ts`, `src/old-names.ts` (`limen sweep` exits 2), `src/job/group-control.ts`, `src/job/spawning.ts`, `src/job/migration.ts`, `src/project/seat.ts` (the LaunchAgent installer cut); `hook/wake.ts` (the tick does not reap); `seat/alerts.ts` (the `stuck` event, the shared placement), `seat/units.ts`, `seat/deploy.ts`; tests in `test/cli/sweep.test.ts`, `test/platform/systemd-units.test.ts`, `test/plant.ts` and the linux, reap, registry, structure, status, show, wake, alerts, start-queue, queue-diagnosis, deploy, units, requirements, s9-housekeeping, group, old-names, help and config files; `docs/commands.md`, `docs/jobs.md`, `docs/herdr-status.md`, `docs/groups.md`, `docs/seat/README.md`, `CONTRIBUTING.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-024, A-017, T-04, T-18, T-25, T-02, T-01, T-12, D-045, D-056, D-094
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1030/1030); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (twenty test files); `node --test test/cli/sweep.test.ts` → exit 0; `git grep -q 'movedBy: "R-032"' -- src/registry.ts` → exit 1
- Measurement: unmeasured (plan.md → Measurement: M-10, M-11; `## Deployment` 3.1)
- Commit: R-032
- Rollback: git revert $(git log --format=%H --grep='^R-032:' adrian-rebuild --) (+ on the agents' account: `systemctl --user disable --now limen-sweep.timer`, remove both units, `systemctl --user daemon-reload`)

## 2026-11-24 R-034 Resume after the quota limit in code
- What: the new `src/runtime/resuming.ts` (the operation `resume --quota` as a step of every project's `limen seat sweep`, after the reap and the leftover scopes: a `failed` `quota` job with a known reset, not `migrated`, with no marker, the newest record on its worktree, is resumed once 5 minutes after the reset through `startContinue` with `onlyNewest`, on the parent's recorded route, the default timeout and a task built from record fields; a group member and a race are lines; the release of owed wakes) and `src/job/quota.ts` (the policy: due time, the cap of 3, `quota-exhausted`, the overdue alert of D-100); `src/job/continuation.ts` (`checkContinue` and `continueChecked`; `LIVE_CONTINUATION` for every job and the newest record held under the jobs lock); `src/job/record.ts` (`quotaAttempt`, `owedWake`, `writeOwedWake`, `isLimitEnd`); `src/job/finalize.ts` (`quota-exhausted` at attempt 3); `src/job/wake-text.ts` (the limit stop from record fields, no provider text); `hook/wake.ts` and `src/job/wake-delivery.ts` (a limit turn owes every wake family on its job's record and spends no attempt; an owed wake is held until the sweep releases it; `limitEnd` cleared at `session_start` and `session_shutdown`); `seat/alerts.ts` (`failed:quota` only with no reset or once overdue, D-100); `src/platform/systemd-units.ts`, `seat/sweep-units.ts` (the service's `Environment="PATH=…"`, `NO_PATH`); `src/registry.ts` (the four `rule` entries `movedBy: "R-102"`, the `seat sweep` summary); `src/job/publication.ts`, `src/job/unlanded.ts`, `src/runtime/sweeping.ts`, `src/runtime/reap.ts`, `src/runtime/start-queue.ts`, `biome.jsonc`; `docs/seat/quota-resume.ts` cut; tests in the new `test/runtime/resuming.test.ts` and `test/job/continuation.test.ts` and the sweep, continue, wake, finalize, record, wake-text, alerts, systemd-units, registry, structure, help and deploy files; `docs/jobs.md`, `docs/commands.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `templates/agents.md` with `templates/.history/agents.md`
- Why: A-016, A-068, D-094, D-097, D-100, T-25, T-26, T-38, T-01, T-07, T-13, T-42
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1068/1068); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (fourteen test files); `node --test test/runtime/resuming.test.ts` → exit 0; `git grep -q 'movedBy: "R-034"' -- src/registry.ts` → exit 1; `git ls-files --error-unmatch docs/seat/quota-resume.ts` → exit 1
- Measurement: unmeasured (plan.md → Measurement: M-11; `## Deployment` 3.4)
- Commit: R-034
- Rollback: git revert $(git log --format=%H --grep='^R-034:' adrian-rebuild --) (+ after the revert a record with `quotaAttempt` or `owedWake` is `BAD_DATA`, so the format's rollback is the snapshot of `## Deployment` 0.1; the seat's link to `quota-resume.ts` is not restored)

## 2026-11-24 R-036 Stall is measured over the whole job scope
- What: `src/runtime/stalled-tool.ts` (the pure rule `stallStep` over scope samples and progress keys, the 2 % threshold, `peakAfter` with its minimum interval, `stallTickMs`); `src/runtime/wrapper.ts` (`scopeSamples`: a sample at the engine's start, every tick and its end; the rule, the note `tool stall observation uncertain: scope CPU unavailable: <reason>`, the peak into `scope.cpuPeakPercent`; the `ps` observation and its identity checks gone); `src/platform/platform.ts`, `src/platform/linux.ts` (`cpuTime`; `processTable`, `parseProcessTable`, `runBounded` gone), `src/platform/requirements.ts`; `src/runtime/queue-diagnosis.ts` (`machineShare`); `src/job/record.ts` (`advisory.source`, `scope.cpuPeakPercent`), `src/job/finalize.ts`, `src/job/listing.ts`, `src/job/view.ts` (`limen show`'s peak); `src/runtime/start-queue.ts` (source `queue`); `src/job/wake-delivery.ts`, `hook/wake.ts`, `src/runtime/sweeping.ts` (receipts, attempts, fallback and the seat event per source); `src/config.ts` (`LIMEN_STALL_TICK_MS`); tests in the new `test/runtime/stalled-tool.test.ts` and the wrapper, s3 finish-wake, wake, wake-delivery, linux, record, show, sweep, start-queue, config files and `test/plant.ts`; `docs/jobs.md`, `docs/remote.md`
- Why: A-059, D-092, M-09, T-01, T-18, T-25, T-29, T-31
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1090/1090); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (eleven test files); `node --test test/runtime/stalled-tool.test.ts` → exit 0; `node --test test/runtime/wrapper.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-09; `## Deployment` 3.8)
- Commit: R-036
- Rollback: git revert $(git log --format=%H --grep='^R-036:' adrian-rebuild --) (+ after the revert a record with `advisory.source` or `scope.cpuPeakPercent` is `BAD_DATA`, so the format's rollback is the snapshot of `## Deployment` 0.1)

## 2026-11-24 R-037 The closing commit of land and `ticket done` is atomic
- What: `src/project/lanes.ts` (`closeOperation`: the plan with the held `HEAD`, the ticket-lanes lock, the closing commit in a temporary index, the hooks through `git hook run`, the compare-and-swap of the branch, the checkout after it, `CHECKOUT_BEHIND`, the `kept <folder>` line; the destination-folder refusal; `commitPaths` and `closeTickets` gone), `src/project/git.ts` (index, hook, compare-and-swap and checkout primitives), `src/project/ticket-folders.ts` (`ticket done` through `closeOperation`), `src/job/landing.ts` and `src/commands/land.ts` (the plan before the merge, `limen land <id>` as the refusal's `next`, the close under the lock, no exit 0 after a failed close), `src/registry.ts` (land declares `TICKETS_UNCOMMITTED`; `close` `movedBy: "R-101"`); tests in the new `test/project/lanes.test.ts` and the git, ticket, land, job landing and registry files, `test/plant.ts` (`installHook`); `docs/commands.md`
- Why: A-021, A-057, T-38, D-094, D-046, T-37, T-25, T-01
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1109/1109); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (six test files); `git grep -q 'movedBy: "R-037"' -- src/registry.ts` → exit 1; `git grep -q 'commitPaths' -- src` → exit 1
- Measurement: measured
- Commit: R-037
- Rollback: git revert $(git log --format=%H --grep='^R-037:' adrian-rebuild --) (no format change: the closing commit's subject and the `landed` marker are as before)

## 2026-11-25 R-087 The job environment is an allow-list; git and gh in a job hold no credential (T1)
- What: `src/config.ts` (`JOB_PASSES`, `JOB_SETS`, `crosses` on every exception, `LIMEN_TEST_MODE`; `testKnob` reads a knob only in test mode, `setTestKnob` turns it on; `wrapperEnvironment` builds a new environment from the list and returns what it dropped; `engineEnvironment` drops the wrapper's transport and `HERDR_*` names), `src/runtime/launcher.ts` (the dropped-names log line), `src/runtime/wrapper.ts` (one engine environment for `--prepare` and the engine; `endGate` exported), `src/runtime/job-setup.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `src/platform/linux.ts`, `bin/limen-group-fixture.mjs` (the lead's `LIMEN_TEST_MODE=1`), `adrian-rebuild/tools/role-context.mjs`; tests in the new `test/runtime/job-setup.test.ts` and `test/bin/limen-group-fixture.test.ts` and the config, s1 spawn, fake-engine, linux, wrapper, registry, communication and seat files, `test/plant.ts`, `test/environment.ts`, `test/fake-engine.mjs`; `SECURITY.md`, `docs/jobs.md`, `docs/seat/agent-setup.md`; `## Deployment` 3.10
- Why: A-004, A-061, E-4, D-017, D-012, D-052, T-03, T-25, T-28, T-01
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1124/1124); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (ten test files); `node --test test/config.test.ts` → exit 0; `node --test test/s1-spawn.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; `## Deployment` 3.10)
- Commit: R-087
- Rollback: git revert $(git log --format=%H --grep='^R-087:' adrian-rebuild --) (no data to restore)

## 2026-11-25 R-098 `limen stats` per landed ticket and per coordinator turn
- What: `src/job/statistics.ts` (lands from records: a `landed` job, its `parent` chain and the reviewers of its branch; tokens per land, the median lead time with queue, job runs less their queue waits, and review; the coordinator lines from `--sessions`: turns, tokens by class, cache read per turn and per land in the sessions' span, the cache write of the first turn after a land; the new `Not read` items), `src/job/usage.ts` (the per-entry reader `readSessionFile`, `sessionFiles`), `src/job/session-commands.ts` (`simpleCommands`), `src/commands/stats.ts`, `src/registry.ts` (`--sessions <dir>`, `SESSIONS_NOT_FOUND`); tests in the stats, usage, statistics, registry and help files; `docs/jobs.md`, `docs/commands.md`
- Why: §2, A-078, A-037, D-072, D-098, T-25, T-27, T-01, T-04, T-18
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1144/1144); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (five test files); `node --test test/cli/stats.test.ts` → exit 0; `node --test test/job/statistics.test.ts` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-03, M-04, M-06, M-07; `## Deployment` B.3, B.4 and 9.1)
- Commit: R-098
- Rollback: git revert $(git log --format=%H --grep='^R-098:' adrian-rebuild --) (nothing on disk to undo)

## 2026-11-25 R-101 Prune, retire and leftover Herdr tabs are steps of the sweep; nothing is deleted
- What: `src/runtime/sweeping.ts` (the daily steps after the minute steps, the stamp `.limen/daily-sweep`, a failure named once per project), `src/runtime/pruning.ts` (archive moves of a record that never started, a folder with no record, a left `.publishing-<id>` and an unregistered worktree-root folder with no `.git`; `jobKeeps` with a live scope; the setup prune gone), `src/runtime/retiring.ts` (markers at least 24 h old, the job's own lock without waiting), `src/integrations/herdr.ts` (`closeLeftoverTabs`; `closeJobTab` returns whether the tab closed; `closeFeatureTabs` gone), `src/integrations/github-review.ts` and `src/job/statistics.ts` (an archived folder that never ran is no job), `src/integrations/github-poller.ts` (a second lookup, in the archive too), `src/lock.ts` (`moveLockedFolder`), `src/job/record.ts`, `src/job/job.ts` (`everRan`), `src/job/migration.ts`, `src/job/publication.ts`, `src/project/git.ts` (`unsavedGitlink`), `src/runtime/reap.ts` (`scopeHolds`), `src/config.ts`, `src/job/spawning.ts`, `src/runtime/job-setup.ts`, `src/runtime/wrapper.ts` (`LIMEN_SETUP`), `src/old-names.ts`, `src/registry.ts`, `src/job/abandoning.ts`, `src/integrations/github-claims.ts`, `hook/wake.ts`; `git rm` of `src/commands/prune.ts`, `src/commands/close.ts`, `test/cli/prune.test.ts`, `docs/seat/limen-prune.service`, `docs/seat/limen-prune.timer`; tests in the new `test/runtime/pruning.test.ts`, `test/runtime/retiring.test.ts`, `test/integrations/herdr.test.ts` and the sweep, old-names, abandon, github, stats, status, registry, structure, help, config, poller, job-setup, wrapper, s5, s6 and s9 files; `templates/agents.md` and `templates/.history/agents.md`; `docs/commands.md`, `docs/jobs.md`, `docs/remote.md`, `docs/groups.md`, `docs/herdr-status.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `CONTRIBUTING.md`
- Why: A-024, A-002, T-18, T-25, T-26, T-28, T-29, T-01, T-02, D-092, D-094, D-096, D-097
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1178/1178, the sweep, pruning, retiring and herdr test files among them); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (19 test files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05; the coordinator's manual; `## Deployment` 3.9 for the tab close)
- Commit: R-101
- Rollback: git revert $(git log --format=%H --grep='^R-101:' adrian-rebuild --) (archived folders stay and are read as before, except that the old code takes an archived folder that never ran for a job: `ticket.md` → Rollback)

## 2026-11-25 R-102 Seat rules are cut
- What: `git rm` of `src/commands/rule.ts` and `src/project/seat-rules.ts`; `git mv` of `src/integrations/coordinator-registration.ts` to `src/integrations/coordinator-refusals.ts` and of its test to `test/integrations/coordinator-refusals.test.ts` (a coordinator hook's refusal in `.limen/refusals/<pid>-<born>.json`, the registration gone); `src/registry.ts`, `src/main.ts`, `src/help.ts`, `src/old-names.ts` (`limen rule` exits 2, `REMOVED`), `src/runtime/start-queue.ts` (no rule hold), `src/runtime/sweeping.ts` (`removeDeadRefusals`), `src/runtime/pi-api.ts`, `src/runtime/launcher.ts`, `src/runtime/queue-report.ts`, `src/runtime/wrapper.ts`, `src/project/summary.ts`, `src/project/board-jobs.ts`, `src/project/leftovers.ts` (`.limen/coordinators`), `src/job/record.ts`, `src/atomic-write.ts`, `hook/communication.ts` (no rule block in the cue), `hook/wake.ts`; tests in the old-names, status, registry, help, structure, start-queue, pi-api, wrapper, leftovers, hook, group, stop, s2, s3 and s4 files, `test/plant.ts`, `test/environment.ts`; `templates/agents.md` and `templates/.history/agents.md`; `docs/commands.md`, `docs/jobs.md`, `docs/seat/README.md`, `CONTRIBUTING.md`
- Why: A-010, T-42, T-18, T-02, T-01, T-04, T-29, D-094, D-097
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1189/1189); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (19 test files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05; `## Deployment` 3.5: no `limen rule timer` process, the old rules folder by hand)
- Commit: R-102
- Rollback: git revert $(git log --format=%H --grep='^R-102:' adrian-rebuild --) (the refusal files of `.limen/refusals/` stay and the old code ignores them; `.limen/coordinators` comes back empty)

## 2026-11-25 R-103 Land runs as recorded steps; its `cleaned` step closes the job's Herdr tabs
- What: `src/job/landing.ts` (land through the runner: typed refusals in `validate`, the terminal question before `apply`, the land lock `<jobDir>/.land.lock`; the steps `merged`, `closed`, `cleaned`, each recorded once and continued on a rerun; the closing commit from Git only after the merge; `next` the land's own command line; the steps' line; `MERGE_FAILED` class `environment`; `irreversible`), `src/job/record.ts` (the optional field `land` and its marker writes), `src/integrations/herdr.ts` (`closeRecordedTabs`, one close of a job's recorded tabs for land, `ticket done`, `abandon` and the sweep; a closed tab marked; the daily close bounded), `src/integrations/hunk.ts`, `src/commands/diff.ts`, `src/commands/open.ts` (`diff` and `open` are `change` commands), `src/project/lanes.ts` (the close's `retry`, `landClosingCommits`'s filter), `src/project/ticket-folders.ts` (`ticket done`'s marker step continued, its tabs closed), `src/job/abandoning.ts` (the synchronous tab close), `src/runtime/retiring.ts` (no record whose `land` lacks `cleaned`), `src/job/statistics.ts` and `src/job/job.ts` (the day-only marker time in one definition), `src/job/migration.ts`, `src/project/git.ts`, `src/registry.ts`, `src/help.ts` (`kind:` in `limen <command> --help`), `src/config.ts`; `git mv` of `test/s5-land.test.ts` to `test/cli/land-refusals.test.ts`; tests in the land, land-refusals, ticket, abandon, sweep, record, landing, statistics, herdr, retiring, s2-herdr, help, registry, structure, outcome and config files and `test/plant.ts`; `templates/agents.md` and `templates/.history/agents.md`; `docs/commands.md`, `docs/jobs.md`, `docs/herdr-status.md`
- Why: A-021, T-04, T-18, T-28, T-38, D-092, D-094, D-096
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1237/1237); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (16 test files); `node --test test/cli/land.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05; `## Deployment` 3.9 for the tab close on the real Herdr)
- Commit: R-103
- Rollback: git revert $(git log --format=%H --grep='^R-103:' adrian-rebuild --) (records written with `land` are `BAD_DATA` for the reverted code; the rollback runs with no job running: `ticket.md` → Rollback)

## 2026-11-26 R-038 The fake engine shows the model's view under the bridge
- What: `src/runtime/bridge-view.ts` (new: the one declaration of the bridge 5.0.3 mapping, each rule with its E-n and bridge line; the query state carried by the cursor; `CLAUDE_CODE_TOOLS` for zero Pi tools; `agentsPath`), `seat/bridge-contract.ts` (new: the seat contract of D-119), `src/job/usage.ts` (`firstCallOf`); `test/fake-engine.mjs` (the bridge's view per model call in `fake-view.jsonl`, Pi 1.5.1's runs, queues, `nextTurn`, `triggerTurn`, tool events, `agent_end`, the settle deferral, `compact` at Pi's points, `reload`, `new`, `--continue`), `test/fake-session.mjs` (new: Pi-shaped transcript entries); tests in `test/runtime/bridge-view.test.ts` and `test/seat/bridge-contract.test.ts` (new), `test/fake-engine.test.ts`, `test/cli/spawn.test.ts`, `test/job/usage.test.ts`, `test/s1-spawn.test.ts` (setup only, D-127) and `test/plant.ts` (`engineViews`)
- Why: T-31, A-051, A-086, D-115, D-119, D-127, D-128
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1282/1282); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (four test files); `node --test test/runtime/bridge-view.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02; `## Deployment` 0.5 and 4.1 for the contract on the seat)
- Commit: R-038
- Rollback: git revert $(git log --format=%H --grep='^R-038:' adrian-rebuild --)

## 2026-11-26 R-111 A wake is settled only by the run it entered; an idle sweep starts one run
- What: `hook/wake.ts` (settle by entry: `agent_settled` settles only the deliveries that entered the run it ends; `countLostWakes`, the backstop after `CLAIM_STALE_MS` of quiet; one send per idle sweep, the other wakes from a sweep at `before_agent_start`; a sweep asked for during one runs once more), `test/fake-engine.mjs` (E-21: a user send reserves the session after Pi's awaits, a second start fails with Pi's text and settles inside the first run), `docs/herdr-status.md` (delivery after the run it entered settles); tests in `test/hook/wake.test.ts` (A-089, A-090, the two halves of the backstop; `jobFor` subscribes before `ready`) and `test/fake-engine.test.ts` (E-21; `again()` keeps stderr)
- Why: A-089, A-090, D-128, D-129, T-01, T-28
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1287/1287); `node adrian-rebuild/tools/fails-before.mjs test/fake-engine.test.ts` → exit 0; `node adrian-rebuild/tools/fails-before.mjs test/hook/wake.test.ts test/fake-engine.mjs` → exit 0; `node --test test/hook/wake.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-08, a blocked wake claim being an owner touchpoint; `## Deployment` 4.14 checks the wakes on the seat's Pi)
- Commit: R-111
- Rollback: git revert $(git log --format=%H --grep='^R-111:' adrian-rebuild --)

## 2026-11-26 R-039 The Limen context message: one per session, frozen, saved, sent again after compaction
- What: `src/runtime/context-message.ts` (new: the one builder of a role's context message from today's parts, with the `<limen-context role="…">` marker, no digest, path, id or date, no process); `src/job/spawning.ts`, `src/job/publication.ts`, `src/job/continuation.ts` (a job's `context.md` published with the record; a continuation carries the parent's bytes or builds one for an older parent); `src/runtime/wrapper.ts` (no engine without `context.md`: kind `launch`); `src/runtime/engine.ts`, `src/config.ts` (`--append-system-prompt` and `LIMEN_PREAMBLE` gone); `hook/communication.ts` (one `limen-context` custom message, `display: false`, sent idle with no options at `session_start` unless the context holds one, again after a compaction that removed it, with E-13's options; no `systemPrompt`); `src/runtime/pi-api.ts` (send options, `session_start` and `session_compact` payloads, `agent_start`, `agent_end`, `buildContextEntries()`, each guarded); `test/fake-engine.mjs`, `test/fake-session.mjs` (`buildContextEntries()`); references `test/runtime/context-message/*.md`; tests in `test/runtime/context-message.test.ts` (new), `test/hook/communication.test.ts`, `test/fake-engine.test.ts`, `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/runtime/wrapper.test.ts`, `test/s4-steering.test.ts`, `test/u5-engine-stream.test.ts`, `test/config.test.ts`, `test/runtime/pi-api.test.ts`, `test/runtime/pi-contract.test.ts`, `test/runtime/pi-contract.ts`, `test/hook/wake.test.ts`, `test/u13-guidance-reminder.test.ts`; `adrian-rebuild/tools/context-size.mjs`, `role-context.mjs`, `test-context-size.mjs` (new; M-01 measures the context message and the cue); `docs/setup.md`, `docs/jobs.md`, `CONTRIBUTING.md`, `templates/agents.md`, `templates/communication.md`, `templates/.history/`
- Why: A-086, A-037, A-079, A-051, T-36, E-13, E-16, D-114, D-005, T-16, T-25, T-29, T-30, T-32, T-38
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1333/1333); `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/hook/communication.test.ts test/fake-engine.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/runtime/wrapper.test.ts test/s4-steering.test.ts` → exit 0; `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0; `node adrian-rebuild/tools/context-size.mjs a0.3.0 --out node_modules/.rebuild-review/context-size-a0.3.0.md` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01 at the close of stage 4, M-02, M-04, M-05; `## Deployment` 4.2 checks the message whole and first on the seat)
- Commit: R-039
- Rollback: git revert $(git log --format=%H --grep='^R-039:' adrian-rebuild --)

## 2026-11-27 R-040 Role texts come from the package, in three registers
- What: `templates/registers/owner.md`, `agent.md`, `specs.md` (new: the register split by audience, moved unchanged); `templates/communication.md` (only the `## Cue:` sections); `templates/agents.md` → `templates/manual.md` (`git mv`); `templates/.history/` removed (`git rm -r`); `src/runtime/context-message.ts` (every part from the package through `packageText`, a missing one throws; registers by role: coordinator owner, agent and specs, keeper agent and specs, every other role agent; the project's `AGENTS.md` last, for a job only when the bridge runs isolated); `src/runtime/engine.ts` (`BRIDGE_ISOLATED = false`, `runsBridgeIsolated`); `src/job/spawning.ts`, `src/job/continuation.ts` (`resolvePreamble` reads only the package, `ROLE_UNKNOWN` without the project path; the isolation value passed to the builder); `src/project/inherit.ts` (drift and its process start cut); `src/project/leftovers.ts` (the project's register and role copies listed as leftovers, `PROJECT_FILES` for the overlap guard); `src/project/setup.ts`, `hook/communication.ts` (the drift lines and block gone; the cue and the specs reminder read the package); `src/registry.ts`, `src/old-names.ts`; `docs/setup.md`, `docs/commands.md`, `CONTRIBUTING.md`; `adrian-rebuild/tools/role-context.mjs`; references `test/runtime/context-message/*.md`; tests in `test/job/spawning.test.ts` (new), `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts`, `test/project/leftovers.test.ts`, `test/cli/status.test.ts`, `test/cli/init.test.ts`, `test/cli/old-names.test.ts`, `test/cli/continue.test.ts`, `test/s4-steering.test.ts`, `test/structure.test.ts`, `test/registry.test.ts`, `test/job/wake-text.test.ts`
- Why: A-038, A-039, A-042, D-005, D-025, E-15, T-01, T-18, T-21, T-29, T-30
- Proof: `node adrian-rebuild/tools/gate.mjs` → exit 0 (1351/1351); `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/hook/communication.test.ts test/project/leftovers.test.ts test/cli/status.test.ts test/cli/init.test.ts test/cli/old-names.test.ts test/job/spawning.test.ts test/s4-steering.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01 at the close of stage 4, M-02, M-05)
- Commit: R-040
- Rollback: git revert $(git log --format=%H --grep='^R-040:' adrian-rebuild --)

## 2026-11-27 R-042 The task-note mechanism is cut
- What: `src/job/task-note.ts` and `test/u14-task-note.test.ts` removed (their first commit by mistake in 9520a86, restored by the fix commit, D-132); the note's start text, steer appendix, check turn before `finish`, "done with open checks" state and project reminders cut from `hook/`, `src/job/`, `src/runtime/` and the readers (wake, toast, status, summary, show); the 80 % steer by role (D-121); `.agents/limen/reminders.md` a leftover; docs and templates; tests (`test/hook/finish.test.ts` and `test/job/session-commands.test.ts` new)
- Why: A-044, A-059, D-121
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-042.gate` → exit 0 (1365/1365); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (seven files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05)
- Commit: R-042
- Rollback: git revert $(git log --format=%H --grep='^R-042:' adrian-rebuild --)

## 2026-11-27 R-043 Just-in-time reminders arrive in the triggering tool result
- What: `hook/communication.ts` (the reminder carries the bounded section text after one header line, once per section until a compaction or a new session start; the vision on a `write` or `edit` under `spec/features/planned/`, on `limen ticket new` and on the shell creation pattern, never on `limen spawn` or `git merge`; the read memory and the "started or merged work" touch line cut; `structuredContent` passed through); `src/runtime/context-message.ts` (its readers, the bound and the specs audience exported); `src/runtime/pi-api.ts` (`structuredContent` as a JSON value, Decision 12); `test/fake-engine.mjs` (`edit` and `write` words); `test/runtime/pi-contract.ts`; `CONTRIBUTING.md`, `docs/setup.md`; tests (`test/u13-guidance-reminder.test.ts` removed into `test/hook/communication.test.ts`)
- Why: A-041, H-12
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-043.gate` → exit 0 (1386/1386); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (four files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, M-07)
- Commit: R-043
- Rollback: git revert $(git log --format=%H --grep='^R-043:' adrian-rebuild --)

## 2026-11-27 R-044 Module switches; hooks load by role and module
- What: `src/project/limits.ts` (the `modules` field; an unreadable file is `LIMITS_UNREADABLE`, only `ENOENT` and `ENOTDIR` are absence), `src/project/modules.ts` (new: the six modules, `requireModule`, `MODULE_OFF`), `src/runtime/roles.ts` (new: the job roles and their modules), `src/runtime/hook-set.ts` (new: the hooks of a session, `sessionRoot`), `src/main.ts` (one shared step before a module command's handler), `src/registry.ts` and `src/help.ts` (`MODULE_OFF` in `refuses`, `eachProject`, the modules header and `[on]`/`[off]`), `src/boundary.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `src/commands/keeper.ts`, `src/integrations/github-poller.ts`, `src/job/migration.ts` (the module report), `src/runtime/wrapper.ts`, `src/runtime/context-message.ts`, `hook/communication.ts`, `hook/steering.ts`, `hook/group-peer.ts`; module text moved to `templates/modules/<module>/<part>` from `templates/manual.md`, `worker.md`, `coordinator.md`, `keeper.md`, `reviewer.md`, `registers/specs.md`; `docs/` (setup, jobs, groups, remote, picture, commands, seat), `CONTRIBUTING.md`; tests (`test/project/modules.test.ts`, `test/runtime/hook-set.test.ts`, `test/hook/steering.test.ts` new; `test/plant.ts` switches modules on)
- Why: G1.10, G1.1, G1.2, G1.9, A-082, A-040, D-122, D-124
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-044.gate` → exit 0 (1429/1429); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (17 files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05)
- Commit: R-044
- Rollback: git revert $(git log --format=%H --grep='^R-044:' adrian-rebuild --)

## 2026-11-27 R-041 The turn cue holds only variable parts and the audience line
- What: `hook/communication.ts` (the cue `limen-turn-cue`: the audience line, the failure, ticket, touch and board-advisory lines that apply, the frame's anchor; the Shared, Human, Agent and Wake sections and the job's vision and board lines cut); `src/runtime/context-message.ts` (a job's vision line; `CUE_FILE` cut); `templates/communication.md` removed; `templates/registers/owner.md` (the language rule), `templates/registers/agent.md` (the ASD-STE100 paragraph under `## Agent`), `templates/keeper.md`; `CONTRIBUTING.md`, `docs/setup.md`; tests (`test/hook/communication.test.ts`, `test/runtime/context-message.test.ts` and its reference messages, `test/seat/bridge-contract.test.ts`, `test/s4-steering.test.ts`)
- Why: A-077, T-13, D-134
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-041.gate` → exit 0 (1439/1439); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (two files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-05)
- Commit: R-041
- Rollback: git revert $(git log --format=%H --grep='^R-041:' adrian-rebuild --)

## 2026-11-27 R-112 The wake hook's tests stop the hook before they remove its folder
- What: `hook/wake.ts` (the hook keeps the registrations of its project in the seat folder that its session starts began, and its `session_shutdown` handler returns once they have settled); `test/hook/wake.test.ts` (`hookProject` starts the coordinators and stops each, awaited, before it removes the folder; a test of the settled registry after the stop); `plan.md` → `## Agents` step 4 without D-135's exception; `audit.md` → A-092's note
- Why: A-092, D-133, D-136, E-22
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-112.gate` → exit 0 (1440/1440); `node adrian-rebuild/tools/fails-before.mjs test/hook/wake.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-112
- Rollback: git revert $(git log --format=%H --grep='^R-112:' adrian-rebuild --)

## 2026-11-27 R-045 Tools and skills per role; a read-only role that writes fails
- What: `src/runtime/roles.ts` (each job role's `tools`, `skills` and `readOnly`; `COORDINATOR_SESSION`, declared for R-050); `src/runtime/engine.ts` (`--tools`, `--no-skills`, `--skill`; an empty list throws); `src/job/read-only.ts`, new (the start state with content hashes and the difference); `src/runtime/wrapper.ts` (the start state before the engine, `launch` when it cannot be taken); `src/job/finalize.ts` (a read-only `done` that changed its worktree or branch, or cannot prove it did not, ends `failed`, `read-only-violation`); `src/job/stopping.ts` (`limen stop` prints the record's end); `src/job/continuation.ts`, `src/job/publication.ts` (a continuation carries its parent's start state); `src/job/spawning.ts` (a role outside the table refuses); `src/project/git.ts` (one status parser); `templates/researcher.md`; `docs/jobs.md`, `docs/setup.md`, `docs/commands.md`; tests (`test/runtime/roles.test.ts`, `test/runtime/engine.test.ts`, `test/job/read-only.test.ts`, new; `test/fake-engine.mjs` and its test, `test/job/finalize.test.ts`, `test/runtime/wrapper.test.ts`, `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/cli/stop.test.ts`, `test/job/spawning.test.ts`, `test/u5-engine-stream.test.ts`, a reference message)
- Why: A-081, E-5, D-123, D-125
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-045.gate` → exit 0 (1471/1471); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (ten files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02)
- Commit: R-045
- Rollback: git revert $(git log --format='%H %s' adrian-rebuild -- | awk '$2 == "R-045:" {print $1}')

## 2026-11-27 R-047 The coordinator never waits
- What: `src/runtime/mistake-guard.ts`, new (`WAKE_SENTENCE`, `sleepRefusal`: a `sleep` of 30 s or more at a command's start, or of a length it cannot read, is refused); `hook/wake.ts` (a `tool_call` handler in the coordinator's session only); `src/runtime/pi-api.ts` (`input` on `PiToolCallEvent`, `piBashCommand`); `templates/manual.md` (T-34's sentence for "Never poll with `sleep`."); `docs/setup.md`; `test/runtime/pi-contract.ts` (a field of a union payload is checked when one member types it, Decision 11); tests (`test/runtime/mistake-guard.test.ts`, new; `test/hook/wake.test.ts`, `test/runtime/pi-api.test.ts`, `test/runtime/pi-contract.test.ts`, `test/cli/spawn.test.ts`, a reference message)
- Why: T-34
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-047.gate` → exit 0 (1487/1487); `node adrian-rebuild/tools/fails-before.mjs test/runtime/mistake-guard.test.ts test/hook/wake.test.ts test/runtime/pi-api.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-047
- Rollback: git revert $(git log --format=%H --grep='^R-047:' adrian-rebuild --)

## 2026-11-28 R-104 The sweep's daily prune archives every unregistered folder and waits on no job's lock; a queue entry is live only for a project's job
- What: `src/runtime/pruning.ts` (an unregistered folder of the worktree root, with its `.git` or not, moves into `.limen/archive/unregistered/`; every lock under the jobs lock in one attempt, `PruneResult.held` and one `heldLine`; an empty job folder whose month place is taken goes to `unregistered/`; `keptCandidates`); `src/runtime/retiring.ts`, `src/runtime/sweeping.ts` (prune's held lines); `src/runtime/start-queue.ts` (an entry is live only for a job of a registered project, the wrapper's own entry by the old rule); `src/job/record.ts` (a comment); `docs/commands.md`, `docs/jobs.md`; tests (`test/runtime/pruning.test.ts`, `test/cli/sweep.test.ts`, `test/runtime/start-queue.test.ts`)
- Why: A-002, A-024, T-25, D-107
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-104.gate` → exit 0 (1498/1498); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-09)
- Commit: R-104
- Rollback: git revert $(git log --format=%H --grep='^R-104:' adrian-rebuild --)

## 2026-11-28 R-105 The T-04 and T-26 scans follow what their rules name
- What: `test/structure.test.ts` (the T-04 scan walks each read command's transitive imports for state transitions and wait primitives, with the lists `MIXED_COMMAND_FILES` (R-065, R-058) and `READ_WAITS` compared both ways; the T-26 launch scan counts `startOutsideJob`, aliased or not, and every `startInScope` outside the launcher; fixture cases); `src/runtime/liveness.ts`, new (`ownerState`, `startingJob` from `src/runtime/reap.ts`); `src/runtime/queue-reading.ts`, new (the start queue's read half from `src/runtime/start-queue.ts`); `src/job/listing.ts` (`queuedText`); `src/job/record.ts` (`isDayOnly`, `dayOnlyTime`); their callers (`src/runtime/queue-report.ts`, `src/runtime/pruning.ts`, `src/job/landing.ts`, `src/job/statistics.ts`, `src/job/group-cabinet.ts`, `src/job/group-rounds.ts`, `src/job/migration.ts`, `src/picture/activity.ts`, `src/commands/keeper.ts`, `hook/wake.ts`, `seat/deploy.ts`); tests (`test/runtime/liveness.test.ts`, `test/runtime/queue-reading.test.ts`, new; `test/plant.ts`, `test/runtime/reap.test.ts`, `test/runtime/start-queue.test.ts`, `test/runtime/wrapper.test.ts`, `test/boundary.test.ts`, `test/cli/ticket.test.ts`, `test/job/statistics.test.ts`, `test/lock.test.ts`)
- Why: T-04, T-26, D-107, D-116
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-105.gate` → exit 0 (1519/1519); `node adrian-rebuild/tools/fails-before.mjs` → exit 0 (ten test files); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-105
- Rollback: git revert $(git log --format='%H %s' adrian-rebuild -- | awk '$2 == "R-105:" {print $1}')

## 2026-11-28 R-106 A watcher outside the agents' account keeps a copy of `main` and alerts on its forced update or deletion
- What: `seat/main-watch.ts`, new (a step of the alerts' run: per root-owned watch entry, read from the flat credentials `watch_<project>.*`, a bare copy of `main` in the state folder, decided by git's exit codes, old tips kept under `refs/watch/forced/<time>`, no forced ref update); `seat/program.ts`, new (the runner, out of `seat/alerts.ts`); `seat/alerts.ts` (`main:forced`, `main:deleted`, `main:unwatched` through the one sender and record, keyed per occurrence; the install makes and checks the watch folder and probes `git` and `ssh`); `seat/units.ts` (`LoadCredential=watch:/etc/limen/watch`); `seat/tool-outcome.ts`; `docs/seat/README.md`, `docs/seat/agent-setup.md`; `plan.md` → `## System requirements` (`ssh`); tests (`test/seat/main-watch.test.ts`, `test/seat/ntfy.ts`, `test/seat/watched-remote.ts`, new; `test/seat/alerts.test.ts`, `test/seat/units.test.ts`)
- Why: A-006, §7, D-110, D-117
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-106.gate` → exit 0 (1551/1551); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; `## Deployment` 4.10 proves the alert on a scratch repository)
- Commit: R-106
- Rollback: git revert $(git log --format=%H --grep='^R-106:' adrian-rebuild --)

## 2026-11-28 R-107 The exit 4 of systemd 259's `is-active` reads as not active
- What: `src/platform/linux.ts` (`NOT_ACTIVE` is the exits 3 and 4, the printed word decides, E-18); `test/plant.ts` (the fake `systemctl` exits 4 for a scope whose cgroup folder is gone, as systemd 259); tests (`test/platform/linux.test.ts`, `test/runtime/reap.test.ts`)
- Why: A-029, E-18, D-112
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-107.gate` → exit 0 (1553/1553); `node adrian-rebuild/tools/fails-before.mjs test/plant.ts test/platform/linux.test.ts test/job/finalize.test.ts test/runtime/reap.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; `## Deployment` 4.13 reads the job logs on the seat)
- Commit: R-107
- Rollback: git revert $(git log --format=%H --grep='^R-107:' adrian-rebuild --)

## 2026-11-28 R-108 The stall rule follows every pending tool of a message
- What: `src/runtime/stream.ts` (a tool's start and end carry Pi's `toolCallId` as `id`; `toolCallText`); `src/runtime/stalled-tool.ts` (`pendingAfter` and `pendingProgress`: the pending calls by id, the progress key over them); `src/runtime/wrapper.ts` (`Seen.pending`, `pendingTool` from the set); `test/fake-engine.mjs` (the word `parallel`); `docs/jobs.md` (Stalled tools); tests (`test/runtime/wrapper.test.ts`, `test/runtime/stalled-tool.test.ts`, `test/u5-engine-stream.test.ts`)
- Why: A-059, E-19, D-112
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-108.gate` → exit 0 (1562/1562); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; `## Deployment` 4.12 on the seat's Pi)
- Commit: R-108
- Rollback: git revert $(git log --format=%H --grep='^R-108:' adrian-rebuild --)

## 2026-11-28 R-109 The alerts' unit sends over IPv4 first
- What: `seat/units.ts` (`Environment=NODE_OPTIONS=--dns-result-order=ipv4first` in `limen-alerts.service`, D-108); `test/seat/units.test.ts` (the golden text); `docs/seat/README.md`
- Why: A-066, D-108, D-112
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-109.gate` → exit 0 (1562/1562); `node adrian-rebuild/tools/fails-before.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; `## Deployment` 4.11 removes the drop-in and checks no HTTP 429)
- Commit: R-109
- Rollback: git revert $(git log --format=%H --grep='^R-109:' adrian-rebuild --)

## 2026-11-28 R-110 A continuation reuses its parent's context message; change notices and the board digest come only on a change
- What: `src/runtime/context-message.ts` (`changedSince`: the paths whose part changed since a frozen message); `hook/communication.ts` (two `before_agent_start` handlers after the cue's: `limen-notice`, one line per changed path once per context, coordinator and jobs; `limen-board`, the NOW and NEXT digest in the coordinator only when its text changed; both read what was delivered from the session's context); `src/runtime/roles.ts` (`jobAudience`, `resolvePreamble` from `src/job/spawning.ts`); `src/job/spawning.ts`, `src/job/continuation.ts`; `test/fake-engine.mjs`; `docs/setup.md`, `docs/jobs.md`; tests (`test/runtime/context-message.test.ts`, `test/hook/communication.test.ts`, `test/cli/continue.test.ts` with seven continuation goldens in `test/runtime/context-message/`, `test/s4-steering.test.ts`, `test/runtime/roles.test.ts`, `test/cli/old-names.test.ts`; `test/job/spawning.test.ts` removed)
- Why: A-079, A-037, A-051, D-114, D-120, D-126
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-110.gate` → exit 0 (1588/1588); `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/hook/communication.test.ts test/cli/continue.test.ts test/s4-steering.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-04; `## Deployment` 4.2)
- Commit: R-110
- Rollback: git revert $(git log --format=%H --grep='^R-110:' adrian-rebuild --)

## 2026-11-28 R-113 The daily prune archives an unregistered folder whose status Git cannot read
- What: `src/runtime/pruning.ts` (`candidateChanges`: a `GIT_FAILED` of `worktreeChanges` for a folder Git does not register makes it unreadable instead of ending the prune; `keptCandidates` returns `keep` and `unreadable`; `unregisteredReason`: R-104's reason, then `; Git cannot read it: ` and the error's message escaped with `shownField`); `docs/commands.md` (the prune's bullet), `docs/jobs.md` (a registered worktree whose status fails still exits 4); `test/runtime/pruning.test.ts` (the move test with a tab in the folder's name and the whole line, the registered-worktree guard)
- Why: A-093, D-139
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-113.gate` → exit 0 (1589/1589); `node adrian-rebuild/tools/fails-before.mjs test/runtime/pruning.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; on the seat, the first daily prune after the deployment moves a folder already stuck in a worktree root, `outcome.md` → Unmeasured)
- Commit: R-113
- Rollback: git revert $(git log --format=%H --grep='^R-113:' adrian-rebuild --)

## 2026-11-28 R-046 Role prompts are literal, sourced and budgeted (part 1: mechanism, frame, registers, role and module texts)
- What: `src/runtime/context-message.ts` (`withoutComments`, the one strip of a package text's comments; the glossary part right after the marker with only the terms the message uses; the shared job part; the marker `coordinator` or `group team`; the headings Capability frame, Glossary, Coordinator manual, Role: <role>, Job), `hook/communication.ts` (the cue's anchor and the reminders stripped; the notice `changed <path>; the next session gets the new text`, the old words read for one release), `src/job/group-packet.ts` (the group contract read through the strip, the night default D-143 confirmed); `templates/capability.md`, `templates/registers/*` (new `glossary.md` and `job.md`), the role files and `templates/modules/**` rewritten as rule and reason with one source comment per section; `templates/modules/picture/coordinator.md` removed and `## Ticket contract` out of `templates/coordinator.md` (D-143); new `test/templates.test.ts` and `test/job/group-packet.test.ts`; `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts`, `test/s4-steering.test.ts`, `test/cli/continue.test.ts` and the references; `docs/setup.md`, `CONTRIBUTING.md`
- Why: T-09, T-14, T-15, T-08, T-10, T-21, A-043, A-085, A-040, D-142, D-143
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-046.gate` → exit 0 (1603/1603); `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts test/job/group-packet.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, M-13; the budget per role is R-114's)
- Commit: R-046
- Rollback: git revert $(git log --format=%H --grep='^R-046:' adrian-rebuild --)

## 2026-11-28 R-114 The coordinator manual is literal and sourced, and each role's context message has a token budget
- What: `templates/manual.md` (titled "Coordinator manual", one source comment per section, each rewritten rule with its reason; passages a later ticket removes keep their words but for forced changes; facts another part holds left; T-34 (1)'s sentence kept, "about five minutes" replaced by T-34 (2)'s survey sentence); `src/runtime/context-message.ts` (a package part comes whole, a project file keeps the 1,000-line cut with its notice); `test/templates.test.ts` (the manual's exception gone; the T-34 test of `WAKE_SENTENCE`); `test/runtime/context-message.test.ts` (one budget per role in ≈tokens with every module on, no headroom: the coordinator 11,832; the T-10 test of seven package-part kinds) and the coordinator reference regenerated; `CONTRIBUTING.md`, `docs/setup.md`
- Why: T-09, T-14, T-08, T-18, T-34, A-085, D-142
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-114.gate` → exit 0 (1613/1613); `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, M-13 (the final values by R-086), M-01 at the close of stage 4)
- Commit: R-114
- Rollback: git revert $(git log --format=%H --grep='^R-114:' adrian-rebuild --)

## 2026-11-30 R-120 The bridge view stops the trailing run at Pi's `system` entry and declares Claude Code's reply to a history that ends in a user record
- What: `src/runtime/bridge-view.ts` (`trailingRun` walks Pi's messages as handed and stops at a `system` entry; `history` drops them before the run; `rebuiltHistory` puts `NO_RESPONSE_REQUESTED` after a rewritten history whose last record is a user record, in `rebuild` and `restart`); `test/fake-engine.mjs` (Pi's empty `system` entry before a session's first run, after a custom message sent before it); `test/runtime/bridge-view.test.ts` (four new tests), `test/cli/spawn.test.ts` and `test/fake-engine.test.ts` (the first views and the fake's counts with the entry; a transcript test of the entry)
- Why: T-31, D-148 (E-23)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-120.gate` → exit 0 (1618/1618); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-120.fails` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02; seat step 4.1 again on a0.4.1)
- Commit: R-120
- Rollback: git revert $(git log --format=%H --grep='^R-120:' adrian-rebuild --)

## 2026-11-30 R-115 A reminder follows the `limen` call it belongs to; a reminder file with only its source comment gives none
- What: `hook/communication.ts` (`createsPlannedTicket` reads the command through `simpleCommands`, so a line end separates calls and `ticket new` and `--lane active` are read from the one `limen` call; `guideOf` judges a package text on its text without source comments); `src/job/session-commands.ts` (comments name both users); `test/hook/communication.test.ts` (four new tests)
- Why: A-041, H-12, D-146 (R-043 Open points 6 and 7, R-046 Open point 8)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-115.gate` → exit 0 (1622/1622); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-115.fails` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-115
- Rollback: git revert $(git log --format=%H --grep='^R-115:' adrian-rebuild --)

## 2026-11-30 R-116 The bridge and Pi contracts name their failure and test what they claim; Pi's message is declared once
- What: `seat/bridge-contract.ts` (a `LimenError` ends the contract with its class's exit code and `bridge contract: <code>: <message>`; the view's `BRIDGE_UNMAPPED` exits 4 with its own `next`; the comments name the compared record); `src/runtime/pi-api.ts` (`PiMessagePart` gains `id`, `name`, `PiMessage` gains `summary`, `toolCallId`, `toolName`, checked by the guards); `src/runtime/bridge-view.ts` (imports them; no `PiCallMessage`, `PiCallPart`); `test/runtime/pi-contract.ts` (`partFields`; `described` names the check); tests in `test/seat/bridge-contract.test.ts`, `test/runtime/pi-contract.test.ts`, `test/runtime/pi-api.test.ts`, `test/runtime/bridge-view.test.ts`; `test/plant.ts` exports `engineLines`, which `test/fake-engine.test.ts` uses
- Why: T-31, T-32, T-02, T-25, D-119, D-146 (R-038 Open points 3, 5, 6, 8; R-047 Open point 3; R-120 review note 3)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-116.gate` → exit 0 (1630/1630); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-116.fails` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-116
- Rollback: git revert $(git log --format=%H --grep='^R-116:' adrian-rebuild --)

## 2026-11-30 R-119 The daily prune moves a recorded worktree whose status Git cannot read
- What: `src/job/unlanded.ts` (`unlandedWork` takes an optional `ChangesReader`, by default `worktreeChanges`); `src/runtime/pruning.ts` (`unlandedWorktrees` passes `unregisteredChanges`, which reads a `GIT_FAILED` of a candidate Git does not register as no checkout, so the folder moves into `.limen/archive/unregistered/`); tests in `test/runtime/pruning.test.ts`; `docs/commands.md`, `docs/jobs.md`
- Why: A-093, D-139, D-146 (6) (R-113 Open point 4)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-119.gate` → exit 0 (1633/1633); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-119.fails` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; on the seat, the first daily prune after the deployment moves a recorded folder already stuck in a worktree root, `outcome.md` → Unmeasured)
- Commit: R-119
- Rollback: git revert $(git log --format=%H --grep='^R-119:' adrian-rebuild --)

## 2026-11-30 R-117 The context message's reference tests rewrite their files under a test-only switch
- What: `test/references.ts` (new: `matchReference`, the one comparison of a reference file, and `rewriteReferences`, its switch); `test/rewrite-references.ts` (new, outside the gate's glob: `node --test test/rewrite-references.ts` rewrites every reference and continuation golden of `test/runtime/context-message/`); `test/runtime/context-message.test.ts` and `test/cli/continue.test.ts` compare through it; `test/references.test.ts` (new); `CONTRIBUTING.md`
- Why: A-051, D-146 (3) (R-046 Open point 10)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-117.gate` → exit 0 (1637/1637); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-117.fails test/references.test.ts` → exit 0; `node --test test/rewrite-references.ts` → exit 0 and `git diff --exit-code -- test/runtime/context-message` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-117
- Rollback: git revert $(git log --format=%H --grep='^R-117:' adrian-rebuild --)

## 2026-12-01 R-118 The `main` watcher keeps a refused `deleted` or `unwatched` send until it is sent
- What: `seat/main-watch.ts` (`WatchInput.sent`; a deletion's or a run of failures' state stays until the alerts' record of what was sent holds its event, and raises it again in every run; `.deleted` holds `<start> <tip>`, an older start-only file still reads; `stateEvents`, `endState`); `seat/alerts.ts` (`alertRun` passes `sent` from `mainAlert`'s key); `test/seat/main-watch.test.ts` (five new tests); `docs/seat/README.md`
- Why: A-006, D-110 (1), D-146 (4) (R-106 Open point 8)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-118.gate` → exit 0 (1642/1642); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-118.fails` → exit 0; `node --test test/seat/main-watch.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; on the seat, a refused `main:deleted` or `main:unwatched` line reaches the phone after `main` comes back or the remote is reached, `outcome.md` → Unmeasured)
- Commit: R-118
- Rollback: git revert $(git log --format=%H --grep='^R-118:' adrian-rebuild --) (+ on the seat, remove each `main/<project>.deleted` of the alerts' state folder, by the older release's message)

## 2026-12-01 R-121 Every Bash call of the coordinator ends after 120 s; a call of one `limen` command keeps its own timeout
- What: `src/runtime/mistake-guard.ts` (`callTimeout`, `CALL_SECONDS`, `SUBSTITUTION`); `src/job/session-commands.ts` (`runsLimen`, moved from the communication hook); `hook/communication.ts`; `src/runtime/pi-api.ts` (`PiBashInput.timeout`, `piBashInput`, `setBashTimeout`); `hook/wake.ts` (the coordinator's `tool_call` handler sets the bound after the `sleep` refusal); `test/runtime/mistake-guard.test.ts`, `test/hook/wake.test.ts`, `test/job/session-commands.test.ts`, `test/runtime/pi-api.test.ts`
- Why: T-34, D-153 (R-047's guard judged one `sleep` at a time)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-121.gate` → exit 0 (1653/1653); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-121.fails` → exit 0; `node --test test/runtime/mistake-guard.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, the coordinator's `sleep` calls; `## Deployment` 5.21 checks the bound on the seat's Pi and bridge)
- Commit: R-121
- Rollback: git revert $(git log --format=%H --grep='^R-121:' adrian-rebuild --)

## 2026-12-01 R-123 The prune of a workspace reads every repository's unregistered folders as no checkout
- What: `src/runtime/pruning.ts` (`projectUnregistered` lists every repository's unregistered folders before the first pass; `unregisteredIn`; `unlandedWorktrees` and `unregisteredChanges` read over the union with the pass's own listing); `test/runtime/pruning.test.ts` (a workspace test; `staleGitFile` takes a repository path); `docs/commands.md`
- Why: A-093, D-146 (6), D-162 (R-119 Open point 1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-123.gate` → exit 0 (1654/1654); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-123.fails test/runtime/pruning.test.ts` → exit 0; `node --test test/runtime/pruning.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; on the seat, the first daily prune after the deployment of a workspace project with such a folder in a later repository, `outcome.md` → Unmeasured)
- Commit: R-123
- Rollback: git revert $(git log --format=%H --grep='^R-123:' adrian-rebuild --)

## 2026-12-01 R-124 A watcher state that a run saw end starts a new occurrence when `main` goes again
- What: `seat/main-watch.ts` (the third word `ended` of `.deleted` and `.failures`; `Raised`, `over`, `failedRun`; an over state replaced by a new occurrence; readers take the older forms as not ended); `test/seat/main-watch.test.ts` (seven tests: the late-send sequences for a deletion and a count, the wait while unsent for both, the older forms, the start-alone rewrite); `docs/seat/README.md`
- Why: A-006, D-110, D-146 (4), D-168 (R-118 Open point 1), D-171, D-172
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-124.gate` → exit 0 (1661/1661); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-124.fails test/seat/main-watch.test.ts` → exit 0; `node --test test/seat/main-watch.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; on the seat, a refused `main:deleted` line, `main` back, `main` deleted again rings twice, `outcome.md` → Unmeasured)
- Commit: R-124
- Rollback: git revert $(git log --format=%H --grep='^R-124:' adrian-rebuild --); remove by hand any `main/<project>.deleted` or `.failures` written with `ended`, which the older reader refuses

## 2026-12-01 R-048 Jobs run the bridge isolated: no `--approve`, `--offline`, a private `TMPDIR`, an explicit Claude Code path
- What: `src/runtime/engine.ts` (no `projectTrust`, `toolYolo`, `BRIDGE_ISOLATED`; argv `--offline` with no `--approve`; `runsBridgeIsolated` is `route.bridged`; `preflightEngine` checks the job agent folder); `src/platform/job-agent-folder.ts` (new: the constant `/opt/limen-engine/pi-agent`, `checkJobAgentFolder`, exit 4 `JOB_AGENT_FOLDER` for an unsafe folder or `claude-bridge.json`); `src/config.ts` (`TMPDIR=<jobDir>/tmp`, `PI_CODING_AGENT_DIR`, `CLAUDE_BRIDGE_ISOLATED` in `JOB_SETS`; two test knobs); `src/runtime/launcher.ts` (the job's route decides isolation; `tmp/` made 0700); `adrian-rebuild/tools/role-context.mjs`; `docs/jobs.md`, `docs/remote.md`, `docs/setup.md`, `docs/commands.md`, `SECURITY.md`; `test/plant.ts`, `test/runtime/engine.test.ts`, `test/config.test.ts`, `test/s1-spawn.test.ts`, `test/cli/continue.test.ts`, `test/cli/group.test.ts`, `test/runtime/context-message.test.ts`
- Why: A-025, E-3, E-4, E-15, D-005, D-017, D-166
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-048.gate` → exit 0 (1671/1671); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-048.fails` → exit 0; `node --test test/s1-spawn.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01 and M-02; on the seat, steps 5.8 and 5.9 and D-166's check that Pi works with the read-only job agent folder, `outcome.md` → Unmeasured)
- Commit: R-048
- Rollback: git revert $(git log --format=%H --grep='^R-048:' adrian-rebuild --)

## 2026-12-01 R-057 The GitHub poller keeps its own state and authorises fork pull requests
- What: `src/integrations/github-review.ts` (the state's paths in one module: root, project folder, private and readable claim, pin, poll lock; `originRepository` without `foreign`; the pin's reader; `POLLER_REFUSAL`); `src/integrations/github-poller.ts` (no mirror and no git in the worker tree; the readable copy 0640 in `readable/`; modes 0750/0700 set each pass, a root of 0700 or 0710; root's pin before any API call; the fork rule; `github poll` on the runner); `src/integrations/github-claims.ts` (readers of the readable copy; `GITHUB_CLAIM_REFUSED`; `GITHUB_STATE` through `fromPollerState`; `connect` 2750 with no `claims/`, `GITHUB_PIN_MISMATCH`; `disconnect` only reads the lock); `src/integrations/github-doctor.ts` (pin, modes and lock lines); `src/lock.ts` (`readHolder`, `waitWhileHeld`); `src/commands/github.ts`; `src/registry.ts`; `src/project/leftovers.ts` (the claim mirror's folder and lock); `docs/remote.md`, `docs/seat/agent-setup.md`, `docs/seat/github-setup.sh` (0710, the `PINS` input); `test/cli/github.test.ts`, `test/integrations/github-poller.test.ts`, `test/integrations/github-claims.test.ts`, `test/integrations/github-doctor.test.ts` (new), `test/lock.test.ts`, `test/project/leftovers.test.ts`, `test/registry.test.ts`, `test/s10-doorbell.test.ts`, `test/structure.test.ts`
- Why: A-003, A-062, A-063, A-018, D-164, D-170, D-070 (1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-057.gate` → exit 0 (1713/1713); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-057.fails` → exit 0; `node --test test/cli/github.test.ts` → exit 0 (in the gate); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the doorbell itself: `## Deployment` 5.17 runs the setup with `PINS`, then `limen github doctor`'s pin, state and lock lines, `outcome.md` → Unmeasured)
- Commit: R-057
- Rollback: git revert $(git log --format=%H --grep='^R-057:' adrian-rebuild --) (+ on the seat, the setup's 0700 for the state root again, which the older poller requires; pin files and readable copies left in the state are ignored)

## 2026-12-01 R-059 One usage poller: a user timer writes `usage.json` and the quota resume reads it
- What: `src/project/provider-usage.ts` (new: the format, writer and reader of `~/.limen/usage.json`, `usageReset` with a 10-minute freshness and the stop's time); `seat/usage-poll.ts` (new: the timer's tool, one request to the usage endpoint, failure classes 3 and 4, the token hidden); `src/platform/systemd-units.ts` (`limen-usage.service` and `.timer`, installed, verified and removed with the sweep's units); `seat/sweep-units.ts`; `src/job/quota.ts`, `src/runtime/resuming.ts` (a reset from a fresh reading taken after the stop, only where the record's own is null; the file read only when needed); `src/project/summary.ts`, `src/runtime/sweeping.ts` (`usagePollLines`, "Usage not read"); `src/boundary.ts` (`zonedTime`); `src/config.ts`, `seat/tool-outcome.ts`, `src/job/record.ts` (texts naming R-126 or the usage reading); `docs/jobs.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/commands.md`; `adrian-rebuild/taste.md` (T-04's dated line, D-107 (3)); `test/project/provider-usage.test.ts`, `test/seat/usage-poll.test.ts` (new), `test/runtime/resuming.test.ts`, `test/platform/systemd-units.test.ts`, `test/cli/sweep.test.ts`, `test/cli/status.test.ts`, `test/seat/deploy.test.ts`, `test/config.test.ts`, `test/boundary.test.ts`, `test/job/record.test.ts`, `test/job/wake-text.test.ts`
- Why: A-016 (4), A-047, D-165, D-174, D-097 (5), T-10
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-059.gate` → exit 0 (1770/1770); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-059.fails` → exit 0; `node --test test/runtime/resuming.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-11; on the seat, step 5.18: one real answer's fields against the fixture, the timer's one request per 2 minutes, and a job stopped by the limit with no reset in its text resumed from the reading, `outcome.md` → Unmeasured)
- Commit: R-059
- Rollback: git revert $(git log --format=%H --grep='^R-059:' adrian-rebuild --) (+ on the seat, `systemctl --user disable --now limen-usage.timer` and the two unit files removed by hand; `~/.limen/usage.json` is then unused)

## 2026-12-01 R-056 Egress allow-list templates for the agents' account
- What: `seat/egress-proxy.ts` (new: the tunnelling proxy, only `CONNECT <listed host>:443` to a public address, NAT64 judged by its embedded IPv4, one log line per connection, a run-time server error logged and survived); `seat/egress.ts` (new: `EGRESS_HOSTS`, `EGRESS_PORT`, the nftables ruleset per UID, the rules and proxy units, `install`, `uninstall`, `rules`); `seat/accounts.ts` (new: the one passwd lookup of root's tools); `seat/alerts.ts` (uses it); `seat/deploy.ts` (the egress rules check in `VERIFICATIONS`); `seat/sweep-units.ts`, `src/platform/systemd-units.ts`, `src/runtime/sweeping.ts` (the sweep and usage services carry the installing shell's proxy names); `src/config.ts` (seven proxy names in `JOB_PASSES`); `docs/seat/README.md` (Egress), `docs/jobs.md`, `docs/commands.md`; `test/seat/egress-proxy.test.ts`, `test/seat/egress.test.ts`, `test/seat/accounts.test.ts` (new), `test/seat/alerts.test.ts`, `test/seat/deploy.test.ts`, `test/config.test.ts`, `test/platform/systemd-units.test.ts`, `test/cli/sweep.test.ts`; `adrian-rebuild/plan.md` (D-176, step 5.16's checks)
- Why: A-004, G2 (B2c, S), D-010, D-175, D-176, T-25
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-056.gate` → exit 0 (1810/1810); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-056.fails` → exit 0; `node --test test/seat/egress-proxy.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the egress itself: `## Deployment` 5.16 runs `install`, measures the hosts from the proxy's journal and checks the resolver's socket and the loopback listeners, `outcome.md` → Unmeasured)
- Commit: R-056
- Rollback: git revert $(git log --format=%H --grep='^R-056:' adrian-rebuild --) (+ on the seat first `node /opt/limen/seat/egress.ts uninstall` as root, then the profile's proxy lines and `limen seat sweep --install` again)

## 2026-12-01 R-126 The doorbell's setup is TypeScript in `seat/`, and deploy puts the units back when its tag fails
- What: `seat/github-setup.ts` (new: root's `install` of the GitHub doorbell, refusing links under the poller's folders and changing owners and modes only through descriptors); `src/integrations/github-settings.ts` (new: root's settings file `/etc/limen-github/poller.json` and the constants that replace six `LIMEN_GITHUB_*` names); `src/atomic-write.ts` (an `owner` option set before the rename); `seat/units.ts` (the doorbell's units from typed definitions); `seat/deploy.ts` (the previous checkout's units step after a failed tag); `seat/accounts.ts`, `seat/tool-outcome.ts`; `src/config.ts`, `src/integrations/github-poller.ts`, `github-claims.ts`, `github-review.ts`, `github-doctor.ts`; `docs/commands.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`; `docs/seat/github-setup.sh`, `limen-github.service`, `limen-github.timer` removed; `test/seat/github-setup.test.ts` (new), `test/atomic-write.test.ts`, `test/cli/github.test.ts`, `test/config.test.ts`, `test/integrations/github-claims.test.ts`, `github-doctor.test.ts`, `github-poller.test.ts`, `test/s10-doorbell.test.ts`, `test/seat/deploy.test.ts`, `test/seat/units.test.ts`, `test/structure.test.ts`; `adrian-rebuild/plan.md` (D-186, D-187, a note on R-082), R-055 `ticket.md` (Change 6: the doorbell's units at each tag)
- Why: A-047, D-010, D-052, D-107, D-174
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-126.gate` → exit 0 (1845/1845); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-126.fails` → exit 0; `node --test test/seat/github-setup.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the setup itself: `## Deployment` 5.17 runs it, its ACLs, `visudo` and units on the seat, `outcome.md` → Unmeasured)
- Commit: R-126
- Rollback: git revert $(git log --format=%H --grep='^R-126:' adrian-rebuild --) (+ on the seat the old script from the parent tag, if the doorbell was set up by the new one)

## 2026-12-01 R-127 Jobs run Pi and the bridge from root's install paths, not from `PATH`
- What: `src/platform/engine-install.ts` (new: the install root `/opt/limen-engine`, Pi's CLI file, the bridge's folder and the job agent folder, the test knob `LIMEN_ENGINE_DIR`); `src/runtime/engine.ts` (Pi as `process.execPath` with its CLI file, the refusals check the install paths), `src/runtime/wrapper.ts`, `src/job/spawning.ts` (`capturedVersions`); `src/platform/requirements.ts` (the `pi` requirement at the install path), `src/platform/job-agent-folder.ts`, `src/platform/platform.ts`, `src/platform/linux.ts` (one `PATH` walk, `programOnPath`), `src/integrations/herdr.ts`, `hunk.ts`; `src/config.ts` (`LIMEN_JOB_AGENT_DIR` removed); `test/plant.ts` (a fake install root, no `pi` on `PATH`), `test/fake-engine.mjs`, `test/platform/engine-install.test.ts` and `test/job/spawning.test.ts` (new), 19 changed test files; `docs/setup.md`, `docs/jobs.md`, `docs/commands.md`, `docs/seat/README.md`; `adrian-rebuild/plan.md` (notes on R-049 and R-050)
- Why: A-025, T-12, D-017, D-178
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-127.gate` → exit 0 (1854/1854); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-127.fails` → exit 0; `node --test test/runtime/engine.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the install paths themselves: `## Deployment` 5.3, 5.10 and 5.20 check the install path, a job's module resolution on root's Node and the removal of the account's own Pi on the seat)
- Commit: R-127
- Rollback: git revert $(git log --format=%H --grep='^R-127:' adrian-rebuild --) (jobs then find `pi` on `PATH` and the bridge in the account's home again, until step 5.20 removes them)

## 2026-12-01 R-128 Selected extensions and the sweep's `PATH` come only from root-owned folders
- What: `src/platform/root-owned.ts` (new: one check of a root-owned path up to a given top, with the test knobs `LIMEN_ROOT_UID` and `LIMEN_ROOT_TOP`); `src/runtime/worker-extensions.ts` (a selected extension outside root-owned folders refuses with `BAD_EXTENSION`); `src/platform/job-agent-folder.ts` (the same check); `src/platform/systemd-units.ts` (the declared `SWEEP_PATH`), `src/runtime/sweeping.ts` (`NO_PATH` gone), `seat/sweep-units.ts`; `src/config.ts` (`LIMEN_JOB_AGENT_UID` gone); `test/platform/root-owned.test.ts` (new), `test/s1-spawn.test.ts`, `test/group-extensions.test.ts`, `test/cli/continue.test.ts`, `test/s4-steering.test.ts`, `test/platform/systemd-units.test.ts`, `test/cli/sweep.test.ts`, `test/seat/deploy.test.ts`, `test/config.test.ts`, `test/registry.test.ts`, `test/plant.ts`; `docs/commands.md`, `docs/setup.md`, `docs/seat/README.md`, `docs/jobs.md`; `adrian-rebuild/plan.md` (a note on R-049)
- Why: A-025, T-01, T-12, D-107, D-178
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-128.gate` → exit 0 (1865/1865); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-128.fails` → exit 0; `node --test test/platform/root-owned.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the paths themselves: `## Deployment` 5.6 reinstalls the sweep's units with the declared `PATH` and checks each project's toolchain within it)
- Commit: R-128
- Rollback: git revert $(git log --format=%H --grep='^R-128:' adrian-rebuild --) (+ on the seat `limen seat sweep --install` again from the old tag, which writes the installing shell's `PATH` back)

## 2026-12-01 R-054 Owner files are one policy; land refuses a job branch touching them
- What: `src/project/owner-files.ts` (new: `isOwnerPath` and `NAMED_OWNER_PATHS`, the one policy of the owner files, with the folders on the way to them); `src/job/landing.ts` (`OWNER_FILES`: land refuses a branch that changes an owner file, naming at most 20 escaped paths, also under the land lock), `src/project/lanes.ts` (`landClosingCommitOf`), `src/project/git.ts` (`holdsCommit`), `src/project/leftovers.ts` (`PROJECT_FILES` gone), `src/registry.ts`, `src/lock.ts` ("holder file"); `test/project/owner-files.test.ts` (new), `test/cli/land-refusals.test.ts`, `test/cli/land.test.ts`, `test/project/lanes.test.ts`, `test/project/leftovers.test.ts`, `test/lock.test.ts`, `test/registry.test.ts`; `docs/commands.md`, `docs/setup.md`; `adrian-rebuild/plan.md` (a note on R-055)
- Why: A-011, A-095, §2, D-181
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-054.gate` → exit 0 (1878/1878); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-054.fails` → exit 0; `node --test test/project/owner-files.test.ts test/cli/land-refusals.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-08; no metric covers the refusal itself: `## Deployment` 5.23 shows a land of a job branch touching an owner file refused on the seat)
- Commit: R-054
- Rollback: git revert $(git log --format=%H --grep='^R-054:' adrian-rebuild --)

## 2026-12-01 R-129 Limen knows each run's API-equivalent cost, priced from Pi's catalog
- What: `src/project/model-prices.ts` (new: the seat's price file `~/.limen/prices.json`, `costOf` by pi-ai's rule with every cache write at the 1 h rate, `unknown` with a reason for an unpriced entry); `src/runtime/pi-api.ts` (`piModels`, the guard over Pi's model registry), `hook/communication.ts` (each session start copies the `anthropic` models' rates into the price file; a failure is a job's side failure or the coordinator's refusal file); `src/job/usage.ts`, `src/job/statistics.ts`, `src/job/listing.ts`, `src/job/view.ts`, `src/job/record.ts` (cost in `limen stats` and `limen show`, model ids escaped); `test/project/model-prices.test.ts` (new), `test/runtime/pi-contract.ts`, `test/runtime/pi-contract.test.ts`, `test/runtime/pi-api.test.ts`, `test/hook/communication.test.ts`, `test/job/statistics.test.ts`, `test/job/usage.test.ts`, `test/cli/stats.test.ts`, `test/cli/show.test.ts`, `test/runtime/hook-set.test.ts`, `test/fake-engine.mjs`; `docs/commands.md`, `docs/jobs.md`
- Why: §2, T-32, D-174, D-178
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-129.gate` → exit 0 (1922/1922); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-129.fails` → exit 0; `node --test test/project/model-prices.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-07; the cost itself is measured only on the seat: `## Deployment` 5.18 reads the real registry under the bridge and a coordinator turn's cost above 0)
- Commit: R-129
- Rollback: git revert $(git log --format=%H --grep='^R-129:' adrian-rebuild --) (the seat's `~/.limen/prices.json` may stay; nothing reads it then)

## 2026-12-01 R-136 One word for publication: a job folder is created, a group finding is shared
- What: `src/job/creation.ts` (moved from `src/job/publication.ts`: `createJob`, `createRecord`, `createSpawn`, `createContinue`, `createContinuation`, the prefix `.creating-`, with `.publishing-` still read for folders an older version left); `src/runtime/pruning.ts` (both prefixes from one list), `src/commands/group.ts`, `src/job/group-control.ts`, `group-events.ts`, `group-rounds.ts`, `src/job/steer-delivery.ts`, `src/registry.ts`, `src/old-names.ts` (`limen group publish` → `limen group share`, the old form exit 2 `REMOVED`), `src/job/record.ts`, `spawning.ts`, `continuation.ts`, `abandoning.ts`, `src/integrations/github-review.ts` and comments in 12 other modules; `docs/commands.md`, `docs/groups.md`, `docs/jobs.md`, `docs/remote.md`, `docs/setup.md`, `templates/group-member.md`; `test/structure.test.ts` (the T-18 identifier scan), `test/runtime/pruning.test.ts`, `test/s8-groups.test.ts`, `test/cli/old-names.test.ts` and 9 other test files; `adrian-rebuild/plan.md` (D-188)
- Why: T-18, D-181, D-184
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-136.gate` → exit 0 (1927/1927); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-136.fails` → exit 0; `node --test test/runtime/pruning.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-136
- Rollback: git revert $(git log --format=%H --grep='^R-136:' adrian-rebuild --) (a `.creating-` folder an interrupted creation left is then no longer pruned by the old prefix list; it stays until removed by hand)

## 2026-12-01 R-049 Root installs Pi, the bridge and Claude Code, and spawn refuses another Pi or bridge version
- What: `seat/engine-setup.ts` (new: `node /opt/limen/seat/engine-setup.ts install` builds `/opt/limen-engine.new` by npm with `--ignore-scripts` and `--save-exact`, `npm ci` from the installed `package.json` and lockfile, checks Pi's and the bridge's version and integrity, makes the job agent folder with `claude-bridge.json` (`settingSources` = `["project"]`) and `auth.json`, sets and checks the tree as root's, swaps it in under a lock keeping one previous tree; a first install skips the running-job check, a next one checks again before the swap); `seat/running-jobs.ts` (new, deploy's running-job check shared); `seat/deploy.ts` (the release folder root's alone), `seat/registries.ts`, `seat/alerts.ts`, `seat/github-setup.ts`, `seat/main-watch.ts`; `src/platform/engine-install.ts` (`PI`, `BRIDGE`, `CLAUDE_CODE` declared once, `installedVersion`), `src/platform/requirements.ts` (`ENGINE_VERSION`), `src/platform/root-owned.ts` (a typed missing part, `rootOwnedTreeProblem`), `src/platform/job-agent-folder.ts`, `src/runtime/engine.ts` (`ENGINE_UNSAFE`), `src/runtime/worker-extensions.ts` (a selected folder's contents), `src/job/spawning.ts`, `src/job/continuation.ts` (versions from `package.json`), `src/system-error.ts` (`missingPath`), `src/config.ts` (`LIMEN_PACKAGE` until R-130); `docs/setup.md`, `docs/jobs.md`, `docs/commands.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`; `test/seat/engine-setup.test.ts` (new) and 15 other test files; `adrian-rebuild/plan.md` (D-189, D-190, step 5.3, R-050's notes), `adrian-rebuild/R-050-coordinator-start-script/ticket.md` (the tool's name)
- Why: A-025, T-12, T-32, D-017, D-178, D-179, D-189, D-190
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-049.gate` → exit 0 (1971/1971); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-049.fails` → exit 0; `node --test test/seat/engine-setup.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the install itself: `## Deployment` 5.3 runs the tool and checks a working `claude` under `--ignore-scripts`, the Max login and `CLAUDE.md` with `settingSources` = `["project"]`; 5.9 and 5.20 a job on root's tree and the removal of the account's own copies)
- Commit: R-049
- Rollback: git revert $(git log --format=%H --grep='^R-049:' adrian-rebuild --) (on the seat the installed tree stays and R-127's jobs keep using it; `/opt/limen-engine.previous` is renamed back by hand)

## 2026-12-02 R-050 Coordinators start only through the root start script
- What: `seat/coordinator.ts` (new: `node /opt/limen/seat/coordinator.ts start <project folder>` checks the requirements, the folder as its own workspace root or Git top-level, the caller as its owner (`COORDINATOR_ACCOUNT`), root's engine (`ENGINE_UNSAFE`), the coordinator agent folder and the route file `/etc/limen/coordinator-route.json`, registers the coordinator (`COORDINATOR_LIVE`, a gone one taken over), names the Herdr tab and runs Pi in `limen-coordinator-<id>.scope`; Pi ended by a signal is `PI_SIGNALLED`), `src/runtime/coordinator-session.ts` (new: the id, scope, session folder and argv with `COORDINATOR_SESSION`), `src/runtime/coordinator-registration.ts` (new: `.limen/coordinator.json` under the lock module and its one reader); `seat/engine-setup.ts` (the `coordinator-agent` folder with `settingSources` = `[]`, a Claude Code `package.json` without a version refused), `seat/program.ts`, `seat/units.ts`, `seat/alerts.ts`; `src/config.ts` (the coordinator's allow-list, `LIMEN_COORDINATOR` until R-131), `src/runtime/context-message.ts` and `hook/communication.ts` (an isolated coordinator gets the project's `AGENTS.md` and `CLAUDE.md`), `src/runtime/queue-diagnosis.ts` (the class `coordinator`), `src/runtime/engine.ts` (`engineWriter` shared), `src/job/spawning.ts` (`unreadable (<code>)` versions), `src/platform/engine-install.ts`, `job-agent-folder.ts`, `linux.ts`, `platform.ts`, `requirements.ts`, `src/project/git.ts`, `src/lock.ts`, `src/runtime/roles.ts`, `src/system-error.ts`; `templates/manual.md` (the "Coordinator session" passage and the coordinator tab sentence cut); `docs/setup.md`, `docs/commands.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`; `test/seat/coordinator.test.ts`, `test/runtime/coordinator-registration.test.ts` (new) and 14 other test files with the golden coordinator message; `adrian-rebuild/plan.md` (the R-130 note)
- Why: A-033, A-029, A-025, A-094, A-095, A-096, T-24, D-017, D-178, D-179, D-181
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-050.gate` → exit 0 (2028/2028); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-050.fails` → exit 0; `node --test test/seat/coordinator.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-02, M-13; `## Deployment` 5.4, 5.11 and 5.20 show the start on the seat: a root-owned agent folder, `CLAUDE.md` followed with `settingSources` = `[]`, the reboot, `DISABLE_UPDATES`)
- Commit: R-050
- Rollback: git revert $(git log --format=%H --grep='^R-050:' adrian-rebuild --) (on the seat a coordinator started by hand with `LIMEN_COORDINATOR=1` works as before; the coordinator agent folder and the route file stay unused)

## 2026-12-02 R-055 The owner channel publishes `main` by the coverage rule
- What: `seat/owner-channel.ts` (new: `run`, the owner channel's timer service, fetches GitHub's `main` and the agents' `main` into its own bare clones, judges the new commits, pushes the target without force, writes the published copy with Git's index tools and swaps it in by one rename, counts failed runs; `credential`, its own credential helper; `command`, the forced command with an empty table; `install --account` and `units --account` as root), `src/project/coverage-rule.ts` (new: the coverage rule: a land covers `sha` back to its marker's `from`, a `Limen-Command:` trailer covers its command's paths, the temporary rule of ticket folders until R-065, an owner file or an empty commit covered by no rule but a land), `src/project/published-copy.ts` (new: the copy's folder `/var/lib/limen/published`, the knob `LIMEN_COPY_ROOT`, the link and the state file); `src/job/landing.ts` (the branch's SHA resolved once and merged, `from` from the merge's result), `src/job/record.ts` (`from`, `landedMarkers`), `src/project/lanes.ts` (the closing trailers), `src/project/git.ts`, `src/project/ticket-folders.ts`, `src/config.ts`; `seat/alerts.ts` (`uncovered-commit` from a second run, `publish:failed` after 15), `seat/units.ts`, `seat/deploy.ts` (the owner channel's and the doorbell's units written again at each tag), `seat/github-setup.ts` (`units`), `seat/main-watch.ts`, `seat/program.ts`, `seat/accounts.ts`; `docs/seat/README.md` ("The owner channel"), `docs/seat/agent-setup.md` (rule 9), `docs/commands.md`, `docs/jobs.md`; `test/project/coverage-rule.test.ts`, `test/project/published-copy.test.ts`, `test/seat/owner-channel.test.ts` (new) and 12 other test files; `adrian-rebuild/R-133-prompts-from-published-copy/ticket.md`, `R-134-hold-and-replay/ticket.md`, `R-135-land-owner/ticket.md` (the module's and the knob's names), `adrian-rebuild/plan.md` (the modules-header note to R-135)
- Why: A-006, T-22, §7, D-181, D-182, D-184
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-055.gate` → exit 0 (2111/2111); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-055.fails` → exit 0; `node --test test/project/coverage-rule.test.ts test/project/published-copy.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers publication itself: `## Deployment` 5.1, 5.2, 5.15 and 5.23 install the owner channel, run the cross-account fetch, the push and the copy on the seat)
- Commit: R-055
- Rollback: git revert $(git log --format=%H --grep='^R-055:' adrian-rebuild --) (on the seat, disable the owner channel's timer, move the write token back and push `main` by hand as before; the copy folder can stay, nothing reads it before R-133; `from` in markers written meanwhile is refused as an unknown field by the reverted parse, so those records need the field removed by hand)

## 2026-12-02 R-060 Agents create no timers; the sweep reports foreign timers and engines
- What: `src/runtime/mistake-guard.ts` (`timerRefusal`: `crontab`, `at` and `systemd-run --on-calendar` refused at a call's start, a mistake guard and no boundary), `hook/communication.ts` (a `tool_call` handler `refuseTimers` in every coordinator and job session, the command read through `piBashInput`); `src/runtime/foreign-work.ts` (new: the report of user timers but Limen's two, crontab entries, `at` jobs and engines outside a job's scope and a live coordinator's scope, written to `~/.limen/foreign-work.json` each run, killing nothing), `src/runtime/sweeping.ts` (the run writes it, `--status` lists it, `--install` refuses `SWEEP_IN_JOB` inside a job's scope), `src/platform/platform.ts` and `src/platform/linux.ts` (`accountProcesses`, `userTimers`, `crontabLines`, `atJobs`), `src/config.ts` (the test knob `LIMEN_PROC_ROOT`), `src/lock.ts` (`BORN` exported), `src/registry.ts`; `seat/alerts.ts` (`unattributed-engine` once per pid and start, no command text; the report's grant); `docs/commands.md`, `docs/seat/README.md`, `docs/setup.md`; `test/runtime/foreign-work.test.ts` (new), `test/runtime/mistake-guard.test.ts`, `test/hook/communication.test.ts`, `test/cli/sweep.test.ts`, `test/seat/alerts.test.ts`, `test/structure.test.ts`, `test/platform/linux.test.ts`, `test/config.test.ts`, `test/s1-spawn.test.ts`, `test/plant.ts`; `adrian-rebuild/plan.md` (D-191)
- Why: T-42, A-029, A-066, D-191
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-060.gate` → exit 0 (2143/2143); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-060.fails` → exit 0; `node --test test/runtime/mistake-guard.test.ts test/hook/communication.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the guard and the report themselves: `## Deployment` 5.19 checks the refusal in both kinds of session, a timer made by hand in the next report and kept, and `outcome.md` → Open points 3, 8 and 9 on the seat)
- Commit: R-060
- Rollback: git revert $(git log --format=%H --grep='^R-060:' adrian-rebuild --) (the report file `~/.limen/foreign-work.json` stays unread; the alerts' sent keys for `unattributed-engine` stay unused)

## 2026-12-02 R-125 The status line reads `usage.json` and loads only in coordinators
- What: `hook/statusline.ts` (new: the Polish status line as a coordinator hook; the limits only from `usage.json` through `readUsage` and the shared age rule, `?` for a missing, damaged or stale reading, a damaged one named in one warning; no "Koszt"; a second line with the hooks' statuses when any is set; its own cut to the terminal's width); `docs/seat/statusline.ts` removed; `src/runtime/hook-set.ts` (`statusline` in the coordinator's list), `src/runtime/pi-api.ts` (the footer, the session branch, the model, the level and the context use, with guards), `src/project/provider-usage.ts` (`isFresh`, used by `usageReset` and the hook), `src/platform/systemd-units.ts`, `seat/usage-poll.ts`, `biome.jsonc`; `docs/jobs.md`, `docs/seat/README.md`; `test/hook/statusline.test.ts` (new), `test/runtime/hook-set.test.ts`, `test/runtime/pi-api.test.ts`, `test/runtime/pi-contract.ts`, `test/runtime/pi-contract.test.ts`, `test/seat/coordinator.test.ts`, `test/seat/usage-poll.test.ts`, `test/structure.test.ts`
- Why: A-047, A-067, D-174, D-178
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-125.gate` → exit 0 (2166/2166); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-125.fails` → exit 0; `node --test test/hook/statusline.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the status line itself: `## Deployment` 5.5 removes the old link and the shared cache, 5.18 shows the line following `usage.json` and the footer drawing, `outcome.md` → Open point 5)
- Commit: R-125
- Rollback: git revert $(git log --format=%H --grep='^R-125:' adrian-rebuild --) (on the seat the old link can be restored from the checkout of the previous tag; its own poll then runs beside the timer's)

## 2026-12-02 R-130 Coordinator hooks come only from the Limen install; the project stub is cut
- What: `templates/limen-extension.ts` and `.pi/extensions/limen.ts` removed; `src/project/setup.ts` (init writes no stub), `src/project/leftovers.ts` (`.pi/extensions/limen.ts` a leftover of the project stub), `src/config.ts` (`LIMEN_PACKAGE` removed; test knob `LIMEN_PACKAGE_ROOT`), `src/project/inherit.ts` (`packageRoot()` the running package), `src/job/spawning.ts`, `src/runtime/hook-set.ts`, `bin/limen-group-fixture.mjs` (the lead passes each coordinator hook by `--extension`); `CONTRIBUTING.md`, `docs/setup.md`, `docs/seat/agent-setup.md`, `docs/groups.md`, `docs/commands.md`, `docs/jobs.md`; `test/cli/init.test.ts`, `test/cli/status.test.ts`, `test/project/leftovers.test.ts`, `test/config.test.ts`, `test/bin/limen-group-fixture.test.ts`, `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts`, `test/s4-steering.test.ts`, `test/hook/steering.test.ts`, `test/hook/wake.test.ts`
- Why: A-025, D-178, D-179
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-130.gate` → exit 0 (2172/2172); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-130.fails` → exit 0; `node --test test/project/leftovers.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the cut itself: `## Deployment` 5.4 drops each project's copy after its coordinator runs through the start tool, 5.6 lists a pane's `LIMEN_PACKAGE` for removal)
- Commit: R-130
- Rollback: git revert $(git log --format=%H --grep='^R-130:' adrian-rebuild --) (it reverts both commits `R-130:`, D-192; projects that kept their copy load it again in a session started by hand)

## 2026-12-02 R-131 Coordinator-only commands ask the registration, not the environment
- What: `src/runtime/coordinator-registration.ts` (`registeredCoordinator`: a live registration, the caller in no job's scope, the caller descending from the registered pid; `addCoordinatorSession` with a checked id), `src/platform/ancestry.ts` (new, the walk shared with `leadSession`), `src/runtime/launcher.ts` (`ownJobScope`), `src/runtime/sweeping.ts`; `src/integrations/github-claims.ts`, `github-review.ts`, `github-doctor.ts`, `github-poller.ts` (the GitHub commands, the doorbell, the doctor and the poller ask the registration; `binding.json` holds no pane), `src/integrations/coordinator-refusals.ts` (the writer refuses a link); `src/job/creation.ts`, `spawning.ts`, `continuation.ts` (the spawner line from the function, computed before any write), `src/job/group-cabinet.ts`, `group-control.ts`; `src/config.ts` (`LIMEN_COORDINATOR` removed), `src/registry.ts` (`NOT_COORDINATOR`, `GITHUB_NO_COORDINATOR`); `hook/wake.ts` (the session id at `session_start`); `bin/limen-group-fixture.mjs`; `docs/commands.md`, `docs/groups.md`, `docs/jobs.md`, `docs/remote.md`, `docs/setup.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`; `test/runtime/coordinator-registration.test.ts`, `test/job/creation.test.ts` (new) and 15 other test files; `adrian-rebuild/plan.md` (step 5.4, notes for R-085, R-133, R-132, R-082)
- Why: A-061, A-033, §2, T-03, D-052, D-179
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-131.gate` → exit 0 (2200/2200); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-131.fails` → exit 0; `node --test test/runtime/coordinator-registration.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers who the coordinator is: `## Deployment` 5.4 runs `limen github resolve` in the registered coordinator and outside it, and reads the registration as the poller's account)
- Commit: R-131
- Rollback: git revert $(git log --format=%H --grep='^R-131:' adrian-rebuild --) (a binding written meanwhile has no pane, so the reverted code needs one `github connect` in the coordinator's pane)

## 2026-12-02 R-132 Wakes belong to the project's coordinator
- What: `hook/wake.ts` (wakes only in a session `registeredCoordinator` holds for, every job of the project, owed wakes after the context message oldest first, more than three as one summary, the tab tail of the project's jobs, a failed start kept in the refusal file), `src/job/wake-delivery.ts` (`completionOwed`, family receipts, `wakeGraceMs`; the fallback wake and `LIMEN_WAKE_FALLBACK_MS` removed; only `ENOENT` reads as no receipt), `src/job/wake-text.ts` (`summaryWake`; the fallback text removed), `seat/alerts.ts` (`no-coordinator`, once per registration), `src/runtime/coordinator-registration.ts` (`lastRegistration`, `COORDINATOR_START`), `src/commands/watch.ts` and `src/job/watching.ts` (removed), `src/old-names.ts`, `src/registry.ts`, `src/commands/steer.ts`, `src/job/steer-delivery.ts` (`watch`, `unwatch`, `steer --running` exit 2), `src/job/creation.ts`, `spawning.ts`, `continuation.ts` (no subscriber, `origin` all null), `src/job/finalize.ts`, `src/runtime/wrapper.ts`, `src/integrations/coordinator-wake.ts` (the Herdr pane route removed), `src/integrations/herdr.ts` (`herdrPane`), `src/job/group-control.ts`, `src/integrations/github-claims.ts`, `github-doctor.ts`, `seat/coordinator.ts` (the start command once), `src/project/summary.ts` (coordinators from Herdr's agent list alone, a `*` leftover as one line), `src/project/leftovers.ts` (the subscriber folders a leftover), `src/project/limits.ts`, `src/config.ts`; `templates/manual.md` ("Watched jobs" removed); `docs/commands.md`, `docs/jobs.md`, `docs/herdr-status.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/seat/coordinator-handoff.ts`; 23 test files
- Why: A-033, A-016, A-066, D-156, D-179
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-132.gate` → exit 0 (2219/2219); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-132.fails` → exit 0; `node --test test/hook/wake.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-13, M-08; `## Deployment` 5.11 checks the context message before the owed wake after a reboot)
- Commit: R-132
- Rollback: git revert $(git log --format=%H --grep='^R-132:' adrian-rebuild --) (records written meanwhile have `origin` all null and no subscriber, so the reverted code wakes their jobs only through its fallback wake; `wakeGrace` in a limits file is then an unknown field)

## 2026-12-02 R-051 Wakes carry a computed header; Limen's messages are custom messages
- What: `src/job/wake-text.ts` (every wake a header from the record and Limen's counts: no job text, no task, no "land" sentence; the advisory wake names its note's source and time; the start notice and the missed-start line from the record's `queueWait`, `start-notice` read only for its existence), `src/job/result.ts` (new: `limen show <id> --result`'s bounded read and the header's result line, one rule of a readable result), `src/job/record.ts` (`jobFolderFileStart`), `src/commands/show.ts`, `src/job/detail.ts`, `src/registry.ts` (`show --result`), `hook/wake.ts` (wakes, start notices, advisories and summaries as `limen-wake` custom messages, `followUp`, `triggerTurn`; a wake enters on its custom message's `message_start`; listings through `jobFoldersSync`), `src/runtime/pi-api.ts` (`PiMessage.customType`), `src/job/wake-delivery.ts` (`slotsIn` exported); `templates/manual.md`; `docs/commands.md`, `docs/jobs.md`, `docs/remote.md`; 11 test files
- Why: A-008, A-078, A-034, T-16, E-16
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-051.gate` → exit 0 (2239/2239); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-051.fails` → exit 0; `node --test test/job/wake-text.test.ts test/cli/show.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-03, A-078's coordinator cache-read tokens per landed ticket; `## Deployment` 5.12 shows the wake as a custom entry)
- Commit: R-051
- Rollback: git revert $(git log --format=%H --grep='^R-051:' adrian-rebuild --) (nothing on disk changes format)

## 2026-12-02 R-052 The handoff note goes through a registered tool
- What: `hook/handoff.ts` (new: the coordinator's `handoff` tool, the reminder at `handoffPercent` and every further 10 points, the command `limen-handoff` that opens the new session with a `limen-handoff` custom pointer), `src/project/handoff-archive.ts` (new: the archive's name form, folder rule, write, read and SHA-256), `src/commands/handoff-show.ts` (new: `limen handoff show`), `src/runtime/pi-api.ts` (the command context, `newSession`, the replaced context, `getCommands`, `runOwnCommand`, the one `sendUserMessage`), `src/runtime/hook-set.ts`, `src/runtime/roles.ts` (`handoff` among the coordinator's tools), `src/project/limits.ts` (`handoffPercent`), `src/project/leftovers.ts`, `src/registry.ts`; `docs/seat/coordinator-handoff.ts` removed, `biome.jsonc`; `docs/commands.md`, `docs/jobs.md`, `docs/seat/README.md`, `docs/setup.md`; 13 files of `test/` and `test/fake-engine.mjs`
- Why: A-009, A-034, A-047, T-16, D-180
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-052.gate` → exit 0 (2275/2275); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-052.fails` → exit 0; `node --test test/hook/handoff.test.ts test/cli/handoff-show.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-03, the coordinator's cache-read tokens per landed ticket, which a handoff at every further threshold bounds; `## Deployment` 5.13 checks the handoff at a threshold)
- Commit: R-052
- Rollback: git revert $(git log --format=%H --grep='^R-052:' adrian-rebuild --) (archives written meanwhile stay readable files; on the seat the old extension can be linked again from the previous tag's checkout)

## 2026-12-02 R-053 Steer entries carry an envelope; only the coordinator steers
- What: `src/job/steer-inbox.ts` (the envelope `{from, text}`, `steerEnvelope` at the boundary, numbering past `rejected`), `src/job/steer-delivery.ts` (`registeredCoordinator` first, `STEER_REVIEWER`, the group refusal removed), `hook/steering.ts` (the origin's prefix, the job's role from its record, an invalid, unreadable or, in a review job, non-deadline entry moved to `steer/rejected/` with a log line, the sweep going on), `src/runtime/wrapper.ts` (the deadline notice as `limen-deadline`), `src/registry.ts`, `src/commands/steer.ts`; `templates/registers/job.md` and the 15 reference context messages; `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`; `test/hook/steering.test.ts`, `test/s4-steering.test.ts`, `test/cli/spawn.test.ts`, `test/structure.test.ts`, `test/job/steer-delivery.test.ts` and `test/job/steer-inbox.test.ts` (new)
- Why: A-028, D-179
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-053.gate` → exit 0 (2287/2287); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-053.fails` → exit 0; `node --test test/hook/steering.test.ts test/s4-steering.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, the same-task runs, which count steers by origin only from this ticket on; `## Deployment` 5.14 checks the delivery through Pi and the bridge)
- Commit: R-053
- Rollback: git revert $(git log --format=%H --grep='^R-053:' adrian-rebuild --) (entries written meanwhile are JSON, which the reverted hook would deliver as text, so revert only with no job running)

## 2026-12-02 R-058 GitHub text reaches the coordinator only as a tool result
- What: `src/integrations/github-claims.ts` (the doorbell's prompt a pointer with Limen's fields and `github show <root> <claim>` first), `src/integrations/github-copy.ts` (new: the readable copy's reads, `github status` naming the job only as a job id, `github show`'s blocks of untrusted GitHub data, a forged block line marked after every line terminator and without format characters, the cut at 24,000), `src/integrations/github-coordinator.ts` (new: the coordinator checks the read and change commands share), `src/integrations/github-outbound.ts` (new: the repository's visibility once per pass, the start comment's branch only when it is `githubBranch(claim)`, the terminal fragment only in a private repository and after the scan, the `resolve` answer scanned), `src/integrations/secret-scan.ts` (new: one pattern list), `src/integrations/github-poller.ts` (the discussion and the thread kept only for authors who can write, one permission question per login, the visibility's failure on stderr), `src/commands/github-read.ts` (new: `status`, `show`, `doctor`, `ensure`), `src/commands/github.ts`, `src/registry.ts`; `templates/modules/github/manual.md`, `docs/commands.md`, `docs/remote.md`; `test/integrations/secret-scan.test.ts` (new), `test/integrations/github-claims.test.ts`, `test/integrations/github-poller.test.ts`, `test/cli/github.test.ts`, `test/s10-doorbell.test.ts`, `test/structure.test.ts`, `test/registry.test.ts`, `test/help.test.ts`
- Why: A-007, A-026, D-184
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-058.gate` → exit 0 (2309/2309); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-058.fails` → exit 0; `node --test test/integrations/secret-scan.test.ts test/integrations/github-claims.test.ts test/integrations/github-poller.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, one raw coordinator request after a doorbell prompt, which shows whether the coordinator runs `github show` first and that no GitHub text enters its user messages; GitHub's real visibility answer is a check of the module's deployment)
- Commit: R-058
- Rollback: git revert $(git log --format=%H --grep='^R-058:' adrian-rebuild --) (claims written meanwhile keep their fields, with the text of authors without write access already replaced; nothing else on disk changes)

## 2026-12-02 R-133 Prompts come from the published copy
- What: `src/project/published-copy.ts` (`promptRoot`, one check of the link shared with `readCopy`: no link or a link whose tree is gone is `NO_PUBLISHED_COPY`, exit 4, naming the link and step 5.1's install; an `<id>` that is no link is `BAD_DATA`), `src/runtime/context-message.ts` (`projectText` reads the copy: the vision, the styleguide, `AGENTS.md` and the coordinator's `CLAUDE.md`, so the message and the notice), `hook/communication.ts` (the board digest, the advisory and the reminders from the copy), `src/job/spawning.ts` and `src/job/continuation.ts` (refused in validate), `seat/coordinator.ts` (the start refused before it registers), `src/project/summary.ts` (one copy line in `limen status`), `seat/owner-channel.ts` (`keepCopy` writes again a tree that is gone under the link); `docs/setup.md`, `docs/commands.md`, `templates/manual.md`, `templates/modules/github/manual.md`, `test/runtime/context-message/owner-facing-coordinator.md`; `test/plant.ts` (`plant()` publishes a copy, `republish`), `test/project/published-copy.test.ts`, `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts`, `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/cli/status.test.ts`, `test/seat/coordinator.test.ts`, `test/seat/owner-channel.test.ts`, and the fixtures of `test/runtime/hook-set.test.ts`, `test/runtime/mistake-guard.test.ts`, `test/s1-spawn.test.ts`, `test/s4-steering.test.ts`, `test/s9-housekeeping.test.ts`
- Why: A-011, A-096, T-03, D-181, D-185
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-133.gate` → exit 0 (2335/2335); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-133.fails` → exit 0; `node --test test/project/published-copy.test.ts test/runtime/context-message.test.ts test/hook/communication.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, one raw request of each role, which shows the parts read from the copy; `## Deployment` 5.23 checks that a published edit reaches the next notice or digest and the next session's message)
- Commit: R-133
- Rollback: git revert $(git log --format=%H --grep='^R-133:' adrian-rebuild --); nothing on disk changes (the copies stay, and the reverted readers take the checkout again)

## 2026-12-03 R-134 `hold` and `replay`
- What: `seat/owner-channel.ts` (the forced command's action `hold <project> <sha>` and its hold record, the held fetch `+refs/heads/limen/held/*:refs/owner/held/*`, the held names passed to the coverage rule, the install's refusal of a `nologin` or `false` shell), `seat/accounts.ts` (the login shell), `seat/running-jobs.ts` (the shared `liveJobs`), `src/project/published-copy.ts` (the hold record), `src/project/coverage-rule.ts` (the `replay` rule by patch-id, `judgeCommits`, a land whose commits hold a held commit covers nothing), `src/runtime/hold-step.ts` (new: the sweep's hold step under the jobs lock, `moveHead` and `followCommit`), `src/runtime/sweeping.ts`, `src/project/project-wake.ts` (new: a project's wake under `.limen/project-wakes/`), `hook/wake.ts` (its delivery with a header from git), `src/project/replaying.ts` and `src/commands/replay.ts` (new: `limen replay`), `src/job/landing.ts` (`HELD_COMMIT`), `src/job/migration.ts` (`liveJobs`), `src/project/summary.ts` (held branches in `limen status`), `src/project/git.ts`, `src/atomic-write.ts`, `src/job/wake-delivery.ts`, `src/job/record.ts` (one `folderThere`), `src/project/handoff-archive.ts`, `src/integrations/coordinator-refusals.ts`, `src/registry.ts`; `docs/commands.md`, `docs/seat/README.md`, `templates/manual.md`, `test/runtime/context-message/owner-facing-coordinator.md`; `test/cli/replay.test.ts`, `test/runtime/hold-step.test.ts` and `test/project/project-wake.test.ts` (new), `test/seat/owner-channel.test.ts`, `test/seat/accounts.test.ts`, `test/project/coverage-rule.test.ts`, `test/project/git.test.ts`, `test/hook/wake.test.ts`, `test/job/wake-delivery.test.ts`, `test/cli/sweep.test.ts`, `test/cli/status.test.ts`, `test/cli/land-refusals.test.ts`, `test/registry.test.ts`, `test/help.test.ts`, `test/structure.test.ts`; plan step 5.1
- Why: A-006, T-22, D-182, D-184
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-134.gate` → exit 0 (2394/2394); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-134.fails` → exit 0; `node --test test/cli/replay.test.ts test/runtime/hold-step.test.ts test/project/project-wake.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, the coordinator's session file shows the hold wake as a custom message; `## Deployment` 5.1 checks the forced command over ssh with the `/bin/sh` shell and 5.15 the recovery in a scratch project)
- Commit: R-134
- Rollback: git revert $(git log --format=%H --grep='^R-134:' adrian-rebuild --) (held branches stay; a pending hold record or project wake is ignored; a replayed commit already on the agents' `main` then holds publication with `uncovered-commit`)

## 2026-12-03 R-122 A failed check run on the published `main` rings the phone and wakes the coordinator
- What: `src/project/published-copy.ts` (the repository file `<id>.repository` beside the copy), `seat/owner-channel.ts` (written from root's entry at each run), `src/runtime/checks-step.ts` (new: the sweep's checks step, `gh api` at most every 5 minutes per project, a SHA settled once its runs completed), `src/project/check-records.ts` (new: `.limen/checks/<sha>` and `last-read`, modes 0755 and 0644), `src/runtime/sweeping.ts`, `src/project/project-wake.ts` (the kind `check`, its header from validated fields and a URL Limen builds), `hook/wake.ts` (an undelivered wake's reason by kind), `seat/alerts.ts` (`check:failed` once per record, `check:unread` once per 15 failed reads in a row), `src/platform/requirements.ts` (`gh` declared); `docs/seat/README.md`, `docs/commands.md`, `docs/setup.md`, `templates/manual.md`, `test/runtime/context-message/owner-facing-coordinator.md`; `test/runtime/checks-step.test.ts` (new), `test/project/project-wake.test.ts`, `test/project/published-copy.test.ts`, `test/seat/alerts.test.ts`, `test/seat/owner-channel.test.ts`, `test/cli/sweep.test.ts`, `test/hook/wake.test.ts`, `test/platform/requirements.test.ts`, `test/plant.ts` (a test `gh`); plan `## System requirements`
- Why: D-154, A-006, G2, D-184
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-122.gate` → exit 0 (2426/2426); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-122.fails` → exit 0; `node --test test/runtime/checks-step.test.ts test/seat/alerts.test.ts test/seat/owner-channel.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, the coordinator's session file shows the check wake as a custom message; `## Deployment` 5.22 checks `gh api` with the read-only token and `Actions: read`, and a failing and a passing run on a scratch repository)
- Commit: R-122
- Rollback: git revert $(git log --format=%H --grep='^R-122:' adrian-rebuild --) (`.limen/checks/` and `<id>.repository` stay unread; a check wake folder left meanwhile is named once in the coordinator's chat as no project's wake)

## 2026-12-03 R-135 `land --owner` through the owner channel
- What: `seat/owner-channel.ts` (the forced command's action `land-owner <project> <sha>` judging the commit in the channel's own clone at the unit's fixed state folder, the size before the text, the run's fetch of `limen/owner/*` into `refs/owner/proposed/*`, the records passed to the coverage rule), `seat/units.ts` and `seat/program.ts` (the shared constants), `src/project/published-copy.ts` (the records `<id>.owner/<sha>`), `src/project/coverage-rule.ts` (rule (3) before the owner-file check), `src/runtime/owner-step.ts` (new: the sweep's owner step, fast-forward or a merge built with no hook and the one trailer `Limen-Command: land-owner <sha>`, none when `main` already holds the change), `src/project/main-move.ts` (new: one function moves `main` for the hold step, `replay` and the owner step, and refuses a change staged alone before anything moves), `src/runtime/hold-step.ts`, `src/project/replaying.ts`, `src/runtime/sweeping.ts`, `src/project/git.ts`, `src/project/modules.ts`, `src/registry.ts` (`MODULES_HEADER`); `docs/commands.md`, `docs/seat/README.md`, `docs/setup.md`, `templates/manual.md`, `test/runtime/context-message/owner-facing-coordinator.md`; `test/seat/land-owner.test.ts` and `test/runtime/owner-step.test.ts` (new), `test/project/coverage-rule.test.ts`, `test/runtime/hold-step.test.ts`, `test/cli/replay.test.ts`, `test/seat/owner-channel.test.ts`, `test/cli/sweep.test.ts`, `test/help.test.ts`; plan step 5.24
- Why: A-006, §2, T-10, D-182
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-135.gate` → exit 0 (2465/2465); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-135.fails` → exit 0; `node --test test/seat/land-owner.test.ts test/runtime/owner-step.test.ts test/project/coverage-rule.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, owner commands outside owner-channel actions, since an owner-file change now goes only through the channel's `land-owner`; `## Deployment` 5.24 runs the action over ssh in a scratch project, the owner step under the real timer and the publication)
- Commit: R-135
- Rollback: git revert $(git log --format=%H --grep='^R-135:' adrian-rebuild --) (records stay and are ignored; a land-owner commit already on the agents' `main` but not yet published then holds publication as `owner-files`, which a `hold` recovers)

## 2026-12-03 R-137 Settings come from the published copy
- What: `src/project/limits.ts` (one reader, `limitsText` through `limitsFile` and `promptRoot`, serving every switch and limit reader: the wrapper, `setUpJob`, the hooks, the keeper, the poller, the alerts), `src/project/modules.ts` (`MODULE_OFF` and `switchPlace` name the copy's file and `land-owner`), `src/job/landing.ts` (the test-line cap from the copy, `NO_PUBLISHED_COPY` without one), `src/project/owner-drift.ts` (new: the report of owner files, `spec/build.md` and switches that differ from the copy or, with none, from `HEAD`), `src/job/migration.ts`, `src/project/published-copy.ts` and `src/project/git.ts` (a workspace told by its entries, with no git), `src/main.ts`, `src/runtime/wrapper.ts`, `src/job/spawning.ts`, `src/job/group-control.ts`, `seat/github-setup.ts` (no right on the checkout's `.agents/` or limits file), with the other readers' comments; `docs/jobs.md`, `docs/setup.md`, `docs/remote.md`, `docs/commands.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/groups.md`, `docs/picture.md`, `CONTRIBUTING.md`, `README.md`; `test/plant.ts` (the copy helper), the tests of limits, modules, the wrapper, the keeper, land, migrate, workspaces, spawn, groups, the help, the GitHub setup and poller, published copy, and the fixtures that publish a copy; plan step 5.17
- Why: A-011, T-03, D-181, D-185
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-137.gate` → exit 0 (2487/2487); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-137.fails` → exit 0; `node --test test/project/limits.test.ts test/project/modules.test.ts test/runtime/wrapper.test.ts test/cli/keeper.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, one raw request per role shows the module parts from the copy; `## Deployment` 5.1 runs the report on the real projects, 5.17 the poller without its old rights, 5.23 a published change reaching the next reads)
- Commit: R-137
- Rollback: git revert $(git log --format=%H --grep='^R-137:' adrian-rebuild --) (nothing on disk changes; the reverted readers take the checkout again, and the poller then needs its right on the limits file back from `seat/github-setup.ts`)

## 2026-12-03 R-139 The mistake guard reads a here-string as one and refuses every timer an agent's Bash call makes
- What: `src/job/session-commands.ts` (`HEREDOC` matches no `<<` right after a `<`, so a here-string ends on its line), `src/runtime/mistake-guard.ts` (`batch` beside `crontab` and `at`; `systemd-run` refused with any `--on-` option or `--timer-property`, quoted or not); `docs/setup.md` (Hooks), `docs/seat/README.md`; `test/job/session-commands.test.ts`, `test/runtime/mistake-guard.test.ts`
- Why: T-42, T-34, D-153, D-092, D-196 (R-121 Open point 3, R-060 Open point 2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-139.gate` → exit 0 (2495/2495); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-139.fails` → exit 0; `node --test test/job/session-commands.test.ts test/runtime/mistake-guard.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, the coordinator's `sleep` calls, which a loop after a here-string no longer hides from the 120 s bound; no metric covers the timer guard itself: `## Deployment` 5.19 and 5.21 run the same two hook paths with `crontab -e` and a `sleep 20` loop)
- Commit: R-139
- Rollback: git revert $(git log --format=%H --grep='^R-139:' adrian-rebuild --) (nothing on disk changes)

## 2026-12-03 R-061 Tickets and the board are a core spec module with narrow parsers
- What: `src/spec/` (new: `front-matter.ts`, `sections.ts`, `ticket-number.ts`, `map-check.ts`; moved: `tickets.ts` and `board.ts` from `src/picture/`, `ticket-check.ts`, `ticket-folders.ts`, `lanes.ts`, `series.ts`, `board-jobs.ts` from `src/project/`), `src/picture/ticket-map.ts` (new), `src/picture/picture-model.ts`, `picture-build.ts`, `src/job/job.ts`, `landing.ts`, `migration.ts`, `statistics.ts`, `src/commands/ticket.ts`, `board-view.ts`, `keeper.ts`, `hook/wake.ts`, `hook/communication.ts`, `src/integrations/herdr.ts`, `src/project/coverage-rule.ts`, `src/parser.ts`, `src/outcome.ts`, `src/runtime/context-message.ts`, `src/registry.ts`, `src/lock.ts`; `docs/jobs.md`, `docs/commands.md`; `test/spec/` (new), the tests of tickets, lanes, land, keeper and structure
- Why: A-048, T-12, D-198
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-061.gate` → exit 0 (2539/2539); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-061.fails` → exit 0; `node --test test/spec/front-matter.test.ts test/spec/sections.test.ts test/spec/imports.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time, the only metric the move touches; what the seat's tickets hold that the narrow parser refuses shows in R-140's dry run at `## Deployment` 6.2)
- Commit: R-061
- Rollback: git revert $(git log --format=%H --grep='^R-061:' adrian-rebuild --) (no file on disk changed)

## 2026-12-03 R-143 Pi's store of logins lies outside root's engine tree, so the coordinator and jobs can lock it
- What: `seat/engine-setup.ts` (`install --account <agents>`, the stores' folder and the links), `seat/coordinator.ts`, `src/platform/engine-install.ts`, `src/platform/root-owned.ts` (accepted links), `src/platform/job-agent-folder.ts` (`storeLinks`), `adrian-rebuild/tools/seat-check.mjs` (block `engine`); `docs/seat/agent-setup.md`, `docs/seat/README.md`, `docs/setup.md`, `docs/jobs.md`; the tests of engine-setup, the coordinator start, root-owned, engine-install, the job agent folder and the seat check
- Why: A-094, D-166, D-202
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-143.gate` → exit 0 (2556/2556); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-143.fails` → exit 0; `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, one raw request per role, which needs a coordinator turn and a job turn that Pi can run once it locks its store through the link; `## Deployment` 5.3, block `engine` and 5.4 at a0.5.1 show it first)
- Commit: R-143
- Rollback: git revert $(git log --format=%H --grep='^R-143:' adrian-rebuild --) (on the seat: `/opt/limen-engine.previous` renamed back and a0.5.0's deployment; `/var/lib/limen-engine-auth` may stay)

## 2026-12-03 R-147 A job starts Pi with `--no-approve`, so Pi reads no trust store in root's job agent folder
- What: `src/runtime/engine.ts` (`argvFor`: `--no-approve`), `test/runtime/engine.test.ts` (E-3, E-4), `docs/jobs.md` (the engine's flags); the inventory of Pi's writes below the agent folder in `outcome.md`
- Why: A-025, A-094, E-3, D-166, D-205
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-147.gate` → exit 0 (2557/2557); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-147.fails` → exit 0; `node --test test/runtime/engine.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-02, one raw request per role, which needs a job turn that Pi can start once it reads no trust store; `## Deployment` 5.8 at a0.5.2 shows it first)
- Commit: R-147
- Rollback: git revert $(git log --format=%H --grep='^R-147:' adrian-rebuild --) (no file on disk changed; on the seat, a0.5.1's deployment)

## 2026-12-03 R-148 The foreign-work report leaves out a root's timer no one changed
- What: `src/runtime/foreign-work.ts` (`reportedTimers`, `fileOwners`), `src/platform/platform.ts` and `src/platform/linux.ts` (`userUnitFiles`, `UNIT_FILES_SHOW`, `parseUnitFiles`), `test/plant.ts` (the fake systemctl's answer), `adrian-rebuild/tools/seat-check.mjs` (block `coordinator`, 5.19); `docs/commands.md` (Foreign work), `docs/seat/README.md` (Sweep); the tests of foreign work, linux and the seat check
- Why: A-029, T-42, D-206 (R-060 Open point 8)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-148.gate` → exit 0 (2572/2572); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-148.fails` → exit 0; `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time, the only metric the change touches; the seat's next sweep report after a0.5.2 and block `coordinator`'s 5.19 show the rule)
- Commit: R-148
- Rollback: git revert $(git log --format=%H --grep='^R-148:' adrian-rebuild --) (no file on disk changed; on the seat, a0.5.1's deployment)

## 2026-12-03 R-149 A steer reaches the model inside the next tool result
- What: `hook/steering.ts` (delivery in a `tool_result` handler, the steer kept for a `turn_end` with no tool call, none into `finish`'s result), `src/runtime/pi-api.ts` (`turn_end`), `templates/registers/job.md`, `templates/manual.md`, `docs/jobs.md`, `docs/commands.md`, `adrian-rebuild/tools/seat-check.mjs` (block `coordinator`, 5.14); the steering, s4, s3, spawn, pi-api, pi-contract and seat-check tests and the 16 reference context messages
- Why: A-028, E-1, E-16, D-207
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-149.gate` → exit 0 (2584/2584); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-149.fails` → exit 0; `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, each job role's context message about 1 ≈token longer, measured at a0.5.3's close; the seat's 5.14 worker half after a0.5.3 shows the delivery)
- Commit: R-149
- Rollback: git revert $(git log --format=%H --grep='^R-149:' adrian-rebuild --) (no file on disk changed; on the seat, a0.5.2's deployment)

## 2026-12-03 R-150 The foreign-work report's engine match takes Claude Code's `claude.exe`
- What: `src/runtime/foreign-work.ts` (`ENGINE_PROGRAMS` takes `claude.exe`), `docs/commands.md` (Foreign work), `test/plant.ts` (the process-tree writer `treeProcess` and its constants, moved from `test/cli/sweep.test.ts`), `test/runtime/foreign-work.test.ts`, `test/cli/sweep.test.ts`, `adrian-rebuild/tools/test-seat-check.mjs` (5.19's case of a form the match does not take, a case that passes `claude.exe`)
- Why: A-029, T-42, T-25, D-207
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-150.gate` → exit 0 (2586/2586); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-150.fails` → exit 0; `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time, the only metric the change touches; block `coordinator`'s 5.19 engine-match line on the seat after a0.5.3 shows the match)
- Commit: R-150
- Rollback: git revert $(git log --format=%H --grep='^R-150:' adrian-rebuild --) (no file on disk changed; on the seat, a0.5.2's deployment)

## 2026-12-03 R-151 Claude Code's auto memory is off in every session of Limen
- What: `src/config.ts` (`CLAUDE_CODE_DISABLE_AUTO_MEMORY` "1" in `JOB_SETS` and `COORDINATOR_SETS`), `adrian-rebuild/tools/seat-check.mjs` (block `coordinator`: 5.20's lines for both switches, 5.3's memory-file line), `docs/jobs.md`, `docs/seat/README.md`, `docs/setup.md`; the config, coordinator, s1-spawn and seat-check tests
- Why: A-094, A-096, D-181, D-208
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-151.gate` → exit 0 (2589/2589); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-151.fails` → exit 0; `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time, the only metric the change touches; block `coordinator`'s 5.20 and 5.3 lines on the seat after a0.5.3 show that Claude Code under the bridge honours the switch)
- Commit: R-151
- Rollback: git revert $(git log --format=%H --grep='^R-151:' adrian-rebuild --) (no file on disk changed; on the seat, a0.5.2's deployment)

## 2026-12-04 R-062 Owner limits in `limits.json`: `maxJobs` and `testLineCap`
- What: `src/project/limits.ts` (`maxJobs`, required, `LIMITS_FIELD`; `testLineCap` `{lines, path}`), new `src/job/job-slots.ts` (`holdJobSlots`, `MAX_JOBS`), `src/job/spawning.ts`, `src/job/continuation.ts`, `src/job/group-control.ts`, `src/runtime/resuming.ts` (a resume held back by the limit stays due), `src/job/landing.ts` (the cap from `testLineCap`, no vision read), `src/runtime/context-message.ts` (ignored limits named to the coordinator), `src/project/owner-drift.ts` and `src/job/migration.ts` (the migrate report), `src/registry.ts`, `templates/manual.md`, `templates/worker.md`, `docs/setup.md`, `docs/jobs.md`, `docs/commands.md`; `test/plant.ts` (the fixture's `maxJobs`), the limits, spawn, spawning, continue, group, land, land-refusals, migrate, communication, resuming, wrapper, s3 and structure tests (T-11's scan), four context-message references
- Why: A-014, T-11, T-03, T-27, D-210
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-062.gate` → exit 0 (2605/2605); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-062.fails` → exit 0 (23 of 443 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-09 and M-11, the job limit against the shared subscription window on the seat at 9.1; M-01, the worker's context message, whose cap sentence changed)
- Commit: R-062
- Rollback: git revert $(git log --format=%H --grep='^R-062:' adrian-rebuild --) (a `limits.json` with the new fields reads as before, unknown entries are ignored; on the seat, the deployment of the tag before)

## 2026-12-04 R-140 Existing tickets reach the narrow form: the front-matter migration and the core ticket contract
- What: new `src/spec/ticket-migration.ts` (the tickets step of `limen migrate`: front matter in `planned` with `opened` from git, BOM, CR, quotes, inline lists; `MIGRATE_TICKETS_BLOCKED`; one commit with `Limen-Command: migrate tickets`, before the first job-folder write), `src/spec/lanes.ts` (`commitOnHead`, the close's way of committing, shared), `src/job/migration.ts`, `src/project/coverage-rule.ts` (`migrate` in `COMMANDS`, ticket files only), `src/spec/tickets.ts` (a `planned` ticket with no front matter is an error), `src/spec/front-matter.ts`, `src/project/git.ts`, `src/registry.ts`, `src/commands/migrate.ts`, `docs/jobs.md` (Ticket front matter), `docs/commands.md`, `docs/seat/README.md`, `templates/picture/CONTRACT.md`, `templates/spec/features/_template/ticket.md`; new `test/spec/ticket-migration.test.ts`, the migrate, ticket, coverage-rule, front-matter, u1 and help tests
- Why: A-048, T-12, D-198
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-140.gate` → exit 0 (2654/2654); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-140.fails` → exit 0 (16 of 145 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time; no metric covers the seat projects' ticket shapes, which only step 6.2's dry run shows)
- Commit: R-140
- Rollback: git revert $(git log --format=%H --grep='^R-140:' adrian-rebuild --) (in a project, `git revert` of the commit with the trailer `Limen-Command: migrate tickets`, which the owner channel then publishes only by hand)

## 2026-12-04 R-141 The engine install places Claude Code's native binary without its install script
- What: `seat/engine-setup.ts` (`placeNativeBinary`: the host's platform package's `claude` hard-linked over the file `bin.claude` names, exit 4 before the swap without it; npm keeps `--ignore-scripts`), `src/atomic-write.ts` (`atomicLink`), `docs/seat/README.md`, `docs/seat/agent-setup.md`; the engine-setup and atomic-write tests; with D-211's records (`audit.md` A-097, the row R-154) from the first gate's one failure of an unrelated test
- Why: D-178, D-199, A-025; D-211, A-097
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-141.gate` → exit 0 (2662/2662, the second run by D-211); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-141.fails` → exit 0 (6 of 39 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time; no metric covers the seat's real layout, the 420 MB link and Claude Code's `--version` as the agents' account, which block `engine` at step 5.3 shows)
- Commit: R-141
- Rollback: git revert $(git log --format=%H --grep='^R-141:' adrian-rebuild --) (no file on disk changed; on the seat, the deployment of the tag before and D-199 (1)'s hand link after each install)

## 2026-12-04 R-142 The coordinator's start, a spawn and a continuation run Pi only on root's Node
- What: `src/runtime/engine.ts` (`nodeWriter`, first in `engineWriter`: `ENGINE_UNSAFE` or `ENGINE_MISSING` for a Node that is not root's alone, naming it and `/usr/bin/node`), `src/platform/engine-install.ts` (`ROOT_NODE`), `src/platform/root-owned.ts` and `src/config.ts` (the test knob `LIMEN_NODE_TOP`), `seat/coordinator.ts` (`checkNode`), `src/runtime/coordinator-registration.ts` (`COORDINATOR_START` with `/usr/bin/node`), `docs/jobs.md`, `docs/setup.md`, `docs/groups.md`, `docs/remote.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`; `test/plant.ts`, the engine, coordinator, s1-spawn, root-owned and config tests
- Why: A-025, D-201
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-142.gate` → exit 0 (2668/2668); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-142.fails` → exit 0 (9 of 99 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's run time; no metric covers step 5.4's start by `/usr/bin/node` and the refusal of the account's `node`, a `LOOK` line on the seat)
- Commit: R-142
- Rollback: git revert $(git log --format=%H --grep='^R-142:' adrian-rebuild --) (no file on disk changed; on the seat, the deployment of the tag before and D-201 (1)'s `/usr/bin/node` by hand)

## 2026-12-04 R-152 Routes per role come from `routes.json`; route flags are refused; the coordinator's route comes from the file
- What: `src/project/routes.ts` (new: `jobRoute`, `coordinatorRoute`, `ignoredRoutes`, `ROUTE_MISSING`), `src/job/spawning.ts`, `src/job/continuation.ts`, `src/runtime/resuming.ts`, `src/job/record.ts` and `src/job/creation.ts` (`route.timeout`), `src/registry.ts` and `src/old-names.ts` (the route flags and `--timeout` removed, `OLD_FLAGS`), `src/config.ts` (`LIMEN_WORKER_MODEL` removed, the `exception` kind gone), `src/runtime/engine.ts` (`defaultModel` gone), `src/commands/` (spawn, continue, keeper, github), `src/integrations/github-claims.ts`, `src/job/group-*.ts` (`GROUP_ROUTE` gone), `src/project/owner-drift.ts` (the migrate report), `src/runtime/context-message.ts`, `seat/coordinator.ts` and `seat/units.ts` (the coordinator's route from the copy's file; root's seat file gone), `templates/manual.md` and two module manuals, the docs; `test/plant.ts` (a routes file in the plant) and 30 test files
- Why: A-030, A-059, T-03, D-210
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-152.gate` → exit 0 (2696/2696); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-152.fails-1 test/s8-groups.test.ts test/plant.ts` → exit 0 and `… --out node_modules/.rebuild-review/R-152.fails-2` with the other 29 test files → exit 0 (Decision 8); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01 and M-13, the coordinator's context message without the manual's route sections, at the close of stage 6; M-10, the gate's run time; the seat's start of each coordinator from its copy's routes file is a deployment step, 6.0–6.1)
- Commit: R-152
- Rollback: git revert $(git log --format=%H --grep='^R-152:' adrian-rebuild --) (a record written with `route.timeout` is `BAD_DATA` to the older release, so a rollback of the format is the snapshot of `## Deployment` 0.1; on the seat, the deployment of the tag before and root's `/etc/limen/coordinator-route.json` again by 5.3)

## 2026-12-04 R-154 A `ticket done` test closes its recorded tabs under the gate's load: a reproduction and the fix
- What: `src/job/job.ts` (`namedFeatures`: a job's ticket numbers from its label and its id without the hex characters that end it, for `closedJobFeatures` and `jobFeatures`), `test/job/job.test.ts` (new: the reproduction on the failed gate's job id), `docs/commands.md` (land's tickets); the cause is the job's random token read as a ticket number, not a race (`outcome.md` → `## Cause`, Decision 2)
- Why: A-097, D-211
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-154.gate` → exit 0 (2699/2699); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-154.fails` → exit 0 (2 of 3 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-154
- Rollback: git revert $(git log --format=%H --grep='^R-154:' adrian-rebuild --) (no file on disk changed)

## 2026-12-04 R-158 The test runs report every test: no `--test-force-exit`, and a wait that never holds ends with its test
- What: `package.json` (`test` and `check` without `--test-force-exit`), `test/plant.ts` (`until(dir, check, signal)` ends its watch and interval when its test's signal aborts; `release` passes the signal), 21 test files passing `t.signal`, `test/plant.test.ts` and `test/structure.test.ts` (the two A-098 tests); the cause: a forced exit dropped reports still queued on the file process's stdout, every test having run (`outcome.md` → `## Cause`)
- Why: A-098, D-216
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-158.gate` → exit 0 (2701/2701, tools 688/688); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-158.fails` → exit 0 (3 of 520 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-158
- Rollback: git revert $(git log --format=%H --grep='^R-158:' adrian-rebuild --) (no file on disk changed)

## 2026-12-04 R-063 Typed acceptance: the line grammar, `ticket check`, and the criteria copied into the record at spawn
- What: `src/spec/acceptance.ts` (the grammar and its one parser, seven `ticket.acceptance-*` codes), `src/job/criteria.ts` (the job's one ticket, `SEVERAL_TICKETS`; the criteria from the published copy, `TICKET_NOT_PUBLISHED`, `ACCEPTANCE_INVALID`; continue's re-read, a ticket moved between `planned/` and `active/` found by its folder), `src/job/record.ts` (optional `ticket`, `criteria`, `criteriaCommit`), `src/job/spawning.ts`, `creation.ts`, `continuation.ts`, `src/project/published-copy.ts` (`copiedTree`, `copiedText`), `src/spec/ticket-check.ts` (open tickets' sections), `limen show`'s criteria block, `limen migrate`'s `acceptance:` lines, `src/registry.ts`, the specs register, the ticket template and the manual's marker; tests in `test/spec/acceptance.test.ts` and seven test files
- Why: A-031 (1), (2), T-06, T-12, D-217
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-063.gate2` → exit 0 (2739/2739, tools 689/689); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-063.fails2` → exit 0 (20 of 246 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-13: the register line adds 3 bytes to the coordinator's and the keeper's fixed context)
- Commit: R-063
- Rollback: git revert $(git log --format=%H --grep='^R-063:' adrian-rebuild --) (the record's three fields are optional; records written with them still read)

## 2026-12-04 R-064 The review verdict and findings are parsed from the reviewer's result
- What: `src/job/verdict.ts` (one pure parser: the first line, the answers per asked ID, the finding lines, and no verdict with its reason), `src/job/finalize.ts` (the `review` field written in a reviewer's `done` transition), `src/job/result.ts` (`verdictSource`, 64 KiB), `src/job/spawning.ts` and `src/job/criteria.ts` (a reviewer's criteria from the reviewed job, held for apply, with the fixed judgments `AC-tests` and `AC-docs`; the candidate line and the criteria block in the review task, a task file included), `src/job/unlanded.ts` (`newestOnBranch`), `src/job/record.ts` (`review`, the fixed IDs in a reviewer's record), the wake's verdict line, `limen show`'s review block, `templates/reviewer.md`'s last paragraph (Decision 11), `templates/manual.md:95`; tests in `test/job/verdict.test.ts` and seven test files
- Why: A-013 (V1), A-031 (4), (5), T-06, T-08, G4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-064.gate` → exit 0 (2777/2777, tools 689/689); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-064.fails` → exit 0 (20 of 179 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, M-13: the reviewer's and the coordinator's fixed context; the model's adherence to the reply form is `## Deployment` 6.3)
- Commit: R-064
- Rollback: git revert $(git log --format=%H --grep='^R-064:' adrian-rebuild --) (the older reader refuses `review` and `AC-tests` as `BAD_DATA`, as it refuses R-063's fields, which R-063's entry above misstates; the rollback of that format is the snapshot of `## Deployment` 0.1)

## 2026-12-04 R-065 Ticket commands: start, drop, commit; a generated outcome; land refuses a ticket it cannot close
- What: `src/spec/ticket-moves.ts` (`ticket start`, `drop`, `commit`: one commit each through `commitOnHead` with a `Limen-Command:` trailer; the start from a hand-moved folder; `TICKET_MOVED`), `src/spec/ticket-outcome.ts` (the generated `outcome.md`: `Landed:`, `Commits:`, `Note:`, `Dropped:`, `Why:`), `src/commands/ticket.ts` and `src/commands/ticket-read.ts` (the change and the read commands apart), `src/registry.ts` (three commands, `irreversible` on them and `ticket done`, `land --note`, `ticket new --lane` removed), `src/project/coverage-rule.ts` (the three commands' coverage; D-182 (1)'s temporary rule gone), `src/project/git.ts` (`indexFollows`), `src/job/landing.ts` (`TICKET_NOT_ACTIVE` before the merge), `src/job/criteria.ts` and `src/job/spawning.ts` (a spawn refuses a ticket whose last commit on `main` the published copy lacks, and runs the ticket check on the copy's text), `src/spec/front-matter.ts` (`started`, `dropped`), `src/project/setup.ts` (no outcome template), `hook/communication.ts` (the vision reminder reads the parsed call), `templates/manual.md`, `templates/worker.md`, `templates/registers/specs.md`, `docs/commands.md`, `docs/jobs.md`, `docs/picture.md`; `templates/spec/features/_template/outcome.md` removed; tests in `test/spec/ticket-outcome.test.ts` and 20 test files
- Why: A-070, T-22, D-182, D-214, D-215
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-065.gate` → exit 0 (2833/2833, tools 689/689); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-065.fails` → exit 0 (64 of 600 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-05, M-06: whether the coordinator uses the ticket commands; M-01, M-13: the coordinator's context message, 473 bytes larger)
- Commit: R-065
- Rollback: git revert $(git log --format=%H --grep='^R-065:' adrian-rebuild --) (tickets started or dropped since carry `started:` or `dropped:`, which the older reader refuses as `ticket.bad-field`; the rollback of that format is the snapshot of `## Deployment` 0.1)

## 2026-12-05 R-068 `limen ask` and `limen answer`: typed questions in the record
- What: `src/owner/questions.ts` (the reads, the block, the status lines, the limit), `src/owner/question-changes.ts` (`ask` and `answer`: the parts checked, the quote checked in the published copy), `src/owner/request.ts` (the ready `ask --kind request` of the owner-file refusals), `src/commands/ask.ts` and `src/commands/answer.ts`, `src/registry.ts` (group `owner`), `src/job/record.ts` (the field `question`, the state `needs-decision`, `transition`'s `to` from the locked record), `src/job/job.ts`, `src/job/finalize.ts` (`needs-decision` chosen under the lock), `src/runtime/wrapper.ts` (the engine ended once the ask has returned, by the order of events), `src/job/spawning.ts` and `src/job/unlanded.ts` (`maxOpenDecisions`; `needs-decision` blocks no other ticket's spawn), `src/job/wake-text.ts`, `hook/wake.ts`, `src/project/summary.ts`, `seat/alerts.ts` (`escalation` after `wakeGrace`), `src/project/limits.ts`, `src/project/modules.ts`, `src/project/routes.ts`, `src/job/landing.ts`, `src/job/listing.ts`, `src/job/view.ts`, `src/outcome.ts`, `src/picture/activity.ts`, `templates/worker.md`, `templates/manual.md`, `templates/registers/owner.md`, `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`, `docs/seat/README.md`; tests in `test/cli/ask.test.ts`, `test/cli/answer.test.ts` and 20 other test files, four references of `test/runtime/context-message/`, `test/plant.ts`, `test/fake-engine.mjs`
- Why: T-05, T-15, A-008, A-066, A-001, D-214
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-068.gate` → exit 0 (2876/2876, tools 722/722); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-068.fails` → exit 0 (22 files fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-08, owner touchpoints per landed ticket by kind; M-05, the coordinator's reply language)
- Commit: R-068
- Rollback: git revert $(git log --format=%H --grep='^R-068:' adrian-rebuild --) (a record in `needs-decision` or with a `question` is refused by the older reader as `BAD_DATA`, D-079; the rollback of that format is the snapshot of `## Deployment` 0.1)

## 2026-12-05 R-144 A contract test runs Pi's own store of logins on the agent folders the install makes, with no model call
- What: `test/runtime/pi-stores.test.ts` (Pi 1.5.1's logins, trust and models stores and its settings path from the vendored copy, on the read-only agent folders `runEngine` makes; a negative control; the pins of `proper-lockfile` and `cross-spawn`), `test/seat/engine-setup-fixture.ts` (the install's fixture, moved out of `test/seat/engine-setup.test.ts`)
- Why: D-203, D-202, D-205, D-055
- Proof: `node --test test/runtime/pi-stores.test.ts` → exit 0 (8/8, skipped 0); `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-144.gate` → exit 0 (2884/2884, tools 722/722); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-144
- Rollback: git revert $(git log --format=%H --grep='^R-144:' adrian-rebuild --)

## 2026-12-05 R-153 `limen init` writes the owner settings it proposes in `limits.json` and `routes.json`
- What: `src/project/setup.ts` (`limits.json` and `routes.json` with the proposals, a `created` line per value, `kept` for a file already there, the new `next`), `src/project/seat.ts` (the registry write keeps its ACL, `REGISTRY_ACL`), `src/atomic-write.ts` (`beforeCommit`), `src/platform/platform.ts` and `src/platform/linux.ts` (the ACL copy), `src/registry.ts` (the `MODULES_HEADER` comment), `templates/spec/vision.md` (line 3), `docs/setup.md`, `docs/seat/agent-setup.md`, `docs/seat/README.md`, `adrian-rebuild/tools/seat-check.mjs` (two cited lines); tests in `test/cli/init.test.ts`, `test/project/seat.test.ts`, `test/atomic-write.test.ts`, `test/runtime/context-message/owner-facing-coordinator.md`
- Why: A-014, A-030, T-03, T-19, D-210, D-214
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-153.gate` → exit 0 (2895/2895, tools 722/722); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-153.fails` → exit 0 (9 of 58 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: measured
- Commit: R-153
- Rollback: git revert $(git log --format=%H --grep='^R-153:' adrian-rebuild --) (the files `limen init` wrote stay in the projects as owner files)

## 2026-12-05 R-155 `limen ticket check` refuses what T-22's rules forbid in a ticket
- What: `src/spec/ticket-rules.ts` (eight rules `ticket.status-line`, `meta-line`, `bare-number`, `progress-marker`, `branch-name`, `too-long`, `title`, `item-count`, outside front matter and code), `src/spec/ticket-check.ts` (the rules for a changed ticket in `planned/` or `active/`; none at spawn), `src/job/criteria.ts`, `src/spec/sections.ts` (`fencedLines`, `headings`), `src/spec/acceptance.ts` (`quoted`), `templates/registers/specs.md` (the checked lines leave, three judgment questions), `docs/jobs.md`, `docs/commands.md`; tests in `test/spec/ticket-rules.test.ts`, `test/cli/ticket.test.ts`, `test/cli/spawn.test.ts`, three references of `test/runtime/context-message/`
- Why: T-22, D-215
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-155.gate` → exit 0 (2916/2916, tools 722/722); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-155.fails` → exit 0 (13 of 139 fail at `HEAD`); `node adrian-rebuild/tools/check.mjs` → exit 0
- Measurement: unmeasured (plan.md → Measurement: M-01, the specs register 352 bytes smaller in each role's context)
- Commit: R-155
- Rollback: git revert $(git log --format=%H --grep='^R-155:' adrian-rebuild --)

## 2026-12-05 R-159 Limen runs every `Check` and the project gate command at a job's end, once per tip, outside its scope
- What: `src/job/criteria-runs.ts` (the run at a done job's tip, one scope per command, the tail in `criteriaRuns`, the sweep's recovery of a lost runner), `src/commands/criteria-run.ts` (the internal `limen criteria <id>`), `src/job/finalize.ts`, `src/job/record.ts`, `src/config.ts`, `src/runtime/launcher.ts`, the migration of records, `limen show`, `docs/jobs.md`; the two citations of `adrian-rebuild/tools/seat-check.mjs` (Decision 15 (a)); tests
- Why: A-031, A-059, A-015, T-03, D-121, D-217
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-159.gate` → exit 0 (2937/2937, tools 722/722); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-159.fails` → exit 0 (27 of 408 fail at HEAD); review PASS in rounds 1 and 2
- Measurement: unmeasured (plan.md → Measurement: M-06, the checks part of the lead time; M-11, a failed run as a round from R-069)
- Commit: R-159
- Rollback: git revert $(git log --format=%H --grep='^R-159:' adrian-rebuild --) (the record migration's reverse: R-159 `ticket.md` → Rollback)

## 2026-12-05 R-163 The egress list holds Claude Code's sign-in hosts
- What: `seat/egress.ts` (`EGRESS_HOSTS` gains `platform.claude.com` and `claude.ai`; the module's and the list's comments name step 6.6), `docs/seat/README.md` → Egress, `test/seat/egress.test.ts`; the two citations of `adrian-rebuild/tools/seat-check.mjs` (Decision 2)
- Why: D-175, D-223 (B2c)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-163.main.gate` → exit 0 (2937/2937, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-163.fails` → exit 0 (1 of 20 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the egress itself: `## Deployment` 6.6 installs the proxy, reads its refused lines and runs block `egress`)
- Commit: R-163
- Rollback: git revert $(git log --format=%H --grep='^R-163:' adrian-rebuild --); on the seat, the install again and a restart of both egress units

## 2026-12-06 R-160 One registry of limits in code, generated into the docs, with T-10's check over `templates/`
- What: `src/limit-registry.ts` (new: `LIMITS`, 92 entries with value, unit, places, reason, source, owner key and test; `limitValue`, `limitMilliseconds`, `limitTable`); every enforcing place in `src/`, `hook/` and `seat/` reads its value from its entry (the help texts, `GROUP_TIMEOUT_SHORT` and `jobToken` too); `docs/setup.md` → `### Limit registry` (generated table); `test/limit-registry.test.ts` (new: the docs equal the table, each place reads its entry in code, each entry's test exists); `test/templates.test.ts` (T-10's check of every bound number in `templates/`, `<!-- limit: … -->` and `<!-- judgment -->` marks; the files `limen init` copies listed instead, Decision 6); marks in 11 package templates; new tests of cuts, warnings and windows in 30 test files, 10 of them new; `adrian-rebuild/tools/seat-check.mjs` (citations the change moved, Decision 9)
- Why: T-10, T-25, D-217 (3); A-100 found on the way (D-225)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-160.gate` → exit 0 (2994/2994, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-160.fails` → exit 0 (9 of 698 fail at HEAD, one of them measured as A-100); review PASS in round 3
- Measurement: unmeasured (plan.md → Measurement: M-01, the marks add nothing to a role's fixed context in a project; M-13's budgets pass unchanged)
- Commit: R-160
- Rollback: git revert $(git log --format=%H --grep='^R-160:' adrian-rebuild --)

## 2026-12-06 R-161 A spawn's wait for the wrapper's handshake names its cause, and holds under load
- What: `src/job/spawning.ts` (`waitForHandshake` fixes its cause, the bound or the wrapper's end, before Limen's own TERM, and names it in the error and the job's failure; the bound as an optional argument for tests); `test/job/spawning.test.ts` (three `WRAPPER_NOT_READY` tests); `outcome.md` → Cause (five runs of 23 test files at Node's default concurrency, no `WRAPPER_NOT_READY`, so `HANDSHAKE_MS` stays 10 s); `adrian-rebuild/audit.md` (A-100's evidence from those runs)
- Why: A-099, D-218, D-221 (1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-161.gate` → exit 0 (2997/2997, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-161.fails` → exit 0 (2 of 8 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, the seat's `launch` failures, whose detail now names the bound or the wrapper's end)
- Commit: R-161
- Rollback: git revert $(git log --format=%H --grep='^R-161:' adrian-rebuild --)

## 2026-12-06 R-162 The review and the wake wait for Limen's runs: the review spawn refused until they pass, the wake held while they run
- What: `src/job/criteria.ts` (`requirePassedRun`: `CRITERIA_FAILED`, `CRITERIA_PENDING`, `CRITERIA_NOT_RUN` in a review spawn's validate), `src/job/spawning.ts`, `src/job/unlanded.ts`, `src/registry.ts` (the three codes under spawn); `src/job/wake-delivery.ts` (`completionOwed` holds a wake while the run is `pending`) and `hook/wake.ts`; `src/job/wake-text.ts` (`criteriaLine` for the wake, IDs and counts only, `criteriaLineWithReason` for `limen show` and the refusals), `src/job/listing.ts`, `src/job/criteria-runs.ts`, `src/job/criteria-output.ts`, `src/job/record.ts`; `src/runtime/wrapper.ts` (a reviewer of a candidate with judgments hears "write your verdict and the judgments now."); `templates/reviewer.md` (the full-checks sentence out) and the reviewer's reference files; `docs/jobs.md`, `docs/commands.md`; tests in `test/cli/spawn.test.ts`, `test/cli/show.test.ts`, `test/hook/wake.test.ts`, `test/job/wake-text.test.ts`, `test/registry.test.ts`, `test/runtime/wrapper.test.ts`
- Why: A-031 (7), (8), A-059, A-008, D-121, D-219
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-162.gate` → exit 0 (3011/3011, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-162.fails` → exit 0 (14 of 243 fail at HEAD); review PASS in rounds 1 and 2
- Measurement: unmeasured (plan.md → Measurement: M-06, the time a review waits for the run and a wake is held; M-13, the reviewer's message one sentence shorter)
- Commit: R-162
- Rollback: git revert $(git log --format=%H --grep='^R-162:' adrian-rebuild --)

## 2026-12-06 R-157 `limen ticket new --survey` writes a survey ticket's criteria
- What: `src/registry.ts` (`ticket new --survey`), `src/commands/ticket.ts`, `src/spec/ticket-folders.ts` (the two criteria by `criterionLine`); `src/job/criteria-runs.ts` (the gate is not run when the branch's change from its merge base with `main` touches only `spec/`, reason `AC-gate not run: the change touches only spec/`), `src/project/git.ts` (`mergeBase`); `src/old-names.ts`; `templates/registers/specs.md`, `templates/worker.md`, `templates/manual.md` and the six reference files of the context message; `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`; tests in `test/cli/ticket.test.ts`, `test/job/criteria-runs.test.ts`, `test/cli/old-names.test.ts`, `test/help.test.ts`
- Why: T-34 (2), D-214, D-215, D-224 (2), (3), (6)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-157.gate` → exit 0 (3023/3023, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-157.fails` → exit 0 (16 of 124 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-06, a survey's run no longer waits for the gate; M-05, the coordinator's use of survey tickets)
- Commit: R-157
- Rollback: git revert $(git log --format=%H --grep='^R-157:' adrian-rebuild --)

## 2026-12-06 R-156 A hook on `main` refuses a commit no Limen command made and a rewrite of `main`
- What: `src/project/main-guard.ts` (new: the `reference-transaction` hook's text, its install and its state); `src/config.ts` (`LIMEN_SESSION` in `COORDINATOR_SETS` and `JOB_SETS`, `LIMEN_MAIN_BY` only in the env of the git calls that move `main`); `src/project/git.ts` (`mergeCommit`, `moveHead`) and every command that moves `main` (`src/job/landing.ts`, `src/spec/lanes.ts`, `src/spec/ticket-moves.ts`, `src/spec/ticket-migration.ts`, `src/spec/ticket-folders.ts`, `src/project/main-move.ts`, `src/project/replaying.ts`, `src/runtime/hold-step.ts`, `src/runtime/owner-step.ts`); `src/project/setup.ts`, `src/job/migration.ts` (install at `limen init` and `limen migrate`), `src/project/summary.ts` (`limen status`), `src/project/leftovers.ts`; `src/project/coverage-rule.ts`, `src/project/published-copy.ts`, `seat/alerts.ts`, `seat/owner-channel.ts` (`publish:diverged`); `src/registry.ts`, `src/limit-registry.ts`, `src/old-names.ts`, `src/project/owner-files.ts`; `templates/manual.md`; `docs/setup.md`, `docs/commands.md`, `docs/seat/README.md` (Repair of a diverged main); `adrian-rebuild/tools/seat-check.mjs` (two citations, D-226); tests in `test/project/main-guard.test.ts` (new) and 16 other files
- Why: T-22 (3), T-34 (4), D-182, D-214, D-215, D-224 (1), (6), A-029
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-156.gate` → exit 0 (3064/3064, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-156.fails` → exit 0 (28 of 397 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-05, the coordinator no longer commits by hand; M-10, the hook's cost in the gate's time; the seat check of D-215 (3))
- Commit: R-156
- Rollback: git revert $(git log --format=%H --grep='^R-156:' adrian-rebuild --) (the hook files `limen init` and `limen migrate` wrote stay in the projects until removed by hand)

## 2026-12-06 R-066 The board is generated by every command that changes tickets, and by `limen spec fix`
- What: `src/spec/board.ts` (one generator of the whole board: Milestone, Now, Next, Proven, Dropped, lines within 100 characters), `src/spec/spec-fix.ts` and `src/commands/spec.ts` (new: `limen spec fix`), `src/spec/lanes.ts` (every `commitOnHead` commit carries the board, added after `pre-commit`; refusals of an uncommitted or a prose board), `src/spec/ticket-moves.ts`, `src/spec/ticket-folders.ts`, `src/spec/ticket-migration.ts`, `src/spec/ticket-rules.ts`, `src/spec/ticket-check.ts`, `src/spec/front-matter.ts` (`milestone:`), `src/spec/tickets.ts`, `src/spec/series.ts`, `src/spec/board-jobs.ts`, `src/commands/board-view.ts`, `src/commands/ticket.ts`; `src/project/coverage-rule.ts`, `src/project/git.ts`, `src/project/setup.ts`; `src/registry.ts`, `src/old-names.ts` (`board --write` exits 2), `src/limit-registry.ts`, `src/config.ts` (`spec fix` in `MAIN_MOVERS`); `hook/communication.ts` (the digest's headings, the 120-line advisory out); `templates/manual.md`, `templates/spec/build.md` (deleted); `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`, `docs/seat/README.md`; `adrian-rebuild/tools/seat-check.mjs` (citations, Change 11); tests in `test/spec/board-view.test.ts` and `test/cli/board.test.ts` (new) and 16 other files
- Why: T-23, A-045, A-072, T-18, T-10, §6, D-224 (4), (5), (6)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-066.gate` → exit 0 (3098/3098, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-066.fails` → exit 0 (48 of 551 fail at HEAD); review PASS in rounds 1 and 2
- Measurement: unmeasured (plan.md → Measurement: M-01, the coordinator's context on the seat, its reference 806 bytes smaller; M-04, the digest's effect on cache writes after a land)
- Commit: R-066
- Rollback: git revert $(git log --format=%H --grep='^R-066:' adrian-rebuild --)

## 2026-12-06 R-164 `limen migrate` writes the generated board and prints the old prose sections
- What: `src/spec/board-migration.ts` (new: the board step of `limen migrate`, which prints each old prose section whole with the commit that holds it and commits the generated board, trailer `Limen-Command: migrate board`; `--dry-run` writes nothing), `src/job/migration.ts`, `src/spec/lanes.ts` (`boardEditRefusal`; the words for an edit of an old board), `src/spec/board.ts`, `src/registry.ts`; `docs/commands.md`, `docs/jobs.md`, `docs/seat/README.md`; `adrian-rebuild/plan.md` → `## Deployment` 6.4; tests in `test/cli/migrate.test.ts`, `test/spec/board-view.test.ts`
- Why: T-23, A-045, T-38, D-224 (5), (6)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-164.gate` → exit 0 (3112/3112, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-164.fails` → exit 0 (15 of 90 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-164
- Rollback: git revert $(git log --format=%H --grep='^R-164:' adrian-rebuild --) (a project's board commit is reverted with `git revert` of that commit)

## 2026-12-06 R-165 `ticket check` and land refuse a board that differs from the generated one; the keeper is cut
- What: `src/spec/ticket-check.ts` and `src/job/landing.ts` (`BOARD_DIFFERS` on `main`'s board, `BRANCH_CHANGES_BOARD` for a job branch that changes `spec/build.md`, both in land's validate), `src/spec/board.ts` (`boardDiffers`), `src/spec/spec-fix.ts`; the keeper cut: `src/commands/keeper.ts`, `templates/keeper.md`, `templates/modules/picture/keeper.md`, `templates/modules/group/keeper.md`, `test/cli/keeper.test.ts`, `test/s6-keeper.test.ts` and the keeper's two context-message references deleted by `git rm`, the role, its route, init's proposal and `SPECS_ROLES` out, `limen keeper` exits 2 naming `limen spec fix` (`src/registry.ts`, `src/old-names.ts`, `src/runtime/roles.ts`, `src/project/routes.ts`, `src/project/setup.ts`, `src/runtime/context-message.ts`, `src/runtime/wrapper.ts` and others); `src/project/owner-drift.ts` (`limen migrate` names a `keeper` route key); texts in `templates/manual.md`, `templates/worker.md`, `docs/`, `CONTRIBUTING.md`; `adrian-rebuild/tools/test-context-size.mjs` (the keeper's row, Change 6); `adrian-rebuild/plan.md` → `## Deployment` 6.1 and 6.4; tests in 18 files, `test/plant.ts` among them
- Why: T-23, A-072, A-045, T-18, D-224 (5), (6)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-165.gate` → exit 0 (3109/3109, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-165.fails` → exit 0 (28 of 677 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-05, the coordinator's land with the board checked; M-13, the roles' messages without the keeper)
- Commit: R-165
- Rollback: git revert $(git log --format=%H --grep='^R-165:' adrian-rebuild --) (the keeper and its files come back with the revert)

## 2026-12-06 R-168 The T-10 width test of `limen status` holds at any checkout path
- What: `test/cli/status.test.ts` (the T-10 test of an open question runs `limen status` with the alerts' timer active, so no line names the checkout's path); `src/` unchanged
- Why: A-100, D-225
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-168.gate` → exit 0 (3109/3109, tools 745/745); `node --test test/cli/status.test.ts` → exit 0 (49/49); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-168.fails test/cli/status.test.ts` → exit 1 as expected (49 of 49 pass at the gate's long path, where the reproduction at `d2bbdaaf` failed this test); review PASS in round 1
- Measurement: measured
- Commit: R-168
- Rollback: git revert $(git log --format=%H --grep='^R-168:' adrian-rebuild --)

## 2026-12-06 R-166 `limen ticket renumber` moves a ticket to a free number
- What: `limen ticket renumber <FNNN> <FMMM>` (`src/registry.ts`, `src/commands/ticket.ts`, `src/spec/ticket-moves.ts`; `src/spec/lanes.ts` → `folderMoveEntries`; `src/spec/series.ts` → `takenNumbers`, `nextFreeCode`; `src/project/coverage-rule.ts`; `src/config.ts` → `MAIN_MOVERS`; `src/parser.ts`); the duplicate refusal over the merge's tickets with the renumber or the job's continuation as its fix (`src/spec/ticket-check.ts`), `ticket commit`'s refusal names the free number; `adrian-rebuild/tools/seat-check.mjs` (a citation of `src/config.ts`); `docs/commands.md`; tests in `test/cli/ticket.test.ts`, `test/cli/land-refusals.test.ts`, `test/operation.test.ts`, `test/project/coverage-rule.test.ts`, `test/project/main-guard.test.ts`, `test/registry.test.ts`, `test/help.test.ts`
- Why: A-045, D-224 (5), (6)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-166.gate` → exit 0 (3130/3130, tools 745/745); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-166.fails` → exit 0 (28 of 229 fail at HEAD); review PASS in round 2 after one round of fixes
- Measurement: unmeasured (plan.md → Measurement: M-05, the coordinator's use of the duplicate refusal's fix)
- Commit: R-166
- Rollback: git revert $(git log --format=%H --grep='^R-166:' adrian-rebuild --) (a renumbered ticket keeps its new number)

## 2026-12-06 R-170 A review's detached worktree passes the hook on `main`
- What: the hook on `main` judges only lines of `refs/heads/main`, so another worktree's `HEAD` (a review's or a criteria run's detached worktree) and a detached `HEAD` pass a session's process (`src/project/main-guard.ts` → `mainGuardText`); tests in `test/project/main-guard.test.ts`, `test/job/spawning.test.ts`, `test/cli/migrate.test.ts` with a0.6.0's hook text as a fixture (`test/cli/migrate/reference-transaction-a0.6.0`)
- Why: A-101, D-233
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-170.gate` → exit 0 (3135/3135, tools 773/773); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-170.fails …` → exit 0 (4 of 112 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, no review fails at launch with `GIT_FAILED` after `## Deployment` 6.8)
- Commit: R-170
- Rollback: git revert $(git log --format=%H --grep='^R-170:' adrian-rebuild --) (+ `limen migrate` in each project after the previous tag's deployment)

## 2026-12-07 R-169 `copiedText` refuses a path that a symbolic link leads through
- What: `copiedText` (`src/project/published-copy.ts`) looks at each part of the path with `lstat` from the copy's tree down and refuses with BAD_DATA a link at any part, a last part that is no regular file, an absolute path and a `..` part, so a ticket's criteria, `limen ask --rule` and `limen answer`'s quote read only text the published tree holds; tests in `test/project/published-copy.test.ts`, `test/cli/spawn.test.ts`, `test/cli/answer.test.ts`
- Why: A-011, D-092, D-230
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-169.gate` → exit 0 (3143/3143, tools 781/781); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-169.fails …` → exit 0 (6 of 115 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-169
- Rollback: git revert $(git log --format=%H --grep='^R-169:' adrian-rebuild --)

## 2026-12-07 R-172 The agents' account resolves no name but through the proxy
- What: `seat/egress.ts` installs a system bus policy (`/etc/dbus-1/system.d/limen-egress.conf`) that denies the agents' account `org.freedesktop.resolve1`, and a third unit, `limen-egress-resolver.service`, bound to systemd-resolved and ordered before `systemd-user-sessions.service`, that takes the agents' uid's rights on resolved's varlink socket by ACL at each start of resolved; uninstall removes both; `adrian-rebuild/tools/seat-check.mjs` block `egress` checks resolvectl, busctl, varlinkctl and getent as the account and the unit and the ACL as root; `docs/seat/README.md` → Egress; tests in `test/seat/egress.test.ts`, `adrian-rebuild/tools/test-seat-check.mjs`
- Why: A-103, D-234
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-172.gate` → exit 0 (3154/3154, tools 797/797); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-172.fails test/seat/egress.test.ts` → exit 0; review PASS in rounds 1 and 2
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the egress itself: `## Deployment` 7.6 runs `install` again and block `egress`)
- Commit: R-172
- Rollback: git revert $(git log --format=%H --grep='^R-172:' adrian-rebuild --) (+ on the seat `node /opt/limen/seat/egress.ts uninstall`, then `install` of the earlier tag)

## 2026-12-07 R-175 The coordinator's start refuses a pane without the proxy names while the egress rule is installed
- What: `seat/coordinator.ts` checks, right after the system requirements and before any folder is read, that while root's egress rules file exists the shell holds every name of `PROXY_NAMES` (exported from `src/config.ts`), else `PROXY_NAMES_MISSING` (exit 4) naming the missing names and the file, next `exec bash -l` and the start again; `docs/seat/README.md` and `docs/setup.md`; tests in `test/seat/coordinator.test.ts`
- Why: A-106, D-234
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-175.gate` → exit 0 (3159/3159, tools 797/797); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-175.fails test/seat/coordinator.test.ts` → exit 0 (3 of 43 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the start's refusal: `## Deployment` 7.8)
- Commit: R-175
- Rollback: git revert $(git log --format=%H --grep='^R-175:' adrian-rebuild --)

## 2026-12-07 R-173 A coordinator reads a failed check's log through the proxy
- What: `seat/egress.ts` lists `results-receiver.actions.githubusercontent.com` and holds one pattern, `productionresultssa<1–3 digits>.blob.core.windows.net` (`EGRESS_HOST_PATTERNS`), with `listedHost` deciding for `seat/egress-proxy.ts`, whose refusals keep their order and words; `docs/seat/README.md` → Egress; tests in `test/seat/egress.test.ts`, `test/seat/egress-proxy.test.ts`
- Why: A-104, D-234
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-173.gate` → exit 0 (3162/3162, tools 797/797); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-173.fails test/seat/egress.test.ts test/seat/egress-proxy.test.ts` → exit 0; review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10; no metric covers the egress itself: `## Deployment` 7.7 reads a failed check's log and the proxy's journal)
- Commit: R-173
- Rollback: git revert $(git log --format=%H --grep='^R-173:' adrian-rebuild --) (+ `systemctl restart limen-egress.service` on the seat after the earlier tag's deployment)

## 2026-12-07 R-171 The end of a job whose worktree was never made records that, not a missing git
- What: `src/project/git.ts` (`git`) refuses a working folder that does not exist with `GIT_FAILED` before it starts git, with no retry and no fallback git, so `MISSING_TOOL` means git alone; `src/job/finalize.ts` (`countedCommits`) records a missing worktree as the commit count's side failure; tests in `test/job/finalize.test.ts`, `test/project/git.test.ts`
- Why: A-102, D-234
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-171.gate` → exit 0 (3165/3165, tools 798/798); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-171.fails test/job/finalize.test.ts test/project/git.test.ts` → exit 0 (3 of 39 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-171
- Rollback: git revert $(git log --format=%H --grep='^R-171:' adrian-rebuild --)

## 2026-12-07 R-174 The guard judges a call that is one limen command as that command, its quoted arguments as data
- What: `src/runtime/mistake-guard.ts`: one predicate `oneLimenCall` (one simple command, it runs limen, no substitution in the text), shared by `callTimeout` and `sleepRefusal`, which passes such a call before it reads any sleep, so a spawn whose quoted task names a wait is no longer refused; M-05 keeps its definition; tests in `test/runtime/mistake-guard.test.ts`; `docs/setup.md` names the exemption
- Why: A-105, D-234
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-174.gate` → exit 0 (3168/3168, tools 798/798); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-174.fails test/runtime/mistake-guard.test.ts` → exit 0 (1 of 25 fails at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-174
- Rollback: git revert $(git log --format=%H --grep='^R-174:' adrian-rebuild --)

## 2026-12-07 R-176 Each step of a coordinator's and a job's start is timed on the seat
- What: `src/runtime/start-times.ts` (new: a process mark per hook, the start times); the eight hooks of `hook/` mark their start first; `src/runtime/pi-api.ts` (`appendEntry`); `hook/communication.ts` appends one `limen-start-times` entry at Pi's start, its failure kept like the price capture's; `adrian-rebuild/tools/seat-check.mjs` 5.10 prints the steps of each start; `docs/setup.md`; tests in `test/runtime/start-times.test.ts`, `test/runtime/hook-set.test.ts`, `test/hook/communication.test.ts`, `test/runtime/pi-contract.test.ts`, `adrian-rebuild/tools/test-seat-check.mjs`, the fake engine's `appendEntry`
- Why: A-107, D-234
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-176.gate` → exit 0 (3176/3176, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-176.fails test/runtime/start-times.test.ts test/hook/communication.test.ts test/runtime/hook-set.test.ts` → exit 0 (3 of 6 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-06; no metric names a start's own steps: `## Deployment` 7.9 reads the steps 5.10 prints)
- Commit: R-176
- Rollback: git revert $(git log --format=%H --grep='^R-176:' adrian-rebuild --)

## 2026-12-07 R-069 Review rounds per ticket and their limit
- What: `src/job/rounds.ts` (new: a ticket's rounds counted by its number from live and archived records, a review with a verdict or a failed run not copied; `ROUNDS_SPENT` at `maxReviewRounds`; an unreadable record ends the count with `BAD_DATA` and the step to set it aside); `src/job/spawning.ts`, `src/job/continuation.ts` (refusal before any write, the job's `round`, a quota resume keeping its parent's round), `src/job/record.ts`, `src/job/creation.ts`, `src/job/view.ts`, `src/job/wake-text.ts` (the header's `Round: n of N`), `src/job/listing.ts`, `src/limit-registry.ts` (`review-rounds`), `src/project/limits.ts` (`maxReviewRounds`), `src/registry.ts`; `templates/manual.md` (the round rule now states what code does); `docs/jobs.md`, `docs/commands.md`, `docs/setup.md`; tests in `test/job/rounds.test.ts`, `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/job/wake-text.test.ts`, `test/limit-registry.test.ts`, `test/templates.test.ts` and others
- Why: A-015, T-24, D-235
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-069.gate` → exit 0 (3200/3200, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-069.fails test/job/rounds.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/job/wake-text.test.ts test/templates.test.ts` → exit 0 (6 of 41 fail at HEAD); review PASS in rounds 1 and 2
- Measurement: unmeasured (plan.md → Measurement: M-11; rounds per ticket in `limen stats` come with R-138)
- Commit: R-069
- Rollback: git revert $(git log --format=%H --grep='^R-069:' adrian-rebuild --)

## 2026-12-07 R-070 Limen files a review's verdict on `main`
- What: `src/job/filing.ts` (new: `dueFiling` in a reviewer's `done` transition when its review has a verdict and its record a ticket and a round; the filer under `.limen/ticket-lanes`, refusing a checkout not on `main`, writing `review-<round>.md`, or `review-<round>-<token>.md` for a second reviewer of the round, with a header from the record and the reply, one `commitOnHead` commit with `Limen-Command: file-review FNNN`; the sweep's one restart of a lost runner, then `not filed`); `src/commands/file-review.ts` (new, the internal `limen file-review`), `src/registry.ts`; `src/job/record.ts` (the field `filing`, its one writer, `FILING_OUTSIDE_END`), `src/job/finalize.ts`, `src/runtime/sweeping.ts`, `src/job/criteria-runs.ts` (the runner's grace and starts shared); `src/project/coverage-rule.ts` and `src/config.ts` (the covering command and mover `file-review`); `src/job/wake-delivery.ts` (the wake waits for a pending filing), `src/job/wake-text.ts` (`Filed:`), `src/job/listing.ts`, `src/job/view.ts`; `src/job/criteria.ts`, `src/project/git.ts` (a commit of review files only makes no spawn wait); `src/spec/lanes.ts`, `src/spec/ticket-moves.ts` (`headFolders` moved); `templates/manual.md`, `templates/reviewer.md` (no hand filing), `templates/judge.md`, `templates/researcher.md` (marks to R-078); `docs/jobs.md`, `docs/commands.md`, `docs/seat/README.md`; tests in `test/job/filing.test.ts`, `test/cli/sweep.test.ts`, `test/project/coverage-rule.test.ts`, `test/project/main-guard.test.ts`, `test/job/wake-delivery.test.ts`, `test/job/wake-text.test.ts`, `test/cli/show.test.ts`, `test/cli/spawn.test.ts`, `test/job/record.test.ts` and others
- Why: A-035, D-236
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-070.gate` → exit 0 (3222/3222, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-070.fails test/job/filing.test.ts test/cli/sweep.test.ts test/project/coverage-rule.test.ts test/job/wake-delivery.test.ts test/job/wake-text.test.ts test/cli/spawn.test.ts` → exit 0 (8 of 160 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-03, M-05; the coordinator's turns no longer spent on hand filing)
- Commit: R-070
- Rollback: git revert $(git log --format=%H --grep='^R-070:' adrian-rebuild --)

## 2026-12-07 R-072 `limen decide`: owner decisions with a checked quote, a scope and a lifetime
- What: `src/owner/decisions.ts` (new: the one store of owner decisions, immutable `.limen/decisions/D-NNN.json` written once under a lock, the state derived from the date, the ticket's close, `--supersedes` and `--revokes`, the status lines, the operation of `limen decide`), `src/commands/decide.ts` (new), `src/registry.ts`; `src/job/usage.ts` (the one owner-message function `ownerText`, a Pi entry of role `user`, and the owner's words of a session file), `hook/wake.ts` (the owner's turn through it); `src/project/summary.ts` (active decisions in `limen status`), `src/old-names.ts` (`rule` names `limen decide`); `templates/manual.md`; `docs/commands.md`, `docs/jobs.md`; tests in `test/cli/decide.test.ts`, `test/job/usage.test.ts`, `test/cli/status.test.ts`, `test/cli/old-names.test.ts`, `test/help.test.ts` and the coordinator's context-message golden
- Why: A-034, T-05, T-16, T-42, D-237
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-072.gate` → exit 0 (3246/3246, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-072.fails test/cli/decide.test.ts test/job/usage.test.ts test/cli/status.test.ts` → exit 0 (22 of 72 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-08)
- Commit: R-072
- Rollback: git revert $(git log --format=%H --grep='^R-072:' adrian-rebuild --)

## 2026-12-07 R-067 The job label is built by code
- What: `src/job/label.ts` (new: the one builder `jobLabel`, `<title> · <role word> r<round> · FNNN` within `label-characters`, 40, or `<first line> · <role word>` for a job of no ticket), `src/word-cut.ts` (new: `fitted` and `width`, moved from `src/spec/board.ts`); `src/job/spawning.ts` and `src/job/continuation.ts` (labels built after the criteria and the round; `--label` and its defaults, `warnLabel` and `TITLE_TWICE` gone, `TASK_TWICE`), `src/job/criteria.ts` (the title from the published copy), `src/runtime/resuming.ts` (no ` · resume N`), `src/job/job.ts` and `src/job/group-rounds.ts` (ticket-number patterns through `src/spec/ticket-number.ts`); `src/registry.ts`, `src/old-names.ts`, `src/parser.ts` (`--label` removed on `spawn` and `continue`, exit 2; `status --ticket FNNN`), `src/limit-registry.ts`, `src/project/summary.ts`, `src/commands/spawn.ts`, `src/commands/continue.ts`, `src/commands/status.ts`; `src/runtime/coordinator-session.ts` (`coordinatorTabName`), `seat/coordinator.ts`, `hook/wake.ts` (the coordinator's tab stem is the project folder's name); `templates/manual.md` ("## Tabs" out, `--label` out of the loop, marks to R-182), `templates/modules/research/manual.md`; `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`, `docs/herdr-status.md`, `docs/seat/agent-setup.md`; tests in `test/job/label.test.ts` (new) and 21 test files that passed `--label` or read labels, the coordinator's context-message golden and T-09's budget (11,832 → 8,516)
- Why: T-24, T-25, T-10, D-179, D-238
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-067.gate` → exit 0 (3263/3263, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-067.fails test/job/label.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/status.test.ts test/hook/wake.test.ts` → exit 0 (14 of 249 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-01; Herdr's tabs on the seat, step 7.4)
- Commit: R-067
- Rollback: git revert $(git log --format=%H --grep='^R-067:' adrian-rebuild --)

## 2026-12-07 R-075 `needs-adam` keys become open request records
- What: `src/spec/ticket-migration.ts` (the tickets step of `limen migrate` takes the `needs-adam` pair out of every lane's tickets, opens one request per planned or active ticket's pair before its one commit, skips a request whose question and day exist, and names kept requests on a failed commit), `src/job/migration.ts` (the step's run), `src/owner/question-changes.ts` (`writeQuestion`, the one write of a question file, and `openRequests`), `src/spec/front-matter.ts` and `src/spec/tickets.ts` (the keys cut), `src/picture/picture-model.ts` (no `needs-adam` pins); `templates/modules/picture/specs.md`, `templates/modules/picture/worker.md`, `templates/picture/CONTRACT.md`; `docs/picture.md`, `docs/jobs.md`, `docs/commands.md`; tests in `test/spec/ticket-migration.test.ts`, `test/cli/status.test.ts`, `test/spec/front-matter.test.ts`, `test/u1-ticket-diagnostics.test.ts` and the worker-picture golden
- Why: T-21, T-05, T-12, T-38, D-239, D-240
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-075.gate` → exit 0 (3284/3284, tools 800/800, after one fix of the T-38 snapshot scan); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-075.fails test/spec/ticket-migration.test.ts test/cli/status.test.ts test/spec/front-matter.test.ts` → exit 0 (20 of 145 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-075
- Rollback: git revert $(git log --format=%H --grep='^R-075:' adrian-rebuild --)

## 2026-12-07 R-145 Each ticket keeps the times of its life and an optional estimate fixed when it is made
- What: `src/spec/front-matter.ts` and `src/spec/tickets.ts` (the key `estimate`, `<n>h` or `<n>d`), `src/spec/ticket-folders.ts`, `src/commands/ticket.ts` and `src/registry.ts` (`limen ticket new --estimate`), `src/spec/ticket-check.ts` and `src/spec/ticket-rules.ts` (`keptEstimate`, the error `ticket.estimate-fixed` in `ticket commit`, a start from a hand move, `ticket check` and land), `src/spec/ticket-moves.ts` (`ticket commit` refuses a hand-made folder in `active/` that HEAD holds in no lane, `TICKET_MOVED`), `src/job/record.ts`, `src/owner/question-changes.ts`, `src/commands/ask.ts`, `src/spec/lanes.ts` and `src/owner/decisions.ts` (a question's optional `ticket`, `limen ask --ticket FNNN` for the coordinator, one open-ticket check shared with `decide`), `src/spec/ticket-migration.ts` (the requests from `needs-adam` pairs carry `ticket`); `docs/jobs.md`, `docs/commands.md`; tests in `test/spec/front-matter.test.ts`, `test/cli/ticket.test.ts`, `test/cli/ask.test.ts`, `test/job/record.test.ts`, `test/spec/ticket-migration.test.ts`, `test/help.test.ts`, `test/u1-ticket-diagnostics.test.ts`
- Why: D-204, T-40, T-37, T-22, D-241
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-145.gate` → exit 0 (3312/3312, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-145.fails test/spec/front-matter.test.ts test/cli/ticket.test.ts test/cli/ask.test.ts test/job/record.test.ts test/spec/ticket-migration.test.ts` → exit 0 (28 of 291 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-06, M-08; their readers are R-076 and R-146)
- Commit: R-145
- Rollback: git revert $(git log --format=%H --grep='^R-145:' adrian-rebuild --) (a project that wrote an `estimate:` or a question's `ticket` removes them first, `ticket.md` → Rollback)

## 2026-12-07 R-177 A re-review keeps its candidate and criteria, and a `met` outside a scope carries over
- What: `src/job/carry-over.ts` (new: `carriedJudgments`, the one decision of a carry-over), `src/job/continuation.ts` (a reviewer's continuation takes its parent's candidate, ticket, criteria, their commit and carried IDs, and reads no criteria), `src/job/criteria.ts`, `src/job/spawning.ts` (the carry-over held at a review's spawn, the task's carried lines), `src/job/finalize.ts` (carried IDs answered `met` in `review.answers`), `src/job/record.ts` (the field `carried`, `startOrder`), `src/job/rounds.ts` (`ticketJobRecords`), `src/job/unlanded.ts`, `src/job/creation.ts`; `adrian-rebuild/taste.md` and `adrian-rebuild/taste-digest.md` (T-06: `AC-tests` keeps no scope); tests in `test/cli/continue.test.ts`, `test/cli/spawn.test.ts`, `test/job/finalize.test.ts`, `test/job/record.test.ts`
- Why: A-015, T-06, D-235, R-064 Decisions 3 and 12 (7)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-177.gate` → exit 0 (3332/3332, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-177.fails test/cli/continue.test.ts test/cli/spawn.test.ts test/job/finalize.test.ts test/job/record.test.ts` → exit 0 (13 of 262 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-07, M-11)
- Commit: R-177
- Rollback: git revert $(git log --format=%H --grep='^R-177:' adrian-rebuild --) (a project that ran a review after the deploy sets records with `carried` aside first, `ticket.md` → Rollback)

## 2026-12-07 R-184 A landable job in the test plant
- What: `test/plant.ts` (new `landable(p, id)`: a passed run at a finished job's tip and a PASS reviewer at it, built with Limen's own `reviewCriteria`, `reviewVerdict`, `dueFiling`, `jobLabel` and `makeJobId`), `test/plant.test.ts` (its five tests); the helper before each land a test expects to pass its conditions in `test/cli/land.test.ts`, `test/cli/land-refusals.test.ts`, `test/job/landing.test.ts`, `test/cli/sweep.test.ts`, `test/cli/replay.test.ts`, `test/project/main-guard.test.ts`; no `src/` change
- Why: D-243 (1), T-28, T-38 (the ground of R-071's land conditions, A-012, A-013)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-184.gate` → exit 0 (3337/3337, tools 800/800); `git diff --quiet HEAD -- src hook seat bin templates docs` → exit 0; review PASS in round 1
- Measurement: measured
- Commit: R-184
- Rollback: git revert $(git log --format=%H --grep='^R-184:' adrian-rebuild --)

## 2026-12-07 R-071 `limen land` passes only on code-checked conditions
- What: `src/job/land-conditions.ts` (new: land's one module of record conditions, `landReading` through land's validate view and `landReadingSync` for R-185's wake: the run at the held tip, the newest review on the branch, every Judgment `met`; codes `RUN_NOT_PASSED`, `NO_REVIEW`, `REVIEW_FAILED`, `NO_VERDICT`, `REVIEW_NOT_AT_TIP`, `JUDGMENT_NOT_MET`), `src/job/spec-only.ts` (new: the spec-only rule from `criteria-runs.ts` and `countsAsPassed`, shared by land and a review's spawn), `src/job/criteria-output.ts` (`failedRunText`), `src/job/landing.ts` (`mergeChecks` reads the module after `HELD_COMMIT`; tickets closed from the record's `ticket` only), `src/job/criteria.ts`, `src/job/criteria-runs.ts`, `src/job/rounds.ts`, `src/registry.ts`, `docs/commands.md`, `docs/jobs.md`; tests in `test/job/land-conditions.test.ts` (new), `test/cli/land.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/spawn.test.ts`, `test/job/landing.test.ts`, `test/project/main-guard.test.ts`
- Why: A-012, A-013 (G3, G4: V1–V3), A-031 (4), (7), (8), D-224 (2), (3), D-230, D-152, D-243 (2) and its readings, T-06, T-25, T-34 (2), T-38, T-40
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-071.gate` → exit 0 (3376/3376, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-071.fails test/job/land-conditions.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts` → exit 0 (11 of 78 fail at HEAD); review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-08, M-05; seat step 7.5)
- Commit: R-071
- Rollback: git revert $(git log --format=%H --grep='^R-071:' adrian-rebuild --)

## 2026-12-08 R-178 `limen escalate` and the owner's resolution
- What: `src/owner/escalation.ts` and `src/commands/escalate.ts` (new: `limen escalate FNNN` with four checked parts, a coordinator's question of kind `escalation`; `ESCALATION_PARTS`, `ROUNDS_LEFT`, `TICKET_CLOSED`, `ESCALATED`, `NOT_COORDINATOR`), `src/runtime/escalation-step.ts` (new: the sweep's step that applies the owner's `round` or `abandon`, finishing a cut `abandon`), `src/job/record.ts` (kind `escalation`, the four texts, `resolved`), `src/owner/questions.ts` and `src/owner/question-changes.ts` (one reader of the question files; `QUESTION_ESCALATION`; `resolveEscalation`), `src/job/rounds.ts` (a ticket's limit adds its escalations resolved by `round`; `ROUNDS_SPENT`'s `next` null), `src/job/continuation.ts` (`REVIEW_GIVEN`), `src/project/project-wake.ts` (kind `escalation`, the wake's `key`), `src/project/published-copy.ts` (the escalation record, written exclusively), `seat/owner-channel.ts` (actions `round` and `abandon`), `seat/alerts.ts`, `src/runtime/sweeping.ts`, `src/job/wake-text.ts`, `hook/wake.ts`, `src/registry.ts`, `src/limit-registry.ts`, `templates/manual.md`, `docs/commands.md`, `docs/jobs.md`, `docs/seat/README.md`, `docs/setup.md`; tests in `test/cli/escalate.test.ts` and `test/runtime/escalation-step.test.ts` (new), `test/cli/answer.test.ts`, `test/cli/continue.test.ts`, `test/cli/status.test.ts`, `test/cli/spawn.test.ts`, `test/job/rounds.test.ts`, `test/seat/owner-channel.test.ts`, `test/seat/alerts.test.ts`, `test/project/project-wake.test.ts`, `test/project/published-copy.test.ts`, `test/runtime/checks-step.test.ts`, `test/help.test.ts`, `test/registry.test.ts`, `test/plant.ts`
- Why: A-015 (L3), T-05 (3a), (5), T-37, D-235 (3), D-046 (1), R-177 Open point 3, T-25, T-38
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-178.gate` → exit 0 (3410/3410, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-178.fails` over AC-11's seven files and `test/project/published-copy.test.ts` → exit 0 (31 of 95 fail at HEAD); review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-08, M-11, M-05)
- Commit: R-178
- Rollback: git revert $(git log --format=%H --grep='^R-178:' adrian-rebuild --)

## 2026-12-08 R-180 `limen decide --answers Q-NNN` records the owner's answer to a question
- What: `src/owner/decision-changes.ts` (new: `limen decide`'s operation, moved from `src/owner/decisions.ts` so `limen status` reaches no writer, T-04; `--answers` with its defaults, the cut run completed, the decisions lock then the questions lock), `src/owner/decisions.ts` (reads only; the entry's `answers`), `src/owner/question-changes.ts` (`openEntry` exported; `writeAnswer`, the one writer of an answer), `src/job/record.ts` (the owner's answer `{ decision, quote, at }` beside the quoted one), `src/job/listing.ts`, `src/commands/decide.ts`, `src/registry.ts`, `src/job/usage.ts`, `templates/manual.md`, `docs/commands.md`, `docs/jobs.md`; tests in `test/cli/decide.test.ts`, `test/cli/answer.test.ts`, `test/cli/show.test.ts`, `test/job/record.test.ts`, `test/registry.test.ts`, `test/runtime/context-message/owner-facing-coordinator.md`
- Why: T-05 (3), (3a), A-034, D-237 (3), D-242 (1), R-178 Decision (9), T-02, T-04, T-25, T-37, T-38
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-180.gate` → exit 0 (3431/3431, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-180.fails test/cli/decide.test.ts test/cli/answer.test.ts test/job/record.test.ts test/cli/show.test.ts` → exit 0 (19 of 155 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-08, M-05)
- Commit: R-180
- Rollback: git revert $(git log --format=%H --grep='^R-180:' adrian-rebuild --)

## 2026-12-08 R-074 An answered question opens the ticket that records it in `docs/`
- What: `src/owner/decision-changes.ts` (after the owner's answer, `decide --answers` opens a `planned/` ticket "Record decision Q-NNN in docs/" with its Outcome and criteria, through `ticket new`'s writer and `ticket commit`'s operation, after both locks; a failure after the record keeps its class and names `limen ticket commit FNNN` or null; a cut run reuses only an active entry; `decideOperation` exported for the race test), `src/spec/ticket-folders.ts` (`writeNewTicket`, the one writer, with an optional whole body), `src/commands/decide.ts`, `src/registry.ts`, `docs/commands.md`, `docs/jobs.md`; tests in `test/cli/decide.test.ts`, `test/cli/answer.test.ts`, `test/registry.test.ts`
- Why: T-05 (4), D-239, D-242 (4), R-180 review notes 1 and 2, T-25, T-37, T-38
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-074.gate` → exit 0 (3438/3438, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-074.fails test/cli/decide.test.ts test/cli/answer.test.ts` → exit 0 (8 of 54 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-08)
- Commit: R-074
- Rollback: git revert $(git log --format=%H --grep='^R-074:' adrian-rebuild --)

## 2026-12-08 R-076 Owner touchpoints and questions in `limen stats`
- What: `src/job/statistics.ts` (the questions section by kind, cause and standing, with the median time to an answer and the touchpoints per landed ticket; the lead-time parts `checks` and `owner wait`; the criteria runs line; `coordinatorSessionLines`; the time limit out of the route table), `src/job/rounds.ts` (`questionTicket`, one rule shared with `src/owner/decision-changes.ts`), `src/job/usage.ts` (pi-ai's `UserMessage`), `src/commands/stats.ts`, `docs/commands.md`, `docs/jobs.md`; tests in `test/job/statistics.test.ts`, `test/cli/stats.test.ts`
- Why: T-40, T-05 (6), D-241, D-242 (5), M-06, M-08, R-072 note 5, R-098 OP 6, R-159 point 34, R-152 OP 6, T-10, T-25
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-076.gate` → exit 0 (3450/3450, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-076.fails test/job/statistics.test.ts test/cli/stats.test.ts` → exit 0 (23 of 43 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-06, M-08)
- Commit: R-076
- Rollback: git revert $(git log --format=%H --grep='^R-076:' adrian-rebuild --)

## 2026-12-08 R-181 A ticket's job is spawned by its number
- What: `src/job/spawning.ts` (`limen spawn worker|reviewer FNNN`: a `planned/` ticket started by `ticket start`'s operation, the record's ticket from the number, a reviewer of the ticket's newest finished worker with unlanded work, a worker taking that work over as a repair; free task text and `--task-file` refused for those roles; `--note` of 1 to 120 words), `src/registry.ts`, `src/commands/spawn.ts`, `src/parser.ts` and `src/old-names.ts` (`--role` and `--review` refused with the new form), `hook/communication.ts` (the cue's `Ticket:` from the record), `src/job/unlanded.ts`, `src/job/criteria.ts`, `src/job/rounds.ts`, `src/job/land-conditions.ts`, `src/job/steer-delivery.ts`, `src/job/group-packet.ts`, `src/spec/ticket-moves.ts`, `src/limit-registry.ts`, `templates/manual.md`, `templates/modules/research/manual.md`, `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`; `test/plant.ts` (`spawnWords`, `workspaceTicket`, `lockReleased`), `test/fake-engine.mjs` and 27 test files
- Why: T-07, A-073, D-238 (2), R-063 Decision 4, R-068, T-24, T-37
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-181.gate` → exit 0 (3462/3462, tools 800/800, after one fix of a test that did not wait for the criteria run's lock); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-181.fails test/cli/spawn.test.ts test/hook/communication.test.ts` → exit 0 (3 of 84 fail at HEAD, the spawn file at load); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-05, M-08, M-01)
- Commit: R-181
- Rollback: git revert $(git log --format=%H --grep='^R-181:' adrian-rebuild --)

## 2026-12-08 R-182 Limen builds a job's task from its ticket
- What: `src/job/spawning.ts` (a worker's and a reviewer's task built by code: `## Ticket`, `## Outcome`, `## Scope` and `## Out of scope` from the published copy, a worker's `## Criteria` from the record with who answers them and a survey's variant, `## Seam` from `--seam` checked at the base commit, `NO_SEAM`, and the lead; `SpawnRequest.role` gone), `src/job/criteria.ts`, `src/spec/acceptance.ts` (the survey's criteria), `src/spec/ticket-folders.ts`, `src/project/git.ts` (`commitHasPath`), `src/registry.ts`, `src/commands/spawn.ts`, `templates/manual.md` (the "Tasks" section out, the budget down to 8156), `templates/modules/group/manual.md`, `templates/spec/workspace.md`, `docs/commands.md`, `docs/jobs.md`; tests in `test/job/spawning.test.ts`, `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/runtime/context-message.test.ts`, `test/s1-spawn.test.ts`, `test/plant.ts`, `test/runtime/context-message/owner-facing-coordinator.md`
- Why: T-07, A-044, A-051, D-224 (2), D-238 (3), D-242 (2), R-181 review notes 2 and 3, T-09
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-182.gate` → exit 0 (3472/3472, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-182.fails test/job/spawning.test.ts test/cli/spawn.test.ts` → exit 0 (5 of 15 fail at HEAD, the spawn file at load); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, M-05, M-02, M-01)
- Commit: R-182
- Rollback: git revert $(git log --format=%H --grep='^R-182:' adrian-rebuild --)

## 2026-12-08 R-183 Repair and re-review tasks name the filed findings
- What: `src/job/prior-findings.ts` (new: the one reader of a branch's newest review with a verdict, `filedOnMain`, `FINDINGS_NOT_FILED` and `FINDINGS_NOT_ON_MAIN`), `src/job/spawning.ts` (`## Prior findings` in a repair's and a re-review's task, the refusals in validate, `--seam` of a `planned/` ticket's worker at the start's commit), `src/job/continuation.ts` (the `Prior findings:` line after a filed FAIL), `src/job/carry-over.ts` (`newestReview` exported), `src/job/land-conditions.ts` (`REVIEW_FAILED` through `filedOnMain`), `src/registry.ts`, `templates/manual.md` (step 6 names no findings path), `templates/reviewer.md`, `docs/jobs.md`, `docs/commands.md`; tests in `test/job/spawning.test.ts`, `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/runtime/context-message.test.ts` and its three references
- Why: A-035, A-073, D-236 (1), D-238 (4), D-242 (3), R-182 review note 3, T-05 3a, T-25, T-37
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-183.gate` → exit 0 (3482/3482, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-183.fails test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` → exit 0 (8 of 192 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, M-05, M-02, M-01)
- Commit: R-183
- Rollback: git revert $(git log --format=%H --grep='^R-183:' adrian-rebuild --)

## 2026-12-08 R-073 The footer and `limen status` share one renderer; question blocks are chat entries
- What: `src/project/owner-view.ts` (new: `ownerParts`, the one render of Done with the publication of `main`, In progress and Waiting for you), `src/project/summary.ts` (`limen status` opens with `Project <root>` and the owner parts over `status-days`), `hook/communication.ts` (coordinator sessions: `limen-question` and `limen-footer` entries with their renderers after `agent_end`, each only when its text changed), `src/runtime/pi-api.ts` (`registerEntryRenderer`, the entry types, `piSessionEntries`), `src/owner/questions.ts`, `src/job/listing.ts`, `src/commands/ask.ts` and `src/commands/escalate.ts` (one line to the coordinator), `src/limit-registry.ts`, `hook/statusline.ts` and `hook/wake.ts` ("status line"), `templates/registers/owner.md` (`## Closing overview` out), `templates/manual.md`, `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`, `docs/herdr-status.md`, `docs/remote.md`, `adrian-rebuild/tools/role-context.mjs` (the stub's `registerEntryRenderer`); tests in `test/project/owner-view.test.ts`, `test/cli/status.test.ts`, `test/hook/communication.test.ts`, `test/cli/ask.test.ts`, `test/cli/escalate.test.ts`, `test/runtime/pi-contract.test.ts`, `test/runtime/pi-contract.ts`, `test/runtime/context-message.test.ts` and its golden, `test/runtime/hook-set.test.ts`, `test/runtime/pi-api.test.ts`, `test/fake-engine.mjs`
- Why: T-15, T-16, T-10, T-18, T-21, D-244, E-24
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-073.gate` → exit 0 (3502/3502, tools 800/800, after one fix of the tools' stub engine API); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-073.fails test/project/owner-view.test.ts test/cli/status.test.ts test/hook/communication.test.ts test/cli/ask.test.ts test/cli/escalate.test.ts` → exit 0 (6 of 30 fail at HEAD, three files at load); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-12, M-05)
- Commit: R-073
- Rollback: git revert $(git log --format=%H --grep='^R-073:' adrian-rebuild --)

## 2026-12-08 R-138 `limen stats --signals`: recurring patterns from the records
- What: `src/job/signals.ts` (new: five signals over the one read, each from `signal-events` = 3 events: a failure kind on a route, tickets at their round limit, delivered steers by origin, questions by cause, the cost per landed ticket by ISO week), `src/job/statistics.ts` (`readStatistics`; the standing `abandoned` with its owner wait to `abandoned.at`; no land for a question after its ticket's last land; a damaged question file on `Not read`), `src/job/steer-inbox.ts` (`deliveredSteers`, `ORIGIN_PREFIX` shared with `hook/steering.ts`), `src/job/rounds.ts`, `src/owner/questions.ts` (the `unread` option), `src/commands/stats.ts`, `src/registry.ts`, `src/limit-registry.ts` (`signal-events`, `signal-weeks`), `hook/steering.ts`, `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`; tests in `test/cli/stats.test.ts`, `test/job/statistics.test.ts`, `test/job/signals.test.ts`, `test/help.test.ts`
- Why: D-193, R-076 open points 1, 3 and 5 (D-092), T-10, T-25, T-01
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-138.gate` → exit 0 (3519/3519, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-138.fails test/cli/stats.test.ts test/job/statistics.test.ts` → exit 0 (17 of 58 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, M-08)
- Commit: R-138
- Rollback: git revert $(git log --format=%H --grep='^R-138:' adrian-rebuild --)

## 2026-12-08 R-179 Active owner decisions reach the coordinator each run and a ticket's jobs
- What: `src/owner/decisions.ts` (`activeDecisions`, the one reader of the active entries by scope; `decisionLine`, the whole line for a model), `hook/communication.ts` (the `limen-decisions` message of a coordinator's run by the digest's text comparison, after the digest; `Owner decisions: none active.` after an earlier list), `src/job/spawning.ts` (`## Owner decisions` in a ticket's worker and reviewer task, held by the spawn), `hook/handoff.ts` (the decisions item out of the reminder and the note), `templates/manual.md`, `docs/jobs.md`, `docs/commands.md`, `docs/setup.md`, `docs/seat/README.md`; tests in `test/hook/communication.test.ts`, `test/job/spawning.test.ts`, `test/hook/handoff.test.ts`, the coordinator's context-message golden
- Why: A-034, T-42, D-237 (2), T-15, T-25, T-07
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-179.gate` → exit 0 (3534/3534, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-179.fails test/hook/communication.test.ts test/job/spawning.test.ts test/hook/handoff.test.ts` → exit 0 (15 of 138 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-02, M-08, M-01; seat step 7.10)
- Commit: R-179
- Rollback: git revert $(git log --format=%H --grep='^R-179:' adrian-rebuild --)

## 2026-12-08 R-185 Land asks nothing and states its condition
- What: `src/job/landing.ts` (no terminal question, no `ask`, `confirm` or readline; the `LandInjection` seam; the outcome facts of a land, and a run again after the merge that reads no condition and never stops the close), `src/commands/land.ts`, `src/registry.ts` (no `--yes`, `LAND_CANCELLED` or `BOARD_NOT_GENERATED` on land; T-19's summary), `src/old-names.ts` (`--yes` exits 2), `src/job/land-conditions.ts` (`branchLandSync`; the header points to D-243), `src/job/wake-text.ts` and `hook/wake.ts` (the wake's `Land of job` line, the toast and the Herdr notification state `conditions met` or `blocked (<CODE>)`; `DONE_WORDS` out; the shutdown waits for its Herdr calls, killed by SIGKILL at their 2 s timeout), `src/job/listing.ts` and `src/job/view.ts` (`limen show`'s land reading), `src/spec/ticket-outcome.ts` (`Checks:`, `Verdict:`, `Rounds:`), `src/job/continuation.ts` and `src/job/prior-findings.ts` (the instruction without `main:<path>`), `src/job/job.ts`, `src/job/criteria-runs.ts` and `src/job/filing.ts` (`repositoryOf` moved), `templates/manual.md`, `docs/commands.md`, `docs/jobs.md`, `docs/herdr-status.md`; tests in `test/cli/land.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/old-names.test.ts`, `test/cli/show.test.ts`, `test/cli/continue.test.ts`, `test/job/landing.test.ts`, `test/job/wake-text.test.ts`, `test/job/land-conditions.test.ts`, `test/job/reference.test.ts`, `test/hook/wake.test.ts`, `test/spec/ticket-outcome.test.ts`, `test/help.test.ts`, `test/parser.test.ts`, `test/final-line.test.ts`, `test/s3-finish-wake.test.ts`, `test/plant.ts`, the coordinator's context-message golden
- Why: A-012, A-008, A-070, T-18, T-19, T-09, D-243 (3), (9), (16); R-183 review round 1 note 3 (D-092)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-185.gate` → exit 0 (3552/3552, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-185.fails test/cli/old-names.test.ts test/job/wake-text.test.ts test/hook/wake.test.ts test/cli/show.test.ts test/spec/ticket-outcome.test.ts test/help.test.ts test/cli/land.test.ts` → exit 0 (25 of 225 fail at HEAD); review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-05, M-08; seat step 7.5)
- Commit: R-185
- Rollback: git revert $(git log --format=%H --grep='^R-185:' adrian-rebuild --)

## 2026-12-08 R-186 `limen stop --done` declares a job done
- What: `src/job/record.ts` (the optional field `doneBy`, written with `stopRequested` in one transition; `unset` in a record change), `src/job/finalize.ts` (`requestedEnd` reads `doneBy`, never a reason's prefix), `src/job/stopping.ts` (`--done` with a required reason, `DONE_NO_REASON`, `DONE_PREFIX` and `NOT_COORDINATOR` in validate; a plain stop clears `doneBy`), `src/runtime/wrapper.ts`, `src/commands/stop.ts`, `src/registry.ts` (the flag and T-19 (2)'s summary), `src/job/wake-text.ts` (`Done by: coordinator (<reason>)`), `src/job/listing.ts` and `src/job/view.ts` (`done-by`), `src/job/statistics.ts` (declared dones by role), `docs/commands.md`, `docs/jobs.md`; tests in `test/cli/stop.test.ts`, `test/job/finalize.test.ts`, `test/job/wake-text.test.ts`, `test/cli/show.test.ts`, `test/cli/stats.test.ts`, `test/help.test.ts`, `test/job/criteria-runs.test.ts`
- Why: A-032, A-008, T-18, T-19, D-243 (4), (10), (11)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-186.gate` → exit 0 (3561/3561, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-186.fails test/cli/stop.test.ts test/job/finalize.test.ts test/job/wake-text.test.ts test/cli/show.test.ts test/cli/stats.test.ts` → exit 0 (20 of 138 fail at HEAD); review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-11)
- Commit: R-186
- Rollback: git revert $(git log --format=%H --grep='^R-186:' adrian-rebuild --) (an older release refuses a record with `doneBy`: before the revert is deployed, no job may hold a declared done that is not yet finished)

## 2026-12-08 R-187 Land's merge moves the target by compare-and-swap
- What: `src/project/git.ts` (`mergeTree` by `git merge-tree --write-tree`, `mergeMessage`; `mergeCommit` and `abortMerge` out), `src/job/landing.ts` (the target's HEAD a held fact; the merge built outside the checkout and moved by `moveMain` from that HEAD, the `landed` marker in its `afterMove`; MERGE_FAILED naming the conflicted paths with nothing written; validate refuses every file the mover would, ignored ones included (F1); `closeFailure` and `boardFailure` say the merge is written; a land that closes nothing commits a stale board as `Board: after the land of job <id>`; `LandInjection` `beforeMove` and `closeChecked`), `src/spec/lanes.ts` (`boardCommand`, BOARD_IN_JOB), `src/spec/ticket-moves.ts`, `src/spec/ticket-folders.ts`, `src/spec/spec-fix.ts`, `src/registry.ts` (BOARD_IN_JOB for the six commands), `src/platform/requirements.ts` (the `merge-tree` probe, git 2.38), `src/project/main-move.ts` (header), `docs/commands.md`, `docs/setup.md`; tests in `test/job/landing.test.ts`, `test/cli/land.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/ticket.test.ts`, `test/platform/requirements.test.ts`, `test/cli/init.test.ts`, `test/project/git.test.ts`, `test/plant.ts`; `plan.md` → `## System requirements` (git)
- Why: A-021, T-38, T-23, T-25, T-01, D-243 (5), (12)–(14); R-134 OP 2, R-165 OP 2 and 4, R-140 OP 3 (b), R-156 OP 2 (D-243)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-187.gate` → exit 0 (3574/3574, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-187.fails test/job/landing.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/ticket.test.ts` → exit 0 (9 of 191 fail at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-187
- Rollback: git revert $(git log --format=%H --grep='^R-187:' adrian-rebuild --)

## 2026-12-09 R-188 A project's gate runs only root's tools
- What: `src/job/criteria-runs.ts` (`commandRefusal`, called by `runOne` before a command's output and scope: a Check or the gate that sets `PATH` or names the account's home records `<ID> not run: <reason>`, and the run goes on), `docs/jobs.md` (Criteria runs), `docs/setup.md` (`gateCommand`); tests in `test/job/criteria-runs.test.ts`, `test/cli/land-refusals.test.ts` (`RUN_NOT_PASSED`)
- Why: A-025, G2, T-28, T-01, D-243 (6), (15), D-245 (2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-188.gate` → exit 0 (3578/3578, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-188.fails test/job/criteria-runs.test.ts` → exit 0 (2 of 15 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-188
- Rollback: git revert $(git log --format=%H --grep='^R-188:' adrian-rebuild --) (seat step 7.11 needs no reverse step)

## 2026-12-09 R-190 `limen show` and `limen seat queue` name the queue wait, the time limit and the thresholds
- What: `src/job/listing.ts` and `src/job/view.ts` (`limen show`'s `time-limit` and `queue-wait` lines in its detail, in the text and the shown job; the `notify/herdr-prompt` read and `herdr-wake` out), `src/runtime/queue-report.ts` (the gate line ends with `diagnose after <d>, fail after <d>`), `src/job/job.ts` (`formatDuration` prints whole hours as `3h`), `src/job/result.ts` (the bytes left of a cut result from the raw buffer's offset), `src/job/record.ts` (`timeWaited`, F1) and `src/job/wake-text.ts` (calls it), `docs/commands.md`, `docs/jobs.md`; tests in `test/cli/show.test.ts`, `test/job/job.test.ts`, `test/job/listing.test.ts`, `test/job/view.test.ts`, `test/job/record.test.ts`, and the new `test/job/result.test.ts` and `test/runtime/queue-report.test.ts`
- Why: T-10, D-107, T-25, D-244 (0), (13); R-051 OP 6, R-132 OP 3, R-133 OP 1 (D-244)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-190.gate` → exit 0 (3590/3590, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-190.fails test/cli/show.test.ts test/job/job.test.ts test/runtime/queue-report.test.ts test/job/result.test.ts test/job/listing.test.ts test/job/view.test.ts test/job/record.test.ts` → exit 0 (11 of 46 fail at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-190
- Rollback: git revert $(git log --format=%H --grep='^R-190:' adrian-rebuild --)

## 2026-12-09 R-189 Every line of `limen status` and `limen board` fits 100 characters; an abandoned job leaves Candidates
- What: `src/word-cut.ts` (`wrapped` moved here; `wrappedView`, the one wrap of a view's lines, 4 spaces deeper past `line-width`), `src/limit-registry.ts` (its place), `src/project/summary.ts` (every line wrapped; an abandoned job no candidate and its Abandoned work line with its label; the project root in a linked worktree by `gitCommonDir`; `--ticket` to the head), `src/project/owner-view.ts` (a part it cannot read as `unknown (<CODE>: <message>)`; `--ticket` filters In progress), `src/owner/questions.ts` (the waiting line with its ticket), `src/spec/board-jobs.ts` (a job's ticket from its record; wrapped), `hook/wake.ts` (a job's short name by its record's ticket), imports in `src/job/signals.ts` and `hook/communication.ts`, `docs/commands.md`, `docs/jobs.md`, `docs/setup.md` (generated row); tests in `test/cli/status.test.ts`, `test/cli/board.test.ts`, `test/hook/wake.test.ts`, and the new `test/word-cut.test.ts` and `test/owner/questions.test.ts`
- Why: T-10, T-18, T-24, T-01, A-085, D-244 (0), (10), (11), (14); the Notes of R-073 and R-138 (D-092)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-189.gate` → exit 0 (3607/3607, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-189.fails test/cli/status.test.ts test/cli/board.test.ts test/hook/wake.test.ts` → exit 0 (15 of 130 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-189
- Rollback: git revert $(git log --format=%H --grep='^R-189:' adrian-rebuild --)

## 2026-12-09 R-191 The board digest comes from the status renderer
- What: `src/project/owner-view.ts` (`ticketPart`: the published board's `## Now` and `## Next`, no job state), `hook/communication.ts` (`boardDigest` from `ticketPart`, `digestText` gone, the one line after an earlier digest once a board holds neither section, `BOARD` of `src/spec/board.ts`), `docs/setup.md`; tests in `test/project/owner-view.test.ts` and `test/hook/communication.test.ts` (the digest, the one line, a wake and the footer's Done window)
- Why: T-37 (3), A-037, A-011 (a), T-16, D-244 (0), (12); the Notes of R-073 (R-110 OP 2; review round 1 note 4, D-092)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-191.gate` → exit 0 (3616/3616, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-191.fails test/project/owner-view.test.ts test/hook/communication.test.ts` → exit 0 (both files fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-04, the tokens of the one line on the seat)
- Commit: R-191
- Rollback: git revert $(git log --format=%H --grep='^R-191:' adrian-rebuild --)

## 2026-12-09 R-192 An expired or refused Claude login of the agents' account rings the owner's phone once
- What: `src/project/provider-usage.ts` (optional `failure.expiredAt` in `usage.json`, version 1), `seat/usage-poll.ts` (`TOKEN_EXPIRED` records `expiredAt`; `LOGIN_CODES`; a login failure's next step names the renewal, Claude Code's executable of root's install with `auth login` in a login shell), `seat/alerts.ts` (the event `login`: `seat login <CODE>`, the four codes at once once per `readAt`, `TOKEN_EXPIRED` once per `expiredAt` only after engine work past `RENEWAL_GRACE`), `src/platform/engine-install.ts` and `seat/engine-setup.ts` (`claudeEntry` moved to the module of the engine's paths), `docs/seat/README.md`, `docs/seat/agent-setup.md`; tests in `test/project/provider-usage.test.ts`, `test/seat/usage-poll.test.ts` and `test/seat/alerts.test.ts`
- Why: A-108, D-247 (1); z. 1, z. 2, T-25 (1), (2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-192.gate` → exit 0 (3640/3640, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-192.fails` → exit 0 (27 of 139 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the alerts' tests in the gate's time; no metric covers the alert itself: `## Deployment` 8.3 provokes it on the seat)
- Commit: R-192
- Rollback: git revert $(git log --format=%H --grep='^R-192:' adrian-rebuild --)

## 2026-12-09 R-193 The seat's setup docs install root's Node as the seat holds it, and the smoke job runs on a ticket
- What: `docs/seat/agent-setup.md` (phase 4: Node 26.15.0 as the tree `/opt/node-v26.15.0-linux-<arch>` from the checked tarball with four links, each checksum ending the block on a mismatch; phase 7: the owner channel before the coordinator's start; phase 10: the smoke job on a ticket, dropped after it), `docs/seat/README.md` (On the box: root's Node tree, the owner channel's step, the ticket smoke job); `audit.md` A-111 and `plan.md` D-248 with R-197 (the doorbell's Node checks)
- Why: A-109, D-247 (1), R-188 Decision (3)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-193.gate` → exit 0 (3640/3640, tools 800/800); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's time, unchanged by docs; no metric covers a fresh box: AC-11 was judged by the reviewer from the code)
- Commit: R-193
- Rollback: git revert $(git log --format=%H --grep='^R-193:' adrian-rebuild --)

## 2026-12-09 R-194 A coordinator's start and a job's first turn drop the seconds of the hooks' load
- What: `hook/entry/<hook>-entry.ts` (eight entries that load each hook natively by `createRequire`, so Pi's jiti, which keeps no module cache, transpiles only the entry), `src/runtime/hook-set.ts` (`hookEntry`), `src/runtime/coordinator-session.ts`, `src/runtime/wrapper.ts`, `src/runtime/start-times.ts` (comment); the texts that said `/reload` loads a new Limen: `seat/deploy.ts`'s `next`, `src/job/group-control.ts`'s `GROUP_NO_LEAD`, `README.md`, `docs/remote.md`, `docs/setup.md`, `docs/jobs.md`, `docs/seat/README.md`, `docs/groups.md`; `plan.md` → `## Deployment` 0.3; tests in `test/hook/entry.test.ts`, `test/runtime/wrapper.test.ts`, `test/group-extensions.test.ts`, `test/seat/coordinator.test.ts`, `test/structure.test.ts`, `test/seat/deploy.test.ts`, `test/cli/group.test.ts`
- Why: A-107, R-176 Decisions, D-247 (1); z. 40, T-25 (1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-194.gate` → exit 0 (3652/3652, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-194.fails` → exit 0 (8 of 203 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-14, the start times at seat step 8.4 against a0.7.0's 16.4–18.5 s and 12.4 s)
- Commit: R-194
- Rollback: git revert $(git log --format=%H --grep='^R-194:' adrian-rebuild --)

## 2026-12-09 R-196 A coordinator reads a failed check's log by a form the seat's gh prints
- What: `src/runtime/checks-step.ts` (each run's `id` read as a positive safe integer; a failed commit's record holds its failed runs' ids; an answer listing more than one page fails the read), `src/project/check-records.ts` (the optional `runs` of the record's version 1), `src/project/project-wake.ts` (`checkHeader` names `gh api repos/<repository>/actions/runs/<id>/jobs --jq …` per failed run and `gh api repos/<repository>/actions/jobs/<job id>/logs`), `docs/commands.md` → Seat sweep; `plan.md` → `## Deployment` 8.5; tests in `test/runtime/checks-step.test.ts`, `test/project/project-wake.test.ts`, `test/cli/sweep.test.ts`
- Why: A-110, D-247 (1); z. 1, z. 15, T-27 (2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-196.gate` → exit 0 (3657/3657, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-196.fails` → exit 0 (5 of 101 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; no metric covers the seat's gh: `## Deployment` 8.5 runs both commands on the seat)
- Commit: R-196
- Rollback: git revert $(git log --format=%H --grep='^R-196:' adrian-rebuild --)

## 2026-12-09 R-195 `limen migrate` reports what it changes or cannot change, and one line per step
- What: `src/job/migration.ts` (no line per folder already a record, its count in the last line; a line per finished job left without a marker only where its abandon branch lacks the job's tip, the rest counted in `markers:`; a line only per module in use or unknown, else `modules: none in use`, the limits file's line only with such a line), `docs/jobs.md` (the migration's paragraph), tests in `test/cli/migrate.test.ts`
- Why: D-247 (1) (problem (4) of a0.7.0's deployment), R-195 Decisions 1–4 (Adrian's variants sheet, 1a 2a 3a 4a); T-01, T-18
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-195.gate` → exit 0 (3658/3658, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-195.fails` → exit 0 (8 of 76 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the changed tests in the gate's time; no metric covers the report's length on the seat, read at a0.8.0's deployment)
- Commit: R-195
- Rollback: git revert $(git log --format=%H --grep='^R-195:' adrian-rebuild --)

## 2026-12-09 R-197 The GitHub doorbell's setup and doctor accept root's Node as the seat holds it
- What: `src/integrations/github-doctor.ts` (a root executable may be root's link straight to its real file, the link's folder and every folder above it judged; the Node row takes `NODE_MAJOR` or newer; `checkRootNode`, `checkAlternateNode`), `seat/github-setup.ts` (`rootNode`: root's Node judged the same way, the key source still refused as a link), `docs/seat/README.md` → GitHub doorbell, `docs/remote.md`; tests in `test/seat/github-setup.test.ts`, `test/integrations/github-doctor.test.ts`
- Why: A-111, D-248; z. 31, z. 14, T-12, T-01
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-197.gate` → exit 0 (3671/3671, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-197.fails` → exit 0 (7 of 29 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; no metric covers the seat's layout, since the doorbell stays off under D-113)
- Commit: R-197
- Rollback: git revert $(git log --format=%H --grep='^R-197:' adrian-rebuild --)

## 2026-12-10 R-079 The quality pass is a module triggered by code
- What: `src/limit-registry.ts` (`quality-landings`, 10), `src/project/limits.ts` (`qualityLandings`), `src/project/quality-window.ts` (new: the window since the newest findings file on main, landings only with ticket-number codes, `windowStart` naming a findings file only in the role's form, `dueWindow`), `src/project/git.ts` (`newestAddition` in topo order, `historyAfter`), `src/runtime/quality-step.ts` (new) run by `src/runtime/sweeping.ts`, `src/project/project-wake.ts` (the wake kind `quality`, its header undefined when the limits file or main's history does not read), `src/job/spawning.ts` (`limen spawn quality` builds its task; QUALITY_ROLE_TASK, NOTHING_LANDED), `src/registry.ts`, `src/old-names.ts`, `src/project/modules.ts`, `src/project/setup.ts`, `templates/modules/quality/manual.md`, `docs/commands.md`, `docs/setup.md`, `docs/jobs.md`; tests in `test/runtime/quality-step.test.ts` (new), `test/cli/spawn.test.ts`, `test/project/project-wake.test.ts`, `test/project/limits.test.ts` and five more files the change makes stale
- Why: G1.13, A-071, A-008, D-249, D-250 (Q-159–Q-161); T-07, T-10, T-18, T-25
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-079.gate` → exit 0 (3697/3697, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-079.fails` → exit 0 (26 of 336 fail at HEAD); review PASS in round 3, after two fix rounds (night defaults, `ticket.md` → Decisions 9–15)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; no metric covers the coordinator's reply to the quality wake, with the module off on every project)
- Commit: R-079
- Rollback: git revert $(git log --format=%H --grep='^R-079:' adrian-rebuild --)

## 2026-12-10 R-080 Picture serves record data only; `touches:` is optional
- What: `src/picture/picture-model.ts` (Markdown `body` and `project.description` in place of HTML, schema `architecture-map-model/4`, `pins.requests` and the day kind `requested` from open requests, `ticket.no-touches` in `checkTickets`; `buildModel` and `readRecord` split, their debt suppressions gone), `src/picture/markdown.ts` (the HTML renderer cut; `inlineText` keeps its plain text), `src/picture/picture-build.ts` (the primary checkout's open requests), `src/picture/primary-checkout.ts` (new, shared with `src/picture/picture-serve.ts`), `src/picture/activity.ts` (`ticketNumbersIn`), `src/spec/tickets.ts` (no `ticket.no-touches`; `touchesLine`), `src/spec/front-matter.ts`, `src/spec/map-check.ts`, `templates/modules/picture/manual.md`, `specs.md`, `worker.md`, `templates/picture/CONTRACT.md`, `docs/picture.md`; tests in `test/picture/picture-model.test.ts` (with the fixtures of `test/picture/picture-model/`), `test/cli/picture.test.ts`, `test/picture/activity.test.ts`, `test/u1-ticket-diagnostics.test.ts`, `test/u6-frontmatter.test.ts`, `test/u11-live-activity.test.ts`, the golden `test/runtime/context-message/worker-picture.md`
- Why: G1.4, A-048, D-249 (2); T-25, T-27 (1), T-28
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-080.gate` → exit 0 (3708/3708, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-080.fails` → exit 0 (12 of 29 fail at HEAD); review PASS in round 2, after one fix round (night defaults, `ticket.md` → Decisions 6–11)
- Measurement: unmeasured (plan.md → Measurement: M-01 and M-13, the Picture parts of the context messages at the stage close; M-10, the new tests in the gate's time; no reader of the model exists and Picture is off on every project)
- Commit: R-080
- Rollback: git revert $(git log --format=%H --grep='^R-080:' adrian-rebuild --)

## 2026-12-10 R-198 `limen file-review` tries a `not filed` filing again, and FINDINGS_NOT_FILED names that try
- What: `src/job/filing.ts` (`tryFiling` tries a `pending` or `not filed` filing; a failed try keeps the outcome and records its reason; the sweep still never retries a `not filed` one), `src/job/prior-findings.ts` (the `not filed` refusal's `next` is `limen file-review <id>`; a record with no filing keeps a null one), `src/registry.ts` (`file-review`'s caller names the coordinator), `docs/jobs.md` (Filing), `docs/commands.md` (By the ticket's number, Internal commands); tests in `test/job/filing.test.ts`, `test/cli/spawn.test.ts`
- Why: T-37, A-035, D-236, D-249 (the R-183 OP 1 part of R-078)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-198.gate` → exit 0 (3711/3711, tools 800/800); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-198.fails` → exit 0 (3 of 134 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-08 and M-06, a branch whose review was not filed lands without `limen abandon` and a new worker; M-10, the new tests in the gate's time)
- Commit: R-198
- Rollback: git revert $(git log --format=%H --grep='^R-198:' adrian-rebuild --)

## 2026-12-10 R-167 Picture rewrites its map's sources from the generated board and refuses a vanished source
- What: `src/picture/ticket-map.ts` (`rewriteSources` and `sourceProblems` on one reading of the map and HEAD's ticket folders; the old warning goes), `src/picture/picture-model.ts` (`fileSources`, schema `architecture-map-model/5`), `src/spec/map-check.ts` (the seam's `rewriteMapSources` and `mapSourceProblems`), `src/spec/lanes.ts` (`commitOnHead` runs the caller's `HeadCommit.mapSources` after a commit that changes a ticket's file), its callers in `src/spec/ticket-moves.ts`, `ticket-folders.ts`, `ticket-migration.ts`, `board-migration.ts`, `spec-fix.ts` and `src/job/landing.ts`, `filing.ts`, `spawning.ts`, `src/runtime/escalation-step.ts`, `src/owner/decision-changes.ts`; `src/spec/ticket-check.ts` (`MAP_SOURCE_MOVED`, `MAP_SOURCE_GONE` for `ticket check` and land), `src/spec/board.ts` (`readBoard` reads the generated board), `src/registry.ts`, `templates/modules/picture/manual.md`, `templates/picture/CONTRACT.md`, `docs/commands.md`, `docs/picture.md`; tests in `test/picture/ticket-map.test.ts` (new), `test/cli/ticket.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/land.test.ts`, `test/spec/sections.test.ts`, `test/picture/picture-model.test.ts` (with its fixtures), `test/project/lanes.test.ts`, `test/help.test.ts`, `test/plant.ts`
- Why: A-045, A-072, T-18, D-224, D-252
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-167.gate2` → exit 0 (3726/3726, tools 836/836); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-167.fails` → exit 0 (15 of 235 fail at HEAD); review PASS in round 2, after one fix round (`ticket.md` → Decisions 6 and 7)
- Measurement: unmeasured (plan.md → Measurement: M-01 and M-13, the Picture part of the context message at the stage close; M-10, the new tests in the gate's time; Picture is off on every project, so no lane move rewrites a map on the seat)
- Commit: R-167
- Rollback: git revert $(git log --format=%H --grep='^R-167:' adrian-rebuild --)

## 2026-12-10 R-199 Code parses a synthesis result and checks each quote in a fetched source
- What: `src/quote.ts` (new: `quoteStands`, the one test that a quote stands exactly and is not blank, which `src/owner/decision-changes.ts` and `src/owner/question-changes.ts` now call), `src/job/synthesis.ts` (new: `parseSynthesis`, the divergence lines `<ID>: resolved: <evidence>` and `<ID>: open: <A> / <B>`, near forms refused, the count of open divergences), `src/research/sources.ts` (new: `namedSources`, `citationsIn`, `checkCitation` with `proven` or `guessed`, `normalSource`, `isRepositoryPath`, `unsettled`); tests in `test/quote.test.ts`, `test/job/synthesis.test.ts`, `test/research/sources.test.ts` (new)
- Why: T-35, T-08, A-034, D-251; T-25 (2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-199.gate3` → exit 0 (3778/3778, tools 836/836); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-199.fails` → exit 0 (3 of 3 test files fail at HEAD); review PASS in round 3, after two fix rounds (`ticket.md` → Decisions 10–16)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; the modules have no caller until R-077 and R-202, and research and groups are off on every project)
- Commit: R-199
- Rollback: git revert $(git log --format=%H --grep='^R-199:' adrian-rebuild --)

## 2026-12-10 R-200 `limen research submit` queues a question, and a scanner refuses one that holds a secret or names no source
- What: `src/research/scanner.ts` (new: `scanQuestion`, the length limit, the secret forms and the random-key rule of a digit and a letter, 20 characters and 3.5 bits, the named sources), `src/research/requests.ts` (new: the question's folder name, record and spool request), `src/research/submission.ts` and `src/commands/research.ts` (new: the submit on the T-38 runner), `src/integrations/secret-scan.ts` (the OAuth forms), `src/limit-registry.ts` (four research limits, a `bits` unit), `src/registry.ts` (the `research` group and entry), `src/job/job-slots.ts` (a queued question holds a slot), `src/word-cut.ts` (`slugOf`, also for ticket folders), `src/research/sources.ts` (`withoutUrls`), `src/config.ts`, `src/project/modules.ts`, `docs/commands.md`, `docs/setup.md`; tests in `test/research/scanner.test.ts`, `test/cli/research.test.ts` (new) and seven changed test files
- Why: G1.11, G2 (B2c), T-18, T-10, T-25, A-014, D-251
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-200.gate` → exit 0 (3807/3807, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-200.fails` → exit 0 (9 test files fail at HEAD); review PASS in round 2, after one fix round (`ticket.md` → Decisions 9–11)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; research is off on every project, so no question is submitted on the seat until step 8.2)
- Commit: R-200
- Rollback: git revert $(git log --format=%H --grep='^R-200:' adrian-rebuild --)

## 2026-12-10 R-201 The research account's seat tool installs the spool and a service that scans each request again
- What: `seat/research-account.ts` (new: `install --account --agents`, `units --account`, `scan`), `seat/units.ts` (`limen-research-scan.service` and `.timer`), `seat/deploy.ts` (the `research` entry), `seat/accounts.ts` (`gid`), `src/research/requests.ts` (`readSpoolRequest`), `src/project/published-copy.ts`, `limits.ts`, `modules.ts` and `routes.ts` (readers of the copy by the project's id), `src/atomic-write.ts` (a folder's mode), `src/config.ts` (`LIMEN_RESEARCH_STATE`), `src/limit-registry.ts` (`research-request-bytes`), `src/job/job-slots.ts`, `docs/seat/README.md` (`## Research`), `docs/setup.md`; tests in `test/seat/research-account.test.ts`, `test/research/requests.test.ts` (new) and five changed test files
- Why: G1.11, G2 (B2c), A-004, D-251, D-255
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-201.gate` → exit 0 (3847/3847, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-201.fails` → exit 0 (7 test files fail at HEAD); review PASS in round 2, after one fix round (`ticket.md` → Decisions 6 and 7: the spool's mode 1770)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; the spool's mode, its default ACL and the unit's sandbox are checks of seat step 8.2, and research is off on every project)
- Commit: R-201
- Rollback: git revert $(git log --format=%H --grep='^R-201:' adrian-rebuild --)

## 2026-12-10 R-203 A group's job lands only through its group: land refuses a member by its record, and the environment checks are mistake guards
- What: `src/job/landing.ts` (`mergeChecks` refuses `LAND_IN_GROUP` first for a record that names a group, from any shell); comments that call each environment- or tool-keyed group guard a mistake guard, not a boundary, and name its state condition or G2, in `src/job/landing.ts`, `src/job/group-control.ts`, `src/commands/group-wait.ts`, `src/job/reference.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `hook/group-peer.ts` and `src/job/group-cabinet.ts`; `docs/groups.md` (How it works → Mistake guards; lines 53 and 101), `docs/commands.md` (`LAND_IN_GROUP`); tests in `test/cli/land-refusals.test.ts`, `test/cli/spawn.test.ts`, `test/cli/group.test.ts` and `test/registry.test.ts` (`GROUP_LEAD_HOOK` leaves `WITHOUT_CODE_TEST`)
- Why: A-029, D-254; the first gate's failure outside the ticket: D-256 (A-112, R-212)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-203.gate2` → exit 0 (3850/3850, tools 840/840; the first gate, 3849/3850, failed a wrapper test this ticket does not touch, D-256); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-203.fails test/cli/land-refusals.test.ts` → exit 0 (the new land test fails at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; groups are off on every project)
- Commit: R-203
- Rollback: git revert $(git log --format=%H --grep='^R-203:' adrian-rebuild --)

## 2026-12-10 R-209 Root's engine install gives the research account an agent folder and a store of logins
- What: `src/platform/engine-install.ts` (`research-agent`, `/var/lib/limen-research-auth` and its store `research-agent.json` in `EngineInstall`; the usage names `[--research <research>]`), `src/platform/job-agent-folder.ts` (`RESEARCH_SETTING_SOURCES = []`, the third `storeLinks` entry), `seat/engine-setup.ts` (`install --account <agents> [--research <research>]`; the research account refused when it is root's, the agents' by name or uid, or missing; every run builds `research-agent/`; with the flag the research stores folder 0700 and its store 0600; the owner seam `EngineInput.owner`), `docs/seat/README.md` (`## Engine`, `## Research`), `adrian-rebuild/tools/test-seat-check.mjs` (the fixture's research folder and link); tests in `test/seat/engine-setup.test.ts`, `test/seat/engine-setup-fixture.ts`, `test/platform/engine-install.test.ts`, `test/platform/job-agent-folder.test.ts` and a comment in `test/runtime/pi-stores.test.ts`
- Why: G1.11, G2 (B2c), D-251 (8), D-255 (1) and (2) (B16); night defaults `ticket.md` → Decisions 3 and 4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-209.gate` → exit 0 (3864/3864, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-209.fails` → exit 0 (19 of 67 tests fail at HEAD); `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0 (354/354); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; the research account's real owner and its login are checks of seat step 8.2)
- Commit: R-209
- Rollback: git revert $(git log --format=%H --grep='^R-209:' adrian-rebuild --)

## 2026-12-10 R-212 A queued job survives a start reading that its test rewrites
- What: `src/runtime/queue-reading.ts` (`readLoad`'s test knob reads through `knobReading`, which parses with `parseJson(…, object())`: a body that is empty, not JSON or not an object reads as unknown, as a missing file does); `test/plant.ts` (`writeStartReading`, through `atomicWriteSync`); every write of `start-reading.json` in `test/runtime/wrapper.test.ts`, `test/s3-finish-wake.test.ts`, `test/cli/stop.test.ts`, `test/plant.test.ts` and `test/s2-herdr.test.ts` goes through it; the reproduction in `test/runtime/queue-reading.test.ts`
- Why: A-112, D-256
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-212.gate` → exit 0 (3865/3865, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-212.fails` → exit 0 (the new reproduction fails at HEAD with `SyntaxError`); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the gate's time; the change touches only a test knob and the tests)
- Commit: R-212
- Rollback: git revert $(git log --format=%H --grep='^R-212:' adrian-rebuild --)

## 2026-12-10 R-204 Peer batches are JSON data under a fixed header, and a member's tool result keeps its structured content
- What: `src/job/group-events.ts` (`acceptBatch`'s text from `deliveryText`: the header `[limen-group-delivery:<token>]` and one `JSON.stringify` line of `events` (author = team, job, kind, length, text), `omitted`, `retained` when above 0 and `evidence`; U+0085, U+2028 and U+2029 escaped; the prose sentence goes), `hook/group-peer.ts` (one anchored `DELIVERY_HEADER` and `deliveryTokens` for `context` and `message_end`; `tool_result` returns `structuredContent` beside the new content; the `message_end` handler's suppression goes), `docs/groups.md` (Delivery evidence: the message's form and fields); tests in `test/job/group-events.test.ts`, `test/hook/group-peer.test.ts` and `test/s8-groups.test.ts`
- Why: A-069, D-254 (1) and (3); the note of R-043 OP 2; night defaults `ticket.md` → Decisions 1 and 2
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-204.gate` → exit 0 (3869/3869, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-204.fails` → exit 0 (7 of 18 tests of the three test files fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; how a member and the lead read the new form and Pi's keeping of the structured content are checks of seat step 8.1, and groups are off on every project)
- Commit: R-204
- Rollback: git revert $(git log --format=%H --grep='^R-204:' adrian-rebuild --)

## 2026-12-11 R-205 `limen group land` makes a model-free job at the final result's tip, which checks and review pass like any job
- What: `src/job/group-land.ts` (new: `limen group land`, an operation of the T-38 runner: validate's refusals `GROUP_LEAD_ONLY`, `GROUP_NOT_FINISHED`, `GROUP_CLOSED`, `GROUP_NO_FINAL`, `GROUP_RECORD`; apply under the launch lock, then the jobs lock: `createJob` with no worktree, route or engine, branch `limen/<id>` at the final job's tip, `finalizeJob(done)`, then `run.json`'s `landJob`; a rerun prints the recorded job), `src/runtime/roles.ts` (role `group-land`, `engine: false`, `ENGINE_ROLES`, `ROLE_NO_ENGINE`), `src/registry.ts` and `src/commands/group.ts` (the command), `src/job/record.ts` (optional `landsGroup`), `src/job/group-cabinet.ts` (optional `landJob`, `finalJob`), `src/job/creation.ts`, `src/job/finalize.ts` (commits counted without a worktree), `src/job/spawning.ts` (`TICKET_WORK_ROLES`), `src/job/group-control.ts` (`group close` names the land job, read before its write), `src/job/group-rounds.ts`, and the repair `next` of every land and continue refusal that named a continuation of the land job, now the ticket's worker spawn (`src/job/land-conditions.ts`, `src/job/continuation.ts`, `src/job/landing.ts`, `src/spec/ticket-check.ts`, `src/job/criteria-output.ts`); `docs/groups.md` (`## Land`), `docs/commands.md`, `docs/jobs.md`; tests in `test/cli/group.test.ts`, `test/runtime/roles.test.ts`, `test/runtime/engine.test.ts`, `test/project/modules.test.ts`, `test/help.test.ts` and `test/registry.test.ts`
- Why: A-045, A-075, T-35, T-26, D-254 (1)–(3); review findings `ticket.md` → Decisions 4–8
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-205.gate3` → exit 0 (3901/3901, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-205.fails3` → exit 0 (39 of 111 tests fail at HEAD); review PASS in round 3, after two fix rounds (Decisions 5–8)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; a real group's land, its criteria run and review are checks of seat step 8.1, and groups are off on every project)
- Commit: R-205
- Rollback: git revert $(git log --format=%H --grep='^R-205:' adrian-rebuild --) (a job record holding `landsGroup` reads as bad data after it and is set aside; none exists while groups are off, D-113)

## 2026-12-11 R-206 The lead hears a group once, by a wake whose header counts the final result's open divergences; the lead hook, its timer and the Herdr prompt go
- What: `src/project/project-wake.ts` (kind `group`: one header line from the run file and the final result alone, the open count by `parseSynthesis`, "no synthesis" with its line number, a final job not `done`, a placeholder, a result over 1 MiB, `next` `limen group land <id>`; the one-more-round header names the worker spawn for a job no engine runs), `src/job/group-rounds.ts` (`finishGroup` leaves the wake; `shareResult`, `result-delivery` and `promptLeadPane` gone; `result.md` lists the shared findings as JSON strings and names the land), `src/job/group-cabinet.ts` (`requireCoordinator`, `readRunSync`, `roundResultText`, `runOf` refusing GROUP_RECORD for fields not of Limen's form; `leadSession`, `leadHookLive`, `LEAD_HEARTBEAT_MS` gone), `src/job/group-control.ts` (the lead is the registered coordinator: NOT_COORDINATOR in place of `GROUP_NO_LEAD`, `GROUP_LEAD_HOOK`, `GROUP_OTHER_LEAD`; `--rounds` gets `final` appended; `group status` and `group advance` on the T-38 runner, `MEMBER_GROUP_ID`), `hook/group-peer.ts` (a member's hook only), `src/runtime/hook-set.ts` and `src/runtime/coordinator-session.ts` (no `group-peer` for a coordinator), `src/job/group-events.ts`, `src/job/criteria.ts` and `src/job/land-conditions.ts` (`CRITERIA_FAILED` names the worker spawn for the land job), `src/job/migration.ts` (names `.limen/group-leads/` and open runs), `src/integrations/herdr.ts`, `src/limit-registry.ts`, `src/registry.ts`, `src/commands/group.ts`, `src/job/synthesis.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `hook/statusline.ts`, `hook/handoff.ts`, `hook/steering.ts`; `git rm` of `src/integrations/coordinator-wake.ts`, `test/integrations/coordinator-wake.test.ts`, `test/u3-turn-signal.test.ts`; `docs/groups.md`, `docs/setup.md`, `docs/jobs.md`, `docs/commands.md`; tests in 20 files (`outcome.md` → Fails before)
- Why: A-080, A-082, A-008, A-033, T-16, T-35, T-38, D-122 (2), D-254 (1)–(3); R-205's open point (Decision 3); night default Decision 4 (AC-5 excludes the migration's file); review findings `ticket.md` → Decisions 5–12
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-206.gate` → exit 0 (3928/3928, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-206.fails` → exit 0 (94 of 679 tests of the 20 changed files fail at HEAD); review PASS in round 3, after two fix rounds (Decisions 6–12)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; the lead's one wake on the real Pi under the bridge is a check of seat step 8.1, and groups are off on every project)
- Commit: R-206
- Rollback: git revert $(git log --format=%H --grep='^R-206:' adrian-rebuild --) (a run started after it records no `lead`, which the old code's lead commands then refuse; none exists while groups are off, D-113)

## 2026-12-11 R-207 A team member gets its workers' results without `limen group wait`, which goes with the registry's `movedBy`
- What: `hook/group-peer.ts` (`onBeforeSettle`: in a team job's session, at `agent_before_settle`, while the run is neither stopped nor closed, the deadline ahead, and a worker of its team runs or a batch waits, it polls `acceptBatch(…, "skip")` every 100 ms and returns the batch as one hidden `limen-group-delivery` custom message with `continue: true`; it gives way to a queued message or an aborted signal; the batch is leased, processed and released as a tool result's), `src/job/group-events.ts` (`batchPending`), `src/runtime/pi-api.ts` (the event, its result, `signal`, `hasPendingMessages()`, checked readers), `test/fake-engine.mjs` (Pi 1.5.1's end-of-run boundary); `git rm` of `src/commands/group-wait.ts`; the registry entry, the field `movedBy` and its test exceptions (`src/registry.ts`, `test/registry.test.ts`, `test/structure.test.ts`), the limit `group-wait-seconds` (`src/limit-registry.ts`); `limen group wait` exits 2 with `next` null (`src/old-names.ts`); `templates/group-member.md` (the sentence deleted), `src/parser.ts`, `docs/groups.md`, `docs/commands.md`, `docs/setup.md`, `CONTRIBUTING.md`; tests in `test/hook/group-peer.test.ts`, `test/s8-groups.test.ts`, `test/fake-engine.test.ts`, `test/runtime/pi-api.test.ts`, `test/runtime/pi-contract.test.ts`, `test/runtime/pi-contract.ts`, `test/cli/old-names.test.ts`, `test/cli/group.test.ts`, `test/limit-registry.test.ts`, `test/templates.test.ts`
- Why: G1.2, D-039, D-042, D-254 (1) and (3), T-16, T-32, T-37; review findings `ticket.md` → Decisions 4 and 5
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-207.gate` → exit 0 (3952/3952, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-207.fails` → exit 0 (33 of 412 tests of the 11 changed files fail at HEAD); review PASS in round 2, after one fix round (Decisions 4 and 5)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; the hold under the real Pi and the bridge is a check of seat step 8.1, and groups are off on every project)
- Commit: R-207
- Rollback: git revert $(git log --format=%H --grep='^R-207:' adrian-rebuild --) (nothing on disk changes form; a team job then needs `group wait` again, which its old prompt names)

## 2026-12-11 R-208 Groups take their teams' routes from `routes.json`, a team's role is named apart from the coordinator, and the fixture runs
- What: `src/project/routes.ts` (the `team` key, a list of routes, and one reader of a list entry), `src/job/group-control.ts` (a start takes its teams from the list, a rerun after `GROUP_PARTIAL_START` from its run), `src/old-names.ts` (`group start --team` exits 2 with the same start without it; `refuseRemovedEngine` loses its command-line source), the role `team` in `src/runtime/roles.ts` with `git mv templates/coordinator.md templates/team.md`, one mapping of an old `coordinator` team role in the record and run readers (`src/job/record.ts`, `src/job/group-cabinet.ts`, `src/picture/activity.ts`), one guarded read of `run.json` with typed errors and `GROUP_UNREADABLE` (`src/job/group-cabinet.ts`, `src/project/project-wake.ts`, `src/job/migration.ts`, `src/project/git.ts`), `bin/limen-group-fixture.mjs` (seat steps, the start tool's lead, the module on, a `team` list), `src/registry.ts`, `src/runtime/engine.ts`, `src/runtime/wrapper.ts`, `src/job/spawning.ts` and the other readers, `hook/group-peer.ts`; `docs/groups.md`, `docs/setup.md`, `docs/commands.md`, `docs/jobs.md`; `adrian-rebuild/tools/test-context-size.mjs`; tests in 22 files of `test/`
- Why: A-030, G1.2, T-18, T-25, T-37, D-079, D-092, D-254 (1)–(3), D-258 (2); R-206 review round 3, notes 1–3; `ticket.md` → Decisions 4–10
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-208.gate` → exit 0 (3967/3967, tools 840/840); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-208.fails` → exit 0 (76 of 731 tests of the 22 changed files fail at HEAD); review PASS in round 3, after two fix rounds (Decisions 9 and 10)
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; a real Pi run of the fixture's group is seat step 8.1, and groups are off on every project)
- Commit: R-208
- Rollback: git revert $(git log --format=%H --grep='^R-208:' adrian-rebuild --) (a record or run written after it with the role `team` reads as an unknown role before it, so the revert runs with no group run open, D-079)

## 2026-12-11 R-210 A runner unit runs a queued question's two researchers, one at a time, in a sandbox
- What: `src/research/runs.ts` and `src/research/engine-run.ts` (new: the hand-off, the run in its work folder, the end file written only when the unit's cgroup holds no other process, before the record's transition), `seat/research-account.ts` (the runner's `run`, the scan's collection into `results/` and the next hand-off, B12 with real paths), `seat/units.ts` (the runner's timer and sandboxed oneshot service), `seat/deploy.ts`, `seat/engine-setup.ts` and `seat/running-jobs.ts` (refusal while a run runs, by the printed `is-active` word), `src/config.ts` (`researchEnvironment`), `src/platform/` (`cgroupProcesses`, the empty `CapabilityBoundingSet`, `RESEARCH_STORES`), `src/runtime/hook-set.ts`, `src/runtime/wrapper.ts`, `src/limit-registry.ts`, `src/job/job-slots.ts`, `src/research/requests.ts`; `adrian-rebuild/tools/seat-check.mjs` and its test; `docs/seat/README.md`, `docs/setup.md`, `docs/commands.md`, `docs/seat/agent-setup.md`; tests in 12 files of `test/`
- Why: G1.11, A-004, A-016, B2c, D-251, D-255; `ticket.md` → Decisions 9–12
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-210.gate` → exit 0 (4026/4026, tools 842/842); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-210.fails` → exit 0 (15 of 225 tests of the 12 changed files fail at HEAD); review PASS in round 2, after one fix round (Decision 12)
- Measurement: unmeasured (plan.md → Measurement: M-11, the research runs' failure kinds; the sandbox, the cgroup and the login are seat step 8.2)
- Commit: R-210
- Rollback: git revert $(git log --format=%H --grep='^R-210:' adrian-rebuild --) (with the research module off on every project nothing on disk depends on it; on a seat with step 8.2 done, `systemctl disable --now` of the runner's timer first)

## 2026-12-11 R-211 Code fetches each cited source of a report into a folder it makes after the engine ended
- What: `src/research/fetch.ts` (new: a collected `done` researcher run's cited keys through `normalSource`, each URL by `fetch` with covered redirects only, each repository file by a blobless clone and `git cat-file blob`, files named by the key's SHA-256, the index `sources.json` written last), `src/research/runs.ts` (the sources folder, the index, the clones' folder and the reader `fetchedSources`), `src/research/sources.ts` (`repositoryFile` exported, user info refused), `seat/research-account.ts` (the missing index starts the fetch, one fetch a scan run, before any later hand-off), `seat/units.ts` (the scan's bound 1,320 s from the registry), `src/limit-registry.ts` (four limits), `src/config.ts` (the test knob `LIMEN_RESEARCH_FILE_REPOSITORIES`); `docs/seat/README.md`, `docs/setup.md`; tests in 7 files of `test/`
- Why: G1.11, T-35, D-251 (4), D-255; `ticket.md` → Decisions 1–9
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-211.gate` → exit 0 (4063/4063, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-211.fails` → exit 0 (13 of 111 tests of the 7 changed files fail at HEAD); review PASS in round 2, after one fix round (Decision 9)
- Measurement: unmeasured (plan.md → Measurement: M-11, the research runs' failure kinds; git under the scan unit, a real https clone and Node's `fetch` from the research account are seat step 8.2)
- Commit: R-211
- Rollback: git revert $(git log --format=%H --grep='^R-211:' adrian-rebuild --) (with the research module off on every project nothing on disk depends on it; a run's `sources/` and `sources.json` beside its `end.json` are left for the scan's state to keep)

## 2026-12-11 R-213 A steer reaches a team job held at the end of its run
- What: `hook/steering.ts` (in a group member's session, `agent_before_settle` marks a team job's completed run's end as held, unless the job called `finish`, and hands each pending inbox entry to Pi as a steer; the watcher's and the timer's sweep do the same while the mark holds; `agent_start`, `agent_settled`, `session_start` and `session_shutdown` clear it; the session's state in one object), `hook/group-peer.ts` (the doc comment of `givesWay` only), `docs/groups.md` (a steer to a held team job arrives while it is held); tests in `test/hook/steering.test.ts` and `test/hook/group-peer.test.ts`
- Why: D-042, D-258 (1), T-25; R-207 `outcome.md` → Open points
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-213.gate` → exit 0 (4073/4073, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-213.fails` → exit 0 (3 of 46 tests of the 2 changed files fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the new tests in the gate's time; a steer to a held team job under the real Pi and the bridge is a check of seat step 8.1, and groups are off on every project)
- Commit: R-213
- Rollback: git revert $(git log --format=%H --grep='^R-213:' adrian-rebuild --) (nothing on disk changes form; a steer to a held team job then waits for the next batch again)

## 2026-12-11 R-214 The research scan hands each question its judge after both reports, on routes the published copy gives each run
- What: `src/project/routes.ts` (the `researcher` entry one job route or a list of `RESEARCHERS` job routes, one reader of a list entry's fields with `timeout` for a job route, `copyResearchRoutes` in place of `copyJobRoute`, `ignoredRoutes`), `src/research/requests.ts` (a queued request holds `routes`, one a run, and its count is checked), `seat/research-account.ts` (routes read and `ROUTE_MISSING` refused at queue time; `advance` walks runs 1 to 3; run 3, role `judge`, handed only once runs 1 and 2 are collected `done` with their indexes; no fetch for the judge), `src/research/runs.ts` (`RESEARCHER_RUNS` and `JUDGE_RUN` from `RESEARCHERS`, the sources' paths exported), `src/research/engine-run.ts` (the judge's task: preamble, question, then per run its heading, its sources' paths and its report in a fence no line of it closes; a missing report fails the run, kind `launch`), `src/runtime/wrapper.ts` (the judge's steer "write your judgment now."), `seat/units.ts` (the runner unit's description), `src/limit-registry.ts` (the reason of `deadline-steer-percent`); `docs/setup.md`, `docs/seat/README.md`, `docs/commands.md`; tests in 6 files of `test/`
- Why: G1.11, gate 2 §6, A-008, T-25, T-29, D-251 (1), (2), (7), D-261 (1), (2); `ticket.md` → Decisions 1 and 2
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-214.gate` → exit 0 (4091/4091, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-214.fails` → exit 0 (16 of 140 tests of the 6 changed files fail at HEAD); review PASS in round 3, after two fix rounds (Decisions 1 and 2)
- Measurement: unmeasured (plan.md → Measurement: M-11, the research runs' failure kinds; the judge's run under the runner's sandbox and a question's three runs in the shared Max window are seat step 8.2)
- Commit: R-214
- Rollback: git revert $(git log --format=%H --grep='^R-214:' adrian-rebuild --) (with the research module off on every project nothing on disk depends on it; a queued request of R-214's form, `routes`, reads as none before it, and a `researcher` list in `routes.json` refuses again)

## 2026-12-12 R-202 Limen files a question's reports and judgment on main with each citation's check, and frees its slot
- What: `src/runtime/research-step.ts` (new: the seat sweep's research step, after the quality wake and before the quota resume, under the `ticket-lanes` lock: a refusal ends a question `refused`; run n collected `done` with its index files `report-<n>.md`; both reports and run 3 file `judgment.md` with its open count, then `done`; a failed run, a request lost past two sweep periods or the module off ends it `failed`; a failed try stays `pending` with its reason and is tried at the next run; a results folder with no record gets one line), `src/job/filing.ts` (the shared part of the review's and the research filing: `requireMain`, `filingReason`, `filedText`, `commitFiled`; `fileResearch`, one commit a file with the trailer `file-research <folder>`, a header of Limen's data and each citation's check, a guessed reason cut at `research-reason-characters`), `src/research/requests.ts` (states `queued`, `done`, `refused`, `failed` and their optional fields, version 1, an R-200 record reads), `src/research/runs.ts` (the collected end's route, the readers of a refusal and the spool), `src/project/coverage-rule.ts` (the entry `file-research`, exactly the three files of `spec/research/<folder>/`), `seat/research-account.ts` (the results folder made at queue time, the queue file removed after run 3 or a failure not `quota`, the daily prune at `research-results-days`), `src/project/summary.ts` (`limen status`'s research questions), `src/job/job-slots.ts`, `src/runtime/sweeping.ts`, `src/spec/lanes.ts` (`board: "unchanged"`), `src/config.ts` (`MAIN_MOVERS`), `src/registry.ts` (help lines), `src/limit-registry.ts` (two limits), `src/research/submission.ts`, `src/project/modules.ts`; `docs/commands.md`, `docs/setup.md`, `docs/seat/README.md`; tests in 10 files of `test/`
- Why: G1.11, A-046, gate 2 §6, T-35, T-25, T-28, T-29, D-121, D-251 (3), (6), (9), (10), D-261 (1), (2); `ticket.md` → Decisions 1 and 2
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-202.gate` → exit 0 (4126/4126, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-202.fails` → exit 0 (30 of 270 tests of the 10 changed files fail at HEAD); review PASS in round 2, after one fix round (Decision 1)
- Measurement: unmeasured (plan.md → Measurement: M-11, the research questions' failure kinds; the agents' account reading the research state's `results/` and `refused/` by their modes, and one question filed end to end on a real project, are seat step 8.2)
- Commit: R-202
- Rollback: git revert $(git log --format=%H --grep='^R-202:' adrian-rebuild --) (with the research module off on every project no question exists; a record of a later state than `queued` reads as BAD_DATA before it, and the coverage rule refuses a `file-research` commit again)

## 2026-12-12 R-215 The coordinator hears a question once, by a wake that counts its open divergences or names its refusal, and a spawn of a researcher or a judge refuses
- What: `src/project/project-wake.ts` (the project wake's kind `research`, keyed by the question's folder; its header computed at delivery: for `done` the judgment's path and the record's open count, or the line of a judgment that is no synthesis, for `refused` the research state's refusal, for `failed` the kind and the files filed, each then its command; `gone` for a record that does not read, is not a regular file within its bound or has not ended), `src/runtime/research-step.ts` (the wake left once when a question ends `done`, `refused` or `failed`, and for an ended question that has none), `src/research/requests.ts` (the record's and the refusal's files and validators exported), `src/runtime/roles.ts` (`startedBy: "runner"` on `researcher` and `judge`, `ROLE_BY_RUNNER`), `src/job/spawning.ts` (a spawn of either exits 2 before its task, the module's switch and any route; a researcher's `next` is `limen research submit` with its task words), `src/job/continuation.ts` (a continuation of either's old record exits 1), `src/old-names.ts` (the `--role` flag's `instead` and `next` name `limen research submit`), `src/registry.ts`; `docs/commands.md`, `docs/setup.md`, `docs/jobs.md`; tests in 6 files of `test/` and `test/plant.ts`
- Why: G1.11, T-35, T-37, T-29, D-121, D-251 (6), (13), D-261 (1); `ticket.md` → Decision 1
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-215.gate` → exit 0 (4145/4145, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-215.fails` → exit 0 (24 of 383 tests of the 6 changed files fail at HEAD); review PASS in round 2, after one fix round (Decision 1)
- Measurement: unmeasured (plan.md → Measurement: M-08, owner touchpoints by kind once research runs; the wake's delivery in a live coordinator session and its handling of open divergences are seat step 8.2)
- Commit: R-215
- Rollback: git revert $(git log --format=%H --grep='^R-215:' adrian-rebuild --) (with the research module off on every project no question exists; a `research` wake folder left before it is not delivered after, and a spawn of a researcher or a judge starts its job again)

## 2026-12-12 R-216 A question the 5-hour limit stopped is queued again 5 minutes after the reset, at most 3 times, then fails with the alert
- What: `src/runtime/research-step.ts` (a collected run `failed`, kind `quota`, keeps its question `queued` with the record's optional `quota` wait: the end's run, `endedAt` and reset, the resumes so far and the time of the next; at the reset plus 5 minutes, or the usage reading's reset when the end holds none, the spool request is written again and a resume counted; past `QUOTA_RESUMES` the question ends `failed`, kind `quota-exhausted`; no wake for a wait), `src/research/requests.ts` (the `quota` field and its validator, `requestAgain`, `isQueued`, the one presence check `entryThere`), `src/research/runs.ts` (`removeCollected`, `hasWorkFolder`), `src/research/engine-run.ts` (the shared check), `src/job/quota.ts` (`resumeAt`), `src/runtime/resuming.ts` (`usageReading` exported), `src/project/provider-usage.ts` (a comment), `seat/research-account.ts` (a request for a queued question whose run stopped on the limit removes that collected run and re-hands it, never before its reset and only once the runner removed its earlier work folder; any other is a duplicate, removed with a journal line), `seat/alerts.ts` (`failed:<kind> <folder>` once for a question that ends `failed`, and `failed:quota <folder>` once for a wait whose end holds no reset); `docs/commands.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`; tests in 3 files of `test/`
- Why: A-016 (1), (3)–(5), T-25, D-251 (12), D-261 (2); `ticket.md` → Decision 1
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-216.gate` → exit 0 (4157/4157, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-216.fails` → exit 0 (10 of 174 tests of the 3 changed files fail at HEAD); review PASS in round 2, after one fix round (Decision 1) and the main session's docs fix
- Measurement: unmeasured (plan.md → Measurement: M-11, the research questions' failure kinds; a re-queue on a real 5-hour limit, `quota-exhausted` on the seat and the alerts account's read of `.limen/research/` under the seat's umask are seat step 8.2)
- Commit: R-216
- Rollback: git revert $(git log --format=%H --grep='^R-216:' adrian-rebuild --) (with the research module off on every project no question exists; a record with a `quota` wait reads as BAD_DATA before it, and a run stopped by the limit ends its question `failed` again)

## 2026-12-12 R-217 A synthesis result with no divergence line is no synthesis
- What: `src/job/synthesis.ts` (a result that breaks no rule and holds no line `<ID>: resolved: <evidence>` or `<ID>: open: <A> / <B>` is no synthesis, its reason naming both forms, with `line: null`), `src/research/requests.ts` (the judgment count's third form `{ open: null, line: null }` and its validator; the two older forms read as before), `src/job/filing.ts` (the filed header `- Synthesis: none, no divergence line`), `src/project/project-wake.ts` (the group's and the research wake's "is no synthesis, since it holds no divergence line"); `docs/groups.md`, `docs/commands.md`; tests in 5 files of `test/`
- Why: A-113, T-35, D-262 (1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-217.gate` → exit 0 (4162/4162, tools 869/869; a first run passed every test and exited 1 only for the sheet the main session copied into `.night/` during it); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-217.fails` → exit 0 (6 of 110 tests of the 5 changed files fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-217
- Rollback: git revert $(git log --format=%H --grep='^R-217:' adrian-rebuild --) (with the research module off on every project no judgment record exists; a record holding the new count form reads as BAD_DATA before it)

## 2026-12-12 R-218 A research run has no `finish`, so its final message is its report
- What: `src/runtime/roles.ts` (the judge and the researcher take `RESEARCH_READS`, the tools `read` and `bash`; `READS` keeps `finish` for the reviewer), `src/runtime/hook-set.ts` (a research run's hooks are `steering` and `rate-limit`); `docs/seat/README.md`; tests in 3 files of `test/`
- Why: A-114, D-262 (2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-218.gate` → exit 0 (4162/4162, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-218.fails` → exit 0 (3 of 39 tests of the 3 changed files fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, the research questions' failure kinds; whether a real model with no end tool ends its turn with its report is seat step 8.2)
- Commit: R-218
- Rollback: git revert $(git log --format=%H --grep='^R-218:' adrian-rebuild --) (no file on disk changes form; a run started after it gets `finish` again)

## 2026-12-12 R-078 The research prompts and the synthesis rule say what the code does
- What: `templates/synthesis.md` (new: the synthesis rule, both divergence forms), `templates/judge.md`, `templates/researcher.md`, `templates/modules/research/manual.md` (the texts of Q-173's sheet T1–T4, word for word), `src/job/synthesis.ts` (`RESOLVED_FORM`, `OPEN_FORM`, `FORMS` built from them), `src/runtime/context-message.ts` (`synthesisRule()`), `src/research/engine-run.ts` (the judge's task holds the rule after its preamble); the four context-message goldens of the judge and the researcher removed; `adrian-rebuild/tools/role-context.mjs`, `test-context-size.mjs`; `docs/seat/README.md`, `docs/jobs.md`; tests in 3 files of `test/`
- Why: G1.11, A-046, T-35, T-14, D-251, D-262 (3), (4) and (7), D-264
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-078.gate` → exit 0 (4161/4161, tools 869/869); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-078.fails` → exit 0 (the 3 changed test files fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, the research questions' failure kinds; whether a real judge writes the rule's forms is seat step 8.2; the research tasks' budgets are M-13's, set by R-086)
- Commit: R-078
- Rollback: git revert $(git log --format=%H --grep='^R-078:' adrian-rebuild --) (the revert brings the four goldens back; no file on disk changes form)

## 2026-12-12 R-077 The group prompts say what the code does
- What: `templates/modules/group/manual.md`, `templates/group-member.md`, `templates/team.md` (the texts of Q-173's sheet T5–T8, word for word, D-263 (1)'s start sentence); `src/job/group-packet.ts`, `group-rounds.ts` (the round line ends every round but `final`, the first too; the final round's continuation holds `synthesisRule()` after its instruction), `group-control.ts` (`draft` added before a lone `final`; `GROUP_COORDINATOR_ONLY`; `GROUP_PACKET_UNCOMMITTED` names `limen ticket commit`), `group-cabinet.ts` (`FINAL_ROUND`, `presentRun`, `ofLimenForm`, `COORDINATOR_RECIPIENT`), `group-events.ts`, `group-land.ts`, `landing.ts` (`LAND_IN_GROUP`'s guard text and the record's `next` by the group's state), `continuation.ts`, `spawning.ts`; `src/registry.ts`, `src/old-names.ts` (`group wait`), `src/limit-registry.ts`, `src/project/summary.ts`, `src/project/project-wake.ts`, `src/runtime/context-message.ts`; `bin/limen-group-fixture.mjs`; "coordinator" for the group's coordinator in texts and identifiers; `docs/groups.md`, `docs/commands.md`, `docs/setup.md`, `docs/jobs.md`, `docs/herdr-status.md`; the two team goldens rewritten; tests in 8 files of `test/`
- Why: G1.2, T-35, T-18, D-122, D-251, D-254, D-262 (3) and (7), D-263 (1); AU-119
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-077.gate` → exit 0 (4174/4174, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-077.fails` → exit 0 (the 8 changed test files fail at HEAD, 15 tests); review FAIL in round 1 (AC-8, two lines of `docs/setup.md`), PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-11, the groups' failure kinds and rounds; whether real teams follow the texts is seat step 8.1; the team's and the coordinator's budgets are M-13's, set by R-086)
- Commit: R-077
- Rollback: git revert $(git log --format=%H --grep='^R-077:' adrian-rebuild --) (no file on disk changes form; the refusal code `GROUP_LEAD_ONLY` comes back)

## 2026-12-14 R-222 The group proof fixture runs on the seat as its docs say
- What: `bin/limen-group-fixture.mjs` (a ticket that passes the strict ticket check, with `- AC-1 Check: \`npm test\``; the board generated from its ticket folders in the same commit; `gateCommand` `npm test`; `maxJobs` one more than its teams; three teams on the worker's route that `limen init` wrote; the printed start with `--workers 1`); `docs/groups.md` → Reproducible proof setup; `test/bin/limen-group-fixture.test.ts`
- Why: A-115, D-268 (1), D-265 (3)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-222.gate` → exit 0 (4178/4178, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-222.fails` → exit 0 (5 of 7 tests of the changed file fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-11, the groups' failure kinds and rounds; whether a group with the fixture's settings starts, runs a team's worker and lands with no hand fix on the seat's login is seat steps 9.2 and 9.3)
- Commit: R-222
- Rollback: git revert $(git log --format=%H --grep='^R-222:' adrian-rebuild --) (the fixture makes a new repository each run; no file on disk changes form)

## 2026-12-14 R-223 A job whose route's provider has no login fails with a cause that names the provider
- What: `src/runtime/engine-login.ts` (new: the one reading of Pi's two no-login forms in the engine's first stderr line, bounded, and the `launch` failure that names the route's provider), `src/runtime/wrapper.ts`, `src/research/engine-run.ts` (both readers keep the first stderr line and end a nonzero exit with that line `launch`), `src/limit-registry.ts` (`engine-line-characters`, 200); `test/fake-engine.mjs` (the word `no-login`); `docs/setup.md`, `docs/jobs.md`, `docs/seat/README.md`; tests in 4 files of `test/`
- Why: A-116, D-268 (1), V-3
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-223.gate` → exit 0 (4192/4192, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-223.fails` → exit 0 (3 of 99 tests of the 4 changed files fail at HEAD, the new module's test file among them); review PASS in round 1 (its first reply rejected for form by `review-verdict.mjs`)
- Measurement: unmeasured (plan.md → Measurement: M-11, the jobs' failure kinds; whether the seat's real Pi writes its no-login line first on stderr and the job ends `launch` naming the provider is seat step 9.3)
- Commit: R-223
- Rollback: git revert $(git log --format=%H --grep='^R-223:' adrian-rebuild --) (records written after it keep `launch` with the detail, which the record's validator read before)

## 2026-12-14 R-224 `limen show` of a landed job shows the change it landed after its branch is deleted
- What: `src/job/listing.ts` (`jobDiffstat`: a job with a `landed` marker shows `git diff --stat <from> <sha>`, or one line `landed in <sha> at <at>` with no `from` or when git gives no diff; a job with none keeps the live diffstat), `src/project/git.ts` (`commitDiffstat`); `test/cli/show.test.ts`
- Why: A-117, D-268 (1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-224.gate` → exit 0 (4196/4196, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-224.fails` → exit 0 (3 of 33 tests of the changed file fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-224
- Rollback: git revert $(git log --format=%H --grep='^R-224:' adrian-rebuild --) (only the shown text changes)

## 2026-12-14 R-083 The test-file scans start as ratchets, and the unit test files move to their subjects
- What: `test/structure.test.ts` (T-29 scans as ratchets: placement with `REPOSITORY_TESTS` and `UNPLACED`, no `s<N>-`/`u<N>-` file with `NUMBERED`, at most one identifier per test name with `MANY_IDENTIFIERS`; one opening line), `test/boundary.test.ts` (its identifier scan moved out); `test/u1`, `u4`, `u5`, `u6`, `u7`, `u10`, `u11` moved to `test/spec/tickets.test.ts`, `test/job/wake-delivery.test.ts`, `test/runtime/stream.test.ts`, `test/picture/frontmatter.test.ts` and `test/picture/markdown.test.ts`, `test/job/job.test.ts`, `test/project/git.test.ts`, `test/picture/activity.test.ts`; `test/runtime/stalled-tool.test.ts` (one opening line); `src/limit-registry.ts`, `src/picture/markdown.ts` (the moved files' names)
- Why: T-29, D-270 (1), (2)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-083.gate` → exit 0 (4201/4201, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-083.fails test/structure.test.ts` → exit 0 (2 of 90 tests fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-083
- Rollback: git revert $(git log --format=%H --grep='^R-083:' adrian-rebuild --) (tests and two names in `src/` only)

## 2026-12-14 R-084 Comments resolve and name no person
- What: `test/structure.test.ts` (the comment scan of T-30 over `src/`, `hook/`, `seat/`, `bin/` and `test/`: identifiers resolve, no hex outside `// regression:` comments of `test/`, no debt marker, no person's name; the names scan of T-21 over `src/`, `hook/`, `seat/`, `bin/` and `templates/` with three listed tokens), `test/identifiers.ts` (one rule that resolves identifiers, read by both scans and by `test/templates.test.ts`); comments of `src/parser.ts`, `src/spec/ticket-check.ts`, `src/spec/ticket-rules.ts`, `src/job/criteria-runs.ts`, `src/job/finalize.ts`, `src/project/coverage-rule.ts`, `src/spec/board.ts`, `src/job/spawning.ts`, `src/runtime/coordinator-session.ts`, `src/job/migration.ts`, `src/job/reference.ts`, `src/project/project-wake.ts` and of eight test files
- Why: T-30, T-21; R-084's notes; R-083 review round 1 note 2
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-084.gate` → exit 0 (4205/4205, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-084.fails test/structure.test.ts test/identifiers.ts` → exit 0 (the comment scan fails at HEAD at eight sites); review FAIL in round 1, PASS in round 2
- Measurement: measured
- Commit: R-084
- Rollback: git revert $(git log --format=%H --grep='^R-084:' adrian-rebuild --) (comments and tests only)

## 2026-12-14 R-146 `limen forecast`: a ticket, a series, a milestone or the project, by Monte Carlo of the project's own history
- What: `src/job/forecasting.ts` (new: the percentiles of one ticket's lead time and of its owner part; a seeded Monte Carlo of the history's daily tickets for a series, a milestone or the project; the estimates' error; what it could not read), `src/commands/forecast.ts` (new), `src/registry.ts` (`forecast`), `src/limit-registry.ts` (`forecast-lands`, `forecast-trials`), `src/job/statistics.ts` (`queueTime` calls `timeWaited`; shared helpers exported); generated sections of `docs/commands.md` and `docs/setup.md`; `test/cli/forecast.test.ts`, `test/job/forecasting.test.ts` (new), `test/help.test.ts`, `test/registry.test.ts`, `test/structure.test.ts`
- Why: D-204 (2), T-40; R-146's note (R-145 OP 2, R-190 OP 1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-146.gate` → exit 0 (4230/4230, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-146.fails test/cli/forecast.test.ts test/job/forecasting.test.ts` → exit 0 (12 of 12 tests fail at HEAD); review FAIL in round 1, PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-06)
- Commit: R-146
- Rollback: git revert $(git log --format=%H --grep='^R-146:' adrian-rebuild --) (a new read command; nothing on disk changes)

## 2026-12-15 R-219 An estimate of work time with a basis
- What: `src/spec/tickets.ts` (`ESTIMATE` takes `<n>m`, `<n>h` or `<n>d` and means the expected work time), `src/job/statistics.ts` (`workParts`, `workTimeOf`, `closedWorkTimes`, `readJobRecords`: the records alone, with no transcript and no price file), `src/job/forecasting.ts` (the estimates' error as work time over estimate over the closed tickets; the records-only read), `src/spec/ticket-folders.ts` (`ticket new --estimate` lists the latest closed tickets with their work time from the project's records and ends the ticket with a `## Estimate` placeholder; `next` `limen ticket commit FNNN`), `src/spec/ticket-rules.ts`, `src/spec/ticket-check.ts` (`ticket.estimate-basis` at an estimate's first commit), `src/registry.ts`, `src/limit-registry.ts` (`estimate-tickets`, 10), `src/commands/ticket.ts`, `src/spec/ticket-moves.ts` (comments); `docs/jobs.md`, `docs/commands.md`, `docs/setup.md`; `test/cli/ticket.test.ts`, `test/cli/forecast.test.ts`, `test/job/statistics.test.ts`, `test/job/forecasting.test.ts`, `test/limit-registry.test.ts`, `test/spec/front-matter.test.ts`
- Why: D-263 (3), (4), D-267 (2), D-204; R-146 OP 1
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-219.gate` → exit 0 (4255/4255, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-219.fails` with the six changed test files → exit 0 (29 of 210 tests fail at HEAD); review PASS in round 1, PASS in round 2 after Decision 5's fixes
- Measurement: unmeasured (plan.md → Measurement: M-06)
- Commit: R-219
- Rollback: git revert $(git log --format=%H --grep='^R-219:' adrian-rebuild --) (no ticket may hold an `<n>m` estimate then, `ticket.md` → Risk)

## 2026-12-15 R-220 After a compaction Limen sends again the fixed text a session holds outside its context message
- What: `hook/fixed-text.ts`, `hook/entry/fixed-text-entry.ts` (new: reads the job folder's `fixed.md` once at its load and sends it again after a compaction), `src/runtime/compaction.ts` (new: `compactionResend`, the one choice of the send's options after a compaction, E-13), `hook/communication.ts` (uses it), `src/runtime/hook-set.ts` (a group member's job and a research run load `fixed-text`), `src/job/group-packet.ts` (`memberPlace`), `src/job/spawning.ts`, `src/job/creation.ts`, `src/job/continuation.ts`, `src/job/group-rounds.ts`, `src/research/engine-run.ts` (`fixed.md` written with the task from the same strings; a continuation carries its parent's); `docs/jobs.md`, `docs/setup.md`, `docs/seat/README.md`; `test/hook/fixed-text.test.ts` (new), `test/s8-groups.test.ts`, `test/research/engine-run.test.ts`, `test/job/group-packet.test.ts`, `test/job/continuation.test.ts`, `test/runtime/hook-set.test.ts`, `test/plant.ts`
- Why: D-267 (3), A-086, E-13, z. 4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-220.gate` → exit 0 (4274/4274, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-220.fails` with the six changed test files → exit 0 (8 of 12 tests fail at HEAD); review PASS in round 1, PASS in round 2 after Decision 3's fix
- Measurement: unmeasured (plan.md → Measurement: M-02)
- Commit: R-220
- Rollback: git revert $(git log --format=%H --grep='^R-220:' adrian-rebuild --) (a `fixed.md` left in a job folder is read by nothing then)

## 2026-12-15 R-086 Context-message budgets from the final measurement
- What: `test/references.ts` (`overBudget`: the ≈token count and the 10 % margin), `test/runtime/context-message.test.ts` (`ROLE_SIZES`), `test/research/engine-run.test.ts` (`TASK_SIZES`), `test/job/group-packet.test.ts` (`GROUP_SIZES`: the group contract and each round's fixed text, new); `templates/worker.md` (two sentences code guarantees leave, the findings line names `Prior findings`) and its goldens; `src/job/group-packet.ts` (`memberContract`), `src/job/group-rounds.ts` (`RESULTS_HEADING`); `src/limit-registry.ts` (`check-wake-runs`, 5), `src/project/project-wake.ts` (`checkHeader` names the first 5 failed runs and counts the rest), `test/project/project-wake.test.ts`; `docs/setup.md`, `docs/commands.md`
- Why: T-09, M-13, D-142, D-143 (4), D-267 (7), D-272; notes R-182 OP 1, R-183 OP 4, R-196 OP 1, R-151 OP 1 (Decision 1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-086.gate` → exit 0 (4280/4280, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-086.fails` → exit 0 (6 of 136 tests fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-05)
- Commit: R-086
- Rollback: git revert $(git log --format=%H --grep='^R-086:' adrian-rebuild --)

## 2026-12-15 R-221 A team job reads the findings of other members only in a tool result
- What: `src/job/group-events.ts` (the hold's batch holds Limen's lifecycle lines and the coordinator's findings, with `findingsForToolResult`, the count of the waiting findings of teams and workers, which stay queued; `holdPending`, `unreadFindings`), `hook/group-peer.ts` (a count-only message only for a finding the session's hold has not counted), `src/job/group-rounds.ts` (a round's result but the final one's ends with the findings its job did not read); `docs/groups.md`; `test/hook/group-peer.test.ts` (the R-207 OP 4 test fails without the loop), `test/job/group-events.test.ts`, `test/job/group-rounds.test.ts`
- Why: D-267 (5), A-069, D-042, z. 15
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-221.gate` → exit 0 (4289/4289, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-221.fails` → exit 0 (7 of 36 tests fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-02)
- Commit: R-221
- Rollback: git revert $(git log --format=%H --grep='^R-221:' adrian-rebuild --)

## 2026-12-15 R-241 The spawn, Herdr and doorbell scenarios move to the files of their commands and modules
- What: `test/s1-spawn.test.ts`, `test/s2-herdr.test.ts`, `test/s10-doorbell.test.ts` (removed); their 27 tests in `test/cli/spawn.test.ts`, `test/cli/open.test.ts` (new), `test/cli/diff.test.ts` (new) and `test/cli/github.test.ts`, by the command each runs; `test/plant.ts` (one fake Herdr serves them); the QUALITY_ROLE_TASK test split by its input; `test/structure.test.ts` (`UNPLACED` and `NUMBERED` lose the three files)
- Why: T-29 (1), (3), (5), (6), D-270 (1), (2), N8
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-241.gate` → exit 0 (4290/4290, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-241.fails test/structure.test.ts` → exit 0 (2 of 94 tests fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-241
- Rollback: git revert $(git log --format=%H --grep='^R-241:' adrian-rebuild --)

## 2026-12-15 R-242 The finish and wake story moves to `hook/wake` with a run per test
- What: `test/s3-finish-wake.test.ts` (removed); its seven wake tests in `test/hook/wake.test.ts` and its origin and start-queue tests in `test/cli/spawn.test.ts`, each on its own plant; `test/hook/wake.test.ts` waits only through the plant's `within` or `until` (the local `until` and `settlesWithin` gone) and opens the A-089 FIFO `r+`, so a dead reader fails the test within its bound (N4); `test/plant.ts` (`endedLines`: the fake Herdr's `calls()` and `pids()` read whole lines), `test/plant.test.ts`; `test/structure.test.ts`, `src/limit-registry.ts`, and the comments of `test/fake-engine.test.ts` and `test/s8-groups.test.ts`
- Why: T-29 (1), (3), (5), (6), T-31 (4), D-270 (1)–(3), N4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-242.gate` → exit 0 (4291/4291, tools 872/872), after a first run's failure fixed by Decision 3; `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-242.fails test/structure.test.ts` → exit 0 (2 of 94 tests fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-242
- Rollback: git revert $(git log --format=%H --grep='^R-242:' adrian-rebuild --)

## 2026-12-15 R-243 The steering story moves to the files of its hooks and commands, each test with its own run
- What: `test/s4-steering.test.ts` (removed); its second-init test in `test/cli/init.test.ts`, its four tests of what a coordinator's and a worker's model see in `test/hook/communication.test.ts`, its three steer tests in `test/hook/steering.test.ts` and its continuation test in `test/cli/continue.test.ts`, each on its own plant and run (N1); `test/plant.ts` (`GUIDANCE`, `commitGuidance`, `runCoordinator`, `firstView`, `occurrences`); `test/structure.test.ts`; the four target files open with one line
- Why: T-29 (1), (3), (5), (6), D-270 (1)–(3), N1
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-243.gate` → exit 0 (4291/4291, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-243.fails test/structure.test.ts` → exit 0 (2 of 94 tests fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-243
- Rollback: git revert $(git log --format=%H --grep='^R-243:' adrian-rebuild --)

## 2026-12-15 R-244 The group story moves to the files of its commands, hook and round modules, with no fixed hold
- What: `test/s8-groups.test.ts` (removed); its tests in `test/cli/group.test.ts` (nine), `test/cli/spawn.test.ts`, `test/cli/old-names.test.ts`, `test/hook/group-peer.test.ts` and `test/hook/fixed-text.test.ts` (three), each on its own plant and group run or in a `describe` whose `before` makes one run its tests only read; the 12-second hold, the unbounded spin and the two `delay`s of `test/hook/group-peer.test.ts` give way to `until`, a test signal and an `r+` FIFO; `src/lock.ts` and `src/config.ts` (the test knob `LIMEN_LOCK_WAITERS`: a wait for a live owner leaves a sign in test mode, Decision 4), `test/lock.test.ts`, `test/config.test.ts`; `test/plant.ts` (the shared group setup), `test/structure.test.ts`, `src/limit-registry.ts`; three files open with one line
- Why: T-29 (1), (3), (5), (6), T-31 (4), T-03, D-029, D-270 (1)–(3), N2, N6
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-244.gate` → exit 0 (4293/4293, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-244.fails test/lock.test.ts test/structure.test.ts` → exit 0 (4 of 121 tests fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-244
- Rollback: git revert $(git log --format=%H --grep='^R-244:' adrian-rebuild --)

## 2026-12-15 R-245 The housekeeping tests move to the seat sweep's and the registry's files, and every other test file is placed
- What: `test/s9-housekeeping.test.ts` (removed); seven of its tests in `test/cli/seat-sweep.test.ts` (the old `test/cli/sweep.test.ts`, by `git mv`) and `:305` in `test/project/seat.test.ts` under a name that says how it differs from A-087's test (Decision 2), each on its own plant, `survivors` through `within`, the FIFO through `r+`; the eleven other files of `UNPLACED` at their subjects: `test/cli/land-refusals.test.ts` into `test/cli/land.test.ts`, `test/group-extensions.test.ts` into `test/cli/group.test.ts`, `test/runtime/pi-stores.test.ts` into `test/seat/engine-setup.test.ts`, `test/seat/land-owner.test.ts` into `test/seat/owner-channel.test.ts`, `test/spec/imports.test.ts` into `test/structure.test.ts`, `test/cli/old-hosted.test.ts` into `test/cli/show.test.ts`, `test/hook/wake.test.ts`, the new `test/integrations/github-review.test.ts` and `test/cli/group.test.ts`, and the moves to `test/picture/picture-serve.test.ts`, `test/spec/lanes.test.ts`, `test/cli/spec-fix.test.ts` and `test/old-names.test.ts`; `UNPLACED` and `NUMBERED` gone (T-29 (6)'s stage-6 condition met); shared helpers in `test/plant.ts`; `src/limit-registry.ts`, `test/registry.test.ts`, `src/spec/map-check.ts`; every written or moved file opens with one line
- Why: T-29 (1), (5), (6), T-25, T-31 (4), D-270 (1)–(3)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-245.gate` → exit 0 (4293/4293, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-245.fails` → exit 0 (the two T-29 scans fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-245
- Rollback: git revert $(git log --format=%H --grep='^R-245:' adrian-rebuild --)

## 2026-12-15 R-240 The ratchets count today's sites, and two scans join them: `biome-ignore` debt and catches that end without a throw
- What: `test/structure.test.ts`: the four count ratchets (`UNTYPED_THROWS` 58, `JSON_PARSE` 23, `CASTS` 35 and 6) compare by equality with a message that says what to do; `SWALLOWED` gives way to an AST scan of catch clauses and rejection handlers that can end without a throw, outside `bestEffort` and an absence check (`ENOENT`, `ENOTDIR`, `ESRCH`, `missingPath`), a map of 87 files and 325 handlers whose failure lists each file's handler lines; a `biome-ignore` scan (a rule and a reason; the seven debt suppressions on `DEBT_SUPPRESSIONS`); `appendFile` and `appendFileSync` are write primitives, the fourteen sites on `WRITE_EXCEPTIONS` with a `why` each
- Why: T-01, T-27 (1), (2), T-25 (1), D-269 (1)–(3), (5)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-240.gate` → exit 0 (4300/4300, tools 872/872); no fails-before (no mechanism of Limen changes): the fixture tests failed before their scans and one mutation run per scan (`outcome.md`); review PASS in round 2
- Measurement: measured
- Commit: R-240
- Rollback: git revert $(git log --format=%H --grep='^R-240:' adrian-rebuild --)

## 2026-12-15 R-225 Seat tools fail with Limen's error type: the start tool, the GitHub setup and deploy
- What: `seat/tool-outcome.ts`: `failureOutcome`, the one renderer of every seat tool's entry (a `LimenError` as its message and T-02's final line, a `SeatFailure` as before until R-226, any other value `INTERNAL` with its stack and the final line), and `unreadablePath` (`PATH_UNREADABLE`); `seat/coordinator.ts`, `github-setup.ts`, `deploy.ts`, `main-watch.ts`, `usage-poll.ts`, `accounts.ts`, `bridge-contract.ts`, `running-jobs.ts` throw `LimenError` with a code per failure and the step joined to the message, `next` null; the entry points of `alerts.ts`, `egress.ts`, `engine-setup.ts`, `owner-channel.ts`, `research-account.ts` use the renderer; N6: the GitHub setup's failed reads end exit 4 naming the path; N9: Pi's status 129–255 → `PI_SIGNALLED`, 126–128 → `SCOPE_FAILED`, exit 4; N12: `readRoutes` (`src/project/routes.ts`) keeps the read's error as the cause, and the start tool's step for an unreadable routes file is root's new write of the published copy; `docs/seat/README.md`, `docs/setup.md`; the seat tests read the final line through `test/final-line.ts`
- Why: T-01, T-02, D-046, D-269 (1), (4) (a), (d), (5); notes N5 (first half), N6, N9 (start tool), N12 (`COORDINATOR_ROUTE`) of the R-082 inventory
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-225.main.gate` → exit 0 (4306/4306, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-225.main.fails` → exit 0 (73 tests fail at HEAD, the new N6, N9 and N12 tests among them); review PASS in round 1
- Measurement: measured
- Commit: R-225
- Rollback: git revert $(git log --format=%H --grep='^R-225:' adrian-rebuild --)

## 2026-12-16 R-226 The other seat tools fail with Limen's error type, and `SeatFailure` goes
- What: `seat/alerts.ts`, `egress.ts`, `engine-setup.ts`, `owner-channel.ts`, `research-account.ts` throw `LimenError` by R-225's Decision 2 (a code per failure, the step joined to the message, `next` null); `seat/tool-outcome.ts` loses `SeatFailure` and gains `internalFailure` (`INTERNAL`), and `failureOutcome` prints an internal error's stack (its cause's, else its own) before the final line; the invariants of `alerts.ts`, `egress.ts`, `units.ts` and deploy's wrap after the checkout are `INTERNAL` (deploy: an internal Limen error stays exit 5); the research spool's unreadable entries are `BAD_DATA` naming the file (`queuedFile`, `handOffFile` of `src/research/`); the start tool's two reads end `PATH_UNREADABLE` (exit 4); one placement of the seat's system units, `placeSystemUnits` (`seat/units.ts`), for the five tools with units (the GitHub setup's included); one choice of the worst failure, `worstFailure` (`src/outcome.ts`), for the seat sweep and the research scan; `docs/seat/README.md`, `docs/setup.md`; the seat tests read the final line, and `test/seat/tool-outcome.test.ts` tests the renderer
- Why: T-01, T-02, T-25, T-29, D-269 (1), (4) (a), (5); note N5 (second half) of the R-082 inventory; R-226's note (R-225 Open point 1)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-226.r2.gate` → exit 0 (4316/4316, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-226.r2.fails` → exit 0 (113 tests fail at HEAD, each new test among them); review PASS in round 2
- Measurement: measured
- Commit: R-226
- Rollback: git revert $(git log --format=%H --grep='^R-226:' adrian-rebuild --)

## 2026-12-16 R-233 The wake hook's factory is split into named parts
- What: `hook/wake.ts`: `limenWake` is a 14-line factory that makes one `WakeSession` (the former `let`s, sets and maps of the factory, read at call time) and registers its seven handlers and the `limen` command through named functions in `e2f7d7f3`'s order; every inner function is a module function that takes the state; no `biome-ignore` left; `test/structure.test.ts`: `DEBT_SUPPRESSIONS` loses `hook/wake.ts`'s entry
- Why: T-27, D-269 (1), (3); row R-233 of the R-082 inventory (E10, 1 of 7)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-233.gate` → exit 0 (4316/4316, tools 872/872), every test of the wake hook unchanged; no fails-before (no mechanism of Limen changes, AC-6); review PASS in round 1
- Measurement: measured
- Commit: R-233
- Rollback: git revert $(git log --format=%H --grep='^R-233:' adrian-rebuild --)

## 2026-12-16 R-231 `group share`, `group close` and `steer` go through the runner, and the group files pass validators
- What: `src/commands/group.ts`, `steer.ts`: the three commands are `operationHandler`s; `src/job/group-events.ts` (`shareOperation`, under the group's launch lock, the event written under the cabinet lock inside it), `group-control.ts` (`closeOperation`, the member list and each member's over-and-clean fact held and re-read under the launch lock), `steer-delivery.ts` (`steerOperation`, the job running, its process group, the ready mark and a free entry number held and re-read under the job's lock), `steer-inbox.ts` (`freeNumber`, `inboxFull`; `enqueueSteer` refuses before its first write); typed refusals `SHARE_LENGTH`, `GROUP_MEMBER_UNCOMMITTED`, `JOB_NOT_RUNNING`, `STEER_EMPTY`, `STEER_NOT_READY`, `STEER_INBOX_FULL` (refused, Decision 1), and `GROUP_CLOSED`, `GROUP_TEAM_UNKNOWN`, `GROUP_RUN_LIVE` reused, each in its entry's `refuses` (`src/registry.ts`); the group's events, lifecycle marker and receipts read through hand-written validators of `src/boundary.ts`'s parts (`BAD_DATA` naming the file and the field), the run file through `parseJson` keeping `GROUP_RECORD`; `src/limit-registry.ts` and `docs/setup.md`'s limits cell (`share-characters` in `shareOperation`); the `limen steer` tests in the new `test/cli/steer.test.ts`; the ratchets of `test/structure.test.ts` and `test/registry.test.ts` fall (untyped throws 58→48, outside the runner 11→8, `JSON.parse` 23→17, casts 35→30, throwless handlers of group-events and group-cabinet to 0, codes without a test 44→42)
- Why: T-38, T-01, T-02, T-27, D-070, D-269 (1), (5); row R-231 of the R-082 inventory; note N1
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-231.r2.gate` → exit 0 (4332/4332, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-231.r2.fails` → exit 0 (22 of 277 fail at HEAD: the seventeen new tests and five ratchets); review PASS in round 2
- Measurement: measured
- Commit: R-231
- Rollback: git revert $(git log --format=%H --grep='^R-231:' adrian-rebuild --)

## 2026-12-16 R-232 `init`, `workspace init`, `ticket new` and `migrate` go through the runner, and their refusals are typed
- What: `src/commands/init.ts`, `ticket.ts`, `migrate.ts`: the four commands are `operationHandler`s; `src/project/setup.ts` (`initOperation`, `workspaceInitOperation` under the new setup lock `.limen/init`, `dropLeftoversOperation`; `again` is `string | null`, Decision 1), `src/spec/ticket-folders.ts` (`newTicketOperation` under the ticket-number lock, `ticketNumberLock` of `src/spec/series.ts`, the next free number held; the template read through the read view), `src/job/migration.ts` (`migrationOperation` under `jobsLock`, every step planned in validate; `--dry-run` runs validate only); typed refusals `LEGACY_CONTROL_PATH`, `WORKSPACE_IN_GIT`, `BAD_TITLE`, `BAD_TOUCHES`, `TEMPLATE_NO_OUTCOME`, `BRANCH_IS_TARGET`, and `NOT_A_REPOSITORY`, `NOT_A_PROJECT`, `BAD_BRANCH`, `PICTURE_INVALID`, `TICKET_CHECK_FAILED` reused (`src/spec/ticket-check.ts`, `src/picture/ticket-map.ts`), each in its entry's `refuses` (`src/registry.ts`); N13: `openRequests` (`src/owner/question-changes.ts`) names each request written, and `migrateTickets` (`src/spec/ticket-migration.ts`) wraps a failed request write as the commit's failure; `series.ts`'s handlers test `missingPath` and its casts go; new tests `test/project/setup.test.ts`, `test/spec/ticket-folders.test.ts`, `test/job/migration.test.ts`; the ratchets fall (untyped throws 48→36, outside the runner 8→4, casts 30→28, `ERRNO_TYPED` 6→3, throwless handlers of setup, series and ticket-folders to 0, codes without a test 42→41, `READ_WAITS` loses `series.ts`)
- Why: T-38, T-01, T-02, T-25, D-070, D-269 (1), (2), (5); row R-232 of the R-082 inventory; notes N1, N13
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-232.r2.gate` → exit 0 (4349/4349, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-232.fails` → exit 0 (24 of 492 fail at HEAD: the seventeen new tests, one changed test and six ratchets; round 2 changed no test file); review PASS in round 2
- Measurement: measured
- Commit: R-232
- Rollback: git revert $(git log --format=%H --grep='^R-232:' adrian-rebuild --)

## 2026-12-16 R-235 The job wrapper is split into named steps, and its side channels go through one best-effort function
- What: new `src/side.ts` (`bestEffort(sink, channel, work)`, `SideFailureSink`, `sideFailure`, `listSink`; no named function inside `bestEffort`, so the handler scan needs no change); `src/runtime/wrapper.ts`: `failLog` goes, `runInternalJob` becomes named steps (`scopeChecked`, `wrapperRun`, `startedRunning`, `runEngine`, `startEngine`, `armLimits`, `endOfEngine`) over one `WrapperRun` and one `EngineRun`, with no `biome-ignore`; every side write (`log`, `engine events`, `scope samples` with the end's sample of N4, `deadline steer`, `result`) goes through `bestEffort` into a sink that keeps the failure for `finalizeJob` and queues a `side failure: <channel>: …` line; `src/job/finalize.ts` (`sideFailures` option written with the terminal state; `commit count`, `log`, `criteria run` and the scope readings through `bestEffort`), `src/job/criteria-runs.ts` (`dueRun` takes the sink); `src/job/steer-delivery.ts`: a STEER_INBOX_FULL inside `limen steer`'s apply ends in STATE_CHANGED (Decision 1), comments there and in `steer-inbox.ts`; tests `test/side.test.ts` (new), `test/runtime/wrapper.test.ts`, `test/job/steer-delivery.test.ts`; the ratchets of `test/structure.test.ts` fall (throwless handlers of wrapper 10→1, finalize 10→6, criteria-runs 5→4; `DEBT_SUPPRESSIONS` loses both entries of the wrapper)
- Why: T-01, T-27, T-38 (2), D-092, D-269 (1), (5); row R-235 of the R-082 inventory (E10, 2 of 7); note N4, R-240's note 3, R-231's note
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-235.gate` → exit 0 (4355/4355, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-235.fails` → exit 0 (9 of 152 fail at HEAD: the three new tests, `test/side.test.ts` and five ratchets); review PASS in round 1
- Measurement: measured
- Commit: R-235
- Rollback: git revert $(git log --format=%H --grep='^R-235:' adrian-rebuild --)

## 2026-12-16 R-227 One module holds Git's object-id and name patterns, `main`'s ref and root's Node path
- What: new `src/git-names.ts` (`SHA1_ID_TEXT`, `SHORT_ID_TEXT`, `SHA1_ID`, `OBJECT_ID` (40 or 64), `SHORT_ID`, `PROJECT_NAME` moved from `src/project/published-copy.ts`, `MAIN_REF`; no I/O); the callers read it, each taking what it took at `e683ea81`: `seat/main-watch.ts`, `deploy.ts`, `owner-channel.ts`; `src/job/read-only.ts`, `record.ts` (its exported `COMMIT` goes), `verdict.ts`, `prior-findings.ts`, `spec-only.ts`; `src/project/main-move.ts`, `project-wake.ts`, `owner-view.ts`, `published-copy.ts`, `git.ts`, `coverage-rule.ts`, `check-records.ts`, `main-guard.ts` (the hook's text byte for byte the same); `src/integrations/github-poller.ts`, `github-review.ts`; `src/research/sources.ts`, `requests.ts`; `src/picture/picture-model.ts` (lower-cased, then `SHA1_ID`); `ROOT_NODE` of `src/platform/engine-install.ts` is read by `src/platform/systemd-units.ts`, `seat/github-setup.ts`, `src/integrations/github-doctor.ts`, `seat/units.ts`, `seat/egress.ts` and `owner-channel.ts`'s `HELPER`; `src/project/planning.ts` tests `JOB_ID`; `adrian-rebuild/tools/seat-check.mjs` reads `SHA1_ID`, `PROJECT_NAME` and `ROOT_NODE` (Decisions 2–4); a T-25 scan in `test/structure.test.ts` (literals through the syntax tree, one exception `ASKED_SHA`) with its self-test; tests `test/git-names.test.ts`, `test/project/planning.test.ts` (new), `test/seat/main-watch.test.ts`, `test/job/read-only.test.ts`, `test/seat/deploy.test.ts`
- Why: T-25 (1), (3), D-196, D-269 (1), (5); row R-227 of the R-082 inventory; notes N10, N12; open point 8
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-227.gate` → exit 0 (4369/4369, tools 872/872) after the gate fix of Decisions 2–4; `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-227.fails` → exit 0 (4 of 202 fail at HEAD: `test/git-names.test.ts`, the planning refusal, the T-25 scan, T-29's placement); review PASS in round 1
- Measurement: measured
- Commit: R-227
- Rollback: git revert $(git log --format=%H --grep='^R-227:' adrian-rebuild --)

## 2026-12-16 R-234 The hook delivery names every failure: wake, steering, finish and wake delivery
- What: `src/side.ts` (`SideFailureSink.add` may return a promise that `bestEffort` awaits; new `SyncSideFailureSink` and `bestEffortSync(sink, channel, work)`, Decision 3); `hook/wake.ts` (N8: `undamaged` names any failure of one job as its damage, in the chat and the refusal file, and the sweep goes on; the sweep and the start chain end in `bestEffort` with the coordinator process's sink, whose refusal-file write has the chat as its sink; N9: a failed recursive `watch` is named and the sweep timer runs; N12: `registerProject`'s failure reaches the refusal file; `notMigratedReason` reads `migrationRefusalSync`); `hook/steering.ts` (side steps through `bestEffortSync`, a failed move to `steer/rejected/` is the job's side failure and the walk goes on, kept failures are written before a walk so a handed steer is never lost); `hook/finish.ts` (a failed `result` write is the job's side failure); `src/job/wake-delivery.ts` (explicit `EEXIST` and `missingPath` checks, a required sink); `src/job/record.ts` (`migrationRefusalSync`); `src/job/criteria-runs.ts` (one line for Biome); tests `test/side.test.ts`, `test/hook/wake.test.ts`, `test/hook/steering.test.ts`, `test/hook/finish.test.ts`, `test/job/wake-delivery.test.ts`, `test/job/record.test.ts`; `test/structure.test.ts`: the handler scan counts no handler in either best-effort function and reads `EEXIST` as an explicit condition, `THROWLESS_HANDLERS` loses the four files and nine `EEXIST` handlers in eight others; `taste.md` → T-01 (dated entry) and `taste-digest.md`
- Why: T-01, D-092, D-269 (1), (5); row R-234 of the R-082 inventory; notes N8, N9 (its hook part) and N12 (its `registerProject` part); `ticket.md` → Decisions 1–6
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-234.r2.gate` → exit 0 (4381/4381, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-234.r2.fails` → exit 0 (12 of 221 fail at HEAD); review FAIL in round 1 (one blocking finding, fixed), PASS in round 2
- Measurement: measured
- Commit: R-234
- Rollback: git revert $(git log --format=%H --grep='^R-234:' adrian-rebuild --)

## 2026-12-16 R-228 One walk of root ownership: the doctor, the poller and the GitHub setup judge paths through one module
- What: `src/platform/root-owned.ts` (an owner set and a start above the path, `rootOwnedUid` exported); `src/integrations/github-doctor.ts` (`safeFolders`, `safeParents`, `rootOwnedRelease`, the walks of `rootLink` and `rootExecutable`, `SeatRoot` and `SEAT_ROOT` go; root's uid and the tops from the module's knobs; 19 handlers and the cast go; `canRead` by `test -r`); `src/integrations/github-poller.ts` (`privatePath` goes; a missing part of the key's or the state's path is `GITHUB_CONFIG` naming it); `seat/github-setup.ts` (`sharedPart` goes; its `root` and `rootUid` go to the module); `src/integrations/github-review.ts` (`githubOrigin`); tests `test/platform/root-owned.test.ts`, `test/integrations/github-doctor.test.ts` (the state test independent of the temporary folder's mode), `test/seat/github-setup.test.ts`, `test/cli/github.test.ts`; `test/structure.test.ts` (T-25's `0o022` scan with three listed files; `THROWLESS_HANDLERS` of the doctor 24→5, `CASTS.runtime` 28→26)
- Why: T-25 (1), T-01, D-196 (3), D-269 (1), (5); row R-228 of the R-082 inventory (§4 7, E12); notes N10, N15 (its `rootExecutable` part) and R-083's note on the doctor's state test
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-228.gate` → exit 0 (4391/4391, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-228.fails` → exit 0 (13 of 265 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-228
- Rollback: git revert $(git log --format=%H --grep='^R-228:' adrian-rebuild --)

## 2026-12-16 R-229 The GitHub poller's files pass boundary validators
- What: `src/integrations/github-review.ts` (`githubData`, the claim and binding validators and their shared field validators; `readBinding` reads a missing binding with `missingPath`); `src/integrations/github-poller.ts` (`api` takes a validator for every answer; `found` reads a 404 from the response; new code `GITHUB_API`; N7: the no-job answer reads an empty file as none and a damaged one as `BAD_DATA`; `pinnedRefs`; the cursors' validators; the sudo check is `GITHUB_PRIVILEGED`); `src/integrations/github-copy.ts` (`claimOf` names the copy's path) and its callers in `src/integrations/github-claims.ts`; `src/boundary.ts` (`optionalFields`); `src/registry.ts` (`GITHUB_BINDING` goes, `github poll` declares `GITHUB_PRIVILEGED`); `docs/commands.md`; tests `test/integrations/github-poller.test.ts`, `test/integrations/github-review.test.ts`, `test/integrations/github-claims.test.ts`, `test/cli/github.test.ts`, `test/boundary.test.ts`; ratchets of `test/structure.test.ts` and `test/registry.test.ts` (untyped throws 36→31, `JSON_PARSE` 17→9, `CASTS.runtime` 15, poller handlers 7→5, the review's entry and its `ERRNO_TYPED` line go)
- Why: T-27 (2), T-01, D-269 (1), (5) (open point 7, the codes); row R-229 of the R-082 inventory; note N7; `ticket.md` → Decision 1
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-229.gate` → exit 0 (4400/4400, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-229.fails` → exit 0 (13 of 268 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-229
- Rollback: git revert $(git log --format=%H --grep='^R-229:' adrian-rebuild --)

## 2026-12-16 R-230 `github connect`, `deliver`, `disconnect` and `resolve` go through the runner, and the GitHub refusals are typed
- What: `src/commands/github.ts` (the four handlers are `operationHandler`s); `src/integrations/github-claims.ts` (`connectOperation`, `noJobAnswerOperation`, `disconnectDoorbell` and `handOffClaim` through `validate` then `apply`; the shared argument checks `claimArgument`, `nonceArgument`, `exactRoot`, `boundClaim`; twelve typed sites, new codes `BAD_NONCE`, `BAD_ANSWER`, `GITHUB_BOUND`, `GITHUB_GROUP`); `src/integrations/github-coordinator.ts` (`currentBinding` gives `GITHUB_DISCONNECTED` for every command, ensure's `BAD_ROOT`); `src/integrations/github-doctor.ts` (`GITHUB_DOCTOR_FAILED`, exit 4); `src/registry.ts` (the `refuses` lists); `docs/commands.md`, `docs/seat/agent-setup.md`; tests `test/cli/github.test.ts`, `test/integrations/github-claims.test.ts`; ratchets of `test/structure.test.ts` and `test/registry.test.ts` (untyped throws 31→16, `OUTSIDE_RUNNER` 4→0, `WITHOUT_CODE_TEST` 40→34, `READ_REFUSALS` typed)
- Why: T-38, T-01, T-02, D-070 (2), D-269 (1), (3), (5) (open point 7, the codes); row R-230 of the R-082 inventory; note N1; `ticket.md` → Decisions 1 and 2
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-230.gate` → exit 0 (4417/4417, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-230.fails` → exit 0 (18 of 244 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-230
- Rollback: git revert $(git log --format=%H --grep='^R-230:' adrian-rebuild --)

## 2026-12-16 R-236 The start queue, recovery, pruning and the stream reader name their failures
- What: `src/runtime/queue-reading.ts`, `start-queue.ts`, `recovery.ts` (`claimRecovery` split into named steps, its suppression gone), `pruning.ts`, `stream.ts` (no handler that ends without a throw: each rethrows, reads an explicit condition or goes through `bestEffort`); N3 (every reader of the queue fails on an unreadable entry or listing), N15 (the knob's read fails on anything but a missing file); `src/job/record.ts` (`recordOrDamage`), `src/project/git.ts` (`worktreeChangesOrFailure`); the trash sink through `src/runtime/retiring.ts`, `sweeping.ts`, `src/job/landing.ts`, `abandoning.ts`, `criteria-runs.ts`; the handler scan of `test/structure.test.ts` reads the pair EEXIST and ENOTEMPTY as one condition; tests `test/runtime/queue-reading.test.ts`, `start-queue.test.ts`, `pruning.test.ts`, `retiring.test.ts`, `reap.test.ts`, `stream.test.ts`, `test/cli/seat-sweep.test.ts`, `abandon.test.ts`, `land.test.ts`, `test/job/criteria-runs.test.ts`; ratchets (five files' handlers to none, `JSON_PARSE` 9→6, `CASTS.runtime` 15→11, the recovery suppression gone)
- Why: T-01, T-27, D-092, D-269 (1)–(3), (5); row R-236 of the R-082 inventory; notes N3, N15 and N9's recovery part; `ticket.md` → Decisions 1–4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-236.gate` → exit 0 (4432/4432, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-236.fails` → exit 0 (15 of 401 fail at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-236
- Rollback: git revert $(git log --format=%H --grep='^R-236:' adrian-rebuild --)

## 2026-12-16 R-237 The record reader's damage names one safe step, and the job modules name their failures
- What: `src/job/record.ts` (every unreadable `record.json` ends in one `BAD_DATA` whose step names the job's worktree and branch from git's worktree list, or why none is named, and the repair from the job's log, never a move of the folder; the read rule's look before its open; `progressOrDamage`; `textFile` and `knownZone` without a catch-all); `src/job/rounds.ts` (`countedRecord` gone, so "out of .limen/" left `src/`), `unlanded.ts`, `group-land.ts`, `land-conditions.ts`, `spawning.ts`, `continuation.ts`, `stopping.ts`, `listing.ts`, `finalize.ts` (side channels through `bestEffort`), `job.ts` (`JOB_FIELD_EMPTY`, `JOB_STATE_UNKNOWN`); `src/owner/decision-changes.ts` (`notOpened` keeps the commit failure's message and `next`); `src/runtime/pruning.ts` (the trash line outside the worktree root); `docs/commands.md`, `docs/jobs.md`; tests `test/job/`, `test/runtime/pruning.test.ts`, `test/cli/` (continue, decide, ticket, spawn, land, seat-sweep), `test/plant.ts`; ratchets of `test/structure.test.ts` (untyped throws 16→12, seven files' handlers to none)
- Why: T-01, T-25, D-092, D-269 (1), (3), (4) (b), (5) (open points 7 and 11); row R-237 of the R-082 inventory; note N14 and the notes of R-219's and R-236's reviews
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-237.gate` → exit 0 (4440/4440, tools 872/872; its first run failed only D-105's check on the day session's drafts); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-237.fails` → exit 0 (17 of 824 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-237
- Rollback: git revert $(git log --format=%H --grep='^R-237:' adrian-rebuild --)

## 2026-12-17 R-239 Every declared code has its `CODE:` test, and every refusal test of a change command compares the snapshot
- What: `test/coverage.ts` (scan (b)3 reads the command a test runs through the plant's `limen`, and holds by its code a test of a change entry's code in which it reads no run); `test/registry.test.ts` (the fixtures of both rules; `WITHOUT_CODE_TEST` and `WITHOUT_SNAPSHOT` gone, `UNREACHED` names `BAD_PRIORITY` with its reason); 36 new refusal tests between two snapshots in `test/cli/spawn.test.ts`, `continue.test.ts`, `group.test.ts`, `stop.test.ts`, `github.test.ts`, `picture.test.ts`; snapshots in `test/cli/land.test.ts`, `ticket.test.ts`, `test/old-names.test.ts`, `test/outcome.test.ts`, `test/job/reference.test.ts`; two split tests; casts of `test/` to typed values and `src/boundary.ts`'s validators (`CASTS.test` 6→0)
- Why: T-28 (1), T-38 (3), (4), T-27 (2), D-075, D-080, D-269 (1), (3); row R-239 of the R-082 inventory; note N2; `ticket.md` → Decisions 1–5
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-239.gate` → exit 0 (4478/4478, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-239.fails-fixture test/registry.test.ts` → exit 0 (5 of 38 fail at HEAD; the new `CODE:` tests pass at HEAD by Decision 1); review PASS in round 2
- Measurement: measured
- Commit: R-239
- Rollback: git revert $(git log --format=%H --grep='^R-239:' adrian-rebuild --)

## 2026-12-17 R-238 Herdr, the status summary, Picture and the platform name their failures and parse through validators
- What: `src/integrations/herdr.ts` (Herdr's answers through validators, `herdrAnswer` and `tabThere` as values, the close's log lines through a sink, `HERDR_FAILED` and `BAD_DATA` for its throws); `src/project/summary.ts` (the agent and tab lists through validators, explicit absence checks, the per-repository Git line through `bestEffortSync`); `src/project/inherit.ts`, `published-copy.ts`; `src/picture/` (activity, check, serve with `BAD_PORT` and `PORT_IN_USE`, dataset, model, primary checkout); `src/platform/linux.ts` (`SCOPE_START_FAILED`, the `/proc` and cgroup reads end on any failure but absence), `systemd-units.ts` (`PACKAGE_ROOT_INVALID`, `UNIT_DIRECTIVE_INVALID`, `UNIT_HEADER_INVALID`); `src/config.ts` (`CONFIG_NAME_UNKNOWN`); `src/lock.ts` (a failed release joins the operation's error); `src/boundary.ts`; `src/project/git.ts` (`REPO_MISSING`, class environment, for a gone workspace repository); `src/registry.ts`; `bin/limen-group-fixture.mjs`; `docs/commands.md`; tests of these modules, `test/project/inherit.test.ts` (new), `test/plant.ts`; ratchets of `test/structure.test.ts` (untyped throws 12→1, `JSON_PARSE` 6→0, runtime casts 11→5, ten files' handlers to none, `ERRNO_TYPED` gone, `HANDLER_EXCEPTIONS` with three entries)
- Why: T-01, T-02, T-25, T-27, D-092, D-269 (1), (3), (5) (open points 7, 10 and 11), D-275; row R-238 of the R-082 inventory; R-237 `outcome.md` → Open point 3
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-238.gate` → exit 0 (4497/4497, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-238.fails` → exit 0 (28 of 412 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-238
- Rollback: git revert $(git log --format=%H --grep='^R-238:' adrian-rebuild --)

## 2026-12-17 R-246 No real waiting in tests: `waitJob` waits for the lock, and a scan holds the count at zero
- What: `test/plant.ts` (`jobWait`, the waiter's check as a function the child and an in-process test run, which waits for the job folder's lock; `lockReleased` gone; `exitedWithin`, the one poll of processes; `release()` opens `fake-gate` `r+`; one definition of `fresh`, `HELD`/`OPEN`, `jobEnded`, `processExited`; `herdrFake` for `TAB_HERDR` and the doorbell's fake; `engineLines` through `endedLines`; the fetch sink's `delayMs` gone); `test/structure.test.ts` (the T-31 (4) scan with its fixture and `KEPT_WAITS`); `test/fake-engine.mjs` (no pauses); 23 test files of `test/cli/`, `test/job/`, `test/runtime/`, `test/hook/wake.test.ts`, `test/research/engine-run.test.ts`, `test/fake-engine.test.ts`, `test/old-names.test.ts`, `test/registry.test.ts`, `test/plant.test.ts` (each counted wait bounded by a signal or `within`, FIFO opens `r+`, one opening line); `adrian-rebuild/audit.md` (A-118) and `plan.md` (D-276, R-252) from the cleanup race its `fails-before.mjs` run met
- Why: T-31 (4), T-25, T-29 (5), D-115 (3), D-270 (1)–(3); row R-246 of the R-083 inventory; notes N2, N4, N6 and of R-241–R-245; D-276
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-246.gate` → exit 0 (4500/4500, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-246.fails` → exit 0 only for A-118's failure (a change of tests only passes in the tool's copy; the implementer's in-tree runs are the proof, AC-8); `node --test test/hook/wake.test.ts` 10 times → 10 of 10 exit 0; review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-246
- Rollback: git revert $(git log --format=%H --grep='^R-246:' adrian-rebuild --)

## 2026-12-17 R-247 Every registry command has its success test
- What: success tests named `limen <command words>: …` for `board`, `show`, `ticket check`, `seat queue` (new `test/cli/seat-queue.test.ts`), `github ensure`, `picture serve` (its served `/activity.json` whole), `stop`, `steer`, `workspace init`, `group share`, `group stop` and `group advance`, in their commands' files; `test/plant.ts` (`liveProcess`, one live stand-in for the steer and group tests); `test/registry.test.ts` (`WITHOUT_SUCCESS_TEST` holds `github doctor` alone, with its reason and R-253); one opening line in each test file it writes; `plan.md` (D-277, R-253)
- Why: T-28, T-29 (5), T-25 (2), D-076, D-270 (1)–(3); row R-247 of the R-083 inventory; D-277
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-247.gate` → exit 0 (4511/4511, tools 872/872), after each round; `fails-before.mjs` not run (no change of mechanism; the implementer's in-tree run shows the list's rule failing before its change); review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-247
- Rollback: git revert $(git log --format=%H --grep='^R-247:' adrian-rebuild --)

## 2026-12-17 R-248 Each named test checks one mechanism, and the named test files open with one line
- What: splits in `test/project/published-copy.test.ts`, `test/research/engine-run.test.ts`, `test/research/runs.test.ts`, `test/seat/research-account.test.ts`, `test/job/forecasting.test.ts`, `test/hook/fixed-text.test.ts`; spawn's refusal table into four `CODE:` tests (`test/cli/spawn.test.ts`); the group's whole run (`test/cli/group.test.ts`) keeps only the checks no `CODE:` test makes, and `GROUP_EXTENSIONS`'s spawn and continuation tests check its words (`test/cli/continue.test.ts`); the wake's A-008 check (`test/job/wake-text.test.ts`) and the `Result:` line's own test; names with one identifier and `MANY_IDENTIFIERS` gone (`test/structure.test.ts`); "team job" in `test/job/finalize.test.ts`; one opening line in each test file it writes (`decide`, `deploy`, `answer`, `limen-group-fixture`, `github-doctor` and others)
- Why: T-29 (2), (3), (5), T-18, D-092, D-270 (1)–(3); row R-248 of the R-083 inventory; notes N5–N9 and of R-146, R-220, R-228, R-239
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-248.gate` → exit 0 (4527/4527, tools 872/872), after each of three rounds; `fails-before.mjs` not run (Decision 3; the implementer's in-tree bite runs are the evidence); review PASS in round 3 (round 2's blocking finding settled under D-183 and D-227 (3), Decision 5)
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-248
- Rollback: git revert $(git log --format=%H --grep='^R-248:' adrian-rebuild --)

## 2026-12-17 R-249 The seat tools name their failures: no handler of `seat/` ends without a throw
- What: `seat/` (`alerts`, `bridge-contract`, `coordinator` with `PATH_UNREADABLE` for `namedRoot`'s read, `deploy`, `egress-proxy` with `startProxy` and its final line, `egress`, `engine-setup`, `github-setup`, `main-watch`, `owner-channel`, `registries`, `research-account`, `sweep-units` with its final line, `usage-poll`, and `tool-outcome`, the tools' one ending); the owner channel and its install name an unreadable registry and registry line; `src/project/published-copy.ts` (`repositoryFileOrDamage`); `docs/seat/README.md`, `docs/setup.md`; tests of `test/seat/` (coordinator, deploy, egress-proxy, tool-outcome, main-watch, owner-channel); `test/structure.test.ts` (`THROWLESS_HANDLERS` without `seat/`, `HANDLER_EXCEPTIONS` at 13 entries, each with its reason)
- Why: T-01, T-02, T-25, D-269 (3), (4) (a), (5) (open points 7, 10 and 11), D-275; R-226 `outcome.md` → Open points 1 and 2; R-234 Decision 5
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-249.gate` → exit 0 (4540/4540, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-249.fails` → exit 0 (13 of 346 fail at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-249
- Rollback: git revert $(git log --format=%H --grep='^R-249:' adrian-rebuild --)

## 2026-12-17 R-250 GitHub, research and the project modules name their failures and parse through validators
- What: `src/integrations/` (`github-doctor` with `checkRead` and `GITHUB_DOCTOR_TOOLS`, `github-poller` with `answerData` and `projectPass`, `github-outbound`'s `readVisibility`, `coordinator-refusals`), `src/project/` (`project-wake`, `owner-view`, `main-move`, `published-copy`'s `copiedCommitOrDamage`), `src/research/` (`engine-run`, `fetch`, `requests`), `src/system-error.ts` (`unlessMissing`, `isSystemError`), `src/platform/requirements.ts`, `src/platform/root-owned.ts`, `seat/github-setup.ts`, `src/job/migration.ts`, `src/job/record.ts`, `src/owner/questions.ts`, `src/runtime/foreign-work.ts`, `docs/commands.md`; tests of these modules; `test/structure.test.ts` (`THROWLESS_HANDLERS` without these files, `HANDLER_EXCEPTIONS` at 28 entries, the T-25 scan of one missing-path helper)
- Why: T-01, T-12, T-25 (1), T-27 (2), D-269 (3), (5) (open points 7, 10 and 11), D-275; R-228 `review.md` → Round 1, notes 4 and 5; R-229 `review.md` → Round 1, note 4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-250.gate` → exit 0 (4558/4558, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-250.fails` → exit 0 (17 of 346 fail at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-250
- Rollback: git revert $(git log --format=%H --grep='^R-250:' adrian-rebuild --)

## 2026-12-17 R-251 The runtime, the job modules R-237 left, the hooks and the remaining modules name their failures: every ratchet of R-240 outside R-082's files reaches zero
- What: `src/runtime/` (`reap` with `orSweepFailure`, `sweeping`, `foreign-work`, `research-step`, `resuming`, `queue-diagnosis`, `pi-api` with `guardedCall`, `wrapper` with `TRANSPORT_MISSING`, `stream`), `src/job/` (`record` with the log line before the record, `group-cabinet`'s typed run validator, `group-control`, `criteria-runs`, `migration`, `read-only`, `land-conditions`, `result`, `reference` naming the branch of a damaged record, `statistics`, `steer-inbox`, `usage`, `job`), `hook/` (`communication`, `statusline`, `steering` keeping one entry per failure); `docs/commands.md`, `docs/jobs.md`, `docs/groups.md`; tests of these modules and `test/plant.ts`; `test/structure.test.ts` (`THROWLESS_HANDLERS` empty, `UNTYPED_THROWS` 0, `CASTS.runtime` 1, `HANDLER_EXCEPTIONS` at 48 entries)
- Why: T-01, T-02, T-27 (2), D-269 (3), (5) (open points 7, 10 and 11), D-275; R-234 `review.md` → Round 2, notes 1 and 2, `outcome.md` → Open point 3; R-237 `outcome.md` → Open point 4
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-251.gate` → exit 0 (4563/4563, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-251.fails` → exit 0 (9 of 403 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-251
- Rollback: git revert $(git log --format=%H --grep='^R-251:' adrian-rebuild --)

## 2026-12-17 R-252 A wake test's folder removal waits for the hook's last sweep
- What: `hook/wake.ts` (`sweepRun` holds the running sweep's promise, `hookSettled` waits for it); `test/hook/wake.test.ts` (the A-118 reproduction, `sessionStartWritten`, `hookProject`'s comment)
- Why: A-118, D-276; R-252 Decision 1 (a gate's `WRAPPER_NOT_READY`, A-099's class)
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-252.gate` → exit 0 (4564/4564, tools 872/872; the run before it exit 1, Decision 1); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-252.fails` → exit 0 (1 of 73 fails at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-252
- Rollback: git revert $(git log --format=%H --grep='^R-252:' adrian-rebuild --)

## 2026-12-17 R-253 `github doctor` runs on a seat a test can build, and has its success test
- What: `src/integrations/github-doctor.ts` (the seat's fixed paths below `LIMEN_GITHUB_SEAT` in test mode, the service's and the sudoers file's owner through `rootOwnedUid()`, the worker's uid from `LIMEN_WORKER_UID` in test mode); `src/config.ts` (the two knobs, kind `test`); `test/doctor-seat.ts` (the seat builder); `test/cli/github.test.ts` (the success test), `test/integrations/github-doctor.test.ts` (T-03 and the owner tests), `test/registry.test.ts` (`WITHOUT_SUCCESS_TEST` empty), `test/config.test.ts`
- Why: T-28, T-03, D-076, D-277; R-247 Decision 3
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-253.gate` → exit 0 (4567/4567, tools 872/872; the run before it exit 1, Decision 1); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-253.fails` → exit 0 (4 of 198 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-253
- Rollback: git revert $(git log --format=%H --grep='^R-253:' adrian-rebuild --)

## 2026-12-17 R-254 The lint configuration names no deleted file or person, and Picture's front-matter parser is split into named steps
- What: `src/picture/frontmatter.ts` (named steps, no `biome-ignore`, `emptyLineMap` in place of the cast); `test/picture/frontmatter.test.ts` (25 characterization tests); `test/structure.test.ts` (`CASTS.runtime` 0, `DEBT_SUPPRESSIONS` empty, the names scan reads `biome.jsonc`); `biome.jsonc` (the override gone, the limits' comments); `CONTRIBUTING.md`, `.agents/limen/styleguide.md` (the override's sentences)
- Why: T-27, T-21, D-269, D-278
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-254.gate` → exit 0 (4592/4592, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-254.fails` → exit 0 (3 of 143 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-254
- Rollback: git revert $(git log --format=%H --grep='^R-254:' adrian-rebuild --)

## 2026-12-17 R-257 Two waits get seams: the wrapper's decoder is a function, `finalizeJob` has a seam before its transition, and the wake fixtures write valid progress
- What: `src/runtime/wrapper.ts` (`createStdoutDecoder`, no `setEncoding`); `src/job/finalize.ts` (`FinalizeOptions.beforeTransition`); `test/runtime/wrapper.test.ts` (the decoder's cut and end tests), `test/job/finalize.test.ts` (T-05 at the seam, the FIFO gone), `test/hook/wake.test.ts` (`THINKING`, a valid progress)
- Why: T-31, D-270, D-276, D-278
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-257.gate` → exit 0 (4594/4594, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-257.fails` → exit 0 (2 of 105 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-257
- Rollback: git revert $(git log --format=%H --grep='^R-257:' adrian-rebuild --)

## 2026-12-17 R-255 The handler exceptions are final: each entry holds its count, R-251's catch-alls are narrowed or keep a reason, and `branchTip` tells a missing branch from a failed read
- What: `test/structure.test.ts` (`HandlerException.count`, `staleExceptions` both ways, its fixture test, the list's comment); `src/project/git.ts` (`branchTip` throws GIT_FAILED for any exit but 0 and 1, `branchTipOrFailure`); `src/job/land-conditions.ts`, `src/project/quality-window.ts`, `src/project/replaying.ts`, `src/project/owner-view.ts` (its callers); `src/runtime/foreign-work.ts` (`fileOwners`), `src/job/read-only.ts` (`takenState`, `readOnlyEffect`'s reason), `src/job/group-rounds.ts` (`startRound`'s reason); `test/project/git.test.ts`, `test/job/land-conditions.test.ts`, `test/runtime/foreign-work.test.ts`, `test/job/read-only.test.ts`
- Why: T-01, T-25, T-27, D-269, D-278
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-255.gate` → exit 0 (4599/4599, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-255.fails` → exit 0 (4 of 202 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-255
- Rollback: git revert $(git log --format=%H --grep='^R-255:' adrian-rebuild --)

## 2026-12-17 R-256 Tests read JSON through the boundary's validators, and the cast scan counts an annotation on `JSON.parse`
- What: `test/structure.test.ts` (`castsIn` counts `typedParse`: a declaration, a typed return and a typed arrow taking `JSON.parse`; its fixture test; the comment above `CASTS`); `test/checked-json.ts` (new: `checkedJson`, `stringsByName`); `test/plant.ts` (`engineLines` takes a validator, `engineEvents`, `engineViews`, `requests`, `transcriptEntry`, `engineArgs`, `jobWait`'s waiter reads through `readRecordSync`); the 36 reads of `test/cli/continue.test.ts`, `test/cli/escalate.test.ts`, `test/cli/github.test.ts`, `test/cli/group.test.ts`, `test/cli/spawn.test.ts`, `test/hook/entry.test.ts`, `test/hook/group-peer.test.ts`, `test/integrations/github-poller.test.ts`, `test/job/filing.test.ts`, `test/job/group-events.test.ts`, `test/project/routes.test.ts`, `test/research/engine-run.test.ts`, `test/runtime/escalation-step.test.ts`, `test/runtime/job-setup.test.ts`, `test/runtime/research-step.test.ts`, `test/runtime/wrapper.test.ts`, `test/seat/coordinator.test.ts`, `test/seat/engine-setup.test.ts`, `test/seat/engine-setup-fixture.ts`, `test/seat/usage-poll.test.ts`; the typed `engineLines` callers of `test/fake-engine.test.ts`, `test/hook/wake.test.ts`, `test/hook/fixed-text.test.ts`
- Why: T-25, T-27, D-269, D-278
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-256.gate` → exit 0 (4600/4600, tools 872/872); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-256.fails` → exit 1 with no failing test, as a change of tests only expects (D-276 (4)); the fixture test's in-tree run before the scan changed → exit 1 (`outcome.md` → Fails before); review PASS in round 1
- Measurement: measured
- Commit: R-256
- Rollback: git revert $(git log --format=%H --grep='^R-256:' adrian-rebuild --)

## 2026-12-18 R-259 The word plant leaves `test/`: the test fixture module and its names say project
- What: `test/plant.ts` → `test/test-project.ts` and `test/plant.test.ts` → `test/test-project.test.ts` (`git mv`); `plant()` → `testProject()`, `Plant` → `TestProject` and the other names, comments and test titles of 139 files of `test/` that said plant for the test's project; the comment lines the rename pushed past 120 columns rewrapped; `test/coverage.ts`, `test/registry.test.ts`, `test/structure.test.ts` follow the module's file name; `adrian-rebuild/tools/role-context.mjs` loads `test/test-project.ts` and falls back to `test/plant.ts` for the refs before R-259, `adrian-rebuild/tools/test-context-size.mjs` (a run at `a0.8.0`), `adrian-rebuild/tools/gate.mjs` and `adrian-rebuild/tools/gate-env.mjs` (comments)
- Why: T-18, T-27, D-146, D-279
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-259.gate` → exit 0 (4600/4600, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-259.fails` → exit 0 (2 of 3733 fail at HEAD); `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0 (7/7); review PASS in round 2
- Measurement: measured
- Commit: R-259
- Rollback: git revert $(git log --format=%H --grep='^R-259:' adrian-rebuild --)

## 2026-12-18 R-082 Every ratchet reaches zero: the lint configuration, the front-matter parser splits and the end of `UNTYPED`
- What: `src/outcome.ts` (`failureOf`: a Node system error ends `SYSTEM_FAILED`, class environment; any other value that is no `LimenError` ends `INTERNAL`; `UNTYPED` gone), `src/operation.ts` (`SYSTEM_FAILED` in `SHARED_CODES`), `src/system-error.ts` (header), `src/boundary.ts` (comment); `src/project/git.ts` (`gitText` through `requireGit`, `GIT_FAILED`), `src/spec/ticket-check.ts` (`git archive` gives `GIT_FAILED`, `tar` gives `CHECK_FAILED`); `src/runtime/start-queue.ts` and `src/registry.ts` (`BAD_PRIORITY` gone); `test/structure.test.ts` (every scan at zero an assertion of zero, every exception list final with a reason per entry and a stale check, `JOB_FOLDER_READERS` among them, `Promise<unknown>` exempt only for async functions); `test/outcome.test.ts`, `test/registry.test.ts`, `test/project/git.test.ts`, `test/cli/ticket.test.ts`, `test/operation.test.ts`, `test/job/job.test.ts`; `docs/commands.md` (`SYSTEM_FAILED`, the change commands' shape)
- Why: T-27, T-01, T-02, T-25, D-269, D-278
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-082.gate` → exit 0 (4609/4609, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-082.fails` → exit 0 (7 of 382 fail at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-082
- Rollback: git revert $(git log --format=%H --grep='^R-082:' adrian-rebuild --)

## 2026-12-18 R-260 T-18's words leave the code: identifiers and texts say project, activity, group registry and the GitHub module
- What: identifiers and user-facing texts of 72 files of `src/`, `hook/`, `seat/`, `bin/` and `templates/` and the names `test/` imports from them (pulse → activity, cabinet → group registry, doorbell → the GitHub module, plant → project, keeper, "owner-facing coordinator" and the group's lead → coordinator); `src/project/inherit.ts` → `src/project/limen-package.ts`, `src/job/group-cabinet.ts` → `src/job/group-registry.ts` with their tests (`git mv`); older data read in both forms (`OLDER_GITHUB_MARKER` in `src/integrations/github-review.ts`, `OLDER_RUN_FIELDS` of the group run file) or rewritten once by a new `limen migrate` step for Picture's node kind (`OLDER_PROJECT_KIND`, `src/spec/map-check.ts`, `src/picture/ticket-map.ts`), each with a fixture test of an old file; 37 files of `test/`
- Why: T-18, D-146, D-280
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-260.gate` → exit 0 (4614/4614, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-260.fails` → exit 0 (38 of 166 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-260
- Rollback: git revert $(git log --format=%H --grep='^R-260:' adrian-rebuild --) (+ a project's map kind rewritten back by hand, if it ran `limen migrate`)

## 2026-12-18 R-085 The table of old command names leaves; the final help
- What: `src/old-names.ts` and `test/old-names.test.ts` removed, `src/parser.ts`, `src/operation.ts` (`REMOVED` out of `SHARED_CODES`); `src/project/removed-names.ts` and `src/job/migration.ts` (`limen migrate`'s report of removed names in a project's own text); `src/registry.ts` and `src/help.ts` (the final summaries of `seat sweep`, `migrate`, `github connect`); `seat/egress.ts`, `seat/egress-proxy.ts` (lines within 100 characters); `src/project/main-move.ts` (`CHECKOUT_BEHIND` names the target), `src/job/land-conditions.ts` (`RUN_NOT_PASSED` names its reason's step); `hook/statusline.ts`, `src/runtime/pi-api.ts` (comments); `docs/commands.md`; tests, `test/structure.test.ts` (T-18's scan, the glossary test)
- Why: T-18, T-19, T-10, D-104, D-146 (2), D-279 (1), D-280; the notes of R-101, R-131, R-164, R-073, R-172, R-173, R-187, R-188
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-085.gate` → exit 0 (4577/4577, tools 873/873; the run before it exit 2, Decision 3); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-085.fails` → exit 0 (28 of 1360 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-085
- Rollback: git revert $(git log --format=%H --grep='^R-085:' adrian-rebuild --)

## 2026-12-18 R-258 One clock that a test drives: the module, its test knob, the test project's clock file and the spawn's handshake on it
- What: `src/clock.ts` (new: `Clock`, the system clock, the file clock of test mode, `BAD_DATA` for an unreadable clock file); `src/config.ts` (the test knob `LIMEN_CLOCK`); `src/job/spawning.ts` (the handshake's bound a timer on the process's clock, the `bound` argument gone); `seat/egress-proxy.ts` (`ProxyClock` folded into `Clock`); `test/clock.test.ts`, `test/manual-clock.ts` (new); `test/test-project.ts` (a frozen clock file in every test project, `advanceClock`), `test/test-project.test.ts`, `test/config.test.ts`, `test/job/spawning.test.ts`, `test/seat/egress-proxy.test.ts`, `test/cli/spawn.test.ts`
- Why: T-31, T-03, D-270, D-276, D-278, D-281
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-258.gate` → exit 0 (4589/4589, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-258.fails` → exit 0 (6 of 259 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-258
- Rollback: git revert $(git log --format=%H --grep='^R-258:' adrian-rebuild --)

## 2026-12-18 R-264 The wrapper's limits and the TERM's grace run on the clock
- What: `src/clock.ts` (`after`'s required `failed`, `heldWithin`, no throw from a callback); `src/runtime/wrapper.ts` (the time limit, the 80 % steer, the group deadline, the stall window and both graces on the clock; the signs armed before their lines); `src/runtime/reap.ts`, `src/job/stopping.ts`, `src/job/criteria-runs.ts` (`termAndGrace`), `src/research/engine-run.ts` (graces and the research limit on the clock); `src/runtime/job-setup.ts` (the `--prepare` limit a clock timer); `src/job/spawning.ts` (the handshake's timer inside its `try`); `src/config.ts` (`LIMEN_STOP_GRACE_MS` `removed`); `seat/egress-proxy.ts` (`failed` callbacks); `test/manual-clock.ts` (`clockOf`, `fail`), `test/test-project.ts` (`servedScope`, `breakClock`); the tests of the wrapper, stop, criteria runs, spawn, wake, job setup, reap, research runs, the clock, config and spawning
- Why: T-31, T-03, D-278, D-281
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-264.gate` → exit 0 (4600/4600, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-264.fails` → exit 0 (24 of 374 fail or are cancelled at HEAD); review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-264
- Rollback: git revert $(git log --format=%H --grep='^R-264:' adrian-rebuild --)

## 2026-12-18 R-265 The start queue's thresholds and settle and a Check's limit run on the clock
- What: `src/job/criteria-runs.ts` (a Check's limit and its grace on the run's clock, armed before the scope; a failing clock ends the scope and records the Check not run); `src/runtime/start-queue.ts` (the thresholds, `queued.since`, `last-start`, `leftAt` and the start notice's wait on the wrapper's clock; the poll stays real); `src/runtime/queue-reading.ts` (`settleLeft(gate, now)`; `settle` takes `"0s"`, off); `src/runtime/queue-report.ts` (`limen seat queue` on one clock reading); `src/runtime/wrapper.ts` (its clock to the queue); `src/config.ts` (`LIMEN_CRITERIA_MINUTE_MS` `removed`); `docs/jobs.md` (the settle's "0s"); `test/test-project.ts` (`{"settle":"0s"}`, `clockNow`); the tests of the wrapper, criteria runs, the start queue, queue reading, seat queue, spawn, config and structure
- Why: T-31, T-03, D-278, D-281
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-265.gate` → exit 0 (4602/4602, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-265.fails` → exit 0 (17 of 256 fail or are cancelled at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-265
- Rollback: git revert $(git log --format=%H --grep='^R-265:' adrian-rebuild --)

## 2026-12-19 R-266 The other limits tests wait out run on the clock, and a scan holds the class at zero
- What: `src/lock.ts` (the lock's wait bound on the clock, `LockOptions.clock`); `src/integrations/herdr.ts` (the daily close of leftover tabs, a close's retry and its call bound on the clock); `src/job/steer-delivery.ts`, `src/job/group-control.ts` (a steer's wait for the ready mark, `group stop`'s wait for a member); `hook/wake.ts` (the Herdr call's bound a timer on the hook's clock); `src/clock.ts` (`boundOn`, a file clock's sign of each armed timer); `src/config.ts` (`LIMEN_LOCK_WAIT_MS`, `LIMEN_LEFTOVER_TABS_MS` `removed`); `src/runtime/queue-report.ts` (R-265's notes); `test/structure.test.ts` (the scan of shortened limits, the clock's read walk); `test/test-project.ts`, `test/manual-clock.ts`, `test/environment.ts`; the tests of the lock, Herdr, the seat sweep, steer, group, wake, GitHub, criteria runs, config and others
- Why: T-31, T-03, D-278, D-281
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-266.gate` → exit 0 (4614/4614, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-266.fails` → exit 0 (22 of 180 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10)
- Commit: R-266
- Rollback: git revert $(git log --format=%H --grep='^R-266:' adrian-rebuild --)

## 2026-12-19 R-261 Code constants reach the docs in generated sections with staleness and width tests
- What: `src/doc-sections.ts` (new: the table of the 15 generated sections, `sectionIn`, `withSection`); the one-line meanings beside their constants in `src/outcome.ts`, `src/job/record.ts`, `src/research/requests.ts`, `src/project/limits.ts`, `src/project/modules.ts` (`MODULE_SUMMARIES`, read by `src/registry.ts`), `src/platform/requirements.ts`, `seat/alerts.ts`; `src/spec/acceptance.ts` (`ACCEPTANCE_FORMS`, `ACCEPTANCE_RULES`); `src/limit-registry.ts` (the limits as a list); the generated sections of `docs/commands.md`, `docs/jobs.md`, `docs/setup.md`, `docs/seat/README.md` and the comment of `templates/spec/features/_template/ticket.md`; `test/doc-sections.test.ts`, `test/rewrite-doc-sections.ts` (new), `test/limit-registry.test.ts`, `test/spec/acceptance.test.ts`
- Why: A-084, T-02, T-10, D-282
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-261.gate` → exit 0 (4633/4633, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-261.fails` → exit 0 (3 of 21 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-261
- Rollback: git revert $(git log --format=%H --grep='^R-261:' adrian-rebuild --)

## 2026-12-19 R-262 The job and command docs say what the final code does
- What: `docs/commands.md`, `docs/jobs.md`, `docs/groups.md`, `docs/picture.md`, `docs/herdr-status.md` (outside the generated sections: the inventory's fixes M1–M5, J1–J5, G1, H1–H3, P1 and the demands of N2, N4, N7, N8, N10, N11; T-18's words; the GIF a relative link; the removed commands and flags as unknown ones); `docs/setup.md` (one link); `templates/modules/group/manual.md` (the pointer names the Limen package); `test/doc-links.test.ts`, `test/doc-links.ts` (new: every relative link and anchor of `docs/` resolves)
- Why: A-084, T-18, D-282
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-262.gate` → exit 0 (4635/4635, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-262.fails` → exit 0 (1 of 2 fails at HEAD); review PASS in round 2
- Measurement: measured
- Commit: R-262
- Rollback: git revert $(git log --format=%H --grep='^R-262:' adrian-rebuild --)

## 2026-12-19 R-267 `seat/deploy.ts` deploys commits of `main` after the rebuild
- What: `seat/deploy.ts` (`BRANCH` is `main`: the fetch, the ancestor check and the NOT_ON_BRANCH refusal read `origin/main`); `test/seat/deploy.test.ts` (the fixture's origin holds `main` and a second branch `adrian-rebuild` with a commit `main` lacks; the NOT_ON_BRANCH test refuses it); `docs/seat/agent-setup.md` (`origin/main`)
- Why: D-282
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-267.gate` → exit 0 (4635/4635, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-267.fails` → exit 0 (26 of 51 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-267
- Rollback: git revert $(git log --format=%H --grep='^R-267:' adrian-rebuild --)

## 2026-12-19 R-263 The setup and seat docs say what the final code and the seat do, and name no one
- What: `docs/setup.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/remote.md` (outside the generated sections: the inventory's fixes U1–U4, W1–W7, E1–E5, A1–A6 and the demands of N5, N6, N9, N11; every clone names this repository's `main`; the GitHub steps moved to `docs/seat/README.md` with placeholders; T-18's words); `templates/manual.md` (the pointer names the Limen package) and its reference file `test/runtime/context-message/owner-facing-coordinator.md`; `test/structure.test.ts` (T-21's names scan and T-18's old-word scan read `docs/`, with `OLD_WORD_PHRASES`)
- Why: A-084, T-18, T-21, D-282
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-263.gate` → exit 0 (4637/4637, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-263.fails` → exit 0 (2 of 132 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-263
- Rollback: git revert $(git log --format=%H --grep='^R-263:' adrian-rebuild --)

## 2026-12-19 R-081 `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the ticket template and `package.json` from the code; `SECURITY.md` names the boundaries and accepted risks
- What: `README.md` (D-282 (1)'s opening with T-39's pointer link, the banner and the promotion gone, the seat's install from `main`); `SECURITY.md` (the boundaries by mechanism and place, the mistake guards, gate 2's accepted risks with their reasons and audit links, contact only by a private GitHub report); `CONTRIBUTING.md` (C1–C8, T-09's order of repair, the T-34 test); `templates/spec/features/_template/ticket.md` and `src/spec/acceptance.ts` (the hand-copy sentence gone, the Acceptance meanings on one line) and `docs/jobs.md` (regenerated); `package.json`, `package-lock.json` (`limen`, private, no author, this repository); `docs/assets/mega-logo-badge.svg`, `docs/assets/mega-logo.svg` removed; `test/structure.test.ts` (the names, old-word and contact scans read the root files; T-39's `ATTRIBUTION` token), `test/doc-links.ts`, `test/doc-links.test.ts` (the root files, a linked image's both targets), `test/doc-sections.test.ts`
- Why: A-050, A-084, T-02, T-10, T-21, T-39, D-282
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-081.gate` → exit 0 (4641/4641, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-081.fails` → exit 0 (4 of 156 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-081
- Rollback: git revert $(git log --format=%H --grep='^R-081:' adrian-rebuild --)

## 2026-12-20 R-268 Test mode holds only outside a root-owned release
- What: `src/config.ts` (one predicate of test mode: `LIMEN_TEST_MODE=1` and Limen's own package folder, by the module's location, not owned by uid 0; `testKnob` and `wrapperEnvironment` ask it), `test/config.test.ts` (two A-119 tests, a folder of the account's and one of root's), `SECURITY.md` (Root-owned code: root's release ignores the marker and every knob), `docs/jobs.md` (Test mode: the condition, and the tests' need of a checkout root does not own)
- Why: A-119, T-03, D-285
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-268.gate2` → exit 0 (4643/4643, tools 873/873; the first run's one failure is A-121, D-287); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-268.fails` → exit 0 (2 of 34 fail at HEAD); review PASS in round 1
- Measurement: measured
- Commit: R-268
- Rollback: git revert $(git log --format=%H --grep='^R-268:' adrian-rebuild --)

## 2026-12-20 R-270 Tests read a job's steer inbox by its numbered entries
- What: `test/test-project.ts` (`inboxSteers`: the texts of a job's inbox entries, the names of digits in their numeric order, as the steering hook takes them), `test/test-project.test.ts` (the helper's tests: an entry's temp and another name are no entry; the order by number), `test/cli/spawn.test.ts`, `test/runtime/wrapper.test.ts`, `test/hook/wake.test.ts` (their waits and assertions read through the helper)
- Why: A-121, D-287
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-270.gate` → exit 0 (4645/4645, tools 873/873); the implementer's in-tree run of the helper's tests before the helper → exit 1 (D-276 (4)); review PASS in round 1
- Measurement: measured
- Commit: R-270
- Rollback: git revert $(git log --format=%H --grep='^R-270:' adrian-rebuild --)

## 2026-12-20 R-269 The CI check's time limit fits the gate
- What: `.github/workflows/check.yml` (`timeout-minutes: 120` with its basis; the `push` trigger with no branch filter), `test/structure.test.ts` (a block reader of the workflow and the A-120 tests: the steps run `npm ci` and `npm run check`, the trigger has no filter, the limit is at least 120 minutes), `CONTRIBUTING.md` (CI on each push of any branch and each pull request, with the limit)
- Why: A-120, D-285
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-269.gate` → exit 0 (4649/4649, tools 873/873); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-269.fails` → exit 0 (2 of 138 fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the first run on GitHub's runner after the push)
- Commit: R-269
- Rollback: git revert $(git log --format=%H --grep='^R-269:' adrian-rebuild --)

## 2026-12-20 R-271 Hook tests shut their session down before their folder is removed
- What: `test/environment.ts` (`teardown(t, step)`: one `after` hook per test whose steps run last added first, each also after an earlier step threw; `inTemporaryProject` adds its removal through it), `test/hook/steering.test.ts`, `test/hook/wake.test.ts` and `test/hook/statusline.test.ts` (the hook session's shutdown or the footer's dispose as a teardown step after the project's), `test/test-project.test.ts` (the A-122 order test in a child run and the test of `teardown`)
- Why: A-122, D-288
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-271.gate` → exit 0 (4651/4651, tools 874/874); the implementer's in-tree run of the order's test before the change → exit 1 (D-276 (4)); review PASS in round 1
- Measurement: measured
- Commit: R-271
- Rollback: git revert $(git log --format=%H --grep='^R-271:' adrian-rebuild --)

## 2026-12-20 R-272 CI passes on GitHub's runner
- What: `.github/workflows/check.yml` (a step after `actions/setup-node` that takes the group's and others' write right from the Node it installed, found from `node`'s real path), `src/integrations/github-doctor.ts` (the sudo policy file read through `checkRead`, a failed read named on its FIX line), `test/integrations/github-doctor.test.ts` and `test/doctor-seat.ts` (the doctor's EACCES test), `test/structure.test.ts` (the step's place and its effect on a fixture; the A-120 test compares the npm commands), `test/outcome.test.ts` and `test/seat/owner-channel.test.ts` (the `EISDIR` message of Node 24 and of Node 26)
- Why: A-123, D-290
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-272.gate` → exit 0 (4654/4654, tools 874/874); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-272.fails` → exit 0 (the 3 new tests fail at HEAD); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the run on GitHub's runner for this commit, which must end `success` before `main` moves, D-290)
- Commit: R-272
- Rollback: git revert $(git log --format=%H --grep='^R-272:' adrian-rebuild --)

## 2026-12-20 R-273 The fake engine's block survives a TERM to its process group
- What: `test/fake-engine.mjs` (`block` makes its FIFO with `mkfifo` in a process group of its own, awaited), `test/fake-engine.test.ts` (the A-124 test: a `mkfifo` on the engine's `PATH` that sends a TERM to the engine's group before it makes the FIFO)
- Why: A-124, D-291
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-273.gate` → exit 0 (4655/4655, tools 874/874); the implementer's in-tree run of the new test before the change → exit 1 (D-276 (4)); review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-10, the run on GitHub's runner for this commit, which must end `success` before `main` moves, D-291)
- Commit: R-273
- Rollback: git revert $(git log --format=%H --grep='^R-273:' adrian-rebuild --)

## 2026-12-22 R-274 Limen runs on Pi 1.11.0, and root's install can move Pi
- What: `src/platform/engine-install.ts` (Pi 1.11.0 with its integrity), `seat/engine-setup.ts` (over a tree whose lockfile holds Pi or the bridge at another version than the declared one, the install builds as at a first install and says what moves; a lockfile that does not read ends it before npm installs), `test/runtime/pi-contract.test.ts` and `test/seat/engine-setup.test.ts` (the vendored 1.11.0), `test/fake-engine.mjs`, `test/fake-session.mjs`, `test/fake-engine.test.ts` (1.11.0's second prompt, model section, `session_start` events and event-bus errors), the cited Pi sources in `src/`, `hook/`, `seat/` and `test/`, `docs/jobs.md`, `docs/setup.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `adrian-rebuild/tools/test-seat-check.mjs` (its fixture)
- Why: T-32, D-300
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-274.gate` → exit 0 (4664/4664, tools 875/875); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-274.fails` → exit 0; review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-14, the start times on the new engine; Pi 1.11.0 live with the bridge at steps 10.2 and 10.3)
- Commit: R-274
- Rollback: git revert $(git log --format=%H --grep='^R-274:' limen-a1.1.0 --)

## 2026-12-22 R-275 `limen start <project folder>` starts a project's coordinator
- What: `src/commands/start.ts`, `src/runtime/coordinator-start.ts` (the command gives its process over to root's start tool on root's Node), `src/registry.ts`, `src/platform/engine-install.ts` and `src/config.ts` (the test knob `LIMEN_ROOT_NODE`), `src/runtime/coordinator-registration.ts` (`COORDINATOR_START` is `limen start`), `seat/coordinator.ts` (a success line, and the start in `next` where it is the whole step), `seat/deploy.ts` (names the form the deployed release has), `bin/limen` (hides the experimental warning of `process.execve`), `README.md`, `SECURITY.md`, `docs/`, and their tests, `test/cli/start.test.ts` new
- Why: T-18, D-300
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-275.gate` → exit 0 (4672/4672, tools 875/875); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-275.fails` → exit 0; review PASS in round 1
- Measurement: measured
- Commit: R-275
- Rollback: git revert $(git log --format=%H --grep='^R-275:' limen-a1.1.0 --)

## 2026-12-22 R-276 `limen init` proposes Claude Opus 5.6
- What: `src/project/setup.ts` (`PROPOSED_MODEL` is `claude-opus-5-6`, each reasoning level and time limit as before), the examples of `docs/setup.md`, `docs/groups.md`, `docs/commands.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `test/cli/init.test.ts`
- Why: D-300
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-276.gate` → exit 0 (4672/4672, tools 876/876); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-276.fails` → exit 0; review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-05, the same-task run at 9.1; first the trial route of step 10.3)
- Commit: R-276
- Rollback: git revert $(git log --format=%H --grep='^R-276:' limen-a1.1.0 --)

## 2026-12-30 R-277 The wake hook's watch skips each job's temporary folder
- What: `hook/wake.ts` (`watchJobs` gives `fs.watch` an `ignore` for `jobTemporaryFolder` of each job), `test/hook/wake.test.ts`
- Why: D-310
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-277.gate` → exit 0 (4673/4673, tools 882/882); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-277.fails` → exit 0; review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-16, at step 11.3)
- Commit: R-277
- Rollback: git revert $(git log --format=%H --grep='^R-277:' limen-a1.1.0 --)

## 2026-12-30 R-278 Background scopes give way to the coordinators on the CPU
- What: `src/platform/linux.ts` (`startInScope` sets `CPUWeight=20`, a coordinator's scope keeps the default), `src/platform/platform.ts`, `docs/jobs.md`, `test/test-project.ts`, `test/runtime/launcher.test.ts`, `test/job/criteria-runs.test.ts`, `test/cli/group.test.ts`, `test/cli/spawn.test.ts`
- Why: D-310
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-278.gate` → exit 0 (4673/4673, tools 882/882); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-278.fails` → exit 0; review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-16, at step 11.3)
- Commit: R-278
- Rollback: git revert $(git log --format=%H --grep='^R-278:' limen-a1.1.0 --)

## 2026-12-30 R-279 The hold reads the unshared changes before the queued events
- What: `src/job/group-events.ts` (`holdPending` reads the lifecycle changes before the queued events), `test/job/group-events.test.ts`
- Why: A-126, D-312
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-279.gate` → exit 0 (4674/4674, tools 882/882); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-279.fails` → exit 0; review PASS in round 1
- Measurement: measured
- Commit: R-279
- Rollback: git revert $(git log --format=%H --grep='^R-279:' limen-a1.1.0 --)

## 2026-12-30 R-280 A group start takes no open run for a prior one
- What: `src/job/group-control.ts` (`validateGroupStart` requires only stopped or closed runs to be over), `test/cli/group.test.ts`
- Why: A-127, D-313
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-280.gate` → exit 0 (4676/4676, tools 882/882); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-280.fails` → exit 0; review PASS in round 1
- Measurement: measured
- Commit: R-280
- Rollback: git revert $(git log --format=%H --grep='^R-280:' limen-a1.1.0 --)

## 2026-12-31 R-281 A wake's text is built once, for the claim that sends it
- What: `hook/wake.ts` (`sendCompletion` builds the text and the land it states in the delivery's send; a pending delivery holds its text as a function), `src/job/wake-text.ts` (`completionWake` reads the job's own files before any other job's record), `test/hook/wake.test.ts`
- Why: A-128, D-315
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-281.gate` → exit 0 (4682/4682, tools 882/882); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-281.fails` → exit 0; review PASS in round 2
- Measurement: unmeasured (plan.md → Measurement: M-16, at step 11.5)
- Commit: R-281
- Rollback: git revert $(git log --format=%H --grep='^R-281:' limen-a1.1.0 --)

## 2026-12-31 R-282 A waiting wake costs a sweep no write to the disk
- What: `hook/wake.ts` (`refreshPendingClaims` writes the heartbeats once in a third of a claim's stale age), `src/job/wake-delivery.ts` (`claimMarker` answers for an existing marker with no write), `test/hook/wake.test.ts`, `test/job/wake-delivery.test.ts`
- Why: A-129, D-316
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-282.gate` → exit 0 (4685/4685, tools 882/882); `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-282.fails` → exit 0; review PASS in round 1
- Measurement: unmeasured (plan.md → Measurement: M-16, at step 11.5)
- Commit: R-282
- Rollback: git revert $(git log --format=%H --grep='^R-282:' limen-a1.1.0 --)

## 2026-12-31 R-283 The wake tests bound a wait for the disk by time, not by turns of the loop
- What: `test/hook/wake.test.ts` (`turnsUntil` fails after `WAIT_MS` of real time in place of 1,000 turns of the event loop)
- Why: A-130, D-317
- Proof: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-283.gate` → exit 0 (4685/4685, tools 882/882); review PASS in round 1
- Measurement: measured
- Commit: R-283
- Rollback: git revert $(git log --format=%H --grep='^R-283:' limen-a1.1.0 --)
