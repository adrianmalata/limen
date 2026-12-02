<!-- PL: Ticket R-050 (po podziale D-179): koordynator startuje tylko przez skrypt roota `seat/coordinator.ts start`,
który sprawdza wymagania, odmawia drugiego żywego koordynatora projektu (podaje PID), przejmuje martwego, zapisuje
rejestrację (projekt, PID, czas startu, boot_id), uruchamia Pi w jednostce `limen-coordinator-*` jak job: folder agenta
roota, bridge izolowany, `--no-extensions` z hookami z instalacji Limena, środowisko z allow-listy, trasa z pliku roota,
karta Herdra z nazwą projektu. Napisany 1.12 w dzień (`limen-rebuild-60`) z inwentarza `evidence/inventories/R-050.md`;
odczytania sesji w `## Decisions`; tego samego dnia D-181 (4): Claude Code koordynatora nie wczytuje plików projektu
(`settingSources: []`), a `CLAUDE.md` projektu trafia do jego wiadomości kontekstowej. W nocy 2.12 (przy `ae6504b`)
dostał notatki z `## Tickets`: trzy uwagi recenzji R-049 (zmiana 10), stały katalog projektu (decyzja 10), a tekst
fikstury grup przeszedł do R-130; poprawki z recenzji w decyzjach 14–16. Stan: `done`. -->
# R-050 Coordinators start only through the root start script

## Problem

A coordinator today is whatever Pi session Adrian opens in a Herdr pane with `export LIMEN_COORDINATOR=1`: nothing
checks the machine, nothing stops a second coordinator for the same project, nothing records which process is the
coordinator, and the session loads its code, configuration and part of its prompt from folders any job can write
(A-025, A-094, A-095).

Sources (each quoted as decided):
- A-033 Decision: "Identity 'coordinator of project X' in a file written by the root-owned start script (project, PID,
  start time, `boot_id`) … A second coordinator for a project with a live registered one: the start script refuses
  and names the PID; a dead PID = automatic takeover."
- A-029 Decision: "Coordinators start only through the root-owned start script (A-025), which records PID and start
  time."
- A-025 Decision: "coordinator and jobs start with `--no-extensions` and an explicit extension list from the Limen
  checkout; … a root-owned coordinator start script, called by full path, starts coordinators."
- A-094 and A-095 (`audit.md`, D-179 (2), (3)): the coordinator starts its engine as a job does: its own root-owned
  agent folder with root's `claude-bridge.json` (`provider.settingSources` = `["project"]`), an isolated bridge, the
  project's `AGENTS.md` in its context message, its sessions in the account's Limen home.
- A-096 (`audit.md`, D-181 (4), which amends D-179 (3) for the coordinator): "the coordinator's `claude-bridge.json`
  sets `provider.settingSources` to `[]` and the project's `CLAUDE.md` goes into the coordinator's context message
  (R-050 …), read from the published copy once R-133 switches the readers; jobs keep `["project"]`".
- D-017: "`DISABLE_UPDATES=1` is set in the environment of the coordinator"; D-179 (4): an allow-list environment in
  code, as A-004 gives jobs, with R-128's declared `PATH` and jiti's and Node's caches off.
- D-123: "R-050's coordinator start script applies" the role table's coordinator entry (four tools, no skills).
- T-12 (2): requirements "checked at `limen init` and at coordinator start (a refusal with exit code 4 that names the
  missing tool)"; T-03: "Test knobs are read only in test mode; T1 and the coordinator start script do not pass them."
- T-24 and D-179 (6): "The root-owned start script names the coordinator's Herdr tab", with the project's folder name.
- D-179 (1): R-050 holds the start tool, the registration file, the coordinator's unit and queue class, the fixed root,
  the Herdr tab and the docs; until R-131 it still sets `LIMEN_COORDINATOR=1`; R-130, R-131 and R-132 hold the rest.

Facts at `8521ab5` (from `evidence/inventories/R-050.md` §1–§7, whose code lines have not changed since `42003cd`):
- The seat starts a coordinator with `export LIMEN_COORDINATOR=1 && pi $MODEL_FLAGS` in a Herdr pane
  (`docs/seat/agent-setup.md:195-196`); `checkRequirements` runs only in `limen init` and `limen workspace init`
  (`src/project/setup.ts:19`, `:60`), and `src/platform/requirements.ts:2-3` names R-050's start script as its next
  caller.
- `COORDINATOR_SESSION` (`src/runtime/roles.ts:56-65`) holds read, bash, edit, write and no skill, applied by no code.
- Jobs pass `--mode json --offline --no-extensions --session-dir`, `--tools`, `--no-skills` and one `--extension` per
  hook and the bridge (`src/runtime/engine.ts:92-145`); `hookSet` lists the coordinator's hooks `wake`,
  `communication`, `group-peer` (`src/runtime/hook-set.ts:20-25`), each of which gates itself (`:37-47`).
- Jobs get an allow-list environment (`src/config.ts:354-390`) with `DISABLE_UPDATES=1`, the root job agent folder as
  `PI_CODING_AGENT_DIR` and `CLAUDE_BRIDGE_ISOLATED=1` on a bridged route (`:407-447`); the context message gives the
  project's `AGENTS.md` only to a job whose bridge runs isolated (`src/runtime/context-message.ts:139-151`).
- The lock module's owner record (pid, `born`, `bootId`) and its "gone" rule (`src/lock.ts:1-4`, `:42-56`);
  `platform.processInfo` and `bootId()` (`src/platform/platform.ts:19-24`, `:128-129`).
- `queueDiagnosis` classes each unit as `job <id>` or `unattributed` "until the coordinator gets a unit of its own"
  (`src/runtime/queue-diagnosis.ts:1-5`); `userUnits` walks `user@<uid>.service` only (`src/platform/linux.ts:409-458`).
- `.limen/coordinators` is a LEFTOVERS entry (`src/project/leftovers.ts:82-83`); the wake hook appends a tail to a tab
  stem it did not set and leaves a stem that is only Herdr's number (`hook/wake.ts:359-387`).
- R-127 declares `/opt/limen-engine`, Pi's CLI file, the bridge's folder and the job agent folder in
  `src/platform/engine-install.ts`; R-128 declares the sweep's `PATH` and one root-owned-path check; R-049's
  `seat/engine-setup.ts install` makes the job agent folder and its `claude-bridge.json`, and `checkRequirements` refuses
  another Pi or bridge version (their `ticket.md` files).

## Change

1. `seat/coordinator.ts` (new), run as the agents' account by absolute path, `node /opt/limen/seat/coordinator.ts
   start <project folder>` (D-010), through the injected runner of `seat/program.ts`. In order: (a) `checkRequirements`
   (with R-049's version refusal); (b) the project root: the folder's real path, which must hold `.agents/limen` and be
   its own workspace root or Git top-level, else a refusal naming it (Decision 10); Pi runs with it as its working
   directory; (c) the coordinator agent folder (item 4) and every folder above it root-owned, by R-128's
   check; (d) the route file (item 6); (e) the registration (item 2); (f) in a Herdr pane, the tab named with the
   project root's folder name (D-179 (6)); (g) Pi started in the coordinator's unit (item 3) with stdio inherited, the
   tool exiting with Pi's exit code and leaving the registration to be found dead.
2. The registration, `<project root>/.limen/coordinator.json`: project root, PID (the start tool's own process, the
   parent of the unit), `born`, `bootId`, started at, and the Herdr pane id when started in a pane (where the GitHub
   doorbell delivers, never a permission; T-03's transport, R-131); written atomically under the lock module; a registration whose
   owner is live by the lock module's rule refuses the start (exit 1, `COORDINATOR_LIVE`, naming the PID and its
   start time); a gone one is replaced. One read function returns the live registration or `undefined`, for R-131
   and R-132.
3. The unit: Pi runs under `systemd-run --user --scope --unit limen-coordinator-<id>`, `<id>` the first 12 hex digits
   of the SHA-256 of the project root; `queueDiagnosis` gains the class `coordinator` for such a unit, so a coordinator
   is ranked and named, not `unattributed`.
4. The engine, as a job's (A-094): Pi as `process.execPath` with R-127's CLI file; `--offline --no-extensions
   --no-approve`, `--tools read,bash,edit,write --no-skills` from `COORDINATOR_SESSION` (D-123); one `--extension` per
   hook of `hookSet`'s coordinator list, every one of them, by absolute path from the package the tool belongs to
   (Decision 3), then the bridge's folder; `--session-dir <Limen home>/coordinator-sessions/<id>`; the route flags.
   The coordinator agent folder is `coordinator-agent` beside the job agent folder, declared in
   `src/platform/engine-install.ts`; `seat/engine-setup.ts install` makes it as it makes the jobs' (`claude-bridge.json` with
   Claude Code's executable and `provider.settingSources` = `[]`, so its Claude Code loads no project file (A-096,
   D-181 (4)), an empty `auth.json`).
5. The environment (D-179 (4)): a coordinator allow-list beside `JOB_PASSES` in `src/config.ts` (home, user, login
   name, shell, locale names, terminal and colour names, time zone, the Herdr pane's names, the proxy names), plus
   `DISABLE_UPDATES=1`, R-128's declared `PATH`, `PI_CODING_AGENT_DIR` = the coordinator agent folder,
   `CLAUDE_BRIDGE_ISOLATED=1`, `JITI_FS_CACHE=0`, `NODE_DISABLE_COMPILE_CACHE=1`, and `LIMEN_COORDINATOR=1`, whose
   registry entry's `until` becomes R-131 (D-179 (1)); no test knob passes (T-03). The context message gives the
   project's `AGENTS.md` to a coordinator whose bridge runs isolated, as to a job, and the project's `CLAUDE.md` to the
   coordinator, read from the root its other parts read (R-133 moves that root to the published copy).
6. The route until R-062: the root-owned seat file `/etc/limen/coordinator-route.json` (`provider`, `model`,
   `thinking`; T-03, A-030), declared beside `/etc/limen/alerts-topic`; a missing or unreadable file or field refuses
   (exit 4) naming the file and the field.
7. Exit classes (T-02): requirements, a folder that is not root's and the route file → 4, each naming what it found
   and the seat step's command; a live coordinator → 1; a wrong argument → 2.
8. Texts: `templates/manual.md`'s "Coordinator session" passage (marked `removed by R-050 (A-033)`) goes whole; of the
   "Tabs" passage (marked `removed by R-067 (T-24), removed by R-050 (T-24)`) only the coordinator tab's sentence and
   R-050's marker go, R-067's part and marker stay (Decision 13); T-09's budget test kept; the "Watched jobs" marker
   names R-132 in place of R-050, with the golden copy of the coordinator's message following;
   `docs/setup.md`, `docs/seat/agent-setup.md` (phases 7, 12 and Upgrade) and `docs/seat/README.md`
   start a coordinator with the tool; `docs/commands.md` lists `LIMEN_COORDINATOR` until R-131; every comment or
   message that names R-050 names the start tool, or the ticket that now holds the part (`seat/alerts.ts` line 121
   names R-132; `src/config.ts` line 270 names no ticket).
9. Tests: `test/seat/coordinator.test.ts` (new): through the injected runner, the argv and the environment exactly (no
   other `LIMEN_*` name and no test knob), a refused start for each class of item 7, a live registration refused with
   its PID, a registration of another boot and one of a dead PID taken over, the registration's fields, the tab rename
   only in a Herdr pane; `test/seat/engine-setup.test.ts`: the coordinator agent folder and its two files, its
   `settingSources` empty and the jobs' `["project"]`; `test/runtime/queue-diagnosis.test.ts`: the `coordinator`
   class; `test/runtime/context-message.test.ts`: the coordinator's `AGENTS.md` part when isolated and its
   `CLAUDE.md` part, none for a job; `test/config.test.ts`: the allow-list and the new `until`;
   `test/runtime/roles.test.ts`: the tool's argv applies `COORDINATOR_SESSION`.
10. R-049's review round 2, notes 2–4 (`R-049-root-engine-install/review.md`; D-092), in the tool item 4 extends and
    its readers: (a) at staging, `seat/engine-setup.ts install` refuses a Claude Code `package.json` whose `version`
    is missing or not a string as bad data, before the swap and naming the file, as it refuses a missing `bin.claude`
    (today it installs, prints "of no version", and jobs record `unavailable`); (b) `capturedVersions`
    (`src/job/spawning.ts`) never rejects on a package's `package.json`: a read error other than a missing path gives
    that package's line `<package> unreadable (<error code>)`, so the record says why (T-01) and the promise, started
    before it is awaited, cannot surface as an unhandled rejection; a missing file stays `unavailable`; (c) the test of
    `test/runtime/engine.test.ts` at line 90 (a non-bridged route ignoring an open bridge folder) and the first-install
    test of `test/seat/engine-setup.test.ts` at line 237 (its npm words, the manifest, the swap and the printed
    versions) are split into one mechanism each (T-29 (3)). Tests: (a) in `test/seat/engine-setup.test.ts`, (b) in
    `test/job/spawning.test.ts` with Claude Code's `package.json` made a folder (`EISDIR`).

## Out of scope

- The stub cut and the end of `LIMEN_PACKAGE` (R-130); the registered-coordinator function, its consumers, the end of
  `LIMEN_COORDINATOR` and the refusal writer's link check (R-131); A-033's wake part, its cut and the no-coordinator
  owed list and bell (R-132) (D-179 (1)).
- The sweep's report of engines outside the registered coordinator (R-060); the route in `routes.json` (R-062).
- Herdr's `herdr-agent-state.ts`, which the coordinator does not load (D-179 (5)).
- The lead command `bin/limen-group-fixture.mjs` prints (R-130, Decision 12).

## Acceptance

- AC-1: `node --test test/seat/coordinator.test.ts` → exit 0.
- AC-2: `node --test test/seat/engine-setup.test.ts` → exit 0.
- AC-3: `node --test test/runtime/queue-diagnosis.test.ts` → exit 0.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-5: `node --test test/config.test.ts` → exit 0.
- AC-6: `node --test test/runtime/roles.test.ts` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-050.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-050.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10: `git grep -n 'R-050' -- src seat test docs templates hook bin` → exit 1.
- AC-11 (judgment): the coordinator's engine reads no file the agents' account can write as code, configuration or
  instructions (its agent folder, its extensions, its bridge's settings, its `PATH`); a second live start for one
  project is refused with the PID; the environment Pi gets is the allow-list and the set names only.
- AC-12: `node --test test/runtime/engine.test.ts` → exit 0.
- AC-13: `node --test test/job/spawning.test.ts` → exit 0.

## Migration

No record or project file changes; the registration and the session folder are new files. On the seat, step 5.3's
`seat/engine-setup.ts install` makes the coordinator agent folder, root writes `/etc/limen/coordinator-route.json`, and step
5.4 starts each project's coordinator with the tool in its Herdr pane in place of the exported variable; the old
`.limen/coordinators` stays a leftover. The takeover of a registration from another boot is tested on a fixture
(Change 9).

## Risk

- Pi 1.5.1 in interactive mode with a read-only agent folder: a save from inside the session fails; step 5.4 shows
  whether the session keeps working (D-179 (2)).
- Whether Herdr's restore after a reboot runs the start command again is not in the repository; step 5.11 shows it,
  and a dead registration is replaced at the next start.
- jiti's disk cache off makes each start transpile the hooks again (a few seconds, E-4).

## Rollback

`git revert $(git log --format=%H --grep='^R-050:' adrian-rebuild --)`; on the seat a coordinator started by hand with
`LIMEN_COORDINATOR=1` works as before, since R-131 has not removed that path; the coordinator agent folder and the
route file stay unused.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste, given to Adrian with D-179's questions):
1. The tool is a seat file, not a `limen` subcommand: it runs by absolute path from the root-owned release (D-010, S),
   so no `limen` on the account's `PATH` decides what starts (the inventory's open point 2).
2. The registered PID is the start tool's own process: every process of the coordinator's session descends from it,
   which is what §2's function asks (R-131); the file sits in the project's `.limen/`, under G2's accepted risk for
   Limen's own files, and the lock module's rule makes a registration of another boot or a dead PID gone (open points
   9 and 13).
3. Every coordinator hook is passed and gates itself, as today (R-044 Decision 7), so a module switch still takes
   effect at `/reload`, which keeps the argv (E-11; `docs/setup.md:78`) (open point 4).
4. The hooks' paths are derived from the tool's own place, as `src/runtime/wrapper.ts:55` does: `/opt/limen` on the
   seat (D-178 (2)), the clone in tests and on a laptop (open point 3).
5. `--no-approve` keeps the project's `.pi/` untrusted, which a job's branch can land; `--offline` stops package
   installs (A-025, E-3) (open point 6).
6. The route file is a root-owned seat file until R-062 (T-03, A-030) (open point 8).
7. The unit's `<id>` is derived from the project root, so a restart of the same project reuses the name and two
   projects never share one (open point 10).

Added 2026-12-01 by day (`limen-rebuild-61`), before the night:
8. D-181 (4) (Adrian, Q-148, "zgodnie z rekomendacjami"; A-096): the coordinator agent folder's `claude-bridge.json`
   sets `provider.settingSources` to `[]`, and the context message gives the coordinator the project's `CLAUDE.md`
   (Change 4, 5 and 9). A job's message gets no `CLAUDE.md` part, since a job's Claude Code loads it with the `project`
   source. Step 5.4 shows the coordinator following `CLAUDE.md` and a test hook in the checkout's
   `.claude/settings.json` not running.

Added 2026-12-02 in the night (protocol step 2, at `ae6504b`; items 10–13 settled by the session under D-183 and
D-186, each predicted by the sources named):
9. The facts' places at `ae6504b`: since `8521ab5`, R-127, R-128, R-049, R-054, R-129 and R-136 changed 16 of the cited
   files, moving places without changing what the facts say: the hand start in `docs/seat/agent-setup.md` lines 201
   and 253; `COORDINATOR_SESSION` at `src/runtime/roles.ts` lines 56-66; the job argv at `src/runtime/engine.ts` lines
   160-190; `LIMEN_COORDINATOR`'s `until` at `src/config.ts` line 141, `JOB_PASSES` at 359, `DISABLE_UPDATES` at 413,
   `PI_CODING_AGENT_DIR` at 443, `CLAUDE_BRIDGE_ISOLATED` at 448; the lock's owner rule at `src/lock.ts` lines 1-5 and
   179; `processInfo` (now async) and `bootId()` at `src/platform/platform.ts` lines 115 and 131; `userUnits` at
   `src/platform/linux.ts` line 435; `.limen/coordinators` at `src/project/leftovers.ts` lines 74-75. The job agent
   folder is `AGENT_FOLDER = "pi-agent"` in `src/platform/engine-install.ts`. AC-10's `git grep` finds 14 lines at
   `HEAD`, each one this ticket changes.
10. The coordinator's root (`## Tickets` note R-050, R-044 OP 7): commands read a coordinator's switches at
    `projectRootAt` (`src/project/git.ts` line 43: the workspace root, else the Git top-level) and its hooks and message
    at `sessionRoot` (the session's working directory, `src/runtime/hook-set.ts` line 33), which differ for a session
    started below its repository's top. The start tool refuses (exit 2) a folder whose real path is not its own
    workspace root or Git top-level, naming the root it found, and runs Pi in that root, so both read one root; it reads
    no job's or group's transport (`LIMEN_CONTEXT_ROOT`, `LIMEN_GROUP_ID`) to find it. Rejected: starting at the top
    found above the folder (a silent change of the project the owner named).
11. R-049's review notes 2–4 are Change 10 (`## Tickets` note R-050, R-049 `review.md` → Round 2; D-092 places a
    note that needs code in the ticket that rewrites that part). For (b), T-01: the versions are a side channel, so a
    read error stays visible in the record's line and does not end the spawn; an expected absence stays `unavailable`.
12. The group fixture's lead (`## Tickets` note R-050, R-127 `outcome.md` → Open point 4) moves to R-130's notes: that
    lead loads the project stub `templates/limen-extension.ts`, which R-130 cuts, and keeps `LIMEN_TEST_MODE` and
    `LIMEN_HOME` so the fixture's registration stays local, which the start tool must not pass (T-03); the inventory's
    open point 18 already places the fixture's text with the stub cut.
13. A passage with two removal markers loses only the part the named ticket's finding sources, with that ticket's
    marker (D-142 V-10 (a)): the "Tabs" passage's coordinator sentence ("The coordinator tab belongs in the project's
    limen space, not in `workers`.") is T-24's start-script part; its job-label part stays for R-067. The "Coordinator
    session" passage (`templates/manual.md` lines 6-18) goes whole: each of its sentences and table rows describes
    the hand start, its tab or `LIMEN_COORDINATOR`, which the start tool replaces.

Added 2026-12-02 in the night, after the first implementer run (`DONE`; `compare --git` exit 0; the main session
removed the implementer's empty `src/runtime/coordinator.ts` under D-190):
14. The main session's gate (protocol step 4) exited 1, 2018 of 2019 (429.7 s), on one deterministic failure of the
    change, `test/registry.test.ts:549` "T-28 (1): every refusal and usage code of src/ and hook/ is declared by an
    entry or the shared list, and each declared code is thrown": `problems: [ 'COORDINATOR_LIVE is undeclared:
    src/runtime/coordinator-registration.ts:88' ]`. Fix: declare `COORDINATOR_LIVE` where T-28 (1) wants it (the start
    tool's entry or the shared list, as the codes of the other seat tools are declared), with its class 1 (Change 7).
    A fresh implementer makes the fix (D-026); a second failure of this step goes to Adrian (z. 1).
15. Review round 1 (`review.md`): `PASS` with five notes, all fixed, by a fresh implementer (D-026), as F1–F5 (settled
    by the session under D-183 and D-186: each closes a gap in a guarantee the ticket already states):
    - F1 (note 1): before the registration the start tool checks Pi's CLI file and the bridge's folder of root's
      install with the same function spawn uses before a job (`engineWriter`, `src/runtime/engine.ts`), and refuses as
      spawn does (`ENGINE_UNSAFE`, class 4), so AC-11 holds at each start, not only at install time; a test.
    - F2 (note 2): when Pi ends by a signal (the run has a signal and no status), the tool prints `Pi ended by
      <signal>` on stderr and exits 128 plus the signal's number, as a shell reports a child a signal ended;
      `SCOPE_FAILED` stays for a scope command that could not run (`error` set); a test.
    - F3 (note 3, T-02's Check): tests for the failed tab rename's stderr line and the internal error's exit 5, beside
      F2's.
    - F4 (note 4): the coordinator's `CLAUDE.md` part comes only when its bridge runs isolated
      (`CLAUDE_BRIDGE_ISOLATED=1`, which the start tool sets), as its `AGENTS.md` part does: a coordinator started by
      hand keeps Claude Code's default sources, which load the project's `CLAUDE.md` already, so it would get it twice;
      a test for each case.
    - F5 (note 5): after the project root (Change 1 (b)) the tool refuses a caller whose uid is not the owner of the
      project root, root included, as a seat failure of class 4 whose line starts `COORDINATOR_ACCOUNT:` and names both
      uids, before anything is written; a test.
16. Review round 2 (`review.md`): `PASS` with three notes, all fixed, by a fresh implementer (D-026), as F6–F8, the
    last round of fixes (settled by the session under D-183 and D-186):
    - F6 (note 1; T-02, whose Check forbids exit codes 126–255): F2's exit 128 plus the signal's number goes. Pi ended
      by a signal is a seat failure of class 4 whose line starts `PI_SIGNALLED:` and names the signal, with the start
      command as its next step; `SCOPE_FAILED` stays for a scope command that could not run; F2's test asserts the
      class and the code.
    - F7 (note 2): a test whose route file names a provider that is not bridged shows the bridge's folder still checked
      (`ENGINE_UNSAFE`), since the coordinator always loads the bridge (Change 4).
    - F8 (note 3): the account check of F5 runs on the given folder's real path before any git call (the folder must be
      the project root anyway, Decision 10), so a run as root on the agents' checkout gets `COORDINATOR_ACCOUNT`, not
      git's ownership refusal with "fix git"; a test shows the order.
