<!-- PL: Ticket R-225 (etap 9, druga z siedemnastu części R-082 według D-269): narzędzia seata startu koordynatora,
konfiguracji GitHuba, wdrożenia, strażnika `main`, odczytu limitu, kontraktu bridge'a oraz wspólne kont i biegnących
jobów kończą się błędem Limena (`LimenError`) z klasą, kodem i ostatnią linią JSON T-02, a krok, który nie jest
poleceniem Limena, dołącza do komunikatu (D-269 (4) (a)). Jeden renderer w `seat/tool-outcome.ts` obsługuje wejście
każdego narzędzia seata, a do R-226 także stary `SeatFailure`. Dochodzą trzy poprawki: błąd `realpath`/`stat`
konfiguracji GitHuba to wyjście 4 z nazwą ścieżki, wyjście Pi od 126 w górę dostaje klasę, a nieczytelny plik tras
koordynatora ma własny krok naprawy. Stan: napisany 15.12 przy `36c80dc2`, zrobiony tego samego dnia w jednej rundzie. -->

# R-225 Seat tools fail with Limen's error type: the start tool, the GitHub setup and deploy
Vision: V-7

## Problem

- T-01 (`taste.md`), Rule: "one error type"; T-02: "The exit code is the class; the detail is the last stderr line, a
  JSON object with `class`, `code` and `next`, which timers and tests read".
- D-269, quoted from `plan.md`: (1) "R-240 (S) first; then the inventory's R-225–R-239 (M), with its titles, scopes and
  dependencies, each also on R-240"; (4) (a) "a seat tool fails with Limen's error type, with class, code, message and
  a `next` that is a Limen command or `null` (D-046 (1)); a step that is no Limen command joins the message, as the step
  of `countedRecord` (`src/job/rounds.ts`) does, and the tool's entry prints the message and T-02's final JSON line";
  (4) (d) "the start tool's `COORDINATOR_ROUTE` for a routes file it cannot read gets its own words in R-225's
  `ticket.md`: the file and its repair"; (5) "The inventory's technical choices §4 1–9 stand as recommended … 7 the
  session names the codes, as earlier tickets did".
- `evidence/inventories/R-082.md` §7, row R-225: scope `seat/tool-outcome.ts`, `coordinator.ts`, `github-setup.ts`,
  `deploy.ts`, `main-watch.ts`, `usage-poll.ts`, `accounts.ts`, `bridge-contract.ts`, `running-jobs.ts` and their
  tests; notes N5 (first half), N6, N9 (start tool), N12 (`COORDINATOR_ROUTE` next); §4 item 1: "seat tools throw
  `LimenError` … with a code per site; `tool-outcome.ts` keeps one shared renderer (exit = `EXIT_CODES[class]`), so
  entry points stop testing `instanceof SeatFailure`"; item 2: "`PI_SIGNALLED` (class environment, exit 4) for a status
  ≥ 128 too, naming the signal number".
- The notes of `## Tickets` this ticket takes (the inventory's §0.2 maps them):
  - N5, `plan.md:5134`: "the seat tools fail with their own `SeatFailure` (`seat/tool-outcome.ts`), a second error type
    beside Limen's; R-082 merges it into Limen's error type". R-225 takes its first half; R-226 the rest and the type.
  - N6, `plan.md:5136`: "a `realpath` or `stat` error in `seat/github-setup.ts`'s validate ends exit 5, not exit 4
    naming the path; R-082 wraps it with the merge of the error types."
  - N9, `plan.md:5343`, its first sentence: "the start tool ends with Pi's own exit code, so a Pi that exits with 128
    plus a signal's number (E-17: 143, 129) gives an exit in T-02's forbidden 126–255; R-082 gives it a failure class
    with the merge of the seat's error type". Its other sentences (the steering sweep, the wake hook's `watch`, the
    recovery comment) are R-234's and R-236's.
  - N12, `plan.md:5541`, its sentence on the start tool: "`start` (`seat/coordinator.ts`) gives every
    `COORDINATOR_ROUTE` of `coordinatorRoute` (`src/project/routes.ts`) one `next` through `asSeatFailure`, … also when
    the routes file cannot be read and the step is to repair it; R-082 … gives that case its own `next`". Its other
    parts are R-227's, R-234's and R-082's.
  - N11 (`plan.md:5390`, deploy's `/reload` line) was done by R-194 (D-269 (1)).
- At `36c80dc2`:
  - `seat/tool-outcome.ts:12-21` defines `SeatFailure` (`exitCode` 1–4, `message`, `next` as prose); its header says
    "seat code gets Limen's own error type with R-082". `requiredText` (`:52-58`) throws one, and `seat/accounts.ts:45`
    (`accountEntry`), `seat/running-jobs.ts` (6 sites) and `seat/main-watch.ts` (5 sites, `checkWatchFolder` and
    `makeWatchFolder`) throw them for tools of R-226 too: `alerts.ts`, `egress.ts`, `engine-setup.ts`,
    `owner-channel.ts` and `research-account.ts` call them (`git grep -n 'requiredText(\|from "./accounts.ts"\|from
    "./running-jobs.ts"\|from "./main-watch.ts"' -- seat`).
  - `new SeatFailure` stands 61 times in this ticket's nine files: `coordinator.ts` 8, `github-setup.ts` 25,
    `deploy.ts` 11, `main-watch.ts` 5, `usage-poll.ts` 2, `accounts.ts` 1, `bridge-contract.ts` 2, `running-jobs.ts`
    6, `tool-outcome.ts` 1; `coordinator.ts`'s `asSeatFailure` (`:184-192`) turns each Limen error of `src/` on the
    start's path into a `SeatFailure` with `<code>: <message>` and a prose `next` (8 calls).
  - Ten entry points render a failure themselves, each `<message>\nnext: <next>\n` with `exitCode` for a `SeatFailure`
    and `internal error: <value>` with exit 5 for any other value, none with a final line: `alerts.ts:386`,
    `bridge-contract.ts:54`, `coordinator.ts:96`, `deploy.ts:124`, `egress.ts:317`, `engine-setup.ts:177`,
    `github-setup.ts:124`, `owner-channel.ts:207`, `research-account.ts:158`, `usage-poll.ts:108`. `deploy.ts:400`,
    `:426` and `github-setup.ts:755` test `instanceof SeatFailure` inside.
  - N6 holds: `github-setup.ts`'s `sharedPart` (`:293`, `stat`), `rootOnly` (`:316`, `realpath`), `rootNode` (`:339`,
    `realpath`; `:349`, `readlink`), `requireReal` (`:445`) and the `lstat` at `:387` let a system error other than a
    missing path reach the entry point, which ends with exit 5.
  - N9 holds: `piEnd` (`coordinator.ts:162-165`) returns `ran.status` whatever it is, so Pi's own 143 or 129 (E-17)
    becomes the tool's exit code.
  - N12 holds: the start's route step (`coordinator.ts:132-136`) names the owner's change of the coordinator entry for
    every `COORDINATOR_ROUTE`; `readRoutes` (`src/project/routes.ts:372-391`) throws that code for a file that exists
    and cannot be read, with no cause, so the start tool cannot tell the case.
  - `START_ENTRY` (`coordinator.ts:54-63`) declares the codes of `src/` that the start's path throws, for
    `test/registry.test.ts`'s scans, which read `src/` (D-075); its comment says "Its other refusals are its own
    (`SeatFailure`), outside src/."
  - `docs/seat/README.md:41-42` and `docs/setup.md:333` say the start tool "ends with Pi's exit code".

## Change

1. **One renderer** (Decision 1). `seat/tool-outcome.ts` gains the one function that turns a seat tool's thrown value
   into its exit code and its stderr text, and every entry point of the ten above uses it in place of its own `if`:
   - a `LimenError`: its message, made printable with newlines kept, then T-02's final line (`finalLine` of
     `src/outcome.ts`: `class`, `code`, `next`), exit `EXIT_CODES[class]`;
   - a `SeatFailure`, until R-226 removes the type: today's two lines and exit code, unchanged;
   - any other value: `internal error: ` and the value as `inspect` shows it (its stack), then the final line of class
     `internal`, code `INTERNAL`, `next` null, exit 5.

   A tool keeps what it prints before the failure (the start tool's said lines, deploy's checked lines on stdout) and
   its `hidden` filter (alerts, usage poll) over the whole text. The header of `seat/tool-outcome.ts` says the new
   state and that R-226 ends `SeatFailure`.
2. **The nine files throw Limen's error type.** Every `new SeatFailure` of `coordinator.ts`, `github-setup.ts`,
   `deploy.ts`, `main-watch.ts`, `usage-poll.ts`, `accounts.ts`, `bridge-contract.ts`, `running-jobs.ts` and
   `tool-outcome.ts`'s `requiredText` becomes a `LimenError` (through `refused`, `usageError`, `environmentError`, or
   `new LimenError` for class `transient`), by Decision 2's rules for the class, the code, the message and `next`;
   `asSeatFailure` gives a Limen error of `src/` on the start's path its own class and code and joins the step to its
   message, as `countedRecord` does. `deploy.ts`'s rollback (`:400`, `:426`) and `github-setup.ts`'s `changed`
   (`:755`) test for `LimenError` where they tested for `SeatFailure`. None of the nine files names `SeatFailure`
   afterwards.
3. **N6.** Every file-system read of `github-setup.ts`'s validate that can fail with a system error other than a
   missing path (the reads of `sharedPart`, `rootOnly`, `rootNode` and `requireReal`, and the `lstat` at `:387`) ends
   with an environment error (exit 4) whose message names the path and the reason, as `requireRealGrants` words its
   read today.
4. **N9.** `piEnd` gives a status of 126 or above a class: 129 to 255, 128 plus a signal's number as E-17's 143 and
   129, end with `PI_SIGNALLED` naming the signal (its name by `os.constants.signals` when Node knows the number, else
   the number) and the status; 126 to 128 end with `SCOPE_FAILED` naming the status. Both are class `environment`,
   exit 4, with the start again as their step. A status from 0 to 125 stays the tool's exit code, as today.
5. **N12.** `readRoutes` keeps the read's system error as its Limen error's `cause` (both codes), and the start tool
   tells an unreadable routes file by that cause, never by the message's words: its step is "as root, write the
   project's published copy again so this account can read `<file>` (`<COPY_INSTALL>`, step 5.1 of the deployment),
   then run `<the start again>`", with `<file>` the routes file and `COPY_INSTALL` of `src/project/published-copy.ts`.
   Every other `COORDINATOR_ROUTE` keeps today's step.
6. **Tests.** The tests of the nine files that read a failure's `next:` line or a code at the message's start read the
   final line instead (`readOutcome` of `src/outcome.ts` checks it against the exit code); `test/seat/accounts.test.ts`
   expects a `LimenError` with its code. New tests, each failing at `36c80dc2`:
   - the GitHub setup's validate with a path whose `realpath` fails with `EACCES` exits 4 and names the path (N6);
   - the start tool with a fake Pi that exits 143 exits 4 with `PI_SIGNALLED` naming `SIGTERM` and 143, and one that
     exits 126 exits 4 with `SCOPE_FAILED` (N9);
   - the start tool with a routes file it cannot read exits 4 with `COORDINATOR_ROUTE` and the step of Change 5;
   - for each of the nine files' tools that has an entry point (the start tool, the GitHub setup, deploy, the usage
     poll, the bridge contract), one failure ends with the final line whose class matches the exit code and whose
     `code` is the site's;
   - a tool of R-226 that meets a converted shared failure (the alerts' or the owner channel's install with no line
     for its account in the password file, or an unreadable password file) ends with that failure's message and final
     line, not with exit 5;
   - an internal error of one tool ends with exit 5 and the final line of class `internal`.
7. **Docs and comments.** `docs/seat/README.md` and `docs/setup.md` say how the start tool ends after Change 4 and that
   a seat tool's failure ends with T-02's final line, where they describe the start tool's ending; a code the tool
   prints that the docs name keeps its name there. `START_ENTRY`'s comment says the tool's own codes are Limen errors
   thrown in `seat/`, outside the scans of `src/` (D-075).
8. The ratchets of `test/structure.test.ts` stay equal to their counts: a site this ticket removes lowers its
   baseline in this commit (R-240 Change 1, 2); a site it adds is a defect.

## Out of scope

- `seat/alerts.ts`, `egress.ts`, `engine-setup.ts`, `owner-channel.ts` and `research-account.ts` beyond their entry
  points, the removal of `SeatFailure` and of the renderer's branch for it (R-226).
- A final line on a seat tool's success: D-269 (4) (a) words the failure; T-02's success line for the seat tools is no
  part of the decision.
- The patterns and constants of N10 and N12 (R-227), the walks of root ownership in `github-setup.ts` (R-228), the
  other sentences of N9 and N12 (R-234, R-236, R-082).
- Declaring the seat tools' codes in a registry entry: D-075's scans read `src/`, and no seat tool is a registry
  command.

## Acceptance

- AC-1: `node --test test/seat/coordinator.test.ts test/seat/github-setup.test.ts test/seat/deploy.test.ts test/seat/main-watch.test.ts test/seat/usage-poll.test.ts test/seat/accounts.test.ts test/seat/bridge-contract.test.ts` → exit 0.
- AC-2: `node --test test/seat/alerts.test.ts test/seat/egress.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/seat/research-account.test.ts test/project/routes.test.ts test/outcome.test.ts` → exit 0.
- AC-3: `git grep -n -e SeatFailure -- seat/coordinator.ts seat/github-setup.ts seat/deploy.ts seat/main-watch.ts seat/usage-poll.ts seat/accounts.ts seat/bridge-contract.ts seat/running-jobs.ts` → exit 1.
- AC-4: `git grep -n -e 'instanceof SeatFailure' -e 'internal error: ' -- seat/alerts.ts seat/bridge-contract.ts seat/coordinator.ts seat/deploy.ts seat/egress.ts seat/engine-setup.ts seat/github-setup.ts seat/owner-channel.ts seat/research-account.ts seat/usage-poll.ts` → exit 1.
- AC-5: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings seat src/project test/seat test/project` → exit 0.
- AC-8 (judgment): every new test of Change 6 fails at `36c80dc2` (the main session's `fails-before.mjs` run in
  `outcome.md` → `## Fails before`); every code the nine files throw follows Decision 2 and stands in `outcome.md`'s
  list with its sites; no step that is a Limen command with its values sits in a message, and no prose sits in
  `next`.

## Migration

None: no file on disk changes. A seat tool's failure text changes (the `next:` line becomes the step at the message's
end and the final line), and three exits change: the GitHub setup's unreadable path from 5 to 4 (N6), the start
tool's Pi status of 126 or above to 4 (N9), and the internal error keeps 5 with a final line. `seat-check.mjs` and the
runbook read no `next:` line of a seat tool (`git grep -n 'next: ' -- adrian-rebuild/tools/seat-check.mjs docs/seat
docs/setup.md` finds none).

## Risk

- R-226's tools render two failure types until R-226: the renderer's `SeatFailure` branch keeps their own failures as
  today, and Change 6 proves a converted shared failure reaches them typed.
- A seat tool's message grows by the joined step; a long multi-line message (deploy's rollback, the running jobs'
  list) ends with it on its last line, as `countedRecord`'s does.

## Rollback

`git revert $(git log --format=%H --grep='^R-225:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-121` under D-183 and D-186, from D-269 (4) (a) and the inventory's §4 item 1):
   one renderer for every seat tool, with a branch for `SeatFailure` until R-226. `accountEntry`, `requiredText`,
   `running-jobs.ts` and `main-watch.ts` belong to this ticket's scope and throw for R-226's tools too (Problem), so a
   renderer only in this ticket's entry points would end those tools with exit 5 on a converted failure, and a
   conversion that waited for R-226 would leave `requiredText` of `bridge-contract.ts` and `github-setup.ts` on the
   old type. The internal branch gains the final line in every tool at once, since it is the same function. Rejected:
   (a) the shared helpers on `SeatFailure` until R-226, which leaves part of this ticket's files on the old type;
   (b) a `SeatFailure` read as a Limen error with a made-up code, which changes R-226's tools' text before R-226.
2. 2026-12-15 (settled by `limen-rebuild-121` under D-183, D-186 and D-269 (4) (a), (5) open point 7): how a site
   becomes a Limen error.
   - **Class:** the site's exit code today gives it (1 `refused`, 2 `usage`, 3 `transient`, 4 `environment`), but for
     Change 3 and Change 4.
   - **Code:** a code the site's message starts with today (`PI_SIGNALLED`, `SCOPE_FAILED`, `BAD_PROJECT_ROOT`,
     `PROXY_NAMES_MISSING`, `USAGE_UNWRITTEN`, …) and a code of `src/` that `asSeatFailure` passes stay. Every other
     site gets a code that names the failure, not the tool (`[A-Z][A-Z0-9_]*`, as `src/outcome.ts` checks), shared by
     the sites of one failure across the files (every "cannot read `<path>`" of a file the tool needs is one code); a
     code of `src/` for the same failure is reused (the class table of `docs/commands.md` names them). The implementer names them and lists
     each code with its sites in `outcome.md`.
   - **Message:** the site's words, without a code at its start, which the final line now carries; a step joins it
     after `; `, as `countedRecord` (`src/job/rounds.ts:130-136`) does, on the message's last line.
   - **`next`:** a step that is exactly a Limen command with its values (`limen …`, as `NEXT` of `src/outcome.ts`
     tests) is `next`, and the message carries no step; every other step, the seat tools' and root's commands and
     prose, joins the message, and `next` is `null` (D-046 (1)).
   Basis: D-269 (4) (a); T-02; the codes earlier tickets named (R-126, R-175, R-152). Rejected: the code kept at the
   message's start too, which says it twice; `next` holding a seat tool's command, which `LimenError` refuses and
   D-269 (4) (a) rejected.
3. 2026-12-15 (settled by `limen-rebuild-121` under D-183 and D-269 (4) (d)): the step of an unreadable routes file
   is Change 5's. The coordinator's account reads the routes file in the project's published copy, which root's owner
   channel writes (`COPY_INSTALL`, step 5.1 of the deployment), so a copy that this account cannot read is set right by
   root writing it again, not by the owner's change of the entry; the reason the read gives stays in the message, so a
   folder at the file's path, which only the owner's change of `main` fixes, still says so. The case is told by the
   read's system error kept as the cause, since a test of the message's words would break with the words. Rejected:
   a code of its own for the case, which changes `ROUTE_MISSING`'s callers and declarations in `src/` for one step of
   one tool.
4. 2026-12-15 (settled by `limen-rebuild-121` under D-183 and the inventory's §4 item 2): Change 4's ranges. T-02
   forbids 126–255; E-17 gives 143 and 129 for Pi's own handlers of TERM and HUP; 126 and 127 are no signal's (the
   shell's "cannot run" and "not found") and 128 is none, so they say the scope did not run Pi to its end, which
   `SCOPE_FAILED` already names. A status of 0–125 is Pi's own and passes, as `docs/seat/README.md` says.
