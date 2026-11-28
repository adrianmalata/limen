<!-- PL: Wynik naprawy narzędzia pomiaru kontekstu ról po R-110: `resolvePreamble` z modułu refa, który go eksportuje,
odbiorca joba z `bridgeIsolated: false` jak w plikach wzorcowych, cue z pierwszego handlera `before_agent_start`
i nowy test niepustego cue. Plik testu padał na narzędziu z `946451b` (4 z 5, piąty pominięty w kopii bez tagów).
Stan: zrobione przez sesję główną `limen-rebuild-46`; recenzja: dwie rundy PASS z uwagami, poprawionymi, w review.md. -->

# Outcome: the context-size tool measures a ref after R-110

## Done

1. `adrian-rebuild/tools/role-context.mjs`: `PREAMBLE_MODULES` and `preambleResolver` take `resolvePreamble` from the
   first of `src/runtime/roles.ts` and `src/job/spawning.ts` that exports it; `contextMessages` builds each job's
   audience with it and `bridgeIsolated: false`; `install` keeps each event's handlers in their order and `session`
   calls the first `before_agent_start` handler, the turn cue's. The Polish summary names all three.
2. `adrian-rebuild/tools/context-size.mjs`: the message form's report calls the cue "the hidden turn cue message" and
   says that the change notice and the board digest are not measured, since M-01 counts the context message and the
   cue.
3. `adrian-rebuild/tools/test-context-size.mjs`: a test that every size in each role's cue cell at `HEAD` is more than
   0 B, the coordinator's wake cue included.

## Proof

| Command | Exit | Result |
|---|---|---|
| `node --test adrian-rebuild/tools/test-context-size.mjs` (AC-1) | 0 | 5/5, the a0.3.0 test included |
| `node adrian-rebuild/tools/context-size.mjs HEAD --out <scratchpad file>` (AC-3) | 0 | a row per role: coordinator 39239 B ≈9810 with cue 192 B ≈48 and wake 192 B ≈48; worker 10538 B ≈2635; each job role's cue 215 B ≈54 |
| `npx biome check --error-on-warnings adrian-rebuild` (AC-4) | 0 | — |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | "0 errors" |

## Fails before

The final test file run against the tool of `946451b` (a `git archive` of it in the session's scratchpad, with the new
test file copied in): `tests 5`, `pass 0`, `fail 4`, `skipped 1` (the a0.3.0 test, since the copy has no tags); each
failure is "TypeError: resolvePreamble is not a function". With only the import fixed (fact 1), the three tests of
`HEAD` then present failed with "LimenError: Pi event before_agent_start: context.sessionManager: expected an object,
got nothing" (fact 3). The new cue test's own check, an empty cue from a handler that does not throw, cannot fail at
`946451b`, where both later handlers throw first (review round 1, note 2).

## Deviations from the ticket

- `## Change` item 3: the new test checks every size of a cue cell, so the coordinator's wake cue too (review round 1,
  note 3).

## Open points

1. The tool measures no job whose bridge runs isolated; R-048, which turns isolation on, decides how it does
   (`ticket.md` → `## Out of scope`).
2. The coordinator's 9,810 ≈tokens here are its message in a project as `limen init` leaves it, the setup of its
   reference file (AC-1's first test); R-114's budget test gives 11,832 with every module on
   (`test/runtime/context-message.test.ts:497-499`). The two numbers measure different setups.
