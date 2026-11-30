<!-- PL: Ticket R-117 (A-051, D-146 (3)): pliki referencyjne wiadomości kontekstu (`test/runtime/context-message/`)
dziś odtwarza się tylko przez ich usunięcie, a `rm` jest sesjom zabronione, więc R-114 poprawiał je ręcznie. Jeden
pomocnik testów porównuje wynik z referencją, a uruchomiony przez jeden dozwolony `node --test` na pliku poza globem
bramki przepisuje wszystkie referencje. Stan: napisany 30.11 przy `8b4a2b3`, zrealizowany 30.11 (AC-6 poprawione w Decision 2). -->

# R-117 The context message's reference tests rewrite their files under a test-only switch

## Problem

A-051 (`audit.md`), Decision, quoted: "A golden test per role and mode (detached, continuation): the exact Limen context
message (A-086) and the first task message against a reference file." D-146 (`plan.md` → `## Decisions`, gate 5.4,
Adrian: "zgodnie z rekomendacjami") (3): "a fix ticket, R-117: the reference tests rewrite their files under a switch
only the tests read, so one allowed `node --test` command regenerates them", and (8): R-115–R-119 come first in stage 5.
Its source, R-046 `outcome.md` → Open point 10: "The fix rounds could not regenerate the references by removing them:
`rm`, `mktemp`, `node -e` and a write to `/tmp` were denied to the implementer, so it edited the references by hand
[…]. A later text change meets the same limit." Question 3 of `evidence/gate-5.4-placement.md`: R-114 Dev 2 shows the
cost, "eleven hand edits copied into an untracked reference".

`## Commands` (D-016): a session runs `node --test <test file>`; no variable assignment before a command; `rm` is
denied. The gate runs `node --test … 'test/**/*.test.ts'` (`package.json:23`, `:26`). T-25 (1): one module for a
policy; T-28 (4): a change of mechanism starts with a test that fails before it; T-29: a test file mirrors its module.

Facts at `8b4a2b3`:
1. `test/runtime/context-message.test.ts:19-20` (`REFERENCES`); the role loop (`:87-100`) and the worker with the
   picture module (`:150-161`) each write a missing reference from the module's output and fail ("wrote the missing
   reference …; read it, then run the test again"), else compare with `assert.equal`.
2. `test/cli/continue.test.ts:244-264`: each `<role>-continuation.md` golden is written the same way when missing
   ("wrote the missing golden …"), else compared.
3. `test/cli/spawn.test.ts:493` and `test/cli/continue.test.ts:126` read `worker.md` and compare a job's `context.md`
   with it; they write nothing.

## Change

1. `test/references.ts` (new, a helper, no test file): `matchReference(path, actual)`, the one comparison of a
   reference file: when the switch is off, a missing file is written and the test fails as today, and a present one is
   compared with `assert.equal`; when the switch is on, the file is written with `actual` whatever it held (its folder
   made when missing) and the test passes. The switch is a module-level flag that only `rewriteReferences()` of the
   same module sets; no environment variable, file or argument turns it on, so the gate can never rewrite.
2. `test/rewrite-references.ts` (new; outside the gate's glob `test/**/*.test.ts`): calls `rewriteReferences()` and
   imports `./runtime/context-message.test.ts` and `./cli/continue.test.ts`, so `node --test
   test/rewrite-references.ts` rewrites every reference and golden of facts 1 and 2. Its header says when to run it (a
   text change of a context message part) and that the rewritten files are read in `git diff` before they are committed.
3. `test/runtime/context-message.test.ts` and `test/cli/continue.test.ts` compare through `matchReference`; their
   comments name the rewrite command instead of "delete a reference".
4. `test/references.test.ts` (new): with the switch off, a differing reference fails and stays byte for byte, and a
   missing one is written and fails; with it on, a differing reference is rewritten with the actual text and the call
   passes. Each case in its own temporary folder. It fails at `HEAD` (the module does not exist).
5. `CONTRIBUTING.md`: the sentence on the reference files, if any, names `node --test test/rewrite-references.ts`;
   otherwise one sentence where the context message's tests are described.

## Out of scope

- The fake engine's reference views and other goldens outside facts 1 and 2.
- The texts of the references: they stay byte for byte.

## Acceptance

- AC-1: `node --test test/references.test.ts` → exit 0.
- AC-2: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-3: `node --test test/cli/continue.test.ts` → exit 0.
- AC-4: `node --test test/rewrite-references.ts` → exit 0.
- AC-5: `git diff --exit-code -- test/runtime/context-message` → exit 0 (after AC-4: the rewrite reproduces every
  reference).
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-117.fails
  test/references.test.ts` → exit 0, its run in `outcome.md` → `## Fails before` (Decision 2).
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-117.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): every reference and golden of facts 1 and 2 goes through `matchReference`; nothing but
  `test/rewrite-references.ts` sets the switch; the gate's glob does not run it.

## Migration

None: no format on disk and no CLI changes.

## Risk

- `test/rewrite-references.ts` also runs every other test of the two imported files, so it takes their time (the
  continuation tests run the fake engine).

## Rollback

`git revert $(git log --format=%H --grep='^R-117:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-146 (3), not a night default):
1. The switch is a flag of the helper module set by an entry file outside the gate's glob, because `## Commands`
   allows neither an environment assignment before a command nor a test-name filter, and only `node --test <file>`.

2026-11-30, by day (`limen-rebuild-56`; an error of the ticket, as D-025 treated R-001's AC-6):
2. AC-6 names the new test file. Without paths, `fails-before.mjs` copies every new or changed file under `test/` over
   `HEAD` (`adrian-rebuild/tools/fails-before.mjs:49`, `:66`, `:112`), the new helper `test/references.ts` included, so
   the changed tests pass there and the tool exits 1, while the two changed test files only move their comparison into
   the helper and keep their behaviour. With the path, the one test of the new mechanism runs at `HEAD` without its
   module and fails (the implementer's `outcome.md` → Open points 1; the form R-002's `## Fails before` used).
