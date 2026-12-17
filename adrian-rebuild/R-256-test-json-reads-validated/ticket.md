<!-- PL: Ticket R-256 (etap 9, z podziału R-082 przez D-278, tylko testy): skan rzutowań liczy także adnotację typu na
wyniku `JSON.parse` (deklaracja i zwrot z funkcji o zadeklarowanym typie), bo to ten sam niesprawdzony `any` co
rzutowanie; 36 takich odczytów w `test/` przechodzi przez walidatory `src/boundary.ts` albo strażników, jak R-239
Decision 4. Stan: napisany 17.12, sprawdzony przy `ae60fadf`, `ready`. -->

# R-256 Tests read JSON through the boundary's validators, and the cast scan counts an annotation on `JSON.parse`
Vision: V-9

## Problem

- D-278 (1) gives R-256 the last part of a note of `## Tickets` that names R-082, quoted (R-239 `outcome.md` → "Codes
  no command reaches"; R-239 review round 1 notes 2 and 3): "The cast scan (`castsBelow`, `test/structure.test.ts`)
  counts `as` alone, so a type annotation on `JSON.parse`'s `any` (`const x: T = JSON.parse(…)`) passes it unchecked:
  R-082's cast scan counts such an annotation too, and the 24 such reads of `test/` in 15 files at R-239's tree (R-239
  `outcome.md` → Round 2 → Open points) read through `src/boundary.ts`'s validators, as R-239 Decision 4 did for its
  three."
- R-239 Decision 4: "The three reads of JSON that annotate `JSON.parse`'s result … read it through guards, as
  `test/bin/limen-group-fixture.test.ts` does (`jsonField`, `Array.isArray`), or through a validator of
  `src/boundary.ts`; no type annotation or cast rests on an `any` (T-27 (2))."
- At `031271bf` (an AST count, the inventory of D-278): 25 declarations annotated with a type other than `unknown` whose
  value is `JSON.parse(…)`, in 15 files (`test/cli/continue.test.ts`, `test/cli/group.test.ts`, `test/cli/spawn.test.ts`,
  `test/hook/entry.test.ts`, `test/hook/group-peer.test.ts`, `test/job/filing.test.ts` (`JobRecord`),
  `test/job/group-events.test.ts` (`DeliveryData`), `test/plant.ts` (`Partial<JobRecord>` and one more),
  `test/project/routes.test.ts`, `test/runtime/job-setup.test.ts`, `test/runtime/wrapper.test.ts`,
  `test/seat/engine-setup-fixture.ts`, `test/seat/engine-setup.test.ts`, `test/seat/usage-poll.test.ts` (`UsageReading`),
  `test/structure.test.ts`); and 11 `JSON.parse(…)` results returned from a function whose declared return type is not
  `unknown`, in 10 files (`test/cli/continue.test.ts`, `test/cli/escalate.test.ts`, `test/cli/github.test.ts`,
  `test/hook/group-peer.test.ts` two, `test/integrations/github-poller.test.ts`, `test/plant.ts` (a generic `T`),
  `test/research/engine-run.test.ts`, `test/runtime/escalation-step.test.ts`, `test/runtime/research-step.test.ts`,
  `test/seat/coordinator.test.ts`).
- `castsIn` (`test/structure.test.ts`) counts each `as` whose type is not `const` and each `<T>value`; `CASTS = {
  runtime, test: 0 }`. `parseJson(file, text, validator)` of `src/boundary.ts` gives a typed value or `BadData`.

## Change

1. **The scan.** Beside the casts, the scan counts as a cast each `JSON.parse(…)` (inside any parentheses) that is the
   value of a declaration annotated with a type other than `unknown`, and each one returned from a function whose
   declared return type is not `unknown` (settled in `## Decisions` 1); a fixture test shows both forms counted and an
   `unknown` annotation, a member read and an unannotated read not counted, and fails at the start commit. The runtime's
   count stays as R-254 leaves it (`JSON.parse` is the boundary's alone there, T-27).
2. **The reads.** Each of the 36 sites reads its JSON through a validator of `src/boundary.ts` (`parseJson` with the
   module's validator for the type, as for a record) or, for a test's own shape, through guards that check what the test
   reads, as R-239 Decision 4 did; no annotation or cast rests on `JSON.parse`'s `any`, and `CASTS.test` stays 0 with
   the wider count. A helper that many tests share (in `test/plant.ts`) takes a validator rather than a type parameter.
3. The comment above `CASTS` names the annotation form beside `as`.

## Out of scope

- Member reads on `JSON.parse`'s `any` (`JSON.parse(…).field`), arguments of `assert.deepEqual` and unannotated reads:
  no source asks for them (`## Decisions` 1).
- `src/`, `hook/`, `seat/` and `bin/`, and every other ratchet (R-255, R-082).

## Acceptance

- AC-1: `node --test test/structure.test.ts` → exit 0.
- AC-2: `node --test test/cli/continue.test.ts test/cli/escalate.test.ts test/cli/github.test.ts test/cli/group.test.ts test/cli/spawn.test.ts test/hook/entry.test.ts test/hook/group-peer.test.ts test/integrations/github-poller.test.ts test/job/filing.test.ts test/job/group-events.test.ts test/project/routes.test.ts test/research/engine-run.test.ts test/runtime/escalation-step.test.ts test/runtime/job-setup.test.ts test/runtime/research-step.test.ts test/runtime/wrapper.test.ts test/seat/coordinator.test.ts test/seat/engine-setup.test.ts test/seat/usage-poll.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test` → exit 0.
- AC-5 (judgment): the scan's fixture test fails before the change and covers both counted forms and the three that are
  not counted; each read now checks what its test reads, and no test's assertion weakens with the read.

## Migration

None: tests only.

## Risk

- A validator stricter than the fixture a test writes fails that test for a reason outside it; the change reads each
  failing fixture and fixes the fixture or the read, never the assertion.

## Rollback

`git revert $(git log --format=%H --grep='^R-256:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, settled by `limen-rebuild-127` under D-183 and D-186; Adrian's to overturn) The scan counts the 11
   typed returns too, not only the 25 annotated declarations the note words: both put `JSON.parse`'s unchecked `any` into
   a declared type, the mechanism T-27 (2) bans, and a scan of declarations alone would move the next such read into a
   helper's return. Member reads and unannotated reads stay out: no type is claimed there, and no source asks for them.
