<!-- PL: Ticket R-128 (z podziału R-049 decyzją D-178): wybrane rozszerzenia joba (`--extension`, pole `extensions`
rekordu) przyjmowane tylko z plików i folderów roota, których nikt inny nie zapisuje, z odmową zamiast pominięcia
(T-01); unit sweepa dostaje zadeklarowany `PATH` z samych folderów roota zamiast `PATH` procesu instalującego. Napisany
1.12 w dzień (`limen-rebuild-59`) z inwentarza `evidence/inventories/R-049.md`; odczytania sesji w `## Decisions`.
Stan: `ready` na noc. -->
# R-128 Selected extensions and the sweep's `PATH` come only from root-owned folders

## Problem

A job loads every extension path it is given, from any folder the agents' account writes, and the sweep's unit runs
resumed jobs with the `PATH` of whatever shell installed it, which may put the account's own folders first; both let
code the account can replace run in later jobs (A-025).

Sources (each quoted as decided):
- A-025 Decision: "All code run by agents comes from root-owned directories, loaded by absolute paths … `extensions.json`
  paths outside root-owned directories are ignored".
- T-01 Rule: "An error on the main path always propagates and ends the command with a non-zero exit code (T-02), a
  message and the next command."
- D-107's note, now R-128's (`plan.md` → `## Tickets`): "the sweep unit's `PATH` is the installing process's own; a
  declared `PATH` is R-128's (T-12). The declared `PATH` names root-owned folders only, so a project toolchain kept in
  the agents' home is not on a resumed job's `PATH`; step 5.6 checks that the projects' toolchains resolve to
  root-owned paths".
- T-12 (2): system requirements "are declared in the platform adapter".
- D-178 (1): R-128 "Selected extensions and the sweep's `PATH` come only from root-owned folders" (the inventory's
  changes 6 and 7; deps R-048).

Facts at `911fbc2` (from `evidence/inventories/R-049.md` §4 and §7, checked by the main session):
- `normalizeWorkerExtensions` (`src/runtime/worker-extensions.ts:12-48`) rejects empty, glob, remote and `--` values,
  resolves `~/` and relative paths, then `realpath` and `stat`, and keeps files and folders, with no owner or mode
  check; a bad argument is a usage error (exit 2), a bad record path a refusal (exit 1) (`:7-11`, `:17-18`);
  `readWorkerExtensions` requires absolute record paths (`:54-60`). Callers: spawn (`src/job/spawning.ts:528-545`),
  continue (`src/job/continuation.ts:550-560`), group start (`src/job/group-control.ts:359`); the wrapper appends the
  record's list after the job's hooks (`src/runtime/wrapper.ts:270`).
- The old `extensions.json` became the record's `extensions` (`src/job/migration.ts:78`, `:608`; `src/job/record.ts:336`).
- The sweep: `sweepUnits(packageRoot, path, proxy)` writes `Environment="PATH=<path>"` into the service
  (`src/platform/systemd-units.ts:59-64`, `:81`); `path` is the installing process's `PATH`, refused when empty with
  `NO_PATH` (`src/runtime/sweeping.ts:136-150`, its call `:85`), because "a job it resumes after the subscription limit
  finds `pi`, `node` and `herdr`" there; deploy's verification renders the units with its own `PATH`
  (`seat/sweep-units.ts:70-75`). R-034 Decision 2 chose the installing shell's `PATH` because the seat's `pi`, `node`
  and `herdr` "live where the agents' login shell finds them, which the code cannot know"
  (`adrian-rebuild/R-034-quota-resume/ticket.md:230-232`). Since R-127, Pi starts by its absolute path, and units run
  root's `/usr/bin/node` (`src/platform/systemd-units.ts:43-45`).
- A resumed job's processes get the sweep's `PATH` (`JOB_PASSES.PATH`, `src/config.ts:359`).
- R-048's job agent folder check reads owner and mode of the folder and its file only (`src/platform/job-agent-folder.ts:43-94`),
  with the test knob `LIMEN_JOB_AGENT_UID` "the uid that must own the job agent folder, in place of root's 0".
- Docs: `docs/commands.md:152-155` and `docs/setup.md:123-134` (selected extensions); `docs/commands.md:19`, `:319` and
  `docs/seat/README.md:56-62` (the sweep's `PATH` and `NO_PATH`).
- Tests: `test/s1-spawn.test.ts:57` (`BAD_EXTENSION`), `test/group-extensions.test.ts`, `test/cli/continue.test.ts:521`,
  `test/s4-steering.test.ts:166`, `test/cli/migrate.test.ts:86`; `test/platform/systemd-units.test.ts:42`, `:205`,
  `test/cli/sweep.test.ts:1043`, `:1085`, `test/seat/deploy.test.ts`.

## Change

1. One check of a root-owned path in the platform adapter (Decision 1): a path is root-owned when it and every folder
   above it up to `/` are owned by root and writable by neither group nor others; the result names the first part
   that is not. The test knob `LIMEN_JOB_AGENT_UID` becomes `LIMEN_ROOT_UID` ("the uid accepted as root's, in place of
   0", `kind: "test"`), and R-048's job agent folder check uses the same function for the folder and its file.
2. Selected extensions: `normalizeWorkerExtensions` refuses a path that is not root-owned, after `realpath`, with
   `BAD_EXTENSION` (a usage error from the command line, a refusal from a record, as today), naming the part that is
   not root's and the next step (put the extension under a root-owned folder, or drop it); spawn, continue and group
   start refuse before writing, as for any bad extension.
3. The sweep's `PATH`: a declared constant of the platform adapter, `/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`
   (Decision 2), written into the service in place of the installing process's `PATH`; `sweepUnits` loses its `path`
   argument, `NO_PATH` goes, and `seat/sweep-units.ts` renders with the same constant, so deploy's verification and
   the install write one text.
4. Docs: `docs/commands.md:152-155` and `docs/setup.md:123-134` say a selected extension must sit under root-owned
   folders; `docs/commands.md:19`, `:319` and `docs/seat/README.md:56-62` name the declared `PATH` and drop `NO_PATH`
   and "run it again after `pi`, `node` or `herdr` moves".
5. Tests: `test/platform/root-owned.test.ts` (new): a root-owned path, a file owned by another uid, a group- or
   other-writable file, a writable folder above, a link resolved first, each under `LIMEN_ROOT_UID`;
   `test/s1-spawn.test.ts` and `test/group-extensions.test.ts`: an extension under a folder the test's uid does not
   pass as root refuses with `BAD_EXTENSION` and writes nothing; `test/cli/continue.test.ts`: a record naming such a
   path refuses; `test/platform/systemd-units.test.ts`: the golden service with the declared `PATH`;
   `test/cli/sweep.test.ts`: `--install` from a process with any `PATH`, or none, writes the declared one;
   `test/seat/deploy.test.ts`: the verification renders the same text; `test/config.test.ts` follows the registry.

## Out of scope

- The install tree `/opt/limen-engine`, the folders above the job agent folder and `/opt/limen`'s owner (R-049, which
  uses Change 1's function).
- The `PATH` of a job spawned from a coordinator, which passes from the coordinator's pane, and the coordinator's own
  environment (R-050).
- The project stub and `LIMEN_PACKAGE` (R-050, D-178 (2)).

## Acceptance

- AC-1: `node --test test/platform/root-owned.test.ts` → exit 0.
- AC-2: `node --test test/s1-spawn.test.ts` → exit 0.
- AC-3: `node --test test/group-extensions.test.ts` → exit 0.
- AC-4: `node --test test/cli/continue.test.ts` → exit 0.
- AC-5: `node --test test/s4-steering.test.ts` → exit 0.
- AC-6: `node --test test/cli/migrate.test.ts` → exit 0.
- AC-7: `node --test test/platform/systemd-units.test.ts` → exit 0.
- AC-8: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-9: `node --test test/seat/deploy.test.ts` → exit 0.
- AC-10: `node --test test/config.test.ts` → exit 0.
- AC-11: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-128.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-12: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-128.gate` → exit 0.
- AC-13: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-14: `git grep -n -e 'NO_PATH' -e 'LIMEN_JOB_AGENT_UID' -- src seat test docs` → exit 1.
- AC-15 (judgment): no selected extension outside root-owned folders reaches Pi, and none is dropped silently; the
  sweep's service text depends on no process environment.

## Migration

No file format changes: a record whose `extensions` names a path outside root-owned folders keeps it, and a continue
or group run of it refuses with the next step. On the seat, `limen seat sweep --install` on the agents' account
rewrites the service with the declared `PATH` (the existing rewrite of `test/cli/sweep.test.ts:1043` is the fixture
test); step 5.6 checks that each project's toolchain resolves inside it.

## Risk

- A project toolchain installed in the agents' home (for example a Java or Maven of the account) is no longer found by
  a job the sweep resumes; that job fails visibly in its own record, and step 5.6 finds it before a0.5.0 is relied on.
- An extension the owner used from the account's folders stops loading; the refusal names it and the next step.

## Rollback

`git revert $(git log --format=%H --grep='^R-128:' adrian-rebuild --)`; on the seat, `limen seat sweep --install` from
the agents' login shell writes its `PATH` again.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-59`; the main session's readings, none of them
taste):
1. One function checks a root-owned path, with every folder above it, for this ticket and for R-049's install tree
   (the inventory's changes 4 and 8); so R-049 depends on R-128 as well as R-127 (`## Tickets`), and the test knob of
   the expected owner is one.
2. The declared `PATH` is Ubuntu's default system list, every folder of it root's on the seat: Pi starts by its
   absolute path (R-127), units run `/usr/bin/node`, and root installs Herdr in `/usr/local/bin`
   (`docs/seat/agent-setup.md:129-131`); R-034 Decision 2's reason (the code cannot know where `pi`, `node` and
   `herdr` live) no longer holds.
3. A selected extension outside root-owned folders is refused, not ignored (the inventory's open point 9): T-01 rules
   out a silent drop, and a refusal still keeps the path from loading, which is what A-025 asks.
4. Settled by the session under D-183 (D-186's test: technical, no answer turns on what only Adrian knows or values;
   2026-12-01, by day, `limen-rebuild-63`), on the implementer's `BLOCKED` (no fixture can pass a walk up to `/`,
   which is uid 0, while tests run as an ordinary user under `tmpdir()`): the function takes the top of its walk as an
   argument. The job agent folder's check walks from its file up to the folder itself (above it is R-049's tree); a
   selected extension's walk goes up to `/`, and in test mode up to a second test knob `LIMEN_ROOT_TOP` ("the folder
   where a root-owned check stops, in place of /", `kind: "test"`), which the plant sets to its own parent folder. Why:
   the seat's rule stays word for word, the test is deterministic whatever the host's `TMPDIR`, and T-03 substitutes a
   system path in tests by a registered knob, as `LIMEN_ENGINE_DIR`, `LIMEN_LINGER_DIR` and `LIMEN_CGROUP_ROOT` do.
   Rejected: (2) a hidden test-mode stop below `os.tmpdir()`, a rule no registry names; (3) accepting the knob uid
   besides 0 and sticky world-writable folders, which weakens the seat's rule (a root folder inside `/tmp` would pass).
   The implementer's readings, accepted: (a) `LIMEN_JOB_AGENT_UID` gets no `removed` entry, since AC-14 wants the name
   gone from `src` and `test` (a test knob, never an owner setting); (b) the job agent folder's messages name the first
   part that fails, from the shared function, and the tests follow; (c) a record's path that is not root-owned is
   refused with `BAD_EXTENSION` through `worker-extensions.ts`'s `bad` (a refusal, exit 1), a command-line path is a
   usage error (exit 2), as Change 2 says.
