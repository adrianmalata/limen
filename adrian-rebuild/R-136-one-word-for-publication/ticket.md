<!-- PL: Ticket R-136 (wydzielony z R-055 przez sesję pod D-183): słowo „publish” zostaje tylko dla publikacji `main` przez
kanał właściciela (T-18). Folder joba jest odtąd „tworzony” (`createJob`, prefiks `.creating-`, prune czyta też stary
`.publishing-`), a znalezisko grupy „udostępniane” (`limen group share`; stara forma `group publish` kończy się kodem 2 z
nową formą w `next`). Napisany 1.12 w dzień (`limen-rebuild-62`). Stan: `ready`. -->
# R-136 One word for publication: a job folder is created, a group finding is shared

## Problem

"Publish" names three things: the owner channel's publication of `main` (A-006, B1″, the published copy of D-181), the
atomic appearance of a job folder (`publishJob`, `.publishing-<id>`), and a group's finding told to other teams
(`limen group publish`). T-18 allows one word per thing, code identifiers included.

Sources: T-18: "one word per thing, code identifiers included"; the note on R-055 in `## Tickets` (D-181): "since it
brings the owner channel's 'publication', a job record's `publishJob` (`src/job/publication.ts`) takes another word";
`plan.md` → Mig.: "a CLI change makes the old form exit with code 2 and name the new form in `next`".

Facts at `aadc166` (`evidence/inventories/R-055.md` section 10, checked by the main session):
- `PUBLISHING = ".publishing-"` and `publishJob` (`src/job/publication.ts:94-143`), `publishRecord`
  (`src/job/record.ts`), `publishSpawn` (`src/job/spawning.ts:268`), `publishContinue` and `publishContinuation`
  (`src/job/continuation.ts:352`, `:571`); the prefix is read by the daily prune (`src/runtime/pruning.ts:438-451`) and
  named in `src/integrations/github-review.ts:172`, `docs/commands.md` and `docs/remote.md`.
- `limen group publish` (`src/registry.ts:962-977`, summary "tell the other teams a finding"), `groupPublishCommand`,
  `publishFinding`, `publishEvent`, `publishResult` (`src/commands/group.ts`, `src/job/group-control.ts`,
  `src/job/group-events.ts`, `src/job/group-rounds.ts`); `docs/groups.md` and `templates/group-member.md` name the
  command.
- No identifier `createJob`, `createRecord`, `createSpawn`, `CREATING`, `shareFinding`, `shareEvent` or `shareResult`
  exists in `src`, `seat`, `hook` or `test`.

## Change

1. Job folders: `publishJob` → `createJob`, `PUBLISHING` → `CREATING` (`.creating-`), `publishRecord` →
   `createRecord`, `publishSpawn` → `createSpawn`, `publishContinue` → `createContinue`, `publishContinuation` →
   `createContinuation`, and the module `src/job/publication.ts` becomes `src/job/creation.ts` (a `git mv`, D-188);
   comments and docs that say a job, record or
   continuation is "published" say "created". The
   daily prune and the GitHub review's check read both prefixes; the old one is marked in code as kept for folders
   an older version left.
2. Groups: `limen group publish` → `limen group share`, with the same flags and refusals; the old form exits 2 with
   `limen group share` in `next`; `groupPublishCommand`, `publishFinding`, `publishEvent` and `publishResult` take
   `share`; `docs/groups.md` and `templates/group-member.md` name the new command.
3. A scan in `test/structure.test.ts`: outside the owner channel's modules (`seat/owner-channel.ts`,
   `src/project/published-copy.ts`, `src/project/coverage.ts`) no identifier in `src`, `seat` or `hook` contains
   `publish`, except the old prefix's marked reading and the old command's exit 2.
4. Tests: `test/runtime/pruning.test.ts` (a `.creating-` and a `.publishing-` folder left by a crash both pruned as
   before), `test/s8-groups.test.ts` (`group share`; `group publish` exits 2 naming it), `test/help.test.ts`,
   `test/registry.test.ts`, `test/job/record.test.ts`, `test/structure.test.ts`.

## Out of scope

- The owner channel's own words (R-055, R-134, R-135).

## Acceptance

- AC-1: `node --test test/runtime/pruning.test.ts test/s8-groups.test.ts test/structure.test.ts` → exit 0.
- AC-2: `node --test test/help.test.ts test/registry.test.ts test/job/record.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-136.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-136.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -w 'publishJob\|publishRecord\|publishSpawn\|publishFinding' -- src seat hook test` → exit 1.

## Migration

The on-disk prefix: a `.publishing-<id>` folder a crash left is pruned as before (the fixture of Change 4). The CLI:
`group publish` exits 2 naming `group share`; the group module is off on the seat.

## Risk

- A group member's prompt that still says `group publish` gets exit 2 with the new form, and the next call works.

## Rollback

`git revert $(git log --format=%H --grep='^R-136:' adrian-rebuild --)`; a `.creating-` folder an aborted start left
under the new version is not read by the old prune and stays until removed by hand.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183:
1. The rename leaves R-055 for its own ticket, since it touches 30 files that have nothing to do with the owner channel.
2. A job folder is "created", the word of its one atomic rename into place; a group finding is "shared", the word that
   fits a finding told to other teams and differs from the owner channel's.
3. The group's command changes too: T-18 names one word per thing, and the group module is off on the seat.
