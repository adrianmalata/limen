<!-- PL: Dziennik zmian przebudowy Limena: jeden wpis na zamknięty ticket R-NNN, tylko dopisywany, najnowszy na dole.
Każdy wpis wskazuje pliki, źródła (A-NNN, T-NN), dowód, status pomiaru, commit (po temacie „R-NNN:”, D-009) i sposób
wycofania; wpis wchodzi do commitu swojego ticketu. Stan: etap 5 w toku; wpisy: R-008, R-010, R-011, R-001, R-088, R-002,
R-003, R-004, R-005, R-006, R-007, R-009, R-012, R-013, R-014, R-090, R-091, R-015, R-016, R-018, R-017, R-020,
R-019, R-021, R-022, R-093, R-094, R-089, R-023, R-095, R-096, R-092, R-024, R-025, R-097, R-099, R-026, R-030, R-033,
R-027, R-028, R-031, R-035, R-100, R-029, R-032, R-034, R-036, R-037, R-087, R-098, R-101, R-102, R-103, R-038,
R-111, R-039, R-040, R-042, R-043, R-044, R-041, R-112, R-045, R-047, R-104, R-105, R-106, R-107, R-108, R-109, R-110,
R-113, R-046, R-114, R-120, R-115, R-116, R-119, R-117, R-118, R-121, R-123, R-124, R-048, R-057, R-059, R-056, R-126,
R-127, R-128, R-054, R-129, R-136, R-049, R-050, R-055. -->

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
