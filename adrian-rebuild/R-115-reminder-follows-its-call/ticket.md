<!-- PL: Ticket R-115 (A-041, H-12, D-146 (8)): trzy otwarte punkty przypomnień hooka komunikacji z etapu 4. Polecenie
Bash z `limen` po znaku nowej linii nie jest dziś rozpoznawane jako wywołanie `limen`, a sprawdzenie `limen ticket new`
i `--lane active` czyta całe polecenie zamiast wywołania, do którego należy; hook ma czytać polecenie przez istniejący
podział na proste polecenia (`src/job/session-commands.ts`). Plik pakietu z samym komentarzem źródłowym ma nie dawać
nagłówka przypomnienia bez tekstu. Stan: napisany 30.11 przy `d914bb1`, do realizacji przez `rebuild-implementer`. -->

# R-115 A reminder follows the `limen` call it belongs to; a reminder file with only its source comment gives none

## Problem

A-041 (`audit.md`), Decision, quoted: "The just-in-time reminder stays (same triggers, same instruction "check this
edit against these rules"), but the hook appends the section text (bounded) directly to the triggering tool result
instead of forcing another tool call; once per area, again after compaction. […] The vision reminder triggers on
creating or editing a ticket in `spec/features/planned/`, no longer on `limen spawn` or `git merge` (H-12)." H-12:
"amends A-041 (vision reminder at ticket editing, not after spawn)". R-043 built it; its AC-13 (judgment): "the vision
reminder fires on creating or editing a ticket in `spec/features/planned/` and never on `limen spawn` or `git merge`".
R-043 Decision 14 F3: "a Bash command that runs `limen` is matched only by the `limen ticket new` rule, never by the
creation pattern, so a `limen spawn` whose task text holds `touch` and a planned path brings no vision (AC-13)".

D-146 (`plan.md` → `## Decisions`, gate 5.4, Adrian: "zgodnie z rekomendacjami") placed three open points here, by
`evidence/gate-5.4-placement.md` → New fix tickets ("R-043 OP 6 by its own fix; R-043 OP 7; R-046 OP 8"), and (8):
"R-115, R-116, R-117, R-118 and R-119 come first in stage 5". The points, quoted:
- R-043 `outcome.md` → Open point 6: "the command-position class of G1 (`[;&|(]`) leaves out a newline, so in a
  multi-line Bash call `cd /repo` + newline + `limen spawn … --note "touch spec/features/planned/…"` brings the vision
  (against AC-13's "never on `limen spawn`"), and `cd /repo` + newline + `limen ticket new "x"` brings none. Adding `\n`
  to the class fixes both".
- R-043 `outcome.md` → Open point 7: "the `limen ticket new` and `--lane active` tests read the whole command, not the
  `limen` call they belong to (`limen spawn … --note "then run limen ticket new Y"` brings the vision; `limen ticket new
  "a" && limen ticket new "b" --lane active` brings none)".
- R-046 `outcome.md` → Open point 8: "`guideOf` in `hook/communication.ts` […] decides whether a packaged reminder file
  is empty from its raw text, before the source comments are stripped, so a module specs file that held only its source
  comment would give a reminder header with no text under it; no file of the package is like that today".

Taste rules: T-25 (1) (one module for a policy: one reader of a shell call's simple commands, one function that strips
source comments, one rule for what an empty guidance file is); T-28 (4) (a change of mechanism starts with a test that
fails before it); T-29 (a test file mirrors its module, one mechanism per test); T-30 (a comment says what the code
does; every identifier in it resolves); T-09 (no model gets a source comment).

Facts at `d914bb1`:
1. `guidanceAsks` (`hook/communication.ts:434-452`) asks for the vision when a `bash` or `powershell` call's command
   satisfies `createsPlannedTicket` (`:449`).
2. `createsPlannedTicket(command)` (`hook/communication.ts:488-501`, its comment at `:488-494`): when
   `/(?:^|[;&|(])\s*(?:\S*\/)?limen\s+[a-z]/` matches anywhere in the command, it returns
   `/\blimen\s+ticket\s+new\b/.test(command) && !/--lane(?:\s+|=)["']?active\b/.test(command)` over the whole command;
   otherwise the creation pattern: `/\b(?:mkdir|cp|mv|touch|install)\b/` and `spec\/features\/planned\/` anywhere in it.
3. `src/job/session-commands.ts` exports `simpleCommands(command)`: the simple commands of one shell call, split at
   unquoted `&&`, `||`, `|&`, `;`, `&`, `|`, `(`, `)`, a backtick and a line end (a line end after `&&` or a pipe
   continues the chain, `2>&1` is a redirect), with heredoc bodies and comments dropped, each without its leading
   assignments and wrappers (`CI=1`, `!`, `time`, `nohup`, `env`, `command`, `timeout <n>`), its words squashed to single
   spaces with their quotes kept. Its one caller is `runsLand` in `src/job/statistics.ts:425-431`, which matches each
   simple command against `/^(?:\S*\/)?limen (?:land|ticket done)(?: |$)/` (`LAND_COMMAND`, `:47`). Its header comment
   (`:1-2`) and doc comment (`:10-13`) name `limen stats` as its user.
4. `guideOf(shown, text, packaged)` (`hook/communication.ts:577-580`) returns undefined when `trimmedLines(text)` is
   empty, from the raw text; `guideText` (`:586-589`) strips the source comments of a packaged guide with
   `withoutComments` only when it builds the appended text. Its callers: `moduleSpecsReminders` (`:531-549`) for each
   enabled module's `templates/modules/<module>/specs.md`, which then writes the header `[limen] <Title> module (<path>
   lines 1-<n>): check this edit against these rules.`; `guidance` (`:563-575`) for the specs register (packaged) and the
   project's styleguide and vision (not packaged).
5. The context message leaves out a module part whose text without comments is empty: `moduleParts`
   (`src/runtime/context-message.ts:158-165`) builds it through `headedText(packageText(path), …)`, and `headedText`
   (`:329-335`) returns "" when `trimmedLines` of that text is empty; `packageText` (`:221-224`) is
   `withoutComments(packageSource(path))`.
6. Tests at `d914bb1` (`test/hook/communication.test.ts`): "H-12: a Bash limen ticket new appends the vision, and one
   with --lane active appends none" (`:580-589`), "H-12: the results of a Bash limen spawn and of a git merge in a
   coordinator get no vision" (`:591-598`), "H-12: a Bash limen spawn whose note names touch and a planned path gets no
   vision" (`:600-605`), "H-12: a Bash git mv into a planned ticket with a -C path ending in limen appends the vision"
   (`:607-612`), and the picture module's specs reminder (`:677-704`). `test/runtime/context-message.test.ts:391-395`
   builds a temporary package by copying `templates/` and pointing `LIMEN_PACKAGE` at it (`withEnvironment`).

## Change

1. `hook/communication.ts`, `createsPlannedTicket`: the command is read through `simpleCommands` of
   `src/job/session-commands.ts` (T-25 (1): one reader of a shell call's simple commands). A simple command is a `limen`
   call when its first word is `limen` or a path ending in `/limen`. When the command holds a `limen` call, it creates a
   planned ticket exactly when one of its `limen` calls is `limen ticket new` (its next two words `ticket` and `new`) and
   that same call holds neither `--lane` followed by the word `active` (quoted or not) nor `--lane=active`. When it holds
   none, the creation pattern of fact 2 over the whole command stays as it is (R-043 Decision 14 F3). So a line end
   separates calls as `;` does (R-043 Open point 6), and a quoted text inside a call (a spawn's note) is that call's
   argument, never a call of its own (Open point 7). The comment above the function says this and cites R-043 Open
   points 6 and 7.
2. `hook/communication.ts`, `guideOf`: a packaged guide is empty when its text without source comments
   (`withoutComments`, the one function that strips them) holds no line, so the specs register or a module's specs file
   that holds only its source comments gives no reminder and no header, as the context message leaves out such a part
   (fact 5, T-25 (1)); a project file (styleguide, vision) is judged by its text as today. Its comment says so and cites
   R-046 Open point 8.
3. `src/job/session-commands.ts`: the header and doc comments name both users (`limen stats` through
   `src/job/statistics.ts`, and the communication hook's vision reminder through `hook/communication.ts`); no code of it
   changes.
4. `test/hook/communication.test.ts`, each new test failing at `HEAD` (T-28 (4)), each with a comment that cites its
   open point:
   - (R-043 Open point 6) in a coordinator with a vision: the command `cd /repo` + newline + `limen spawn worker F001
     --note "touch spec/features/planned/F001-x/ticket.md first"` gives no vision, and `cd /repo` + newline + `limen
     ticket new "x"` appends the vision as the existing `limen ticket new` test does (two tests, or one test whose
     assertion holds both results).
   - (R-043 Open point 7) `limen spawn worker F001 --note "then run limen ticket new Y; done"` gives no vision, and
     `limen ticket new "a" && limen ticket new "b" --lane active` appends the vision.
   - (R-046 Open point 8) with the picture module on (as the test at `:689` switches it on) and a temporary package
     (as `test/runtime/context-message.test.ts:391-395` builds one) whose `templates/modules/picture/specs.md` holds
     only a source comment (`<!-- source: … -->` and a line end), an edit under `spec/` appends the `## Specs` section's
     reminder and no `Picture module` header.
   The tests at `:580-612` stay and pass.

## Out of scope

- A Bash command that runs `limen` and also creates a planned ticket by `mkdir`, `cp`, `mv`, `touch` or `install` still
  brings no vision (R-043 Decision 14 F3, unchanged); a `git mv` out of `spec/features/planned/` still brings it (R-043
  Open point 4).
- `limen` started through another name (`npx limen`, an alias, a shell function): not read as a `limen` call, as at
  `HEAD`.
- `simpleCommands`' own splitting rules and `runsLand` (`limen stats`).
- The other reminders' triggers (a write or an edit under `spec/` or of code).

## Acceptance

- AC-1: `node --test test/hook/communication.test.ts` → exit 0.
- AC-2: `node --test test/job/session-commands.test.ts` → exit 0.
- AC-3: `node --test test/job/statistics.test.ts` → exit 0.
- AC-4: `git grep -q 'simpleCommands' -- hook/communication.ts` → exit 0.
- AC-5: `git grep -q 'Open point 8' -- hook/communication.ts test/hook/communication.test.ts` → exit 0.
- AC-6: `git grep -q 'communication' -- src/job/session-commands.ts` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-115.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-115.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): `hook/communication.ts` holds no second splitter of shell calls; a `limen` call's `ticket new` and
  `--lane active` are read only from that call's words; the emptiness of a packaged guide is judged on its text without
  source comments by `withoutComments`; of `src/`, only the comments of `src/job/session-commands.ts` change; every
  comment touched says what the code does (T-30).

## Migration

None: no format on disk and no CLI changes.

## Risk

- `simpleCommands` drops a heredoc's body, so `limen ticket new` written inside a heredoc that another program reads is
  no call: that is no `limen` call at `HEAD` either in a real shell.
- The new test of Open point 8 points `LIMEN_PACKAGE` at a temporary package, as `test/runtime/context-message.test.ts`
  does; R-049 ends that exception (`src/config.ts`, "R-049, crosses") and so reworks both tests.

## Rollback

`git revert $(git log --format=%H --grep='^R-115:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-146 and the three open points,
not a night default):
1. The hook reads the command through `simpleCommands` instead of adding `\n` to its own class (Open point 6's
   suggestion): Open point 7 needs the `limen` call's own words, which the existing splitter gives, and T-25 (1) allows
   one reader of a shell call's simple commands, not two.
2. R-043 Decision 14 F3 stays: a command that runs `limen` is matched only by the `limen ticket new` rule.
3. The emptiness rule of a packaged guide is the context message's (fact 5): its text without source comments.
