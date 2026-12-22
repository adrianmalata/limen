<!-- PL: Ticket R-276 (etap 10, z D-300): `limen init` proponuje w trasach Opusa 5.6 zamiast 5.5, z tymi samymi poziomami
rozumowania i limitami czasu, a przykłady w dokumentacji i testach idą za nim. Trasy istniejących projektów zmienia
Adrian kanałem właściciela (krok 10.1). Stan: napisany 22.12. -->

# R-276 `limen init` proposes Claude Opus 5.6
Vision: none — a default of the routes at Adrian's request (D-300)

## Problem

- D-300 (Adrian, 2026-12-22): "ustaw bazowy opus 5.6 zamiast 5.5, effort taki jak teraz".
- `PROPOSED_MODEL` in `src/project/setup.ts` is `pi-claude` with `claude-opus-5-5`; `limen init` writes it for the
  coordinator (high), the worker (high) and the reviewer (xhigh).
- Pi 1.11.0's catalogue holds `claude-opus-5-6` with the same levels (low to max), window and prices as `claude-opus-5-5`;
  1.5.1's does not hold it, so there its cost would be unknown.

## Change

1. `src/project/setup.ts`: `PROPOSED_MODEL` names `claude-opus-5-6`. No reasoning level and no time limit changes.
2. The example of the routes file in `docs/setup.md`, and every other document that names the proposed model, name it too.
3. `test/cli/init.test.ts` expects it. Fixtures of other tests that use `claude-opus-5-5` as any model stay.

## Out of scope

- The routes of existing projects: an owner file, changed through the owner channel (step 10.1).
- Other models, levels or limits.

## Acceptance

- AC-1: `node --test test/cli/init.test.ts test/project/routes.test.ts test/doc-sections.test.ts` → exit 0.
- AC-2: `git grep -n -F 'claude-opus-5-5' -- src docs templates` → exit 1 (no match).
- AC-3: `npx tsc --noEmit` → exit 0.

## Migration

None by code; each project's routes file by its owner (step 10.1).

## Risk

- Prompts were tuned on Opus 5.5 (z. 18): the trial route shows a whole ticket on 5.6 before the projects resume. The way
  back is one owner change of the routes.

## Rollback

`git revert $(git log --format=%H --grep='^R-276:' limen-a1.1.0 --)`.

## Decisions
