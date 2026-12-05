<!-- PL: Wynik R-153 (przy `379f353a`): `limen init` w repozytorium Git bez pytań zapisuje
`.agents/limen/limits.json` (`maxJobs` 1, wszystkie moduły wyłączone) i `.agents/limen/routes.json` (cztery trasy na
`pi-claude/claude-opus-5-5`), wypisuje każdą wartość, a istniejący plik zostawia bajt w bajt z linią `kept`; linia 3
szablonu wizji i dokumenty idą za zmianą. Zapis rejestru projektów kopiuje ACL starego pliku na plik tymczasowy przed
rename (`getfacl -cp` do `setfacl -P --set-file=-`), a nieudana kopia zostawia rejestr bez zmian z błędem
`REGISTRY_ACL`. Po bramce z porażką F10 (Decyzja 7) dwa komentarze `adrian-rebuild/tools/seat-check.mjs` cytują nowe
linie przesuniętych literałów (`src/project/seat.ts:12`, `src/platform/linux.ts:730`), a jego testy przechodzą. Po
rundzie review 1 (Decyzja 8) fałszywy `getfacl` w `test/project/seat.test.ts` podaje ACL z neutralnym kontem `reader`
zamiast konta z seata, a pięć testów tego pliku przechodzi. Stan: zamknięty (bramka zielona, review PASS w rundzie
2). -->

# R-153 outcome

## Done

1. Change 1, `src/project/setup.ts`.
   - `initialize` now walks one list of project files: a template's copy, or an owner setting with its text and its
     shown values. In a Git repository the two owner settings come right after `.agents/limen/styleguide.md`.
     `limen workspace init` writes neither.
   - The proposals are constants of the module: `PROPOSED_LIMITS` (`maxJobs` 1, each of `MODULES` false),
     `PROPOSED_MODEL` (`pi-claude`, `claude-opus-5-5`) and `PROPOSED_ROUTES` (coordinator high; worker high 90m;
     reviewer xhigh 60m; keeper medium 15m, in that order). The file text is `JSON.stringify(value, null, 2)` and a
     newline. The `created` line is built from the same constants:
     - `created .agents/limen/limits.json (maxJobs 1, every module off)`;
     - `created .agents/limen/routes.json (pi-claude/claude-opus-5-5: coordinator high, worker high 90m, reviewer
       xhigh 60m, keeper medium 15m)`.
   - A file at the path is not written (the existing `pathExists` check, then `atomicWrite` with `exclusive: true`)
     and gets `kept <path>`.
   - The `next` line is the ticket's text; its two settings paths come from `PLANT_LIMITS` and `PLANT_ROUTES`.
   - Init reads no terminal and has no new flag. No `testLineCap`, gate command, round limit or other role is written.
2. Change 2, the registry's ACL.
   - `src/platform/platform.ts`: a new member `copyAccessAcl(source, target): AclCopy`, with the result
     `copied | missing | failed(detail)`. The header comment names it.
   - `src/platform/linux.ts`: `getfacl -cp <source>` (spawnSync), then its stdout as the stdin of `setfacl -P
     --set-file=- <target>`. getfacl ENOENT gives `missing`. A start error or a non-zero exit of either program gives
     `failed`, with `<program words> failed: <first stderr line>` (the shared `callFailure`). The header names both
     programs.
   - `src/atomic-write.ts`: a new option `beforeCommit(temporary)` of `atomicWrite` only (type `AsyncWriteOptions`).
     It runs after the data, owner and mode are written and before the sync and the rename or link. A throw goes
     through the existing path: the temp is removed, the target is unchanged, and the error is rethrown.
   - `src/project/seat.ts`: `updateRegisteredProjects` passes `beforeCommit: keepAcl(registry)` only when the
     registry exists. `keepAcl` calls `platform.copyAccessAcl(registry, temporary)`. `missing` goes on, and `failed`
     throws `environmentError("REGISTRY_ACL", "<registry> is unchanged: its ACL … did not go onto its new version:
     <detail>")` (exit code 4, `next` null). `limen init`, the seat sweep and the wake hook's registration all use
     this one writer.
3. Change 3, `src/registry.ts`: the `MODULES_HEADER` comment now says that `limen init` writes every module off and
   that the owner switches one on in limits.json through `land-owner` (R-135, R-153). The header text is unchanged,
   and the golden help passes.
4. Change 4, `templates/spec/vision.md` line 3 is exactly the D-214 2 (b) text. The test that pins it is
   `test/runtime/context-message/owner-facing-coordinator.md:225` (the coordinator's reference message, which holds
   the template), and it has the same text now.
5. Change 5, the tests (one mechanism each):
   - `test/cli/init.test.ts` (5 new tests):
     - both files have their exact text, and lines 1–3 are the styleguide's line and the two `created` lines;
     - a second init on the plant (whose fixture replaced both files) prints `kept` for both and leaves the bytes
       unchanged;
     - a `limits.json` that is already there is kept, and `routes.json` is created;
     - read from a published copy (`republish`), the files give `maxJobs` 1, no module on, no ignored limit or route,
       the coordinator's route and the worker's, reviewer's and keeper's routes with 90, 60 and 15 minutes;
     - the exact `next` line.
   - `test/project/seat.test.ts` (4 new tests), each with fake `getfacl` and `setfacl` first on PATH, as shell
     scripts in a temporary seat folder:
     - getfacl gets `-cp <registry>`. setfacl gets `-P --set-file=- <registry>.<pid>.<hex>.tmp`, reads the ACL text on
       stdin, and runs while the temp holds the new list and the registry still holds the old one. After the write
       the registry holds the new list.
     - With no registry yet, neither program runs.
     - With no getfacl on PATH, the write succeeds and setfacl is not run.
     - `REGISTRY_ACL`: when setfacl fails, the failure is `environment`/`REGISTRY_ACL` with setfacl's message. The
       registry is unchanged, and no temp is left.
   - `test/atomic-write.test.ts` (2 new tests): `beforeCommit` sees the temp with the new data while the target still
     has the old data; a `beforeCommit` that throws removes the temp, rethrows, and leaves the target unchanged.
6. Change 6, the docs.
   - `docs/setup.md`:
     - The quick start says that init asks nothing, writes the two files and prints their values, and that you check
       them before the commit. "Commit them" now covers all four files.
     - The worker's and the reviewer's models now come from `routes.json`, not from `spec/build.md`.
     - "What `limen init` does" has a new bullet, "Owner settings".
     - The "Project files" list has the two files.
   - `docs/seat/agent-setup.md`:
     - Phase 5's `git status` step lists both files and says that the HUMAN checks the printed values.
     - The phase 5 note on `limen init` and the poller's ACL now says that the registry keeps its ACL, but the new
       project's folders get no rights.
     - The `:187` note says the same for the alerts.
     - Phase 7: the HUMAN checks the `routes.json` that `limen init` wrote, and does not write one.
7. Change 7, `adrian-rebuild/tools/seat-check.mjs` (Decision 7, after the gate failed on
   `adrian-rebuild/tools/test-seat-check.mjs` F10 "a literal the module copies from another file stands on the line its
   comment cites there"). The change moved both literals, so the two comments now cite their new lines:
   - `LIMEN_HOME` (`:134`): `src/project/seat.ts:10` became `src/project/seat.ts:12`, where `seatDir`'s `".limen"` now
     stands;
   - `BOOT_ID_FILE` (`:138`): `src/platform/linux.ts:700` became `src/platform/linux.ts:730`, where the boot id's path
     now stands.
   No other line of the file changed.
8. Decision 8, review round 1, finding 1: the ACL text that the fake getfacl prints in `test/project/seat.test.ts`
   (the constant `ACL`, `:30`) named an account of the seat. Its read grant is now `user:reader:r--`, a neutral
   account. The one expectation that quotes the text, setfacl's stdin, reads the same constant, so no other line of the
   file changed. No other file changed, apart from this outcome.

## Proof

Each command was run from the repository root on the final tree, at `HEAD` `379f353a`. The rows marked "after
Change 7" were run again after the fix of Decision 7, and the rows marked "after Decision 8" again after the fix of
Decision 8. The rows without a mark were run before both fixes. The fix of Decision 7 changes only two comments of
`adrian-rebuild/tools/seat-check.mjs`, which none of those tests runs. The fix of Decision 8 changes only one string
constant of `test/project/seat.test.ts`, a file of the AC-1 row, and that file's own row was run after it.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/cli/init.test.ts test/project/seat.test.ts test/atomic-write.test.ts test/help.test.ts` | 0 | tests 73, pass 73, fail 0, skipped 0 |
| `node --test test/project/seat.test.ts`, after Decision 8 | 0 | tests 5, pass 5, fail 0, skipped 0 |
| `node --test test/runtime/context-message.test.ts test/structure.test.ts test/registry.test.ts test/templates.test.ts test/platform/linux.test.ts test/platform/requirements.test.ts test/project/limits.test.ts test/project/routes.test.ts test/project/modules.test.ts test/project/owner-files.test.ts test/references.test.ts test/hook/wake.test.ts test/runtime/pi-api.test.ts test/cli/workspace.test.ts test/cli/sweep.test.ts test/cli/migrate.test.ts` | 0 | tests 498, pass 498, fail 0, skipped 0 |
| `node --test adrian-rebuild/tools/test-seat-check.mjs`, after Change 7 | 0 | tests 299, pass 299, fail 0, skipped 0 |
| `npx tsc --noEmit`, after Decision 8 | 0 | — |
| AC-4 `npx biome check --error-on-warnings .`, after Decision 8 | 0 | 422 files |
| `npx biome check --error-on-warnings adrian-rebuild`, after Decision 8 | 0 | 42 files |
| AC-4 `node adrian-rebuild/tools/check.mjs`, after Decision 8 | 0 | 0 errors |
| AC-5 `git grep -n -e 'Human-owned durable intent' -e 'R-062 adds' -- templates/spec/vision.md src/registry.ts` | 1 | no match |

The main session runs AC-3, the gate, by D-161 (a). Its first run after the draft exited 1 on F10 of
`adrian-rebuild/tools/test-seat-check.mjs` (Decision 7); Change 7 fixes it, and that file's 299 tests pass. After
Change 7, the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-153.gate` → exit
0 (product tests 2895, pass 2895; `adrian-rebuild/tools` 722/722), and its `node adrian-rebuild/tools/fails-before.mjs
--out node_modules/.rebuild-review/R-153.fails` → exit 0 (AC-2, `## Fails before`). After Decision 8 the main
session ran both again: the gate → exit 0 (product tests 2895, pass 2895; `adrian-rebuild/tools` 722/722), and
`fails-before.mjs` → exit 0 (tests 58, pass 49, fail 9, the same nine tests); `node adrian-rebuild/tools/check.mjs` →
exit 0.

## Fails before

The new tests were written first and run on the unchanged source, at `379f353a`.

`node --test --test-reporter=spec test/project/seat.test.ts test/atomic-write.test.ts` → tests 36, pass 32, fail 4:
```
✖ atomicWrite runs beforeCommit on the temp, which holds the new data while the target holds the old, then renames it
  + actual - expected
  +   [],
  -   [ '/tmp/limen-atomic-write-eA3Bg4', 'true', '/srv/old\n/srv/new\n', '/srv/old\n' ],
✖ a beforeCommit that throws removes the temp, rethrows its error and leaves the target as it was
    actual: [ undefined, '/srv/new\n', [ 'projects' ] ],
✖ a registration copies the registry's ACL with getfacl -cp into setfacl for the temp, before the rename
  +   getfacl: undefined,
  -   getfacl: '-cp\n/tmp/limen-seat-acl-YlnGfP/.limen/projects\n',
  +   registryThen: undefined,
  -   registryThen: '/srv/old\n',
✖ REGISTRY_ACL: a registration whose setfacl fails is an environment failure with setfacl's message, and leaves the registry as it was and no temp
```
The two seat tests that pass before the change are guards of branches that keep today's behaviour: no registry yet,
and no getfacl on PATH.

`node --test --test-reporter=spec test/cli/init.test.ts` → tests 22, pass 17, fail 5:
```
✖ limen init in a new repository writes limits.json and routes.json with its proposals and prints each value after the styleguide's line
  Error: ENOENT: no such file or directory, open '/tmp/limen-plant-amdITI/fresh/.agents/limen/limits.json'
✖ a second limen init keeps limits.json and routes.json byte for byte, with a kept line each
  +     'kept spec/vision.md',
  +     'kept spec/build.md'
  -     'kept .agents/limen/limits.json',
  -     'kept .agents/limen/routes.json'
✖ limen init keeps a limits.json that is there and creates the routes.json that is not
  Error: ENOENT: no such file or directory, open '/tmp/limen-plant-QOWhXv/fresh/.agents/limen/routes.json'
✖ the limits and routes files limen init writes, read from a published copy, give maxJobs 1, no module on, the four routes and no ignored entry
  Error [LimenError]: /tmp/limen-plant-JPd60E/published/5d619cdd766f/.agents/limen/limits.json does not exist; every job start refuses until the owner sets maxJobs, … code: 'LIMITS_FIELD'
✖ limen init ends its text with a next line that says to check both settings files before the commit
  + 'next: write spec/vision.md and .agents/limen/styleguide.md and commit them; Limen reads them, and .agents/limen/limits.json, only from the published copy …'
  - 'next: check .agents/limen/limits.json and .agents/limen/routes.json, write spec/vision.md and .agents/limen/styleguide.md, and commit them; Limen reads all four only from the published copy …'
```

Change 7 has no new test: an existing one failed. The main session's gate on the draft, `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-153.gate` → exit 1, `adrian-rebuild/tools` 721 of
722 (as `ticket.md` → Decision 7 quotes it):
```
adrian-rebuild/tools/test-seat-check.mjs:3022
"F10: a literal the module copies from another file stands on the line its comment cites there"
actual ['LIMEN_HOME cites src/project/seat.ts:10', 'BOOT_ID_FILE cites src/platform/linux.ts:700'], expected []
```
After Change 7, `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 299, pass 299, fail 0.

The main session's run (AC-2), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-153.fails` → exit 0: the changed test files at `HEAD` (`379f353a`) in the gate's
environment, `test/atomic-write.test.ts`, `test/cli/init.test.ts` and `test/project/seat.test.ts` fail; tests 58, pass
49, fail 9, the nine new tests above: `test/atomic-write.test.ts:107` and `:124` (`beforeCommit`),
`test/cli/init.test.ts:245`, `:259`, `:272`, `:290` and `:323` (the two files, `kept`, the readers, the `next` line),
`test/project/seat.test.ts:111` (the ACL copied before the rename) and `:165` (`REGISTRY_ACL`).

## Deviations

1. The failed ACL copy is a typed error, `environmentError("REGISTRY_ACL", …)` (exit code 4, `next` null). The ticket
   says only "the write fails with the program's message". A plain `Error` would end `limen init` as `UNTYPED` with
   exit code 1, a refusal. T-02 puts a failed system program or permission in class 4. The code is not a refusal, so
   no registry entry declares it. Its test is named `REGISTRY_ACL: …`.
2. `beforeCommit` runs before the temp's `fsync`, not right before the rename. This way the sync also makes the ACL's
   extended attribute durable before the rename. It is an option of `atomicWrite` only (`AsyncWriteOptions`), so
   `atomicWriteSync` cannot take it and ignore it.
3. Docs beyond the places that Change 6 names, each a sentence that the change made untrue:
   - `docs/seat/agent-setup.md:152` (phase 5): "`limen init` … replaces the list file and drops that ACL" now says
     that it keeps the ACL.
   - `docs/seat/README.md:56`: "rewrites the registry, which drops its ACL" now says that it keeps the ACL.
   - The "Project files" list of `docs/setup.md` now has the two files.
4. Two seat tests and two atomic-write tests that the ticket does not list: "no registry yet, so no ACL is copied"
   (the ticket's "No registry yet: nothing to copy") and the two `beforeCommit` unit tests of the new option.
5. The Polish summary at the top of `adrian-rebuild/tools/seat-check.mjs` is unchanged. It cites no line, so it stays
   true after Change 7, and Decision 7 allows no other change to the file.

## Unmeasured

- The real `getfacl` and `setfacl` run only on the seat (`acl` is not installed on this machine). Step 6.1 of
  `plan.md` → `## Deployment` checks the registry's ACL after `limen init` in a new scratch checkout. No metric of
  `plan.md` → `## Measurement` names this ticket.

## Open points

- `review.md` round 1, note 2: the wake hook's registration (`hook/wake.ts:1143`, `registerProject(root).catch(() =>
  {})`, older than this ticket) loses a `REGISTRY_ACL` failure as it loses every other; the registry stays intact.
