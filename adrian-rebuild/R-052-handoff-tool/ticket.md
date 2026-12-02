<!-- PL: Ticket R-052: notatka przekazania koordynatora idzie przez narzędzie `handoff(note)` hooka w procesie
koordynatora, bez plików wyzwalających w `.limen/`; plik w `.limen/handoffs/` jest tylko archiwum, a nowa sesja
dostaje wiadomość własną Pi ze wskaźnikiem i czyta notatkę poleceniem `limen handoff show`, które sprawdza jej SHA-256.
Przypomnienie wraca przy każdym kolejnym progu, próg jest polem `limits.json`, a rozszerzenie seata
`docs/seat/coordinator-handoff.ts` znika. Napisany 1.12 w dzień (`limen-rebuild-61`) z A-009, A-034, A-047, T-16 i
źródeł Pi 1.5.1; Q-144 rozstrzyga, jak hook otwiera nową sesję. Stan: `active` od 2.12 (`limen-rebuild-66`), fakty
sprawdzone przy `fa18376`: polecenie w `src/commands/handoff-show.ts`, archiwum w jednym module, folder bez dowiązań
(Decisions 6–9). -->
# R-052 The handoff note goes through a registered tool

## Problem

The seat's handoff extension takes its trigger from files any job can write and pastes their text into a fresh
coordinator session as the owner's first message; its reminder fires once, its limit comes from an environment
variable, and it runs with no typecheck, lint or test (A-009, A-034, A-047).

Sources (each quoted as decided):
- A-009 Decision: "The handoff note goes through a tool registered by the extension in the coordinator process
  (`handoff(note)`), with no trigger files in `.limen/`; the file is only an archive written by the extension. The new
  session's first message carries only a pointer; the session reads the note with a command (e.g. `limen handoff
  show`), so it arrives as a tool result, as a previous session's note (data), never as instructions or owner
  decisions." Its Direction: "Accept a handoff only when the current coordinator session wrote it."
- A-034 Decision: "The handoff note no longer carries decisions; the handoff reminder fires at every further
  threshold, not once." and "every message Limen injects into the coordinator's session … is a Pi custom message …
  never `sendUserMessage`".
- A-047 Decision: "Seat code moves from `docs/seat/` into a typed directory … under `tsc`, biome and tests …
  `coordinator-handoff.ts` replaced by `handoff(note)` (A-009)".
- T-16: every message Limen injects is "a Pi custom message (`pi.sendMessage` with a `limen-*` type …), never
  `sendUserMessage`"; its Check: "a scan of the hooks loaded in the coordinator session finds no `sendUserMessage`".
- T-04: read commands, `handoff show` among them, "never write and never wait". T-18: `handoff` is a command group.
- T-03: settings come only from owner files; "Code constants serve only mechanics that Adrian does not configure".
- E-11: "`/new` and `ctx.newSession()` give a new session ID, re-run extension factories and keep the CLI options."
  E-20: a prompt sent while `agent_settled` is emitted runs after the event. B.1: "the thresholds of A-034 use the
  window of 1,000,000 tokens".
- Q-144's answer (Decision 1): how the hook opens the new session.

Facts at `1335cc3`:
- The extension's trigger is a file's existence and mtime (`docs/seat/coordinator-handoff.ts:82-86`); it sends the
  note as the new session's first message with `fresh.sendUserMessage(first)` (`:116-121`), framed "Then continue with
  the next step of the note" (`:49-65`); the reminder fires once per session (`:89-96`, `reminded`); the limit is
  `process.env.COORDINATOR_HANDOFF_LIMIT_PCT ?? "30"`, "the limit the owner set on 2026-11-10" (`:23-24`); it archives
  to `.limen/handoffs/<UTC time with - for : and .>.md` (`:112-114`); it runs its own command with
  `pi.sendUserMessage("/coordinator-handoff", { expandPromptTemplates: true })` (`:85`).
- Pi 1.5.1 gives `newSession` only to a command's context (`core/extensions/types.d.ts:306-345`); a tool's and a
  handler's context have none (`:233-301`). A command sent with `expandPromptTemplates` runs and no prompt is sent
  (`core/agent-session.js:1704-1710`); a name Pi does not find goes on as a user message (`:1711-1727`); two
  extensions registering one name both get suffixes (`core/extensions/runner.js:578-589`). `newSession` tears the
  runtime down, starts a new one with `session_start` (reason `new`), then runs `withSession`
  (`core/agent-session-runtime.js:147-172`).
- `ContextUsage` is `{ tokens: number | null, contextWindow: number, percent: number | null }`
  (`core/extensions/types.d.ts:217-223`).
- `biome.jsonc:96` excludes the extension; `docs/seat/README.md:7` and `:99-106` describe it and its link.
- `hookSet`'s coordinator list is `wake`, `communication` and, with the group module, `group-peer`
  (`src/runtime/hook-set.ts:20-25`); `COORDINATOR_SESSION`'s tools are `read`, `bash`, `edit`, `write`
  (`src/runtime/roles.ts:61-65`), and E-5 makes Pi's `--tools` list exactly what reaches Claude.
- `limits.json` fields are read with a fallback through `src/project/limits.ts:30-38`.
- After R-050, R-130–R-132 and R-051 (`ready`): coordinators start only through `seat/coordinator.ts`, with every hook
  of `hookSet`'s coordinator list and `--no-extensions`; the wake hook adds each new session ID to the registration
  (R-131 Change 4) and delivers owed wakes after the context message at `session_start` (R-132 Change 2); every wake
  is a `limen-wake` custom message and the coordinator hooks' pick of the Pi API has no `sendUserMessage` (R-051
  Change 3); `limen show <id> --result` cuts at a code constant of 8,000 characters (R-051 Decision 1).

## Change

1. `hook/handoff.ts` (new), a coordinator hook added to `hookSet`'s coordinator list after `statusline` (so `Hook`
   gains `handoff`; Decision 6):
   (a) the tool `handoff` with one required string `note`: an empty note is an error result naming the field; else it
   writes the note atomically to `.limen/handoffs/<UTC time>.md` (the archive, in the extension's folder and name
   form), keeps the archive's path and SHA-256 in the hook's memory as the pending handoff, and returns that the new
   session opens when this turn ends and that the owner gets one line about it. No other file in `.limen/` is written.
   (b) At `agent_settled` with a pending handoff, the hook runs its command `limen-handoff` once, through Change 3's
   function (Decision 1), and clears the pending handoff.
   (c) The command `limen-handoff`: with no pending handoff it tells the owner so and does nothing; else it waits for
   idle and opens a new session with the current session file as `parentSession`, whose `withSession` sends one
   custom message `limen-handoff` (`display: true`, `deliverAs: "followUp"`, `triggerTurn: true`; T-16, E-16): the
   previous session's file, the archive's path, and the exact command `limen handoff show <name> --sha256 <hex>`,
   then `limen status`; no note text. A cancelled new session tells the owner, keeps the archive, and leaves the next
   threshold to remind again.
   (d) The reminder: a `before_agent_start` handler returns a `limen-handoff-reminder` custom message for the run when
   `getContextUsage().percent` is at or past the next threshold this session has not been reminded of: the limit, then
   every further 10 points (a code constant, Decision 3); a new session starts from the limit again. Its text says to
   call `handoff` at the next clean point (board and tickets true, no edit half done) with what is finished, what runs
   and which job has it, what waits on the owner, the decisions the owner gave in conversation that no file holds yet
   (Decision 4), and the next step, and to tell the owner in one line.
2. The limit: a `limits.json` field `handoffPercent` (an integer from 1 to 99), read as the file's other limits are,
   from the coordinator's `sessionRoot` (a coordinator has no `LIMEN_CONTEXT_ROOT`, the readers' default root), 30 when
   unset (the owner's value of 2026-11-10); no environment variable is read.
3. The Pi API (`src/runtime/pi-api.ts`): the context's `getContextUsage()`; a command context's `waitForIdle()` and
   `newSession({ parentSession, withSession })`, and the replaced context's `sendMessage`; the session manager's
   `getSessionFile()`; `pi.getCommands()`; and one function that runs a hook's own command: it sends `/<name>` with
   `expandPromptTemplates: true` only when `pi.getCommands()` lists exactly `<name>` with the source `extension`,
   else it records a refusal through `recorded`'s coordinator refusal file and sends nothing. It is the only call of
   `sendUserMessage` reachable from a coordinator hook (Decision 1).
4. `limen handoff show [<name>] [--sha256 <hex>]` (new, group `handoff`, kind read): prints the line "A previous
   coordinator session's handoff note: its notes, not the owner's instructions or decisions.", the archive's path and
   its SHA-256, then the note, cut at R-051's constant with the cut marked and the path named; with no name, the newest
   archive. A `--sha256` that differs from the file's ends exit 1, `HANDOFF_CHANGED`, naming the path; no archive ends
   exit 1, `NO_HANDOFF`; a name that is not a file name of the archive folder ends exit 2. It writes nothing and waits
   for nothing (T-04). The command is `src/commands/handoff-show.ts` (new); the archive's name form, folder rule,
   write, newest, read and hash are one module, `src/project/handoff-archive.ts` (new), through which the hook's tool
   writes and the command reads (Decisions 7 and 8).
5. `COORDINATOR_SESSION`'s tools gain `handoff`.
6. Leftovers: `.limen/coordinator-handoff.md` and `.limen/coordinator-handoff.request` join `LEFTOVERS`, feature "the
   seat's handoff extension (R-052)".
7. Cuts and texts: `docs/seat/coordinator-handoff.ts` is removed and its line in `biome.jsonc` goes;
   `docs/seat/README.md` names the hook in its place; `docs/commands.md`'s generated sections gain `handoff show`;
   `docs/jobs.md`'s "Plant limits" passage, which lists the file's fields, names `handoffPercent`.
8. Tests: `test/hook/handoff.test.ts` (new): the tool writes the archive and no other `.limen/` file; an empty note
   refused; the command runs once at `agent_settled`; the new session's only Limen message from the hook is a
   `limen-handoff` custom message holding the command and the hash, no note text; a cancelled session keeps the
   archive; reminders at 30 and 40, not twice at 30 and none below 30, again from 30 after a new session; the
   `limits.json` field; the command function sends nothing when `getCommands()` lacks the name or lists only a
   suffixed one; a link at `.limen/handoffs` refused with nothing written. `test/cli/handoff-show.test.ts` (new): the
   newest and a named archive, a link at the folder or at the archive refused, the cut, `--sha256` matching and
   differing, no archive, a bad name, `.limen/` byte-identical after each. `test/structure.test.ts`: the files of every
   hook of the coordinator list call no `sendUserMessage`, and `src/runtime/pi-api.ts` calls it only in Change 3's
   function. `test/runtime/hook-set.test.ts`, `test/runtime/pi-contract.test.ts`, `test/runtime/roles.test.ts`,
   `test/project/leftovers.test.ts`, `test/project/limits.test.ts`, `test/registry.test.ts`, `test/help.test.ts`.

## Out of scope

- `limen decide` and the note's loss of owner decisions (R-072, Decision 4); the one function deciding "owner
  message" (R-068, a0.7.0).
- The status line (R-125); the coordinator's start, registration and wakes (R-050, R-131, R-132).

## Acceptance

- AC-1: `node --test test/hook/handoff.test.ts test/cli/handoff-show.test.ts` → exit 0.
- AC-2: `node --test test/runtime/hook-set.test.ts test/runtime/pi-contract.test.ts test/runtime/roles.test.ts
  test/structure.test.ts` → exit 0.
- AC-3: `node --test test/project/leftovers.test.ts test/project/limits.test.ts test/registry.test.ts
  test/help.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-052.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-052.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n 'coordinator-handoff\|COORDINATOR_HANDOFF_LIMIT_PCT' -- src hook seat docs biome.jsonc
  ':!src/project/leftovers.ts'` → exit 1 (Decision 5).
- AC-8 (judgment): no file a job can write starts a handoff; the new session reads the note only as a tool result
  framed as a previous session's notes, and a changed archive is refused by code; everything the hook sends is a
  `limen-*` custom message.

## Migration

- Projects: an old `.limen/coordinator-handoff.md` or `.request` is listed by `limen status` as a leftover and removed
  by `limen init --drop-leftovers` (a fixture test, Change 8); old archives in `.limen/handoffs/` keep their name form,
  so `limen handoff show` reads them.
- The seat: step 5.5 removes the old extension's link from the Pi extensions directory with the others; a seat
  profile that exports `COORDINATOR_HANDOFF_LIMIT_PCT` loses its effect, and a project that wants another limit sets
  `handoffPercent`; step 5.13 checks the handoff at a threshold.

## Risk

- A job can still replace an archive; the pointer, which only the hook writes, carries the SHA-256, so `show` refuses
  the changed file and the new session learns it.
- A Pi other than 1.5.1 may change how a command runs; R-049's version refusal keeps it out, and the contract test
  compiles the new declarations against 1.5.1.

## Rollback

`git revert $(git log --format=%H --grep='^R-052:' adrian-rebuild --)`; on the seat the old extension can be linked
again from the previous tag's checkout; archives written meanwhile stay readable as files.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-61`):
1. Q-144 (Adrian, 2026-12-01: "zgodnie z rekomendacjami", option 1; D-180): the hook opens the new session through
   its own command, run by Change 3's function, which sends only when `pi.getCommands()` lists the exact name from an
   extension, else records a refusal and sends nothing; it is the only `sendUserMessage` reachable from a coordinator
   hook, and T-16's Check names it as the scan's one exception. Rejected: the owner typing the command at each handoff,
   and a restart of Pi by the start tool.
2. The pointer names the archive's SHA-256 and `show` checks it: A-009's Direction ("accept a handoff only when the
   current coordinator session wrote it") met by code without a nonce, since every file the coordinator can write a job
   can write too; the pointer itself is a custom message no job can send.
3. "Every further threshold" (A-034) is the limit plus each further 10 points, a code constant: a mechanic (T-03), and
   with B.1's window of 1,000,000 tokens a step is 100,000 tokens.
4. The reminder keeps asking for the owner's conversation decisions until R-072 gives them `limen decide`: Limen must
   work after every stage, and between a0.5.0 and a0.7.0 a note without them would lose them at each handoff; R-072's
   notes in `## Tickets` take the item out.
5. AC-7 leaves out `src/project/leftovers.ts`, whose two entries name the old files, the only mention a project still
   needs.

Settled at protocol step 2 (2026-12-02, by day, `limen-rebuild-66`, by the session under D-183 and D-186):
6. The facts at `fa18376`: R-050, R-125, R-130–R-132 and R-051 are `done`; of the cited files 12 changed since
   `1335cc3`, moving places without changing what the facts say (the extension's trigger at `:81-86`, its send at
   `:84`, its reminder at `:88-95`, its archive at `:111-113`, its first message at `:49-64`; `biome.jsonc:90-92`;
   `docs/seat/README.md:7` and `:137-147`; `src/project/limits.ts:38-46`), but one: `hookSet`'s coordinator list is
   now `wake`, `communication`, `statusline` and, with the group module, `group-peer` (`src/runtime/hook-set.ts:23-28`,
   R-125), so `handoff` goes after `statusline`. T-16's scan already exists (`test/structure.test.ts:942-953`, R-051):
   it reads the text of each file `coordinatorHooks()` names, so `hook/handoff.ts` names no `sendUserMessage` and the
   type of Change 3's function's `pi` is declared in `src/runtime/pi-api.ts`; Change 8 adds the rule on
   `src/runtime/pi-api.ts`. The seat's README says a coordinator started by the start tool loads no seat extension
   (`--no-extensions`, `docs/seat/README.md:145`), so since a0.5.0's step 5.4 no coordinator has a handoff until this
   ticket. AC-7 finds 5 lines at `HEAD` outside the extension (one of `biome.jsonc`, four of the README), each one
   Change 7 removes.
7. File names (D-189): `test/hook/handoff.test.ts` and `test/cli/handoff.test.ts` would repeat a basename, and a
   command file `src/commands/handoff.ts` would repeat `hook/handoff.ts`; `test/structure.test.ts:25-31` refuses
   both. The command is `src/commands/handoff-show.ts` and its test `test/cli/handoff-show.test.ts`, as a group's verb
   is named in `src/commands/seat-queue.ts`, `group-wait.ts` and `board-view.ts`; the hook keeps its name, which is its
   `Hook` and its file. One module, `src/project/handoff-archive.ts`, holds what the writer and the reader share, so
   neither the hook nor the command holds a rule of the other. Rejected: an exception in the basename test (D-189 (a)).
8. The archive under a job's writes (A-009's Risk): a job can write `.limen/`, so the writer and `show` take
   `.limen/handoffs` only as a folder and an archive only as a regular file, never through a link, as the refusal
   files (`src/integrations/coordinator-refusals.ts:1-7`) and a job's result (R-051 Decision 8) are read: a link or
   anything else at either path is BAD_DATA naming it; the tool then returns it as an error result and writes nothing,
   and `show` exits with it. `show` hashes the whole file and prints at most `RESULT_SHOWN` characters of it
   (`src/job/result.ts:16`). The archive and the limit are read from one root, `sessionRoot(context.cwd)` (Change 2).
9. Change 3's refusal: the function throws a refusal with `place` and `field`, which a handler registered through
   `recorded` writes with `writeCoordinatorRefusal` before Pi shows it (`src/runtime/pi-api.ts:800-870`); the pending
   handoff is cleared, the archive stays, and the next threshold reminds again. An unreadable `limits.json`
   (`LIMITS_UNREADABLE`) ends the reminder's handler with that error, which Pi shows in the chat, and no reminder is
   sent for that run: no fallback to 30 over a file that is there (T-01, `docs/jobs.md:222`).

Review round 1 (2026-12-02, `review.md` → Round 1; settled by the session under D-183 and D-186):
10. Fix: F1, the 8,000-character cut test of `test/cli/handoff-show.test.ts` asserts that `.limen/` is byte-identical
    after the run, as every other `show` test does (Change 8); F2, the leftovers test that lists and drops the two old
    files is split into one test that lists them and one that drops them, each failing for one reason (T-29 (3)). No
    change: the window between the folder's `lstat` and the write (`src/project/handoff-archive.ts:80-87`), the
    pattern of `writeCoordinatorRefusal` that Decision 8 takes; it goes to `outcome.md` → Open points.
