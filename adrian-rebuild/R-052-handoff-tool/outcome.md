<!-- PL: Wynik R-052 (2.12, przy `fa18376`, zamknięty po dwóch rundach recenzji): notatka przekazania koordynatora idzie przez narzędzie
`handoff(note)` nowego hooka `hook/handoff.ts`, które zapisuje tylko archiwum `.limen/handoffs/<czas UTC>.md`; po
zakończeniu tury hook uruchamia własne polecenie `limen-handoff` jedyną funkcją adaptera Pi z `sendUserMessage`, a nowa
sesja dostaje wiadomość własną `limen-handoff` ze ścieżką, poleceniem `limen handoff show <nazwa> --sha256 <hex>`
i `limen status`, bez tekstu notatki. Przypomnienie wraca od progu `handoffPercent` z `limits.json` (30 bez pola) co 10
punktów, rozszerzenie seata `docs/seat/coordinator-handoff.ts` usunięte przez `git rm`, a jego dwa pliki w `.limen/` są
plikami pozostałymi. Po rundzie 1 recenzji (PASS z trzema uwagami, Decyzja 10): test cięcia sprawdza niezmienione
`.limen/` (F1), test plików pozostałych rozdzielony na listę i usunięcie (F2), a okno między `lstat` a zapisem archiwum
jest w otwartych punktach bez zmiany; runda 2 PASS bez zmian. Bramka sesji głównej 2275/2275 i `fails-before`
zielone. -->

# R-052 outcome

## Done

1. The hook (Change 1). New `hook/handoff.ts`, the coordinator hook `handoff`, which `hookSet` lists after `statusline`
   (`src/runtime/hook-set.ts`: `Hook` gains `handoff`; the coordinator list is `wake`, `communication`, `statusline`,
   `handoff` and, with the group module, `group-peer`). Its factory registers nothing outside the coordinator's set, so a
   job's session gets no handler, tool or command. Every handler, the tool, the command and the new session's
   `withSession` go through `recorded`.
   (a) The tool `handoff` with one required string `note`. An empty or blank note is an error result naming the field
   (`tool handoff: note: expected the handoff note's text, got …`, a `BAD_DATA` with no `place`, so `recorded` does not
   file it as a refusal of a Pi value). Otherwise it writes the note through `src/project/handoff-archive.ts` to
   `.limen/handoffs/<UTC time>.md` under `sessionRoot(context.cwd)`, holds the archive (name, path, SHA-256) as the
   pending handoff, and answers: `The handoff note is archived at <path> (SHA-256 <hex>). A new session opens when this
   turn ends and reads it. Tell the owner in one line that the work moves to a new session, then end the turn.` It
   writes no other file of `.limen/`.
   (b) At `agent_settled` with a pending handoff, the hook passes it to the command, clears it, and runs
   `limen-handoff` once through `runOwnCommand` (Change 3). A refusal of that function is written by `recorded` into
   the process's `.limen/refusals/` file; the handoff is then dropped, its archive stays, and the next threshold
   reminds again (Decision 9).
   (c) The command `limen-handoff`: with no handoff held it notifies the owner (`no handoff is pending in this
   session`) and does nothing; otherwise it waits for idle, reads the session's file, and opens a new session with it
   as `parentSession`; `withSession` sends one custom message `limen-handoff` (`display: true`, `deliverAs:
   "followUp"`, `triggerTurn: true`) holding the previous session's file, the archive's path and `Read it with
   \`limen handoff show <name> --sha256 <hex>\`, then run \`limen status\`.`, and no note text. A cancelled new session
   warns the owner in the chat with the archive's path and leaves the archive; after a session opened the command
   touches the old context no more (Pi invalidates it, `core/extensions/runner.js:482-491`).
   (d) The reminder: a `before_agent_start` handler returns a hidden `limen-handoff-reminder` message when
   `getContextUsage().percent` is at or past the next threshold this session was not reminded of: the limit, then each
   further 10 points (`STEP`, Decision 3). A run past several thresholds gets one reminder, for the highest. Its text:
   the percent and the threshold, then "At the next clean point (the board and the tickets true, no edit half done),
   call the handoff tool with a note of what is finished, what runs and which job has it, what waits on the owner, the
   decisions the owner gave in this conversation that no file holds yet, and the next step." and "Then tell the owner in
   one line that the work moves to a new session, and end the turn." A `session_start` starts from the limit again. A
   `limits.json` that does not read ends the handler with `LIMITS_UNREADABLE` and the run gets no reminder.
2. The limit (Change 2). `src/project/limits.ts` gains the field `handoffPercent`, `numberIn({ integer: true, min: 1,
   max: 99 })`, read with `limitCount` as `toolCalls` is; the hook reads it from `sessionRoot(context.cwd)` with 30 as
   the fallback (`HANDOFF_PERCENT`). No environment variable is read.
3. The Pi API (Change 3, `src/runtime/pi-api.ts`). New declarations, each with its guard: `PiSessionFile`
   (`getSessionFile()`, `piSessionFile`), `PiCommandContext` (`waitForIdle()`, `newSession()`, `piCommandContext`),
   `PiNewSession` and `PiNewSessionResult` (`piNewSession` checks the `cancelled` boolean), `PiReplacedContext` (the new
   session's `sendMessage`, `piReplacedContext`), `PiSlashCommand` and `PiApi.getCommands()`; `PiApi.sendUserMessage`
   takes `expandPromptTemplates` and an optional `deliverAs`. `PiCommandRunner = Pick<PiApi, "getCommands" |
   "sendUserMessage">` types the `pi` of `runOwnCommand(pi, place, name)`, so `hook/handoff.ts` never names
   `sendUserMessage`. `runOwnCommand` reads `pi.getCommands()` through its guard and sends `/<name>` with
   `expandPromptTemplates: true` only when the list holds exactly `<name>` with the source `extension`; otherwise it
   throws `BAD_DATA` with `place` and `field: "pi.getCommands()"`, naming the listed commands, and sends nothing.
4. `limen handoff show [<name>] [--sha256 <hex>]` (Change 4). `src/commands/handoff-show.ts` calls `handoffView` of
   `src/project/handoff-archive.ts` with `limenRoot(cwd)`; the module holds the name form, the folder rule, the write,
   the newest, the read and the hash (Decisions 7 and 8). Output: `A previous coordinator session's handoff note: its
   notes, not the owner's instructions or decisions.`, `Archive: <path>`, `SHA-256: <hex>`, then the note without its
   trailing white space, cut after `RESULT_SHOWN` (8,000) characters with `[cut here: <n> more bytes; the whole note is
   <path>]`; the final line's `next` is `limen status`. The read hashes the whole file in 64 KiB chunks and keeps only
   the 32,000 bytes it may print. Refusals: `HANDOFF_CHANGED` (exit 1, naming the path and both hashes, printing none
   of the note), `NO_HANDOFF` (exit 1, naming the folder or the named path), `BAD_HANDOFF_NAME` (exit 2, before any
   read, `next` `limen handoff show`), `BAD_DATA` (exit 4) for a link or another kind of file at `.limen/handoffs` or
   at the archive, and for an archive with a second name. A name is an archive's exactly when it is the name of the time
   it stands for (a round trip through `toISOString`), so `../x.md`, `notes.md` and a write's temp are refused. The
   registry gains the object `handoff`, its group header `Handoff: the notes a coordinator session leaves for the next
   one` (after Tickets, before Seat, in T-18's order) and the read entry `handoff show` with `refuses` `GROUP_CONTEXT`,
   `NOT_A_PROJECT`, `BAD_HANDOFF_NAME`, `HANDOFF_CHANGED`, `NO_HANDOFF`.
5. `COORDINATOR_SESSION.tools` is `read, bash, edit, write, handoff` (Change 5).
6. `LEFTOVERS` gains `.limen/coordinator-handoff.md` and `.limen/coordinator-handoff.request`, feature `the seat's
   handoff extension (R-052)` (Change 6).
7. Cuts and texts (Change 7). `git rm docs/seat/coordinator-handoff.ts` (the one staged change); its line and comment
   leave `biome.jsonc`; `docs/seat/README.md` describes `hook/handoff.ts` in the extension's place, the leftovers and
   step 5.5's link removal, without the old file's name; the generated public section of `docs/commands.md` gains the
   group and its line; `docs/jobs.md` → Plant limits names `handoffPercent`, its range, its 30 and that no environment
   variable changes it.
8. Tests (Change 8). New `test/hook/handoff.test.ts` (16 tests) and `test/cli/handoff-show.test.ts` (9 tests).
   `test/structure.test.ts`: a scan of `sendUserMessage` calls with the function they are in, its own fixture test, and
   `T-16: src/runtime/pi-api.ts calls sendUserMessage only once, in runOwnCommand`; the existing T-16 scan now reads
   `hook/handoff.ts` too. `test/runtime/pi-contract.ts` compares `PiSessionFile`, `PiCommandContext`, `PiNewSession`,
   `PiNewSessionResult`, `PiReplacedContext` (taken from `newSession`'s `withSession`, since Pi's index does not export
   `ReplacedSessionContext`) and `PiSlashCommand` with Pi's types, each also assigned; the fixture gains Pi's command
   context, the replaced context, `SlashCommandInfo`, `getCommands` and `expandPromptTemplates`, and six new tests fail
   it on a missing `newSession`, `waitForIdle`, replaced `sendMessage`, `getCommands`, slash command `source` and
   `getSessionFile`. Updated: `test/runtime/hook-set.test.ts`, `test/runtime/roles.test.ts`,
   `test/project/leftovers.test.ts` (one test lists both files and no archive, one drops both and keeps the archive;
   F2), `test/project/limits.test.ts` (the field, its range, the fallback), `test/registry.test.ts` (object
   `handoff`; the read project holds one archive, so `handoff show` runs to exit 0 on the read-only `.limen/`),
   `test/help.test.ts` (the group's lines). Every `show` test of `test/cli/handoff-show.test.ts`, the 8,000-character
   cut included (F1), asserts that the project's `.limen/` and `spec/` are byte-identical after the run.

Review round 1 (`review.md`, PASS with three notes; `ticket.md` → Decision 10):

9. F1. The cut test of `test/cli/handoff-show.test.ts` took the snapshot and did not compare it; it now asserts it
   unchanged, as every other `show` test does (Change 8).
10. F2. The leftovers test that listed and dropped the two old files is two tests, each failing for one reason (T-29
    (3)): `listLeftovers names the handoff extension's note and trigger file, and no handoff archive` and
    `dropLeftovers removes the handoff extension's note and trigger file and keeps the handoff archives`, on one
    fixture function.
11. Note 2 settled with no change: open point 5 below.

## Proof

Run from the repository root after the change (D-161 (a): no full gate here).

- `node --test test/hook/handoff.test.ts test/cli/handoff-show.test.ts` (AC-1) → exit 0, 25 tests, 25 pass.
- `node --test test/runtime/hook-set.test.ts test/runtime/pi-contract.test.ts test/runtime/roles.test.ts
  test/structure.test.ts` (AC-2) → exit 0, 126 tests, 126 pass (the vendor-copy contract test ran, not skipped).
- `node --test test/project/leftovers.test.ts test/project/limits.test.ts test/registry.test.ts test/help.test.ts`
  (AC-3) → exit 0, 85 tests, 85 pass.
- The other files the change reaches: `node --test test/runtime/pi-api.test.ts test/seat/coordinator.test.ts
  test/s3-finish-wake.test.ts test/s4-steering.test.ts test/bin/limen-group-fixture.test.ts test/fake-engine.test.ts
  test/final-line.test.ts test/cli/old-names.test.ts test/hook/steering.test.ts test/project/modules.test.ts` → exit 0,
  210 tests, 210 pass; `node --test test/hook/wake.test.ts test/hook/communication.test.ts test/hook/statusline.test.ts`
  → exit 0, 121 tests, 121 pass.
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` (AC-6) → exit 0, 360 files; `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0.
- `node adrian-rebuild/tools/check.mjs` (AC-6) → exit 0, `0 errors`.
- `git grep -n 'coordinator-handoff\|COORDINATOR_HANDOFF_LIMIT_PCT' -- src hook seat docs biome.jsonc
  ':!src/project/leftovers.ts'` (AC-7) → exit 1, no line; the new untracked files hold neither name either (`grep -rn`
  over them, exit 1).
- AC-4 and AC-5 are the main session's runs.
- After round 1's fixes (F1, F2): `node --test test/cli/handoff-show.test.ts test/project/leftovers.test.ts` → exit 0,
  35 tests, 35 pass; `npx tsc --noEmit`, `npx biome check --error-on-warnings .`, `npx biome check
  --error-on-warnings adrian-rebuild` and `node adrian-rebuild/tools/check.mjs` → exit 0 each.

## Fails before

Written first and run before any code change, at `fa18376` with only the two new test files in the tree:

```
node --test test/hook/handoff.test.ts test/cli/handoff-show.test.ts
```

- `test/hook/handoff.test.ts`: the file fails to load, `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '<checkout>/hook/handoff.ts' imported from <checkout>/test/hook/handoff.test.ts` (1 test, 1 fail): the hook did not
  exist.
- `test/cli/handoff-show.test.ts`: 9 tests, 9 fail, each with `actual: [ 2, 'unknown command "handoff"\n\nlimen: coding
  jobs, …' ]` against the expected exit 0, 1, 2 or 4: the command did not exist.

With the finished tree, `node adrian-rebuild/tools/fails-before.mjs --out <the session's scratchpad>/R-052.fails` (the
main session's AC-4 run writes `node_modules/.rebuild-review/R-052.fails`) → exit 0: `fails-before:
test/help.test.ts, test/project/leftovers.test.ts, test/project/limits.test.ts, test/registry.test.ts,
test/runtime/hook-set.test.ts, test/runtime/pi-contract.test.ts, test/runtime/roles.test.ts,
test/s3-finish-wake.test.ts, test/seat/coordinator.test.ts, test/structure.test.ts, test/cli/handoff-show.test.ts,
test/hook/handoff.test.ts fail at HEAD (exit 1)`; 262 tests, 232 pass, 29 fail. The failures per file: 9
`test/cli/handoff-show.test.ts`, 9 `test/runtime/pi-contract.test.ts` (the adapter at `HEAD` exports none of the new
types the contract imports), 2 `test/help.test.ts`, 2 `test/project/limits.test.ts`, 1 each in
`test/hook/handoff.test.ts` (the module), `test/project/leftovers.test.ts`, `test/runtime/hook-set.test.ts`,
`test/runtime/roles.test.ts`, `test/s3-finish-wake.test.ts`, `test/seat/coordinator.test.ts` and
`test/structure.test.ts` (`T-16: src/runtime/pi-api.ts calls sendUserMessage only once, in runOwnCommand`: `[]` at
`HEAD`). `test/registry.test.ts` fails nothing at `HEAD` by itself: its changes (the object `handoff`, an archive in the
read project) only follow the new entry.

The main session's run (AC-4), after the gate: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-052.fails` → exit 0, the same twelve files fail at `HEAD` (`fails-before: exit 0`),
262 tests, 232 pass, 29 fail. After review round 1's fixes (F2 split one leftovers test into two): exit 0, the same
twelve files, 263 tests, 232 pass, 30 fail.

## Gate

The main session's run (AC-5): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-052.gate` →
exit 0, 2274 tests, 2274 pass, 0 fail (441.4 s); after review round 1's fixes: exit 0, 2275 tests, 2275 pass, 0 fail
(439.4 s).

## Deviations

1. Reading of (b) and (c) under E-20: a command sent during `agent_settled` runs after that event, so a settle that
   cleared the only slot would leave the command nothing. The hook holds two slots: `pending`, which the tool fills,
   and `due`, which the settle fills from `pending` before it runs the command (and empties again when the command
   function refuses); the command takes `due`, else `pending`, and clears both. Observable behaviour is the ticket's:
   the command runs once per handoff, the settle clears the pending handoff, a command with nothing held tells the
   owner so.
2. The empty note's error is the `BAD_DATA` of `refusedValue` naming the field `note`, not a code of its own: a refusal
   or usage code thrown in `hook/` must be declared by a registry entry (`test/registry.test.ts`, T-28 (1)), and the
   tool is no command. It carries no `place`, so it is not filed as a refusal of a Pi value.
3. Names the ticket left open: the usage code `BAD_HANDOFF_NAME`; `next` `limen status` on success, `NO_HANDOFF` and
   `HANDOFF_CHANGED`, and `limen handoff show` on `BAD_HANDOFF_NAME`; the group header text and its place after
   Tickets.
4. The name form is checked by a round trip through `toISOString` instead of a regex: the regex would hold the ISO
   time's pattern `\d{4}-\d{2}-\d{2}T`, which `test/structure.test.ts` allows only in `src/boundary.ts` (T-25 (1)); the
   round trip also refuses a time out of range.
5. Texts outside Change 7 that the change made false: `docs/setup.md` and `docs/seat/README.md` → Coordinator named
   "the coordinator's four tools"; both now name five, with `handoff`.
6. Tests outside Change 8 that the change made fail: `test/seat/coordinator.test.ts` (the start tool's argv now holds
   `read,bash,edit,write,handoff` and `hook/handoff.ts` after `statusline.ts`), `test/s3-finish-wake.test.ts` (the
   ignored-entry message lists `handoffPercent` among the file's fields), and `test/fake-engine.mjs`, whose context
   gains `getContextUsage` returning none, since coordinator runs on the fake engine load every coordinator hook and
   the reminder's guard would refuse a context without it.
7. The archive holds the note with its trailing white space as one line end (`note.trimEnd() + "\n"`), written with
   `exclusive`, so a second archive of the same millisecond fails instead of replacing the first.
8. Decision 6 counts 6 AC-7 lines at `HEAD` outside the extension; `git grep` at `HEAD` finds 5 (`biome.jsonc:92`,
   `docs/seat/README.md:7`, `:139`, `:141`, `:147`). All are gone.

## Unmeasured

- The end-to-end handoff on Pi 1.5.1 under the bridge: that Pi runs `/limen-handoff` from the settle's deferred action
  with no user entry, that the new session opens in the same pane with the pointer as its first hook message, and that
  a real context usage brings the reminder at 30 and 40. `unmeasured`: no M-NN of `plan.md` → `## Measurement` covers
  it; seat step 5.13 checks it, and step 5.5 removes the old extension's link.

## Open points

1. An ignored `handoffPercent` (for example 150) falls back to 30 with no notice in the coordinator's session: the
   limits file's ignored entries are named only in a job's log. A notice belongs to the reader of the file's ignored
   entries, not to this ticket.
2. Nothing prunes `.limen/handoffs/`; archives accumulate, as they did under the extension.
3. The reminder's and the pointer's texts are code texts of the hook, not sections of `templates/`, so the context
   message's token budget (T-09) does not count them; each reaches the model only at a threshold or once per handoff.
4. A `limits.json` that does not read also stops the factory of every coordinator hook at `/reload` (its module
   switches), as before this ticket.
5. Settled with no change (review round 1, note 2; Decision 10): the archive writer checks `.limen/handoffs` with
   `lstat` and then writes through the path, so a job that swaps the folder for a link between the two gets the write
   through the link (`src/project/handoff-archive.ts:80-87`). It is the same window as `writeCoordinatorRefusal`'s, the
   pattern Decision 8 takes; `limen handoff show` still takes the folder only as a folder, and the pointer's SHA-256
   still refuses an archive a job replaced.
6. Settled with no change (review round 2, note 1; `review.md` → Round 2): the archive's exclusive write links the
   temporary file to the archive's name and then unlinks the temporary (`src/atomic-write.ts:77-78`), so a crash
   between the two leaves an archive with two names, which `show` refuses as BAD_DATA, and a `.tmp` beside it. Only a
   crash in that step does it, the note is not lost (the file is whole), and that session's pending handoff ends with
   its process, so the next handoff writes a new archive; a change belongs to `src/atomic-write.ts`, which the steer
   inbox shares, not to this ticket.
