<!-- PL: Wynik ticketu R-209: instalacja silnika przez roota zawsze buduje folder agenta research z ustawieniami bez
źródeł i linkiem `auth.json` do magazynu konta research, a z `--research <konto>` zakłada folder magazynów tego konta
(0700, magazyn 0600), odmawiając konta roota, konta agentów i konta, którego nie ma. Zmiana właściciela magazynu idzie
przez jeden szew wejścia narzędzia (Decyzja 4), a atrapa seat-check ma nowy folder i link (Decyzja 3). Stan: zamknięty
w nocy 10/11.12; bramka zielona (3864/3864, narzędzia 840/840), recenzja PASS w rundzie 1. -->

# R-209 outcome

## What was done

- Change 1 (`src/platform/engine-install.ts`, from the previous run, checked against the ticket): `research-agent`
  below the root, `RESEARCH_STORES = "/var/lib/limen-research-auth"` on the seat and `<root>-research-auth` beside a
  test's root, the store `research-agent.json`; `EngineInstall` and `engineInstallAt` carry `researchAgentFolder`,
  `researchStores` and `researchAgentStore`; `ENGINE_SETUP` is `… install --account <agents> [--research <research>]`.
  This run updated the module's header comment only.
- Change 2 (`src/platform/job-agent-folder.ts`, from the previous run): `storeLinks` gains the research agent folder's
  `auth.json` → the research store, and `RESEARCH_SETTING_SOURCES = []`. This run rewrote that constant's comment to the
  ticket's reason (no project checkout) and updated the module header and `AUTH_STORE`'s comment.
- Change 3 (`seat/engine-setup.ts`):
  - `accountArguments` takes exactly `install --account <a>` or `install --account <a> --research <r>`; any other
    words, a missing name or a name that is no system account name exit 2 with the usage `ENGINE_SETUP`, which names
    both forms.
  - `namedAccounts` reads the password file once; `accountUid` is the shared lookup (missing account exit 1, no uid
    exit 4); `agentsAccount` keeps its refusal of uid 0; `researchAccount` refuses uid 0 and the agents' account by
    name or uid (exit 1), each with the reason in `APART` (open network, own login, reaches neither the repos nor the
    agents' home). All before the lock and npm.
  - `makeAgentFolders` makes `research-agent/` with `claude-bridge.json` (`RESEARCH_SETTING_SOURCES`) on every run;
    the links come from `storeLinks`, so the tree check accepts exactly the three links.
  - `storeFolders` lists the agents' folder of stores and, with `--research` only, the research one; `makeStores`
    first checks every folder (`refuseStoresFolder`: a folder above not root's alone, or a non-folder at its name,
    exit 4), then makes each one its account's with mode 0700 and each store `{}` with mode 0600 when missing, kept
    when there, one line each. Without the flag nothing in the research folder is made or changed.
  - Decision 4: `EngineInput.owner(path, uid)` is the one seam for a store's or a folder's owner; the seat passes
    `(_path, uid) => uid`; the store's owner is still set inside `atomicWrite` before the file gets its name.
    `EngineInput.researchStores` carries the research folder (the seat: `engineInstall().researchStores`).
  - Header comment and usage lines name both forms.
- Change 4 (`docs/seat/README.md` → `## Engine`): the flag, the refusals and why, the research agent folder and its
  settings, the link that leads to no file before step 8.2, the research stores folder, the three accepted links, the
  failures, and a bullet "Step 8.2" (root runs the tool with `--research`, then the owner logs the research account in).
- Change 5 (tests):
  - `test/seat/engine-setup-fixture.ts`: a `research` account (uid `RESEARCH_UID`, never the agents' or 0), the
    `researchStores` folder, and the owner seam, which records each `[path, uid]` in `f.owned` and gives the test's own
    uid unless it runs as root.
  - `test/seat/engine-setup.test.ts`, 14 new tests and 2 changed: the research agent folder on every install; the
    research link among the D-202 links; `--research` makes the folder (0700) and store (`{}`, 0600) and asks the seam
    for the research uid for exactly those two paths (the owner itself asserted only as root); the two said lines; a
    store kept by the next install; no research folder and no research uid without the flag; a folder there left as it
    was without the flag; four exit-1 refusals (root, agents by name, agents by uid, missing account); no-uid line exit
    4; usage errors exit 2; a writable folder above, and a file in place of the research folder, exit 4. The existing
    usage test now asserts the full usage.
  - `test/platform/engine-install.test.ts` and `test/platform/job-agent-folder.test.ts`: the three new paths and the
    third link.
- Change 6 (`adrian-rebuild/tools/test-seat-check.mjs`, Decision 3): `engineTree` builds `research-agent/` with its
  `claude-bridge.json` (`[]`) and root's link `auth.json` → `ENGINE.researchAgentStore`, with no store, as on the seat
  before step 8.2; the Polish summary follows. `seat-check.mjs` is unchanged.

## Proof

Run from the repository root at the working tree of this run (exit codes as the harness reported them; a non-zero
exit would have shown as an error):

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/seat/engine-setup.test.ts` | 0 | 52 / 52 pass |
| AC-2 `node --test test/platform/engine-install.test.ts test/platform/job-agent-folder.test.ts test/seat/coordinator.test.ts test/runtime/pi-stores.test.ts` | 0 | 58 / 58 pass |
| AC-3 `node --test test/runtime/engine.test.ts test/platform/requirements.test.ts test/cli/init.test.ts` | 0 | 55 / 55 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings` on the six named files | 0 | 6 files, no fixes |
| AC-6 `git grep -c "research" -- seat/engine-setup.ts src/platform/engine-install.ts src/platform/job-agent-folder.ts` | 0 | 38, 23 and 7 matches |
| AC-8 `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 354 / 354 pass |
| `node --test test/references.test.ts test/structure.test.ts` (the repository's scans over the changed files) | 0 | all pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)). The main session's run:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-209.gate` → exit 0: 3864 of 3864, the tools
840 of 840.

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-209.fails` →
exit 0, "test/platform/engine-install.test.ts, test/platform/job-agent-folder.test.ts, test/runtime/pi-stores.test.ts,
test/seat/engine-setup.test.ts fail at HEAD (exit 1)": tests 67, pass 40, fail 19, skipped 8 (the Pi store tests of
`test/runtime/pi-stores.test.ts`, which need the vendored Pi that the run's copy of the tree lacks). The 19 that fail:

- `test/platform/engine-install.test.ts:39`, `:47`, `:55`: the layout with the research agent folder and the research
  stores folder (on the seat, in test mode, below another root);
- `test/platform/job-agent-folder.test.ts:9`: D-202's links with the research folder's;
- `test/seat/engine-setup.test.ts:378` (every install makes the research agent folder), `:616` (the usage), `:636`
  (the `--research` usage errors), `:673` four times (root's account, the agents' by name and by uid, a missing
  account), `:687` (no uid, exit 4), `:714` (D-202's three links), `:813` (the research stores folder and store, given
  to the research account), `:839` (the two said lines), `:854` (a research store kept), `:880` (a research folder left
  as it was without the flag), `:896` and `:911` (the two exit-4 cases), for example:

```
✖ with --research, a file where the research stores folder belongs ends the install with exit 4 naming it, before the swap (6.282203ms)
  AssertionError [ERR_ASSERTION]: usage: node /opt/limen/seat/engine-setup.ts install --account <agents> (given: install --account agents --research research)
    actual: [ 2, false, false, 'not a folder\n' ],
    expected: [ 4, false, false, 'not a folder\n' ],
```

The new test that passes at `HEAD` by design: "an install without --research makes no research stores folder and asks
for no owner of the research account" (no research folder exists at `HEAD`). `adrian-rebuild/tools/test-seat-check.mjs`
lies outside `fails-before.mjs`'s run; its fixture change makes the 21 cases below pass.

The implementer's record, of the working tree before Changes 3 and 6 (Changes 1 and 2 were already there from the
first run):

- `node --test test/seat/engine-setup.test.ts` → `ℹ tests 52`, `ℹ pass 10`, `ℹ fail 42`. Every install ended with exit 5,
  `internal error: Error: ENOENT: no such file or directory, symlink '…/engine.new-research-auth/research-agent.json'
  -> '…/engine.new/research-agent/auth.json'` (the link of Change 2 with no folder yet), and every `--research` test
  ended with the usage error, for example:
  ```
  ✖ a --research that names root's account is refused with exit 1 before npm runs
    AssertionError [ERR_ASSERTION]: usage: node /opt/limen/seat/engine-setup.ts install --account <agents> [--research <research>] (given: install --account agents --research root)
      actual: [ 2, [], false, false, false ],
      expected: [ 1, [], false, false, false ],
  ```
- `node --test adrian-rebuild/tools/test-seat-check.mjs` → `ℹ tests 354`, `ℹ pass 333`, `ℹ fail 21` (Decision 3's
  count), for example case 180: `FAIL 5.3 /opt/limen-engine/research-agent/auth.json is root's link to
  /var/lib/limen-research-auth/research-agent.json: /opt/limen-engine/research-agent/auth.json is missing`.
- At `HEAD` (`d2860c87`) the layout tests fail too: `engineInstallAt` has no research fields and `storeLinks` two
  entries (not run here, as above).

## Deviations from the ticket

1. `treeOf` in `test/seat/engine-setup.test.ts` shows a link with its target instead of reading through it: without
   `--research` the research folder's `auth.json` leads to no file by design, and reading through it made 9 existing
   tests throw `ENOENT`.
2. `makeStores` checks every folder of stores before it makes any, so a refusal for the research folder leaves the
   agents' folder unmade too; for the agents' folder alone the checks and their order are as before.
3. `test/runtime/pi-stores.test.ts`: one comment only, "The two agent folders that root's install makes" became "The
   agent folders of the agents' account that root's install makes", since the install now makes three.
4. Tests beyond Change 5's list: the said lines, the no-uid `--research` line, a research folder left as it was without
   the flag, and the two exit-4 cases of the research folder.
5. `--research` before `--account` is a usage error (strict order), as "any other words exit 2" reads.
6. `RESEARCH_SETTING_SOURCES`'s comment: the previous run's reason ("the research account's own would be read from a
   home a question's answer can write") is in neither the ticket nor the inventory, so it now gives the ticket's reason
   and the fact that `[]` loads no settings file of the research account.
7. Review note 2, fixed by the main session (D-053 (2)): `docs/seat/README.md` → `## Research`, outside Change 4's
   `## Engine`, now says that root's engine install makes the research agent folder and, with `--research`, the store,
   and its install list gains step 3, the engine install with `--research`; `node --test test/references.test.ts
   test/structure.test.ts` → exit 0 (88/88).

## Unmeasured

- The real owner change to the research uid on the seat (the root branch of the D-251 test ran only as an ordinary
  account here) and the owner's login at step 8.2: `unmeasured`, no metric of `## Measurement` (M-01–M-14) covers a
  seat install; the check is `## Deployment` step 8.2.

## Open points

- Decision 3 (b): a seat check of the research folder's bridge settings beside the job's and the coordinator's
  (`seat-check.mjs:1843-1853`), for R-210, whose runner first reads the folder.
- B16's refusal while the research runner unit is active: R-210 (Out of scope, Decision 2).
- `test/runtime/pi-stores.test.ts` runs Pi's own store through the job's and the coordinator's links only; the research
  link is the same mechanism, and R-210, which runs Pi from `research-agent/`, may add it.
- Review note 3 (`review.md`): before step 8.2 `research-agent/auth.json` leads to no file, and no check follows the
  link; by design, since nothing runs from the folder before R-210, whose runner should refuse a missing research store
  before it starts Pi.
- `docs/jobs.md`, `docs/setup.md` and `docs/seat/agent-setup.md` name `install --account <agents>` only; still true,
  since the flag is optional.
