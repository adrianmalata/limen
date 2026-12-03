<!-- PL: Ticket R-139 (T-42, T-34, D-153, D-196 (3)): dwie luki strażnika pomyłek z otwartych punktów bramki 5.5. Czytnik
wywołania powłoki bierze here-string `<<<` za heredoc, więc pętla w następnej linii po `limen status <<<EOF` nie dostaje
limitu 120 s (R-121 OP 3); strażnik timerów odrzuca `systemd-run` tylko z `--on-calendar`, a pozostałe opcje timera i
`batch` przechodzą (R-060 OP 2). Stan: napisany 3.12 przy `39c4877` przez `limen-rebuild-69`, gotowy do implementacji
przez `rebuild-implementer`. -->

# R-139 The mistake guard reads a here-string as one and refuses every timer an agent's Bash call makes

## Problem

Two gaps of the mistake guard, left open by R-121 and R-060 and placed here by gate 5.5.

D-196 (3) (`plan.md` → `## Decisions`, 2026-12-03, settled by the session under D-183 and D-186, stood at gate 5.5 by
D-197), quoted: "a fix ticket R-139 (S, `delegated`, `night`), first in stage 6 as D-146 (8) placed gate 5.4's fixes
first in stage 5 (R-121 OP 3, R-060 OP 2; T-42's reason, "a lasting timer that an agent creates with Bash", covers
every timer option and `batch`)". The placement (`evidence/gate-5.5-placement.md` → New fix tickets) names the modules
`src/job/session-commands.ts` ("`HEREDOC` no longer matches the last two `<` of `<<<`") and
`src/runtime/mistake-guard.ts` ("`TIMER_RUNNER` refused with any of its timer options […] and `batch` beside `crontab`
and `at`"), each item with a test that fails before it (T-28 (4)), and says why neither waits: "the first breaks
D-153's bound (a coordinator's loop after a here-string has no timeout, against T-34's "the coordinator never
waits"), the second leaves an agent a lasting timer that runs work outside every job's scope, which T-42 refuses
because it "bypasses A-025 and z. 16"."

1. R-121 Open point 3 (`R-121-coordinator-bash-ends-at-120s/outcome.md`), quoted: "a here-string followed by a line
   break (`limen status <<<EOF`, then `while true; do sleep 20; done` on the next line) keeps no timeout.
   `simpleCommands`'s heredoc pattern (`src/job/session-commands.ts:8`) also matches the last two `<` of `<<<`, and
   with no terminator line the body runs to the end, so one limen call is left and `SUBSTITUTION` finds nothing. The
   gap is the reader's and predates this ticket; Decision 4 keeps `simpleCommands` unchanged for its other users, and
   no ticket of `## Tickets` rewrites it (D-092)."
2. R-060 Open point 2 (`R-060-no-agent-timers-foreign-report/outcome.md`), quoted: "The guard refuses `systemd-run`
   only with `--on-calendar`, as T-42 says. Its other timer options (`--on-active`, `--on-boot`, `--on-startup`,
   `--on-unit-active`, `--on-unit-inactive`) and `batch`, which queues an `at` job, pass; the report lists the
   transient timer or the `atq` line they make."

D-153 (2026-11-30, Adrian: "zgodnie z rekomendacjami"), quoted: "Every Bash call of the coordinator ends after 120 s by
code […] a call that is one `limen` command and nothing else keeps its own timeout, so `limen land` is never cut
half-way."

T-42 (`taste.md`), quoted: "Security: a lasting timer that an agent creates with Bash bypasses A-025 and z. 16, so a
hook refuses `crontab`, `at` and `systemd-run --on-calendar` in coordinator and job sessions (a mistake guard, z. 14),
and `seat sweep` reports timers, crontabs and `at` jobs on the agents' account that Limen did not create, deleting
nothing (as A-029)." Its Check: "a hook test for `crontab`, `at` and `systemd-run --on-calendar` (refused in both kinds
of session)". T-34 (1): "A mistake guard: a hook in the coordinator's session refuses a Bash `sleep` of 30 s or more".
T-25 (1): one module for a policy (the one reader of a shell call). T-28 (4): a test that fails before the change.
D-092: a note that needs code or tests goes to the ticket that rewrites that part. R-047 Decision 4: a guard fails
closed. A-085: one copy of each fact.

Facts at `39c4877` (read by the main session):
1. `src/job/session-commands.ts:8`: `const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n[\s\S]*?(?:\n[ \t]*\2[
   \t]*(?=\n|$)|$)/g;` with nothing before `<<`, so in `<<<EOF` it matches from the second `<`; `pieces` (`:36-42`)
   replaces each match with its group 3 (the rest of the opening line). So `simpleCommands("limen status
   <<<EOF\nwhile true; do sleep 20; done")` is the one command `limen status <`, and `cat <<<word\nlimen land f1` loses
   its `limen land f1`. Its callers: `callTimeout` (`src/runtime/mistake-guard.ts:118-124`), `timerRefusal` (`:88-95`),
   `hook/communication.ts:597` (the `limen ticket new` calls that bring the vision) and `src/job/statistics.ts:471`
   (the coordinator's lands).
2. `src/runtime/mistake-guard.ts:63-73`: `SCHEDULERS = new Set(["crontab", "at"])`; `TIMER_RUNNER = "systemd-run"`,
   "refused only with `ON_CALENDAR`, the timer option T-42 names; a timer its other `--on-*` options make passes here";
   `ON_CALENDAR = /^--on-calendar(?:=|$)/`; `makesTimer` (`:98-106`) tests the program's last path part against both.
   `TIMER_RUNNER`'s comment also says it is "the one place of its name in src/ and hook/ outside the platform adapter,
   which the A-083 scan exempts (test/structure.test.ts)". The refusal text (`:94`) says "a session of Limen makes no
   timer, crontab entry or at job".
3. `systemd-run --help` (systemd 249 on this laptop) lists the timer options `--on-active=`, `--on-boot=`,
   `--on-startup=`, `--on-unit-active=`, `--on-unit-inactive=`, `--on-calendar=`, `--on-timezone-change`,
   `--on-clock-change` and `--timer-property=NAME=VALUE` ("Set timer unit property"); the seat's systemd is newer, and
   no option of the runner that starts `--on-` is anything but a timer.
4. `hook/communication.ts:219`: every session's `tool_call` handler refuses a bash call with `timerRefusal`;
   `hook/wake.ts:1326`: the coordinator's handler sets the call's timeout with `callTimeout`.
5. Tests: `test/job/session-commands.test.ts` (the reader), `test/runtime/mistake-guard.test.ts:153-185` (the
   refused and the passing timer calls), `test/hook/communication.test.ts:1436-1440` (T-42's Check, the three named
   calls in both sessions), `test/runtime/mistake-guard.test.ts:115-142` (D-153's bounds).
6. Docs: `docs/setup.md:212` (Hooks) names the refused calls as "`crontab` or `at`, or `systemd-run` with
   `--on-calendar`"; `docs/seat/README.md:94` repeats that list ("the hook of every session already refuses `crontab`,
   `at` and `systemd-run --on-calendar` ([Hooks](../setup.md#hooks))"). No doc describes the heredoc reading.

## Change

1. `src/job/session-commands.ts`: `HEREDOC` matches no `<<` that a `<` stands right before, so a here-string (`<<<`)
   is no heredoc: its word stays on its line and the next line is commands, as bash runs it. The comment above the
   pattern says so.
2. `src/runtime/mistake-guard.ts`: `batch` joins `crontab` and `at` in `SCHEDULERS`; `TIMER_RUNNER` is refused with
   any option that starts `--on-` or is `--timer-property`, alone or with its value after `=` (Decisions 1, 2), in
   place of `ON_CALENDAR`. The comments of `SCHEDULERS`, `TIMER_RUNNER`, the option pattern, `timerRefusal` and
   `makesTimer` say what is refused; the refusal text does not change.
3. `docs/setup.md` (Hooks): the refused calls are `crontab`, `at` or `batch`, or `systemd-run` with a timer option
   (`--on-…` or `--timer-property`). `docs/seat/README.md`: the sentence on the hook refers to the Hooks section
   without repeating the list (A-085).
4. Tests, each item failing at `HEAD` (T-28 (4)):
   - `test/job/session-commands.test.ts`: `limen status <<<EOF` then `while true; do sleep 20; done` on the next line
     gives `limen status <<<EOF`, `while true`, `do sleep 20` and `done`; `cat <<<word` then `limen land f1` on the
     next line gives `cat <<<word` and `limen land f1`; `cat <<<x && cat <<EOF`, a body line `sleep 300` and `EOF`
     gives `cat <<<x` and `cat`.
   - `test/runtime/mistake-guard.test.ts`: `callTimeout` of the first of those calls with no timeout is 120, and of
     `limen status <<<word` (one line) stays none (passes at `HEAD`, a guard); refused besides today's list: `batch`,
     `echo make | batch`, `cat <<<x` then `crontab -l` on the next line, and `systemd-run --user` with each of
     `--on-active=30`, `--on-active 30`, `--on-boot=5m`, `--on-startup=5m`, `--on-unit-active=1h`,
     `--on-unit-inactive=1h`, `--on-clock-change`, `--on-timezone-change` and `--timer-property=AccuracySec=1s`, each
     followed by `make`; passing besides today's list: `atrm 3`, `echo batch`, `mvn -B --batch-mode verify` (pass at
     `HEAD`, guards).

## Out of scope

- `systemctl --user start` or `enable` of a timer unit from a unit file an agent wrote: T-42's Check names three calls
  and D-196 (3) the runner's timer options and `batch`; the seat sweep reports such a timer (R-060), and the guard
  reads a call's text, not what it runs (z. 14), so it is no boundary (Decision 3).
- The sleep refusal and its `COMMAND_START` reading (T-34 (1)): unchanged.
- `simpleCommands`'s other readings (quotes, separators, comments): unchanged.
- The refusal text and T-42's wording in `taste.md`: T-42's reason already covers the wider set (D-196 (3)).

## Acceptance

- AC-1: `node --test test/job/session-commands.test.ts test/runtime/mistake-guard.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts test/hook/wake.test.ts test/job/statistics.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-139.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-139.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'timer-property' -- docs/setup.md` → exit 0.
- AC-7: `git grep -n -e 'on-calendar' -- docs/seat/README.md` → exit 1.
- AC-8 (judgment): a here-string ends on its line and a heredoc still runs to its terminator; the runner is refused
  with every timer option and `batch` like `at`, and a word inside another command's argument still passes; the
  guard stays a pure function of the call's text (no new import, no process, no file).

## Migration

None: no format on disk, command or hook name changes. The guard's wider refusal reaches a session at the next start
of its hooks after deployment; no seat step is added (the hooks run on the fake engine in the tests, and step 5.19
already runs `crontab -e`, 5.21 a `sleep 20` loop).

## Risk

- A call that runs a program named `batch` for another purpose is refused; none of the projects' toolchains (Node,
  npm, Maven, git) has one, and Maven's batch mode is an option (`-B`, `--batch-mode`), which passes.
- A heredoc whose opening `<<` follows a `<` with no space (`cmd <<<EOF` meant as a heredoc) is no heredoc in bash
  either, so reading it as a here-string follows bash.

## Rollback

`git revert $(git log --format=%H --grep='^R-139:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-12-03, by day, `limen-rebuild-69`; the session's reading under D-183 and
D-186, each Adrian's to overturn):
1. The runner is refused with any option that starts `--on-`, not with a list of names: systemd 249 has eight such
   options (fact 3), two more than R-060 OP 2 names (`--on-clock-change`, `--on-timezone-change`), and a newer systemd
   may add more; every one makes a timer, so the prefix fails closed (R-047 Decision 4) and needs no update.
2. `--timer-property` is refused too: it sets a property of the timer unit the runner makes, so a call that names it
   is about a timer, and a guard fails closed.
3. Out of scope as `## Out of scope` says: `systemctl` on a unit file the agent wrote is a second, separate act that
   T-42 and D-196 (3) do not name, and the seat sweep reports its timer.
4. `atq` and `atrm` pass: they list and remove `at` jobs and schedule nothing.
5. `docs/seat/README.md` no longer repeats the list of refused calls; it refers to Hooks, the one copy (A-085).

After the implementer's hand-back (2026-12-03, by day, `limen-rebuild-69`, settled by the session under D-183):
6. The implementer's Open point 1: a quoted timer option (`systemd-run --user "--on-active=30" make`,
   `systemd-run --user '--on-calendar=daily' make`) is the same option to bash, so it is refused too: `makesTimer`
   takes the quotes around each word off before the option test, as it does for the program word (R-047 Decision 4: a
   guard fails closed). A test in `test/runtime/mistake-guard.test.ts` with both forms, failing at `HEAD`. Its Open
   point 2 (the words of the command the runner starts are read too, so `systemd-run --user --scope grep --on-x f` is
   refused) stays as it is: it errs on refusing, as `--on-calendar` did.

Adrian (2026-12-03, by day, "uznaję", to the session's recommendation):
7. The implementer's second run stands although `review-guard.mjs compare --git` exited 1 after it: the one path it
   named was this `ticket.md`, changed by the main session's own Decision 6 before it resumed the implementer without
   the new `snapshot --git` that D-035 requires; the file without those eight lines hashes to the snapshot's
   `8e21808…`, so the implementer did not change it. A new snapshot was taken, and `compare --git` then exited 0.
