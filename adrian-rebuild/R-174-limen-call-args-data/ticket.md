<!-- PL: Ticket R-174 (A-105, low; D-234 (5)): strażnik sesji koordynatora odrzuca wywołanie `limen spawn …`,
którego cytowany tekst zadania zawiera słowa czekania (`sleep 120`), bo czyta tekst wywołania razem z cudzysłowami;
koordynator obchodzi go `--task-file` albo innymi słowami. Zmiana: wywołanie, które jest jednym poleceniem limen bez
podstawienia, strażnik ocenia jako to polecenie, a jego cytowane argumenty jako dane; każda inna odmowa zostaje, a
metryka M-05 zostaje bez zmian; test pada przed zmianą. Stan: aktywny od 7.12, tryb delegated. -->

# R-174 The guard judges a call that is one limen command as that command, its quoted arguments as data

## Problem

A-105 (low), its Decision `fix — R-174 (D-234)`; its Evidence, quoted from `audit.md`: "twice at the seat windows the
scratch coordinator's Bash call `limen spawn …` was refused by the session's guard because its quoted task text held
the words of a wait, `sleep 120` (2026-12-06, a0.6.0) and `sleep 180` (2026-12-07, a0.6.1, the worker of 5.11); the
coordinator went round it with `--task-file` the first time and with the wait in words the second. The guard
(`src/runtime/mistake-guard.ts` at HEAD) reads the call's text with its quotes, so a backtick, a newline or a separator
inside the quoted task starts a command for it, by design ("a guard fails closed"); a call that is one limen command is
already exempt from its length bound." Its Direction: "a call that is one limen command is judged as that command, its
quoted arguments as data; a test with a spawn whose quoted task names a wait fails before the change, and every other
refusal of the guard stays (R-174, D-234)."

Facts at `7c048b27`:
1. `src/runtime/mistake-guard.ts`, `sleepRefusal(command)`: matches `SLEEP_CALL` over the call's raw text, where
   `COMMAND_START` starts a command after a newline, `;`, `&`, `|`, `(`, a backtick or `$(`, quotes not read; so
   `limen spawn worker "step 1; sleep 120"` or a task text with a line break before `sleep 120` is refused. Its one
   caller is the coordinator's hook (`hook/wake.ts`, the `tool_call` handler that calls `sleepRefusal`, then
   `callTimeout`).
2. `callTimeout(command, timeout)` keeps a call's own timeout when `simpleCommands(command)` is exactly one call that
   `runsLimen` and the text holds no `SUBSTITUTION` (`$(`, a backtick, `<(`, `>(`), since a substitution in double
   quotes runs a command of its own (R-121 Decision 4).
3. `timerRefusal` reads the call through `simpleCommands` (`src/job/session-commands.ts`), which splits only at
   unquoted separators and takes a heredoc body as data, so a quoted task text never starts a timer call there.
4. M-05 (`adrian-rebuild/tools/same-task.mjs`, `m05`) counts every Bash call of the coordinator with a `sleep` at a
   command's start, by a copy of the same command start (`LEAD`), quotes not read; the guard's head comment says it
   "refuses what the metric counts".
5. Tests: `test/runtime/mistake-guard.test.ts`; the hook's refusal in `test/hook/wake.test.ts`.

Rules: z. 14 and z. 21 (the guard judges what runs), z. 40 (a metric keeps its definition between its before and after),
T-25 (1) (one reader of a shell call, `simpleCommands`, one test of a limen call, `runsLimen`), T-34 (1) (the sleep
refusal and its words stay for every call that is not one limen command).

## Change

1. Tests first, failing at `7c048b27`, in `test/runtime/mistake-guard.test.ts`: `sleepRefusal` gives undefined for
   `limen spawn worker "step 1; sleep 120"`, for a spawn whose double-quoted task holds a line break followed by
   `sleep 180`, and for one whose single-quoted task holds `&& sleep 60`; it still refuses `sleep 60`, `limen status;
   sleep 60`, `limen spawn worker "$(sleep 60)"` and `` limen spawn worker "`sleep 60`" `` (a substitution runs), and a
   call of two limen commands with a sleep between them.
2. `src/runtime/mistake-guard.ts`: one predicate, `oneLimenCall(command)` (exactly one simple command, it `runsLimen`,
   and no `SUBSTITUTION` in the text), used by `callTimeout` as today and by `sleepRefusal`, which returns undefined for
   such a call before it reads any sleep; the file's head comment says that a call that is one limen command is judged
   as that command, its quoted arguments as data (A-105), and that M-05 still counts such a call's quoted `sleep`
   (Decisions, second entry).

## Out of scope

- `timerRefusal`: it reads the call through `simpleCommands`, which already takes quoted text as data (fact 3).
- A job's session: the sleep refusal is the coordinator's alone (T-34 (1)).
- M-05's definition in `adrian-rebuild/tools/same-task.mjs` (fact 4; Decisions, second entry).

## Acceptance

- AC-1: `node --test test/runtime/mistake-guard.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-174.fails
  test/runtime/mistake-guard.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-174.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings src/runtime/mistake-guard.ts test/runtime/mistake-guard.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): every refusal of a call that is not one limen command without a substitution stays as it was.

## Migration

None.

## Risk

- A limen command whose argument is meant to wait: no limen command runs its arguments as shell, so its quoted words
  never wait.
- A heredoc body with no substitution in a limen call (`limen ticket new … <<'EOF'`): its lines are the command's
  stdin, data as the quoted arguments are, so a `sleep` line there passes as well; a body with Markdown backticks still
  counts as a substitution and keeps today's refusal (fails closed, R-121 Decision 4).

## Rollback

`git revert $(git log --format=%H --grep='^R-174:' adrian-rebuild)`.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, how a decided fix is built): the exemption is the predicate
  `callTimeout` already uses for a limen call (fact 2), shared rather than written again (T-25 (1)), so the two guards
  of the coordinator's Bash call agree on what one limen command is.
- 2026-12-07 (settled by `limen-rebuild-88` under D-183, how a decided fix is built): M-05 keeps its definition (fact
  4), so its counts before and after this ticket compare (z. 40); a spawn whose quoted task names a `sleep` is rare, and
  M-05 counted the refused call before as it counts the passed one after. The guard's head comment names the
  difference instead of the claim that it refuses what the metric counts.
- 2026-12-07 (review round 1, finding 2, fixed by the main session under D-053 (2)): `docs/setup.md`'s sentence on the
  wake hook's sleep refusal names the exemption of a call that is one limen command with no command substitution.
