<!-- PL: Specyfikacja naprawy narzędzia pomiaru kontekstu ról (`tools/role-context.mjs`, `tools/context-size.mjs`) po
R-110, w kształcie ticket.md dla recenzji rebuild-reviewer (forma D-105); bez numeru R-NNN, bo dotyczy narzędzi
przebudowy. Narzędzie bierze `resolvePreamble` z modułu refa, który go eksportuje, a cue z pierwszego handlera
`before_agent_start` hooka. Stan: napisany 28.11 przez sesję główną `limen-rebuild-46`; recenzja w review.md, wynik
w outcome.md. -->

# The context-size tool measures a ref after R-110

## Problem

`plan.md` → `## State`, the handover of 2026-11-28, item 2, quoted: "The `Tools:` fix of the gate 5.4 summary above:
`adrian-rebuild/tools/role-context.mjs` imports `resolvePreamble` from `src/job/spawning.ts`, which R-110 moved to
`src/runtime/roles.ts`, so `node --test adrian-rebuild/tools/test-context-size.mjs` fails 3 of 4 (R-046 `outcome.md` →
Open point 1). Built by the main session with its test and a `rebuild-reviewer` review in `evidence/<folder>/` (D-105's
form, as `evidence/changes-subject/`), a `Tools:` commit. A mechanical fix of a measuring tool, so it needs no decision
of Adrian's".

`## Stages` → Closing a stage, step 2, quoted: "records M-10 (the gate's run time) and, from stage 4 on, M-01 (fixed
context per role) in `evidence/`". Stage 4's close needs the tool.

Facts at `946451b`:
1. `contextMessages` (`adrian-rebuild/tools/role-context.mjs:189-197`) imports `resolvePreamble` from
   `src/job/spawning.ts`; R-110 (`28b0b86`) moved the function to `src/runtime/roles.ts:80`, so at `HEAD` the import
   gives `undefined` and the tool fails with "TypeError: resolvePreamble is not a function". `node --test
   adrian-rebuild/tools/test-context-size.mjs` → 3 of 4 fail (the a0.3.0 test passes).
2. Since R-040 a job's `ContextAudience` (`src/runtime/context-message.ts:64-66`) has the field `bridgeIsolated`; the
   reference files' test builds every job's audience with `bridgeIsolated` false
   (`test/runtime/context-message.test.ts:53-61`: "bridge runs isolated only with `bridgeIsolated`, as no job's does
   until R-048"). The tool passes no such field.
3. With only fact 1 fixed, the tool fails with "LimenError: Pi event before_agent_start: context.sessionManager:
   expected an object, got nothing": `install` (`role-context.mjs:111-124`) keeps one handler per event in a `Map`, so
   of the three `before_agent_start` handlers that `hook/communication.ts:112-144` registers since R-110 (the turn cue,
   the change notice, the board digest, in that order, D-120) the tool calls the last, the digest's, which requires
   `sessionManager`. At `a0.3.0` and before R-110 the hook had one such handler.
4. The report of a ref with the context message module (`adrian-rebuild/tools/context-size.mjs:194`) calls the cue
   "the hidden `limen-project-context` message"; since R-041 its custom type is `limen-turn-cue`
   (`hook/communication.ts:49`).

Rules: z. 31 (the measurement before and after needs a working tool), z. 1 (no false success: a wrong handler gives an
empty cue), T-25 (1).

## Change

1. `adrian-rebuild/tools/role-context.mjs`:
   - a constant `PREAMBLE_MODULES` (`src/runtime/roles.ts`, then `src/job/spawning.ts`) and a function
     `preambleResolver(pkg)` that returns `resolvePreamble` from the first of them that exists in the ref and exports
     it, else throws naming both;
   - `contextMessages` builds each job's audience with that function and `bridgeIsolated: false`, as the reference
     files' test does;
   - `install` keeps each event's handlers in their order; `session` calls the first `before_agent_start` handler, the
     turn cue's;
   - the Polish summary and the comments follow.
2. `adrian-rebuild/tools/context-size.mjs`: the report of the message form names the cue "the hidden turn cue message"
   (no custom type, which changed at R-041) and says that the change notice and the board digest are not measured,
   since M-01 counts the context message and the cue.
3. `adrian-rebuild/tools/test-context-size.mjs`: a test that each role's cue cell at `HEAD` is more than 0 B; the Polish
   summary follows.

## Out of scope

- Measuring the change notice and the board digest (D-120): M-01 counts "the context message and the cue"
  (`plan.md` → `## Measurement`).
- A job whose bridge runs isolated: none does until R-048; R-048 decides how the tool measures it.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0, 5 of 5 (the a0.3.0 test runs where the local
  tag exists).
- AC-2 (judgment): the test file fails on the tool of `946451b` (the main session ran it there; `outcome.md` → Fails
  before).
- AC-3: `node adrian-rebuild/tools/context-size.mjs HEAD --out <file>` → exit 0, and the report has a row per role of
  the ref's templates with a context message and a cue cell.
- AC-4: `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-5: `node adrian-rebuild/tools/check.mjs` → exit 0.

## Migration

None.

## Risk

- A ref between R-039 and R-110 has `src/runtime/roles.ts` without `resolvePreamble` (it held the role table from
  R-044 on); `preambleResolver` passes over a module that does not export the function.

## Rollback

`git revert` of the `Tools:` commit that holds this folder.

## Decisions

- 2026-11-28, `plan.md` → `## State`, the handover of 2026-11-28, item 2 (quoted in `## Problem`): a mechanical fix by
  the main session, in D-105's form.
- 2026-11-28, review round 1 (PASS with six notes; `review.md`), the fixes, by the main session: G1 `outcome.md` with
  the main session's Fails before run; G2 the cue test checks every size of a cell, the coordinator's wake cue too; G3
  the new comment lines rewrapped to 120 columns (T-27); G4 one name, "change notice", in the report and the comments;
  G5 the Polish summary of `role-context.mjs` names the first handler. Note 2 changes no code (`outcome.md` → Fails
  before).
- 2026-11-28, review round 2 (PASS with three notes; `review.md`), the last fixes, by the main session, wording only:
  H1 the report, the comments and this ticket give M-01's scope as the reason the change notice and the board digest
  are not measured, since the digest also comes on a coordinator's first run and after a compaction; H2 "skrót
  tablicy" in the Polish summary, the repository's one name; H3 `outcome.md`'s summary states the review once
  `review.md` holds round 2.
