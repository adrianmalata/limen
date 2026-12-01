<!-- PL: Wynik R-136 (szkic implementera, 1.12, przy `5428d7c`): folder joba jest „tworzony” — moduł
`src/job/publication.ts` przeniesiony do `src/job/creation.ts` (`createJob`, `createRecord`, `createSpawn`,
`createContinue`, `createContinuation`, prefiks `.creating-`), a dzienny prune i sprawdzenie GitHuba (przez archiwum)
czytają oba prefiksy, stary `.publishing-` oznaczony w kodzie. Znalezisko grupy jest „udostępniane”: `limen group
share`, a stara forma `group publish` kończy się kodem 2 z tą samą komendą pod nową nazwą w `next`. Skan w
`test/structure.test.ts` pilnuje, by poza modułami kanału właściciela żaden identyfikator w `src/`, `seat/` i `hook/`
nie zawierał „publish” ani „publication”. Stan: zrobiony; bramka 1927/1927, recenzja PASS w jednej rundzie;
przebieg implementera przyjęty mimo unieważnienia przez D-188. -->

# R-136 outcome

## Done

1. Job folders (Change 1). `git mv src/job/publication.ts src/job/creation.ts`; in it `publishJob` → `createJob`,
   `PUBLISHING` → `CREATING` (`.creating-`, no longer exported: nothing outside the module reads it), the local
   `publishing` → `creating`. A new `CREATION_PREFIXES = [CREATING, ".publishing-"]` is the one list the daily prune
   reads; its comment marks `.publishing-` as kept for a folder an older version left and says nothing writes it
   (T-18, R-136). `src/job/record.ts`: `publishRecord` → `createRecord`. `src/job/spawning.ts`: `publishSpawn` →
   `createSpawn`, `publishSpawnedJob` → `createSpawnedJob`. `src/job/continuation.ts`: `publishContinue` →
   `createContinue`, `publishContinuation` → `createContinuation`. Importers follow (`abandoning.ts`, `pruning.ts`,
   three tests). `src/runtime/pruning.ts`: `leftCreations` matches either prefix of `CREATION_PREFIXES` and slices the
   one that matched; `Publication` → `CreationFolder`, `leftPublications` → `leftCreations`, `movePublications` →
   `moveCreations`, `publicationLeft` → `creationLeft`; the prune line says "its creation never finished and its
   spawner is gone". The GitHub review's check reads the job archive, which the prune fills from both prefixes, so
   `src/integrations/github-review.ts` changes only its comment, which now names both prefixes. Comments that said a
   job, record or continuation is published say created in `continuation.ts`, `creation.ts`, `group-control.ts`,
   `job.ts`, `migration.ts`, `read-only.ts`, `record.ts`, `reference.ts`, `spawning.ts`, `stopping.ts` ("write its
   own terminal state"), `usage.ts`, `job-setup.ts`, `liveness.ts`, `pruning.ts`, `resuming.ts`, `roles.ts`,
   `wrapper.ts` and `hook/communication.ts`. Docs: `docs/jobs.md` (the glossary entry **Creation** names
   `.limen/.creating-<id>`; the record's facts, `context.md`, the prune row and the archive paragraph),
   `docs/commands.md` (the extensions list, and the prune paragraph names the creation folder by both prefixes and
   "the lock that creating a job record takes"), `docs/remote.md` (the handoff gate names both prefixes),
   `docs/setup.md` (the job's message is built when the job is created).
2. Groups (Change 2). The registry entry is `group share`, with the same schema, refusals and summary, its example
   `limen group share "Finding: …"`, its handler `groupShareCommand`; `publishFinding` → `shareFinding`,
   `publishEvent` → `shareEvent`, `publishResult` → `shareResult`, `PUBLICATION_CHARACTERS` → `SHARE_CHARACTERS`.
   `src/old-names.ts` gains the entry `group publish` (R-136, `happened`: "was renamed to limen group share"), so the
   old form exits 2 with `REMOVED` and the line `limen group publish was renamed to limen group share (R-136)`. Its
   `next` is built from the old words with the schema of `group share` (group id, `--team`, the finding as text), so
   `limen group publish --team team-1 'x y'` names `limen group share 'x y' --team team-1`; when the words do not parse
   (no finding), `next` is `limen group share --help`. `OldWord`'s positional takes `type: "text"` for that. The
   steer refusal of a group peer says "use group share". `docs/commands.md` (generated help line and the hand-written
   usage), `docs/groups.md` (section "Work and share", the three commands, and the event words: shared text, a sweep
   shares, the launch lock "while it creates its job") and `templates/group-member.md` name the new command.
3. Scan (Change 3). `test/structure.test.ts` → "T-18: outside the owner channel's modules no identifier of src/,
   seat/ or hook/ holds the word publish or publication": TypeScript's parser walks every identifier and private
   identifier of every known file below the three folders, outside `seat/owner-channel.ts`,
   `src/project/published-copy.ts` and `src/project/coverage.ts`, and reports `<path>:<line>: <name>` for each one
   that matches `/publish|publication/i`. Strings and comments hold no identifier, so the old prefix and the old
   command's entry pass without an exception list. A second test runs the scan on a fixture (an identifier in three
   cases, a private field, a comment and a string; the owner channel's path skipped).
4. Tests (Change 4).
   - `test/runtime/pruning.test.ts`: the left-folder test runs once per prefix (`.creating-<id>` and
     `.publishing-<id>`), each moved to the archive once with the line "its creation never finished…", the young one
     kept; the stat race, the held-lock and the worktree-lock tests use `.creating-<id>` (helper `leftCreation`).
   - `test/s8-groups.test.ts`: the findings test runs `group share`; a new test "REMOVED: group publish exits 2, says
     it was renamed, writes nothing and names group share with the same words in next" runs in a project of its own
     (group module on, no job), so its two snapshots compare (T-38 (4)); the reader of the final line runs the `next`
     through `commandOf`, so the new form parses as `main` reads it.
   - `test/cli/old-names.test.ts`: `NEXTS` holds `group publish` → `limen group share --help` with no words and
     `limen group share a1b2c3d4` with one, so the table tests cover the new entry.
   - `test/help.test.ts`, `test/registry.test.ts` (`WITHOUT_SUCCESS_TEST`), `test/structure.test.ts`
     (`OUTSIDE_RUNNER`, `STATE_TRANSITIONS`), `test/job/record.test.ts` (`createRecord`, "a second creation").
   - `test/cli/github.test.ts`: the crash helper waits for `.creating-<id>`; the test of a rerun after the daily prune
     archived a crashed handoff's folder runs once per prefix, the older one made by renaming the folder the crash
     left to `.publishing-<id>`, so the GitHub review's check is shown to read both.
   - Test names and comments that said a job or continuation is published say created (`continue.test.ts`,
     `github.test.ts`, `spawn.test.ts`, `resuming.test.ts`, `hook/communication.test.ts`, `s8-groups.test.ts`).

## Proof

All from the repository root, at `5428d7c` with this change in the working tree.

| Command | Exit | Result |
|---|---|---|
| `node --test test/runtime/pruning.test.ts test/s8-groups.test.ts test/structure.test.ts` (AC-1) | 0 | 104/104 |
| `node --test test/help.test.ts test/registry.test.ts test/job/record.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` (AC-2) | 0 | 162/162 |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-136.fails` (AC-3) | 0 | see `## Fails before` |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 338 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | |
| `npx tsc --noEmit` | 0 | |
| `git grep -n -w 'publishJob\|publishRecord\|publishSpawn\|publishFinding' -- src seat hook test` (AC-6) | 1 | no match |
| `node --test test/s8-groups.test.ts test/cli/old-names.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/land.test.ts test/runtime/resuming.test.ts test/hook/communication.test.ts test/job/group-packet.test.ts test/cli/group.test.ts` | 0 | 247/247 |
| `node --test test/cli/github.test.ts`, `TMPDIR` the gate's private folder (`gate-env.mjs`) | 0 | 62/62 |
| `node --test test/cli/migrate.test.ts test/cli/stats.test.ts test/parser.test.ts` (with the GitHub file above, default `TMPDIR`) | 1 | 108/131; the 23 failures are all `github poll` tests of `test/cli/github.test.ts`, see below |
| `node --test` of `test/references.test.ts`, `test/templates.test.ts`, `test/final-line.test.ts`, `test/runtime/context-message.test.ts`, `test/hook/wake.test.ts`, `test/s9-housekeeping.test.ts`, `test/cli/sweep.test.ts`, `test/cli/abandon.test.ts`, `test/s4-steering.test.ts`, `test/group-extensions.test.ts`, `test/s1-spawn.test.ts`, `test/s10-doorbell.test.ts`, `test/cli/keeper.test.ts`, `test/cli/stop.test.ts` (gate's `TMPDIR`) | 0 | 239/239 |
| `node --test 'test/runtime/*.test.ts' 'test/job/*.test.ts' 'test/integrations/*.test.ts'` (gate's `TMPDIR`) | 0 | 495/495 |

The 23 failures in the run with the default `TMPDIR` are every `github poll` test, each "unsafe owner or permissions
on /tmp" with `GITHUB_CONFIG` (exit 4 for the 3 expected): the poller refuses a temporary folder other users can
write, the precondition `adrian-rebuild/tools/gate-env.mjs` meets with its private `TMPDIR`. The same file passes
62/62 there, which is the environment the gate and `fails-before.mjs` use.

AC-4, the main session's run (protocol step 4): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-136.gate` → exit 0; tests 1927, pass 1927, fail 0 (402.7 s), the `github poll` tests
included. AC-3, the main session's run: `fails-before.mjs` → exit 0, the same counts as the run below (324, 311, 13).

## Fails before

Written first and run before the source change (the pruning test's import pointed at `src/job/publication.ts` for
that run):

- `node --test --test-name-pattern='creation folder' test/runtime/pruning.test.ts`: 0/5. The `.creating-` test:
  `old: true`, `lines: []` (the prune does not see the folder); the `.publishing-` test: the line says "its
  publication never finished" where "its creation never finished" is expected; the stat race: the folder stays, so
  `record.json` is absent in `.limen/jobs/<id>/`; the two lock tests: `held: []`, `moved: []`.
- `node --test --test-name-pattern='publish' test/structure.test.ts`: the T-18 scan fails with 69 identifiers, from
  `src/commands/group.ts:1: publishFinding` to `src/runtime/pruning.ts:466: publicationLeft`; the fixture test of the
  scan passes.

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-136.fails` (AC-3), exit 0: 13 changed
test files at `HEAD`, 324 tests, 311 pass, 13 fail, "fail at HEAD (exit 1)". The failures:

- `test/cli/github.test.ts`, `test/cli/land.test.ts`, `test/runtime/pruning.test.ts`: `ERR_MODULE_NOT_FOUND` for
  `src/job/creation.ts`; `test/job/record.test.ts`: "does not provide an export named 'createRecord'".
- `test/structure.test.ts`: the T-18 scan (the identifiers above) and "T-38: every change command without movedBy goes
  through the runner…" (`group share` listed, `group publish` found).
- `test/s8-groups.test.ts`: "each recipient reads a finding once…" (`group share` exits 2, not 0) and "REMOVED: group
  publish exits 2…" (code `NO_GROUP`, `next` null, where `REMOVED` and the new form are expected).
- `test/help.test.ts`: the docs section and the three help tests (`group start|status|share|stop|close`).
- `test/registry.test.ts`: "T-28: every registry command has a success test…" (`group share` listed, `group publish`
  found).

`test/cli/old-names.test.ts`, `test/cli/continue.test.ts`, `test/cli/spawn.test.ts`, `test/runtime/resuming.test.ts`
and `test/hook/communication.test.ts` pass at `HEAD`: their changes are names, comments and the `NEXTS` row, whose
table test compares only the entries the table holds.

## Deviations

1. The scan matches `publish` and `publication` in any case, not only `publish`: `PUBLICATION_CHARACTERS`,
   `Publication`, `publicationLeft` and the rest are the same word (T-18), and "publication" does not contain
   "publish". The ticket's two exceptions need no list: the old prefix is the string `".publishing-"` in
   `CREATION_PREFIXES`, marked by its comment, and the old command is the string entry of the table of old names.
2. The old form's `next` carries the caller's words under the new name instead of a fixed `limen group share`, which
   is a usage error without a finding and would fail D-046 (3); with no finding it is `limen group share --help`.
3. `test/cli/github.test.ts` and `test/cli/old-names.test.ts` are not in Change 4's list: the first waited for
   `.publishing-` folders and now proves the GitHub check for both prefixes; the second holds every old name's
   `next`.
4. The s8 test of the old form uses a project of its own: the story's plant has live member jobs, and a `REMOVED:`
   test must compare two snapshots, since `WITHOUT_SNAPSHOT` may only shrink.
5. Beyond the command's name, group event wording follows `shareEvent`: `shareEvent`'s two error texts ("group share
   requires 1–4000 characters…", "the team to share with is not in the roster"), two comments in
   `group-events.ts`, and the event sentences of `docs/groups.md`.

## Open points

1. `src/runtime/recovery.ts:8` still says a recovery claim's directory "is published atomically". It is no job,
   record or continuation, so it is outside Change 1, and its function carries a debt `biome-ignore` that T-27 would
   have a ticket remove once it changes that function.
2. Outside Limen's own things "publish" stays: `docs/remote.md` (`tailscale serve`, Node's published checksums) and
   `docs/seat/agent-setup.md` (GitHub's published key fingerprints); the fixtures "never published" in
   `test/cli/migrate.test.ts` and `test/cli/stats.test.ts` are label data of an old job folder.
3. Nothing here is `unmeasured`: the group module is off on the seat, and the prefix change is covered by the tests
   above.
