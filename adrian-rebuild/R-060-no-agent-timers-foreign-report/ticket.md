<!-- PL: Ticket R-060: hook w sesjach koordynatora i jobów odmawia `crontab`, `at` i `systemd-run --on-calendar` (strażnik
pomyłek z T-42), a sweep co minutę zgłasza obce timery, crontaby i zadania `at` konta agentów oraz silniki (`pi`,
`claude`) poza scope'ami jobów i poza zarejestrowanym koordynatorem, niczego nie usuwając; dzwonek dostaje zdarzenie
`unattributed-engine` raz na proces. Napisany 1.12 w dzień (`limen-rebuild-60`) z T-42, A-029, A-066 i notatek R-060;
odczytania sesji w `## Decisions`; w nocy 2.12 (przy `cb90a59`) dopisane decyzje 4–7 (miejsca faktów, rejestracja z
R-050, forma raportu, nieaktualna notatka o `--uninstall`), w przebiegu 2 decyzje 8 (lista pokręteł testów po
bramce) i 9 (poprawki F1–F3 po rundzie 1 recenzji). Stan: `done`. -->
# R-060 Agents create no timers; the sweep reports foreign timers and engines

## Problem

An agent can make work outlive its session with a timer, a crontab or an `at` job, which runs code later outside
every check (A-025, z. 16), and an engine started outside a job's scope or the coordinator's start runs unseen; today
nothing refuses the first and nothing reports either (T-42, A-029).

Sources (each quoted as decided):
- T-42 Rule: "a hook refuses `crontab`, `at` and `systemd-run --on-calendar` in coordinator and job sessions (a mistake
  guard, z. 14), and `seat sweep` reports timers, crontabs and `at` jobs on the agents' account that Limen did not
  create, deleting nothing (as A-029)"; Check: "a hook test for `crontab`, `at` and `systemd-run --on-calendar`
  (refused in both kinds of session); a test that `seat sweep` reports a foreign timer on a fixture and deletes
  nothing."
- A-029 Decision: "`limen-sweep` looks every minute for engine processes (`claude`, `pi`) on the agents' account outside
  any job scope and outside the registered coordinator, and sends one notification per process (PID, command, start
  time); it kills nothing."
- A-066 Decision: the bell sends "only failures and escalations (`failed:<kind>`, `escalation`, `no-coordinator`,
  `queue`, `unattributed-engine`)", fixed fields only.
- Notes of R-060 in `## Tickets`: the structure test's ban of `systemd-run` in `hook/` needs the guard's exemption; the
  mistake guard's import test checks what its name says (T-29); `limen-usage.timer` counts as Limen's beside
  `limen-sweep.timer`; `seat sweep --install` inside a job's scope is refused like the run (`SWEEP_IN_JOB`).

Facts at `d9ca224`:
- `src/runtime/mistake-guard.ts` holds the coordinator's `sleep` refusal (`sleepRefusal`, `:47`), called from the wake
  hook's `tool_call` handler (`hook/wake.ts:1149`); jobs load `finish`, `steering`, `communication` and `rate-limit`,
  coordinators `wake` and `communication` (`src/runtime/hook-set.ts:20-25`).
- The sweep's run refuses `SWEEP_IN_JOB` inside a job's scope (`src/runtime/sweeping.ts:112`), its flags `--install`,
  `--uninstall`, `--status` (`src/commands/sweep.ts:15`); Limen's timers are `limen-sweep.timer` and
  `limen-usage.timer` (`src/platform/systemd-units.ts`).
- Job scopes are `limen-job-<id>.scope`; R-050 runs each coordinator in `limen-coordinator-<id>.scope` with a live
  registration (R-050 `ticket.md` → Change 2, 3); after R-127 Pi runs as `node` with Pi's CLI file, and Claude Code as
  the executable R-049 installs.
- The bell's events come from records and from the `main` watcher (`seat/alerts.ts:120-135`), and it reads them as
  its own account, read-only (A-066).

## Change

1. The timer guard: a refusal function beside `sleepRefusal` for a Bash command holding `crontab`, `at` or
   `systemd-run` with `--on-calendar`, naming the call and T-42's reason (z. 12); the `communication` hook, which
   coordinator and job sessions both load, refuses such a `tool_call`; the structure test exempts that one use.
2. The sweep's report, every run, deleting nothing: user timers other than Limen's two, a non-empty `crontab -l` and
   `atq` of the account, and engine processes of the account (Pi's CLI under `node`, or a `claude` executable) whose
   cgroup is neither a `limen-job-*` scope nor the `limen-coordinator-*` scope of a live registration; each engine with
   PID, command and start time. It goes to `limen seat sweep --status` and to a report file in the account's Limen
   home, rewritten each run.
3. The bell: an event `unattributed-engine` read from that report, once per PID and start time (A-066's fixed fields:
   project `seat`, the event, no command text).
4. `limen seat sweep --install` refuses inside a job's scope (`SWEEP_IN_JOB`), like the run.
5. Tests: `test/runtime/mistake-guard.test.ts` (each form refused, near misses allowed; the module test checks no
   `process` use and no dynamic import, T-29), `test/hook/communication.test.ts` (refused in a job and in a coordinator
   session), `test/cli/sweep.test.ts` (a foreign timer, crontab and `at` job reported on a fixture, nothing
   deleted; engines in a job scope, in a live coordinator's scope and outside both), `test/seat/alerts.test.ts` (one
   alert per engine), `test/structure.test.ts`.

## Out of scope

- Killing or stopping anything the report finds (A-029: "it kills nothing"); `limen decide` (a0.7.0).

## Acceptance

- AC-1: `node --test test/runtime/mistake-guard.test.ts test/hook/communication.test.ts` → exit 0.
- AC-2: `node --test test/cli/sweep.test.ts test/seat/alerts.test.ts test/structure.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-060.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-060.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): the guard is named a mistake guard, not a boundary (A-029); the report deletes and kills nothing;
  the bell carries no command text.

## Migration

No file changes format; the report file is new. On the seat, step 5.19 checks the refusal in both kinds of session and
that a timer created by hand appears in the next report and stays.

## Risk

- A command that names `at` as a plain word (for example `git log --at`) must not be refused: the guard matches the
  command word at a call's start only, with near-miss tests.

## Rollback

`git revert $(git log --format=%H --grep='^R-060:' adrian-rebuild --)`; the report file stays unread.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. The guard sits in `communication`, the one hook both kinds of session load, rather than in two hooks.
2. The sweep writes a report file the bell reads, as the bell reads records: the bell runs on its own account and
   cannot list the agents' processes itself (A-066).
3. Foreign timers, crontabs and `at` jobs are reported but do not ring: A-066's event list has no timer event, so they
   show in `limen seat sweep --status` and the report only.

Added 2026-12-02 in the night (protocol step 2, at `cb90a59`; settled by the session under D-183 and D-186):
4. The facts' places at `cb90a59`: since `d9ca224`, R-050 and R-055 changed `hook/communication.ts`, `seat/alerts.ts`,
   `src/runtime/sweeping.ts`, `src/platform/systemd-units.ts` and `test/structure.test.ts`, moving places without
   changing what the facts say: `SWEEP_IN_JOB` at `src/runtime/sweeping.ts` lines 111-116; the bell's events at
   `seat/alerts.ts` line 140, now with R-055's copy events beside the record and watch events; `SWEEP_TIMER` and
   `USAGE_TIMER` at `src/platform/systemd-units.ts` lines 36 and 38; `sleepRefusal` still at
   `src/runtime/mistake-guard.ts` line 47, called from `hook/wake.ts` line 1149. `hook/communication.ts` has a
   `tool_result` handler (line 170) and no `tool_call` handler yet, so Change 1 adds one.
5. Change 2's "the `limen-coordinator-*` scope of a live registration" is read through R-050's modules, not a second
   reading (T-25 (1)): `liveRegistration(root)` of `src/runtime/coordinator-registration.ts` for each registered
   project, and `coordinatorOfScope` / `coordinatorId` of `src/runtime/coordinator-session.ts` to match a scope's name
   to a project.
6. The report file's form: one JSON file in the account's Limen home, parsed at the boundary (T-27) by the bell, which
   reads it as its own account; the alerts' install grants that account read on it as it grants the records (A-066),
   with a test of the grant. An engine is a process whose command line runs Pi's CLI (a `pi-coding-agent` CLI file
   under `node`, or a `pi` program) or Claude Code (a `claude` program or Claude Code's CLI file), wherever installed,
   so an engine the account started from its own `PATH` is reported too.
7. The note of R-032's open point 6 (`--uninstall` reads `is-active` the same for `inactive` and a failed probe, so a
   timer file removed by hand stopped every rerun) holds no longer at `HEAD`: `uninstallSweepUnits`
   (`src/platform/systemd-units.ts` lines 301-329) goes on when the timer's file is gone and `is-active` does not
   print `active`, so this ticket changes nothing there.

Added 2026-12-02 in the night run 2 (protocol step 4):
8. The main session's gate after the resumed implementer's `DONE` (`node adrian-rebuild/tools/gate.mjs --out
   node_modules/.rebuild-review/R-060.gate`): exit 1, 2141 of 2142 (426.6 s), the step's first failure, deterministic
   and the change's own: `test/s1-spawn.test.ts` "A-004: a spawn from an environment with a token and
   LIMEN_COORDINATOR starts an engine with only the list's names and Limen's, and its log names the dropped ones"
   (`deepStrictEqual` at line 224) sees `LIMEN_PROC_ROOT` in the job's environment, which `test/plant.ts` now sets and
   `src/config.ts` declares as a test knob, while the test's `PLANT_NAMES` list (lines 180-193) lacks it. The fix: the
   test's list names the new knob, with T-29's one reason; a fresh implementer makes it and reruns that file.

Added 2026-12-02 in the night run 2 (protocol step 6, review round 1 `PASS` with four notes, `review.md`; settled by
the session under D-183 and D-186):
9. The first round of fixes, made by a fresh implementer:
   - F1 (note 1): T-42's Check, "a hook test for `crontab`, `at` and `systemd-run --on-calendar` (refused in both
     kinds of session)": `test/hook/communication.test.ts` refuses each of the three forms in a job's session and in a
     coordinator's session, one test per form or one table over the six cases, each case named in its failure.
   - F2 (note 4): a test that `accountProcesses` (or the per-folder reader it calls) gives nothing for a process
     folder another uid owns, `src/platform/linux.ts:582`; a test cannot `chown`, so the test may call the per-folder
     reader with a uid other than the folder's owner, exported for the test; no new test knob.
   - F3 (taste T-29 (3)): the sweep test "the sweep reports each user timer but Limen's two, each crontab entry and
     each at job …" no longer asserts the run's `found foreign work` line; a test of its own does.
   Notes 2 and 3 (distribution timers listed every run; a seat that bars cron or `at`) are guessed and change nothing
   here: `outcome.md` → Open points 8 and 9, for seat step 5.19.
