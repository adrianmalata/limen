<!-- PL: Ticket R-228 (etap 9, część R-082 według D-269): trzy starsze przejścia własności roota (`safeParents`
lekarza, `privatePath` pollera, `rootOnly`/`rootNode` instalatora GitHuba) i czwarte, `rootExecutable` lekarza,
przechodzą przez jeden moduł `src/platform/root-owned.ts`, który dostaje zbiór właścicieli i górę przejścia; lekarz
czyta je z pokręteł modułu, a instalator podaje swoje wejścia `root` i `rootUid`. Odchodzą wartościowe handlery lekarza i rzutowanie, a test stanu pollera przestaje zależeć
od trybu katalogu tymczasowego. Stan: napisany 16.12 przy `32e1d0a1` (fakty z `e683ea81`, sprawdzone po R-227 i R-234); zamknięty 16.12, PASS w rundzie 1. -->

# R-228 One walk of root ownership: the doctor, the poller and the GitHub setup judge paths through one module
Vision: V-5

## Problem

- T-25 (1) (`taste.md`): a primitive "has exactly one module from its first use, named after its responsibility; its
  primitive is banned outside it by a scan in `npm run check`"; its Check: "a `catch` that returns a default value
  only in `bestEffort` and in an explicit missing-file check (T-01)".
- D-196 (3), quoted from `plan.md`: "folding the name and SHA patterns and the three walks of root ownership changes
  what the main watcher and the read-only check accept". D-269 (1): the inventory's R-225–R-239 "with its titles,
  scopes and dependencies, each also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended".
- `evidence/inventories/R-082.md` §7, row R-228: "`src/integrations/github-doctor.ts` (walks, 17 value handlers,
  `catch {}` `:674`, cast `:152`), `github-poller.ts` `privatePath`, `seat/github-setup.ts` `rootOnly`/`rootNode` |
  N10 (walks), N15 (`rootExecutable`); 4(b)7"; §4 item 7: "Recommend extending `src/platform/root-owned.ts` with an
  owner set (root alone, or root and the poller's own account for `privatePath`'s `[0, getuid()]`) and a top, keeping
  its test knobs (N15); the doctor's `SeatRoot` maps onto the module's test knobs. The doctor's 17 value handlers
  mostly sit in these walks, so the fold also removes them."
- The notes of `## Tickets` this ticket takes:
  - N10: "three older walks of root ownership remain, `safeParents` …, `privatePath` … and `rootOnly` …, each with
    its own uid list and top".
  - N15, its `rootExecutable` part: "the fold of D-196 (3) takes the doctor's `rootExecutable`
    (`src/integrations/github-doctor.ts` line 132), the fourth walk of root ownership (R-197 `outcome.md` → Open point
    2; its test knobs stay, by `src/platform/root-owned.ts`'s header)."
  - R-083's note: the test "the private poller state line passes a root of the state at 0710 or 0700 and asks to
    repair one at 0750" makes the state under the OS temporary folder and `checkPollerState` walks its parents to `/`,
    so under a default `/tmp` (mode 1777) it fails and passes only under the gate's own `TMPDIR`; "whichever ticket
    comes second keeps the test independent of the temporary folder's mode". R-083 is `done` and left the test as it
    was, so this ticket carries it.
- At `32e1d0a1` (R-227 added one import line to the doctor and the poller, so their lines below sit one lower than
  the inventory's):
  - `src/platform/root-owned.ts` (229 lines): one owner, `ROOT_UID` `:25` or the test knob `LIMEN_ROOT_UID` (`:43`);
    the top `LIMEN_ROOT_TOP` (`rootOwnedTop` `:49`), `LIMEN_NODE_TOP` (`rootOwnedNodeTop` `:54`), each read only in
    test mode; `rootOwnedProblem(path, top)` `:113` checks the real path and every folder above it to the top, and
    names the part (`RootOwnedProblem` `:36`, kinds `missing` and `writable`); `rootOwnedTreeProblem` `:161`; a
    missing part is `missingPath` (`present` `:59`), any other failure throws.
  - `src/integrations/github-doctor.ts`: `info` `:75` (`stat(path).catch(() => undefined)`); `SeatRoot` `:83`,
    `SEAT_ROOT` `:84` (a parameter, no knob); `safeFolders` `:90` (an owner list, a top, the folder above only);
    `safeParents` `:104` (the folders above the real path; a failed `realpath` walks the path as given); `rootLink`
    `:113`; `rootExecutable` `:133`; `rootOwnedRelease` `:150` (uid 0 fixed, its cast `:153`); callers
    `checkRootInstall` `:271`, the CLI link's `safeParents(…, [0])` `:295`–`:296`, `checkRootNode` `:319`,
    `checkAlternateNode` `:334`, `checkPollerSecrets` `:440` (`safeParents(seat.key, [0, pollerUid])` `:450`, its
    `.then(() => false, () => true)` `:452`–`:454`), `checkPollerState` `:476` (`:484`); `checkProjectCoordinator`'s
    `catch {}` `:675`. Its 24 counted handlers (`THROWLESS_HANDLERS`): 17 `.catch(() => <value>)` (10 in the walks
    `:76`–`:163`, and `:285`, `:286`, `:287`, `:338`, `:349`, `:443`, `:593`), the `.then` above, and six catch
    clauses (`:415`, `:423`, `:511`, `:584`, `:675`, `:700`).
  - `src/integrations/github-poller.ts`: `privatePath` `:265` (the folders above the real path, to `/` always, an
    owner list; a missing part or `EACCES` rejects with Node's error, not `GITHUB_CONFIG`); callers `:287` (the app's
    key), `:1056` (the state root), `:1077` (the module's own real path), each with `[0, process.getuid?.() ?? -1]`.
  - `seat/github-setup.ts`: `GithubSetupInput` `root` `:96` (the folder that stands for `/`, also the prefix of the
    seat's fixed places) and `rootUid` `:99`; `sharedPart` `:314` (the walk), `rootOnly` `:331`, `rootNode` `:354`,
    `requireRootFile` `:380` (`ROOT_FILE_UNSAFE`); the entry's `root: "/"` `:799`, `rootUid: 0` `:801`; `rootUid` also
    checks the caller (`:159`, `:173`) and owns what the tool writes (`:656`, `:694`, `:712`), as the `rootUid` inputs of
    the other seat tools (`seat/alerts.ts`, `seat/owner-channel.ts` and others) do.
  - No scan of `test/structure.test.ts` bans an owner walk; the literal `0o022` of a shared-write test stands in
    `src/platform/root-owned.ts:29`, `src/integrations/github-settings.ts:32`, `seat/github-setup.ts:317`, the doctor's
    `:94`, `:144`, `:164`, `:276`, `:294`, `:354` and the poller's `:269`, `:1074` (the umasks of
    `seat/owner-channel.ts:145` and `src/project/published-copy.ts:462` are no test).
  - Tests: `test/platform/root-owned.test.ts`, `test/integrations/github-doctor.test.ts` (a `SeatRoot` passed by
    hand, `:104`; the state test `:160`), `test/seat/github-setup.test.ts` (`rootUid: UID` `:163`),
    `test/cli/github.test.ts` (`:696` goes through `privatePath`); `test/plant.ts` sets `LIMEN_ROOT_UID` and
    `LIMEN_ROOT_TOP`.

## Change

1. **One walk.** `src/platform/root-owned.ts` gains an owner set (root alone by default, as today; the poller passes
   root and its own account) and a start (the real path itself, as today, or only the folders above it, for a caller
   whose file another rule judges); its knobs stay the only way a test names root's uid and the top. `safeFolders`,
   `safeParents`, `rootOwnedRelease` (onto `rootOwnedTreeProblem`), the walk of `rootLink` and `rootExecutable`,
   `privatePath` and `sharedPart` go; their callers read the module's problem. The callers' own rules stay theirs:
   `rootExecutable`'s regular file and execute bit, `rootLink`'s and `rootNode`'s one root-owned link, `rootOnly`'s
   refusal of a link.
2. **Who names root.** The doctor's `SeatRoot` and `SEAT_ROOT` go: the doctor reads root's uid and the top from the
   module's knobs, as the module's callers in `src/` do, and its tests set `LIMEN_ROOT_UID` and `LIMEN_ROOT_TOP`
   (`LIMEN_NODE_TOP` for root's Node). The setup keeps its `root` and `rootUid` inputs, as the other seat tools keep
   theirs, and gives them to the module as the top and the owner set.
3. **What each accepts after the fold (D-196 (3)).** Every walk checks the real path and every folder above it to the
   top, unless Change 1's start says the folders alone; a missing part refuses, as each caller refuses today (the
   doctor's `FIX` line, the poller's `GITHUB_CONFIG` naming the part, the setup's `ROOT_FILE_UNSAFE`); any other
   failure of the walk throws. `outcome.md` lists, per former walk, what it accepted before and after.
4. **The doctor's handlers.** The 17 `.catch(() => <value>)`, the `.then` of `checkPollerSecrets` and
   `checkProjectCoordinator`'s `catch {}` become (a) a rethrow, (b) an explicit absence check (`missingPath`)
   rethrowing any other failure, or go with the walks; the cast `:153` goes with `rootOwnedRelease`. The other five
   catch clauses stay for R-230 and R-238. The doctor's lines keep their words.
5. **The state test.** `test/integrations/github-doctor.test.ts`'s state test passes whatever the temporary folder's
   mode, through `LIMEN_ROOT_TOP` at its fixture.
6. **Scan (T-25 (1)).** A test of `test/structure.test.ts`: outside `src/platform/root-owned.ts`, no file of `src/`,
   `hook/`, `seat/` or `bin/` holds the shared-write mask `0o022` in a mode test, but a listed exception per site with
   its reason (a single file's own rule, such as the settings file's), with a fixture that the scan finds a walk.
7. **Tests**, each failing at the commit this ticket starts from: the poller refuses a missing part of the key's path
   with `GITHUB_CONFIG` naming it; the doctor's state line and the setup's Node check run on knobs; one test per former
   walk of Change 3's acceptance where it changes. The ratchets fall by the sites removed (`THROWLESS_HANDLERS`,
   `CASTS`); none rises.

## Out of scope

- The doctor's `throw new Error` (R-230); the poller's other files and validators (R-229); the doctor's other five
  catch clauses and the remaining owner checks of `.uid` in other files (R-238).
- Any other text of the doctor, the poller or the setup.

## Acceptance

- AC-1: `node --test test/platform/root-owned.test.ts test/integrations/github-doctor.test.ts test/seat/github-setup.test.ts test/integrations/github-poller.test.ts test/cli/github.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'safeParents' -e 'safeFolders' -e 'privatePath' -e 'sharedPart' -e 'SeatRoot' -- src seat test/integrations test/seat test/platform` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src seat test` → exit 0.
- AC-6 (judgment): every new test of Change 7 fails at the commit this ticket starts from (`outcome.md` → `## Fails
  before`); `outcome.md` holds Change 3's table; no walk outside the module is left, and no caller's own rule moved
  into it.

## Migration

None: no file on disk changes; the seat's paths are judged by the same owners, the poller's by root and its own account.

## Risk

- A path that passed only because the old walk skipped the path itself or stopped at a failed `realpath` now fails
  the doctor or the setup on the seat; Change 3's table names each such case, and 9.2's doctor run shows it.

## Rollback

`git revert $(git log --format=%H --grep='^R-228:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-123` under D-183 and D-186, Adrian's to overturn; the inventory's §4 7, which
   D-269 (5) adopted) One module, `src/platform/root-owned.ts`, with an owner set and a start. The doctor's
   `SeatRoot` gives way to the module's knobs, which are read only in test mode, so no production caller of `src/`
   can name another root (T-03). The setup keeps its `root` and `rootUid` inputs, since they also place the seat's
   fixed paths, check the caller and own what it writes, as every seat tool's inputs do; it passes them to the module,
   so one tool has one source of root's uid.
2. (2026-12-16, settled by `limen-rebuild-123` under D-183) The doctor's `.then` of `checkPollerSecrets`, a value
   handler in all but its form, goes with the 17 the inventory counts; the doctor's other five catch clauses stay for
   R-230 and R-238.
