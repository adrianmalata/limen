<!-- PL: Ticket R-210 (etap 8, trzecia część podziału R-201 według D-255): jednostka runnera na koncie research
uruchamia co minutę jeden przebieg silnika badacza z przekazania, które usługa skanera pisze dla pytania z kolejki,
w piaskownicy systemd bez dostępu do spoola, domów i opublikowanych kopii; po końcu silnika, gdy w grupie cgroup nie
został żaden inny proces, zapisuje plik końca z rodzajem awarii i czasem resetu z wyniku silnika. Skaner (bez
modelu) zbiera zakończony przebieg do `results/`, a dopiero potem pisze przekazanie drugiego badacza. Pobieranie
źródeł to R-211, sędzia i zapis raportów po stronie agentów to R-202. Stan: napisany 10.12 z inwentarza R-201, sprawdzony przy `86d1918b` i `1981002f`, zamknięty 11.12 (Decyzje 9–12). -->

# R-210 A runner unit runs a queued question's two researchers, one at a time, in a sandbox

## Problem

- B2c (gate 2): "A separate research account has an open network and its own Claude login, no access to the repos or
  the agents' home, and writes results to a results directory. Agents only queue a research request; a service
  outside the agents' account scans it […] and starts the research job." A-004's Decision (`audit.md`): "T1: the job
  environment is an allow-list, not a deny-list […] the researcher role starts through an external launcher on another
  account; its result is accepted from a results directory as data." A-016's Decision (1): "for `quota` the reset
  time. The reset time is read only from the provider's error field in the engine result, never from model text."
- D-251 (7): "A separate runner unit on the research account runs the engine in a sandbox with no access to the spool,
  the agents' home or the repositories (B2c), writing only its results folder, with an allow-list environment (T1,
  A-004). Two units, since a scope takes no sandbox option (`man systemd.scope`) and a child of the scanner would see
  the spool. A role without a worktree has no A-081 effect check, which compares a worktree, so the unit's write limit
  is its guarantee." (10): "its two researchers and its judge running one after another". (12): "the request's record
  takes the failure kind and the reset time from the runner's result, read as data (the reset time from the engine's
  result only, A-016 (1))". (13): "`researcher` and `judge` stay roles of `src/runtime/roles.ts` (route keys, the 80 %
  steer, the record's role), started only by the runner". (4): "After the researcher's engine has ended, code fetches
  every cited source".
- D-255 (1): "R-210 (M, after R-201 and R-209) a runner unit runs a queued question's two researchers, one at a time,
  in a sandbox, and writes its end with the failure kind and the reset time (D-251 (12), R-201's part of it)". (2),
  choices B6–B12 and B18 of `evidence/inventories/R-201.md` §4(b) as it recommends: "one timer a minute for each
  service; under one mount namespace per unit the engine writes only a work folder, and the scanner's service, which
  runs no model, collects a finished run into the results folder […], so the next engine cannot change a report already
  collected (amends D-251 (7)'s "writing only its results folder"); the runner's engine loop loads the `finish`,
  `steering` and `rate-limit` hooks in a job-shaped run folder (B9 (b)); `CLAUDE_CONFIG_DIR` in the research state
  folder, with every home hidden." B8: "After the engine exits, the runner writes its end file (kind, reset time, final
  text from Pi's stdout stream, never a file) only once its own cgroup holds no other process. Otherwise it fails the
  run." B10: the research allow-list (PATH fixed, LANG, LC_*, TZ, HOME an empty state folder, DISABLE_UPDATES=1,
  CLAUDE_CODE_DISABLE_AUTO_MEMORY=1, PI_CODING_AGENT_DIR, CLAUDE_BRIDGE_ISOLATED=1, CLAUDE_CONFIG_DIR, TMPDIR; "No proxy
  names, no LIMEN_COORDINATOR, no tokens"). B12: the install "refuses, naming it, any registered root outside every
  home". B16 and B17: the engine install and the deployment refuse while the runner unit is active. B18:
  "`TimeoutStartSec=` above the longest route timeout plus a grace; the runner itself ends at the route's timeout with
  kind `timeout`. No `MemoryMax=`/`CPUQuota=` (T-43); no `MemoryDenyWriteExecute=`".
- The notes of `## Tickets`: (R-201 `review.md` → Round 1, note 2) "a request's `folder` field passes the scan by its
  form alone, so a job writing the spool directly chooses its `[a-z0-9-]` text; the runner uses it only as its own file
  name, never in the engine's task, its environment or a fetch"; (Round 2, note 3) `test/seat/units.test.ts` line 2 and
  `seat/research-account.ts` line 9 are comment lines past 120 columns, rewrapped here.
- R-209: Decision 2, "B16's refusal while the runner is active goes to R-210"; its `outcome.md` → Open points: the
  seat check of the research folder's bridge settings beside the job's and the coordinator's
  (`adrian-rebuild/tools/seat-check.mjs` lines 1843-1853, Decision 3 (b)), and "R-210, whose runner should refuse a
  missing research store before it starts Pi".
- Today at `86d1918b`: the scan (`seat/research-account.ts` `scan`, line 309) writes a passed request with its route to
  `/var/lib/limen-research/queue/<project>.<folder>.json` (`queueRequest`, `src/research/requests.ts` line 369), and
  nothing reads it: the file's header says "Nothing runs a queued question yet: its run is R-210's" (line 12), the
  install's line says "none runs yet (R-210)" (line 195), and `docs/seat/README.md` line 156, `docs/setup.md` line 225,
  `docs/commands.md` line 453 and `src/job/job-slots.ts` line 5 say so too. Root's engine install makes `research-agent/` and, with `--research`,
  the research store (`src/platform/engine-install.ts` `researchAgentFolder`, `researchAgentStore`, R-209). The job's
  pieces the run reuses: `argvFor` (`src/runtime/engine.ts` line 163), `createStreamParser`, `assistantText` and
  `assistantStopReason` (`src/runtime/stream.ts` lines 14, 74, 95), `createRecord`, `transition`, `engineStopKind`,
  `limitReset` and the `rateLimit` the hook records (`src/job/record.ts` lines 1450, 1595, 1631, 1734), `enqueueSteer`
  with origin `limen-deadline` (`src/job/steer-inbox.ts` line 37), `deadlineSteer` and `deadlineSteerText`, whose
  researcher text is "give your report in your final message now." (`src/runtime/wrapper.ts` lines 82-118), the roles'
  tools `read`, `bash`, `finish` (`src/runtime/roles.ts` lines 40, 60-61), `hookSet` (`src/runtime/hook-set.ts` line 28),
  `refuseWhileJobsRun` (`seat/running-jobs.ts` line 34, called by `seat/engine-setup.ts` line 311 and `seat/deploy.ts`
  line 139).
- Engine facts, quoted from the vendored code:
  - Pi 1.5.1, `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/config.js` lines 510-515: `getAgentDir()`
    returns `process.env[ENV_AGENT_DIR]` when set (`ENV_AGENT_DIR` is `PI_CODING_AGENT_DIR`, line 495), else
    `~/.pi/agent`, so the run's agent folder is the variable's alone.
  - Pi 1.5.1, `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/cli/args.js` lines 114-125: `--tools` takes
    the comma list as `result.tools`, so the run's tools are the role's, as a job's (A-081, E-6).
  - Bridge 5.0.3, `adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz` (`package/src/auth-presence.ts`
    lines 27-42, `resolveClaudeConfigDir`): "an explicit CLAUDE_CONFIG_DIR wins, otherwise ~/.claude", resolved "the same
    way […] Claude Code itself resolve[s] it"; E-4: the whole Pi environment is forwarded to Claude Code.
  - E-9: "A structured reset time (`resetAtMs`, `rateLimitType`) appears only on Pi's event bus as
    `kendex:rate-limit`"; whether it fires for the 5-hour limit is a seat check. E-18: `is-active` of a unit that is not
    loaded exits 4, not 3.
- systemd facts this ticket relies on, unverified here (inventory §3; seat step 8.2, T-28 (5)): sandboxing applies to
  the whole unit, so the runner's code writes exactly what its engine can; `ProtectHome=yes` hides `/home`, `/root`
  and `/run/user`; `InaccessiblePaths=` and `ReadWritePaths=` with a `-` prefix ignore a missing path; a timer starts
  no second instance of its oneshot service while it runs; `KillMode=control-group` kills what is left at the unit's
  end; `MemoryDenyWriteExecute=yes` breaks Node's JIT.

## Change

1. **The layout** `src/research/runs.ts` (new; the one module of the research state's runs, T-25, which R-211 and
   R-202 read through):
   - A **hand-off** `runs/<project>.<folder>.<n>.json` in the scan's state folder (`researchState()`, mode 0700, file
     0600): `version` 1, `project`, `folder`, `n`, `role`, `question` and `route`, from the queued request. `role` is
     a role of `src/runtime/roles.ts` whose module is `research`, so R-202 adds the judge's hand-off in this form.
   - A **work folder** `work/<SHA-256 hex of the hand-off's file name>/` in the runner's state folder
     `/var/lib/limen-research-run` (test knob `LIMEN_RESEARCH_RUN`, kind `test`, in `src/config.ts`), so the request's
     `folder` text reaches neither the engine's cwd, its environment nor its task (the note).
   - An **end file** `end.json` in the work folder, written once with `{ exclusive: true }`: `version` 1, `project`,
     `folder`, `n`, `role`, `state` (`done` or `failed`), `failure` (`kind` of `FAILURE_KINDS` and `detail`, or null),
     `resetAt` (ISO time or null), `report` (text or null), `startedAt`, `endedAt`.
   - A **collected run** `results/<project>.<folder>/<n>/end.json` in the scan's state folder (folders 0755, file 0644,
     as `refused/`, so the agents' side reads it, R-202); R-211 adds the fetched sources beside it.
   - Readers of a hand-off and of an end file in the form of `readSpoolRequest`: open with `O_NOFOLLOW|O_NONBLOCK`, a
     regular file within its cap, a boundary validator, reasons that name a field, never a value; the end file's cap
     is the registry's new `research-end-bytes` (1,048,576, T-10).
2. **The scan advances each queued question** (`seat/research-account.ts`, after the spool's files, in name order of
   `queue/`; no model runs in this unit):
   - n is the lowest of 1 and 2 with no collected run; a collected run whose `state` is `failed` stops the question
     (R-202's); a question with both collected waits for R-202.
   - When the runner's work folder of run n holds an end file, the scan reads it through the reader and writes it as
     the collected run, then removes the hand-off n; an end file the reader rejects is collected as `failed`, kind
     `internal`, its detail the reader's reason. Then, for n = 1 and `done`, it writes the hand-off of run 2 at once.
   - When no hand-off n exists, it writes it, `role` `researcher`.
   - One journal line per change, naming the project's id and n, never the question or the folder.
3. **The runner** `node /opt/limen/seat/research-account.ts run` (the unit's verb) and `src/research/engine-run.ts`
   (new), at most one engine per run (B8):
   - First, each work folder whose run is collected is removed (`rm` of the folder, links not followed); each work
     folder with no end file whose hand-off exists gets an end file, `failed`, kind `reaped`, detail "the run ended
     with no end file" (a run cut by a lingering process, a stop or a reboot); a work folder no hand-off names is
     removed.
   - Then the first hand-off in name order with no work folder runs, if any. Before Pi starts it fails the run, kind
     `launch`, without starting it, when the research store (`researchAgentStore`) is no regular file (the owner logs
     in at step 8.2), or when the route's timeout plus `stopGraceMs()` exceeds the unit's bound
     (`research-run-minutes`, below).
   - The run folder is job-shaped (B9 (b)): the work folder is the engine's cwd and `LIMEN_CONTEXT_ROOT`; its
     `.limen/jobs/<id>/` (an id of `src/job/id.ts`) holds a record made by `createRecord` with the hand-off's role and
     route, moved to `running` and at the end to `done` or `failed` by `transition` (S1+), and the task file: the
     role's preamble (`resolvePreamble`) and the hand-off's question, nothing else.
   - Pi runs by `argvFor` with the role's tools, no skill, the hooks of `hookSet({ session: "research" })` (new in
     `src/runtime/hook-set.ts`: `finish`, `steering`, `rate-limit`, B9 (b)), the route's provider, model and thinking,
     and the label the record's id.
   - The deadline steer at `deadlineSteer(timeout).at`, through `enqueueSteer(…, "limen-deadline",
     deadlineSteerText(record, minutes))`; the engine is ended at the route's timeout, kind `timeout`, and at the
     registry's `tool-calls` count of `tool` events, kind `tool-cap` (the published copy's `toolCalls` is hidden from
     the unit); the stall watch stays the wrapper's (Out of scope).
   - The end from Pi's stdout stream only, never a file the engine wrote: the report is the last non-empty assistant
     text; a stop reason `error` gives `engineStopKind`'s kind, and a `quota`'s reset is the record's `rateLimit.resetAt`
     (the hook's `kendex:rate-limit`, E-9), else `limitReset` of the provider's error text (A-016 (1)); a non-zero exit
     or a signal with no stop reason gives `exit` or `signal`; a clean exit with no report gives `exit`, detail "the
     engine ended with no report".
   - After the engine's exit the runner reads its own cgroup's `cgroup.procs`: only its own pid → it writes the end
     file; any other → it writes nothing, says which pids in one journal line, and exits 4, so the unit's end kills
     them and the next run records the cut run (B8). An end file already there (the engine wrote one) fails the run
     the same way.
4. **The engine's environment** (`src/config.ts`, `researchEnvironment`, built from an allow-list, never a copy, B10):
   `PATH` (`/usr/local/bin:/usr/bin:/bin`), `LANG`, `LC_*`, `TZ` from the unit; `HOME` `<run state>/home`; `TMPDIR`
   a `tmp/` of the work folder; `DISABLE_UPDATES=1`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, `CLAUDE_BRIDGE_ISOLATED=1`;
   `PI_CODING_AGENT_DIR` the research agent folder; `CLAUDE_CONFIG_DIR` `<run state>/claude` (B11); `LIMEN_JOB=1`,
   `LIMEN_JOB_ID`, `LIMEN_CONTEXT_ROOT` for the hooks. Nothing else: no proxy name, no `LIMEN_COORDINATOR`, no token.
5. **Units** (`seat/units.ts`, `researchUnits` gains the pair; lines within 100 characters, T-10):
   `limen-research-run.service`, `Type=oneshot`, `User=<research>`, `UMask=0077`, `ExecStart=/usr/bin/node
   /opt/limen/seat/research-account.ts run`, `StateDirectory=limen-research-run`, `StateDirectoryMode=0700`,
   `ReadWritePaths=-/var/lib/limen-research-auth`, `InaccessiblePaths=-/var/spool/limen-research
   -/var/lib/limen/published`, `TimeoutStartSec=` the registry's new `research-run-minutes` (180) in seconds,
   `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`, `PrivateDevices=yes`, `PrivateIPC=yes`,
   `NoNewPrivileges=yes`, `ProtectProc=invisible`, `ProtectKernelTunables=yes`, `ProtectKernelModules=yes`,
   `ProtectKernelLogs=yes`, `ProtectControlGroups=yes`, `ProtectClock=yes`, `ProtectHostname=yes`,
   `RestrictSUIDSGID=yes`, `RestrictNamespaces=yes`, `LockPersonality=yes`, `CapabilityBoundingSet=` (empty),
   `RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6`; no `MemoryMax=`, `CPUQuota=` or `MemoryDenyWriteExecute=`
   (B18, T-43). `limen-research-run.timer`: `OnBootSec=1min`, `OnUnitInactiveSec=1min` (B6).
6. **Install and units** (`seat/research-account.ts`): `install` places the four units and enables both timers;
   `install` and `units` refuse with exit 1, naming it, a project root of the agents' registry outside `/home` and
   `/root`, which the runner's unit would not hide (B12); the header, the usage and the install's lines say what is
   true at this commit; line 9 is rewrapped within 120 columns.
7. **Refusals while the runner is active** (`seat/running-jobs.ts`, one function, T-25): `systemctl is-active
   limen-research-run.service` exit 0 refuses with exit 1 and a `next`; 3 and 4 go on (E-18); any other exits 4.
   `seat/engine-setup.ts` calls it where it calls `refuseWhileJobsRun` (B16), and `seat/deploy.ts` beside its own
   call (B17).
8. **Limits** (`src/limit-registry.ts`): `research-run-minutes` (180, the runner unit's `TimeoutStartSec=` and the
   runner's `launch` refusal) and `research-end-bytes` (1,048,576, the end file's reader); `deadline-steer-percent` and
   `tool-calls` name the runner as a place too. `docs/setup.md`'s generated limits table follows.
9. **The seat check** (`adrian-rebuild/tools/seat-check.mjs`, R-209 Decision 3 (b)): step 5.3's bridge-settings
   check and 5.20's one-executable check cover the research agent folder beside the job's and the coordinator's;
   `adrian-rebuild/tools/test-seat-check.mjs` keeps every case passing; each file's Polish summary follows.
10. **Docs and comments**, each sentence true at this commit (D-121): `docs/seat/README.md` → `## Research` (the
    runner, its sandbox, the work and results folders, the cut run, how the owner logs the research account in at step
    8.2 with `CLAUDE_CONFIG_DIR=/var/lib/limen-research-run/claude`, that nothing files a report yet, R-202, in place
    of line 156's "the runner comes with R-210"), the sentences of `docs/setup.md` line 225, `docs/commands.md` line
    453 ("Nothing runs a queued question yet."), `src/job/job-slots.ts` line 5 and `seat/research-account.ts` lines 12
    and 195;
    `test/seat/units.test.ts` line 2 rewrapped within 120 columns.
11. **Tests first**, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/research/runs.test.ts`
    (new: hand-off and end-file readers and writers, the work folder's name holds no folder text, the caps at the
    limit and one byte over, a link refused); `test/research/engine-run.test.ts` (new, on `test/fake-engine.mjs`: the
    task holds only the preamble and the question; the argv's tools and hooks; the environment's exact name set; `say`
    → `done` with the report; `error` with a limit text → `quota` with the reset from the text, and with `rate-limit`
    → the event's reset; the route's timeout → `timeout`; the tool cap → `tool-cap`; `linger` → no end file and
    exit 4; a missing research store and a timeout over the bound → `launch` with no engine started; a cut run →
    `reaped`; a collected run's work folder removed); `test/seat/research-account.test.ts` (the advance: hand-off 1,
    collection, hand-off 2, a failed run stops the question, a rejected end file; the install's four units and two
    timers; the B12 refusal); `test/seat/units.test.ts` (the runner's goldens and widths); `test/seat/engine-setup.test.ts`
    and `test/seat/deploy.test.ts` (the active-runner refusal, 3 and 4 inactive, another exit 4);
    `test/runtime/hook-set.test.ts` (the research set); `test/config.test.ts` (the knob);
    `test/limit-registry.test.ts` (the two limits).

## Out of scope

- The fetch of cited sources and the `Fetched` reader (R-211); the judge's hand-off, its task and its steer text, the
  filing of reports, the wake, the question's states and slot, the re-queue after a quota reset and what clears
  `queue/` and `results/` (R-202); the prompt texts of `templates/researcher.md` and `templates/judge.md`, which still
  speak of a worktree (R-078, D-251 (1)).
- The stall watch for a research run: it samples a job scope's CPU (`src/runtime/wrapper.ts`, `scopeSamples`), and the
  route's timeout and the unit's bound end a stalled run (T-25 (1); B9's note).
- Keeping a run's Pi session: the work folder goes once its run is collected; R-202 decides whether `limen stats` needs
  research transcripts. `test/runtime/pi-stores.test.ts` with the research link (R-209's open point, "may").
- Creating the research account and its login: Adrian's at step 8.2.

## Acceptance

- AC-1: `node --test test/research/runs.test.ts test/research/engine-run.test.ts` → exit 0.
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/seat/engine-setup.test.ts test/seat/deploy.test.ts` → exit 0.
- AC-3: `node --test test/runtime/hook-set.test.ts test/config.test.ts test/limit-registry.test.ts` → exit 0.
- AC-4: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings seat src/research src/runtime src/config.ts src/limit-registry.ts test/seat test/research test/runtime` → exit 0.
- AC-7: `git grep -n -i -e "nothing runs a queued question" -e "which is R-210's" -e "none runs yet" -e "comes with R-210" -- src seat docs` → exit 1.
- AC-8 (judgment): the runner's unit can write only its state folder and the research stores folder, and reads neither
  the spool, the published copies nor any home; the engine's environment holds only the allow-list's names; the
  request's `folder` text reaches no task, cwd or environment of the engine; the end is taken from Pi's stream and the
  record's rate-limit event, never from the report or another file; an end file is written only when the runner's
  cgroup holds no other process; the scan collects a run only through the end file's reader, and no engine can write a
  collected run.

## Migration

None: research is off by default (G1.11), nothing of it runs on the seat before step 8.2, and a queued request keeps
its form (R-201). A seat where R-201's scan is installed gets the runner's units from the deployment's `units` step
(B17); their timer is enabled by the install of step 8.2, as the scan's is.

## Risk

- The engine runs as the research account with its Claude login readable and an open network (A-067, B2c, the
  inventory's open point 5): named in `docs/seat/README.md`; `SECURITY.md` is A-050's.
- The engine can write its own work folder, an end file included, before the runner: the runner's exclusive write then
  fails the run; the scan may collect a forged end first, whose report is the model's text anyway and whose reset
  only shifts R-202's re-queue, bounded by A-016 (5).
- Researcher 2 can read run 1's collected end file in `results/` and Claude Code's files under `CLAUDE_CONFIG_DIR`:
  the two opinions are independent by a fresh session, as today's researcher jobs, which read each other's job folders
  (`taste.md` Part A, "independence by fresh session, not identity").
- The sandbox directives, `RestrictAddressFamilies=` for Node and Claude Code, `ProtectProc=invisible`, the `-`
  prefixes and Claude Code under `CLAUDE_CONFIG_DIR` are unverified here: step 8.2 runs `systemd-analyze verify` and
  `security`, probes the hidden paths and runs one question (T-28 (5)).

## Rollback

`git revert $(git log --format=%H --grep='^R-210:' adrian-rebuild)`; on a seat where it was installed,
`systemctl disable --now limen-research-run.timer` and the two unit files removed by Adrian.

## Decisions

Settled by `limen-rebuild-106` on 2026-12-10 under D-183, D-186 and D-255, from `evidence/inventories/R-201.md`
§4(b) and the code at `86d1918b`, each Adrian's to overturn:
1. The chain of a question's runs lives in the scan's state as one hand-off per run, which the scan writes and removes
   and the runner only reads; the runner picks the first by name. So a run's order, its collection and the next run
   are decided by the unit that runs no model (B7), and R-202 adds the judge as a hand-off of role `judge`.
2. A work folder is named by the SHA-256 of its hand-off's name, never by the request's `folder` (the note of R-201's
   review round 1).
3. The report is the stream's last non-empty assistant text, as the researcher's prompt and its deadline steer ask
   ("give your report in your final message now."), never the `finish` hook's `result` file, which the engine can
   write (B8).
4. A run that ends with no end file is recorded by the next run as `failed`, kind `reaped`, since the runner cannot
   tell a lingering process from a stop or a reboot afterwards.
5. The unit's bound is a registry limit, `research-run-minutes` 180, since a route's timeout has no upper bound
   (`duration`, `src/boundary.ts` line 376); a route over it is refused per run, kind `launch`, rather than cut by
   systemd with no end.
6. The tool cap counts with the registry's `tool-calls`, since the unit hides the published copy whose `toolCalls`
   a job reads; the stall watch is out of scope (B9's note).
7. The runner's state folder is its own (`/var/lib/limen-research-run`, 0700), holding `work/`, `home/` and
   `claude/` (B10, B11), so the scan's state, `results/` included, is read-only to the engine.
8. R-209's open point on the seat check of the research folder's bridge settings is closed here (Change 9), since the
   runner is the folder's first reader.

Settled by `limen-rebuild-107` on 2026-12-11 under D-183 and D-186, after the implementer's `BLOCKED` on Change 7, each
Adrian's to overturn:
9. **Whether the runner runs** (Change 7, AC-2; `refuseWhileResearchRuns`). The runner is a `Type=oneshot` with no
   `RemainAfterExit=`. While it runs, its unit is `activating`, never `active`, so `systemctl is-active` exits 3 for it.
   Option (a) settles it, the repository's own rule for `is-active` (`src/platform/linux.ts`, `ENDED_STATES` and
   `scopeState`, R-032): the printed word decides.
   - Exit 0, or exit 3 or 4 with any state but `inactive` or `failed` (`activating`, `deactivating`, …): refuse with
     exit 1 and a `next`.
   - Exit 3 or 4 with `inactive` or `failed`: go on.
   - Any other exit: exit 4.

   Tests: `active`/0 and `activating`/3 refuse; `inactive`/3, `failed`/3 and `inactive`/4 go on; exit 1 gives exit 4.
   Rejected: (b) `systemctl show -P ActiveState`, a second form of the same question beside the repository's one;
   (c) the rule as written, which never refuses while a run runs, so B16 and B17 would not hold.
10. **The implementer's eight engineering choices** (its report of 2026-12-11), taken as it proposed (T-25, A-083):
    1. `renderUnit` allows an empty value only for a listed key whose empty assignment systemd reads as the empty
       set (`CapabilityBoundingSet`).
    2. `deadlineSteer` takes the percent from its caller; the wrapper and the runner each read
       `limitValue("deadline-steer-percent")`.
    3. A platform function `cgroupProcesses` reads `cgroup.procs`, tested through the cgroup knobs.
    4. A reaped run's end file has `startedAt` `null`.
    5. `install` and `units` check every registry of the password file's homes for B12, as `seat/running-jobs.ts`
       reads them.
    6. `DeployInput` gains a `run` for the `systemctl` call; the existing deploy tests get a default that answers
       `inactive`/4.
    7. `src/platform/engine-install.ts` exports `RESEARCH_STORES` for the unit's `ReadWritePaths=`.
    8. The runner ignores a hook refusal that the record holds, as the ticket's end rules name none.
11. **The main session's gate after `DONE`** (2026-12-11, protocol step 4; `node adrian-rebuild/tools/gate.mjs --out
    node_modules/.rebuild-review/R-210.gate` → exit 1, 4019 / 4020, tools 842 / 842). One test fails:
    `test/seat/research-account.test.ts:255`, "install and units refuse with exit 1 and run nothing for a registered
    project root outside /home and /root, naming it". At `:188` (`refusedInstall`, called at `:261`) it gets exit 0
    where it expects 1.
    - The cause: the test's "outside" root is `join(f.dir, "project")`, in the OS temporary folder. The gate sets
      `TMPDIR` to a private folder in the user's cache under the home folder (`adrian-rebuild/tools/gate-env.mjs`
      lines 49-52, D-001, D-015). There the root lies inside `/home`, and the refusal rightly does not fire.
    - The fix is the test's: its root must lie outside `/home` and `/root` wherever the temporary folder is, for
      example a fixed absolute path the check needs not to exist, or a folder the fixture makes outside both.
    - The test must keep proving the refusal, and stay free of any write outside the fixture.
12. **Review round 1's notes to fix** (`review.md` → Round 1, notes 1, 2, 3, 5 and 7; the round-2 fixes):
    1. The new comment lines past 120 columns are rewrapped (T-27): `seat/deploy.ts:4`, `src/runtime/hook-set.ts:2`,
       `test/platform/linux.test.ts:3`, and any other line this change adds past 120.
    2. `src/platform/platform.ts:115-125`: `CgroupContent`'s doc comment goes back above `CgroupContent`, and
       `CgroupProcesses` gets its own.
    3. `src/research/engine-run.ts` `runHandOff`: the end file is written before the record's `transition`, so that a
       record the engine rewrote or broke cannot lose the run's real end (B8). A failed `transition` after the end is
       written is named in the job's `log` and does not change the end. Test first: a run whose engine rewrites
       `record.json` before it ends gets its real end file, not a `reaped` end from the next run.
    4. B12 (`seat/research-account.ts`, the check of the registered roots): a root that exists is checked by its real
       path too (`realpath`), so that a root registered under `/home` that links outside `/home` and `/root` is
       refused, naming both forms. A root that does not exist is checked by its text, as now. Test first: a
       registered root under a fixture home that is a symbolic link to a folder outside both is refused.
    5. The two tests that combine mechanisms are split, one mechanism each (T-29 (3)): the scan's test of a rejected
       end file and of an end of another role (`test/seat/research-account.test.ts`), and
       `test/research/engine-run.test.ts:320` (a collected run's work folder, a stray folder, no rerun).
