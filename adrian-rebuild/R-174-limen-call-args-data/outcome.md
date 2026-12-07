<!-- PL: Wynik R-174 (A-105, D-234 (5)), z 7.12. Strażnik sesji koordynatora ocenia wywołanie, które
jest jednym poleceniem limen bez podstawienia, jako to polecenie, a jego cytowane argumenty jako dane: jeden predykat
`oneLimenCall` służy teraz `sleepRefusal` i `callTimeout`, więc `limen spawn worker "step 1; sleep 120"` przechodzi, a
każda inna odmowa zostaje. Nowy test pada przed zmianą z oczekiwanego powodu i przechodzi po niej; metryka M-05 zostaje
bez zmian; bramka sesji głównej zielona, recenzja PASS w rundzie 1, opis w docs/setup.md poprawiony. -->

# R-174 outcome: the guard judges a call that is one limen command as that command, its quoted arguments as data

## Done

1. **`src/runtime/mistake-guard.ts` (Change 2).**
   - A new private predicate, `oneLimenCall(command)`, is true when `simpleCommands(command)` holds exactly one call,
     that call `runsLimen`, and the text holds no `SUBSTITUTION`. It is the condition `callTimeout` had inline at
     `7c048b27`, moved without change. Its doc comment keeps the reason for the separate text check (R-121 Decision 4)
     and says that both guards of the coordinator's Bash call ask it, so they agree on what one limen command is
     (T-25 (1), the ticket's first Decision).
   - `sleepRefusal` returns undefined for such a call before it reads any sleep. The loop over `SLEEP_CALL` is
     unchanged, so every call that is not one limen command is read as at `7c048b27`. Its doc comment names the
     exemption (A-105).
   - `callTimeout` asks `oneLimenCall` and behaves as before. The reason for the text check moved from its doc comment
     to the predicate's.
   - The head comment no longer says that the guard "refuses what the metric counts". It now says that a call that is
     one limen command is judged as that command, its quoted arguments as data, since no limen command runs its
     arguments as shell (A-105). It also says that M-05 still counts such a call's quoted `sleep`, as it counted that
     call when the guard refused it (R-174; the ticket's second Decision). Its last sentence now says which reader
     each guard uses.
2. **`test/runtime/mistake-guard.test.ts` (Change 1).** There are three new tests after the existing test of a quoted
   `sleep` in another command:
   - "A-105: a call that is one limen command passes when its quoted task names a wait after ;, a newline or &&":
     `limen spawn worker "step 1; sleep 120"`, a double-quoted task with a line break followed by `sleep 180`, and a
     single-quoted task with `&& sleep 60` all pass.
   - "T-34: a sleep is still refused alone, after a limen command and between two limen commands": `sleep 60`,
     `limen status; sleep 60`, and `limen land f1 && sleep 60 && limen status`.
   - "T-34: a sleep in a command substitution inside a limen call's quoted argument is still refused":
     `limen spawn worker "$(sleep 60)"` and `` limen spawn worker "`sleep 60`" ``.

   The comment above the existing command-start test now says that the guard reads M-05's definition in every call
   that is not one limen command. It no longer says that the guard refuses what the metric counts.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-174.fails
test/runtime/mistake-guard.test.ts` → exit 0, with the line "test/runtime/mistake-guard.test.ts fail at HEAD (exit 1)".
It ran 25 tests: 24 pass and 1 fails. The failing test is the new A-105 test, and it fails for the expected reason: at
`HEAD` the guard refuses all three spawns. From the `.fails` file:

```
✖ A-105: a call that is one limen command passes when its quoted task names a wait after ;, a newline or &&
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + [
  +   'limen spawn worker "step 1; sleep 120"',
  +   'limen spawn worker "Build the module.\nsleep 180 between the two runs."',
  +   "limen spawn worker 'npm test && sleep 60'"
  + ]
  - []
```

Before the change I also ran `node --test test/runtime/mistake-guard.test.ts` in the working tree. It exited 1 with
25 tests (24 pass, 1 fail): the same test failed with the same message. The two new "still refused" tests pass at
`HEAD`, as they should: they guard the refusals that stay (AC-5).

## Proof

All commands ran from the repository root on the final tree. The implementer did not run the full gate (D-161 (a));
the main session ran it (AC-3): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-174.gate` →
exit 0, the product's tests 3168/3168 and the rebuild's tools 798/798. Review round 1: PASS (`review.md`).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/runtime/mistake-guard.test.ts` (AC-1) | 0 | 25 / 25 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-174.fails test/runtime/mistake-guard.test.ts` (AC-2) | 0 | 25 at `HEAD`: 24 pass, 1 fails |
| `node --test --test-concurrency=4 --test-timeout=180000 test/runtime/mistake-guard.test.ts test/hook/wake.test.ts test/references.test.ts test/structure.test.ts test/limit-registry.test.ts` (the guard, its hook, the comment identifiers, the scans of `src/`, and the registry entries that name `sleepRefusal` and `callTimeout`) | 0 | 174 / 174 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/runtime/mistake-guard.ts test/runtime/mistake-guard.test.ts` (AC-4) | 0 | 2 files |
| `node adrian-rebuild/tools/check.mjs` (AC-4) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

AC-5 (judgment). The evidence I read and ran:
- `sleepRefusal` returns early only when `oneLimenCall` is true. Otherwise it runs the same loop over the same
  `SLEEP_CALL` as at `7c048b27`. So every refusal of a call that is not one limen command without a substitution stays
  as it was. All the T-34 tests from before the change still pass unchanged.
- `callTimeout` gives the same result for every input: the predicate is its old condition, moved without change. The
  D-153 tests pass unchanged.
- I ran `sleepRefusal` on the cases in the ticket's Risk through `node --input-type=module`:
  - `limen ticket new "T" <<'EOF'` with a body line `sleep 300` passes.
  - The same call with a body that holds Markdown backticks is refused, since a backtick counts as a substitution.
  - `cd x && limen spawn worker "a; sleep 120"` is refused, since it is two simple commands (see Open points).

Unmeasured: whether the coordinator at the seat stops writing a spawn's task around the guard (A-105's Evidence). M-05
counts such a call's quoted `sleep` before and after this change alike, so the effect is not visible in M-05's counts.
The guard's change itself is shown by the test above.

## Deviations

There is no deviation from the ticket's Change. I settled four details that the ticket leaves open:

1. **The "still refuses" list of Change 1 is two tests**: a sleep that is a command of its own, and a sleep in a
   substitution inside a limen call (T-29 (3): one test, one mechanism). Each test fails for one reason.
2. **The two limen commands with a sleep between them** are `limen land f1 && sleep 60 && limen status`.
3. **`oneLimenCall` is not exported.** Only the two guards in its module use it, so the one-module rule of T-25 (1)
   holds with no new export.
4. **I edited one existing test comment** (above the command-start test) because its claim, "so the guard refuses
   what the metric counts", is no longer true. The test itself is unchanged.

## Open points

1. A limen call behind another command, such as `cd x && limen spawn worker "a; sleep 120"`, is still refused. It is
   two simple commands, so it is not one limen command. This is by the ticket (AC-5; T-34 (1)), and the refusal names
   the quoted words as the sleep.
2. Out of scope, comments only: the head comment of `src/job/session-commands.ts` says that the mistake guard "finds a
   call that is one limen command and keeps its timeout". It is still true, but it does not say that the sleep
   refusal now uses the same reading. `docs/setup.md:352` did not name the exemption; the main session added it after review round 1 (finding 2,
   `ticket.md` → Decisions).
3. A limit of the one reader of a shell call (review round 1, finding 1): `simpleCommands`
   (`src/job/session-commands.ts`) reads a heredoc marker inside quotes as a heredoc and an escaped backslash before a
   line end as a line continuation, so `limen spawn w "<<EOF"` with `sleep 60` on its next line, and `limen x \\` with
   `sleep 60` on its next line, count as one limen command and their `sleep` passes, as their timeout already did at
   `7c048b27`. Contrived calls, and the guard is no boundary (z. 14); no ticket of the plan rewrites that reader, so
   the point stays here (D-092).
