<!-- PL: Ticket R-209 (etap 8, część podziału R-201 według D-255 (1)): instalacja silnika przez roota
(`seat/engine-setup.ts`) zawsze buduje w drzewie folder agenta `research-agent/` z ustawieniami bridge'a bez źródeł
ustawień i linkiem `auth.json` do magazynu loginów poza drzewem; z flagą `--research <konto>` zakłada folder magazynów
konta research (jego, 0700, magazyn 0600). Odmawia konta research równego kontu agentów albo roota. Uruchamianie
pytania (R-210) i logowanie Adriana w kroku 8.2 są poza zakresem. Stan: napisany 10.12; w nocy dwa domyślne
rozstrzygnięcia (fikstura testu seat-check i szew zmiany właściciela magazynu w testach), w toku. -->

# R-209 Root's engine install gives the research account an agent folder and a store of logins

## Problem

- D-251 (8) (plan, settled under D-183): "**Engine and login.** A `--research <account>` flag of
  `seat/engine-setup.ts` (T-25); Adrian logs in at step 8.2. The one provider is the Max subscription (the rebuild
  prompt), so research spends the shared window."
- D-255 (1) (plan, settled under D-183): "R-209 (S, no dependency) root's engine install gives the research account an
  agent folder and a store of logins (`seat/engine-setup.ts --research`, D-251 (8))"; (2): the choices B1–B18 of
  `evidence/inventories/R-201.md` §4(b) as it recommends. B16, quoted: "Always build `research-agent/` with
  `claude-bridge.json` (settings sources `[]`). `--research <account>` makes a separate store folder owned by that
  account (0700, store 0600); a run without the flag keeps it. Refuse a research account that is the agents' account
  or root's. Refuse while the runner unit is active (`systemctl is-active`, reading 3 and 4 as inactive, E-18)."
- G2 (B2c): "A separate research account has an open network and its own Claude login, no access to the repos or the
  agents' home". T-25: one module owns one rule.
- D-202: Pi's store of logins in each agent folder is root's link to a store outside the tree, the account's, "since
  Pi locks its store at every read".
- Engine facts, quoted from the vendored code:
  - Pi 1.5.1, `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/auth-storage.js` lines 31 and 49-51: the
    store is `join(getAgentDir(), "auth.json")`, and "Lock the resolved file so symlinked aliases of auth.json share
    one lock (#11655)." `return lockfile.lockSync(path);`, so the folder of the resolved store must be one the running
    account writes (D-202).
  - Bridge 5.0.3, `adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz` (`package/src/config.ts`,
    `legacyFileConfig`): "Legacy files nest provider options under `provider` […] Nested wins when a file carries both
    shapes for one key." `const provider = { ...flat.provider, ...asRecord(raw.provider) }`: the shape
    `bridgeSettings` writes (`src/platform/job-agent-folder.ts:53-61`, `bridgeSettings` at `:58`).
- Facts at `d2860c87`:
  1. `seat/engine-setup.ts` (705 lines): `accountArgument` (`:179-193`) takes exactly `install --account <name>`, any
     other words exit 2 with the usage; `agentsAccount` (`:199-218`) refuses a name the password file lacks and uid 0
     (exit 1), a line with no uid exit 4; `makeAgentFolders` (`:545-556`) makes the job and the coordinator agent
     folders, each with `claude-bridge.json` (`bridgeSettings`) and, for each `storeLinks` entry, the link; `makeStores`
     (`:567-596`) checks the folders above the stores are root's alone (exit 4), makes the stores folder the account's
     with mode 0700 and each store `{}` with mode 0600 when missing (`madeStore`, exclusive), keeping one that is
     there, and says each in a line; the tree check takes `storeLinks(laidOut)` (`:304`). `EngineInput` (`:107`)
     carries the paths a test replaces.
  2. `src/platform/engine-install.ts`: `STORES = "/var/lib/limen-engine-auth"` (`:51`), a test's stores beside its
     root (`BESIDE_ROOT`, `:53`); folder names `pi-agent` and `coordinator-agent` (`:59`, `:64`); `EngineInstall`
     (`:86-97`); `engineInstallAt(root, stores)` (`:109-123`); `ENGINE_SETUP`, the usage that refusals name (`:72`).
  3. `src/platform/job-agent-folder.ts`: `JOB_SETTING_SOURCES = ["project"]` (`:45`), `COORDINATOR_SETTING_SOURCES =
     []` (`:51`); `storeLinks` (`:75-80`), "The one place that says which they are": root's install makes the links,
     and its tree check and the coordinator's start accept exactly these (`src/platform/root-owned.ts`).
  4. `docs/seat/README.md` `## Engine` (`:26-34`) names only `install --account <agents>`.
  5. No research runner unit exists yet: it is R-210's (D-255 (1)), so no research run can be active at this commit.

## Change

1. **Layout** (`src/platform/engine-install.ts`): the install gains a research agent folder `research-agent` below
   the root, a folder of the research account's stores outside the tree (`/var/lib/limen-research-auth` on the seat; a
   test's beside its root, as its agents' stores are), and in it the store `research-agent.json`. `EngineInstall` and
   `engineInstallAt` carry the three paths; `ENGINE_SETUP`'s usage names the flag as optional.
2. **Links** (`src/platform/job-agent-folder.ts`): `storeLinks` gains the research agent folder's `auth.json` → its
   store; the research folder's settings name no source, as the coordinator's (B16: it runs in no project checkout).
3. **Tool** (`seat/engine-setup.ts`):
   - Words: `install --account <agents>` or `install --account <agents> --research <research>`; any other words exit
     2 with the usage, which names both forms.
   - `--research` names an account the password file holds, refused with exit 1 when it is root's (uid 0) or the
     agents' account (the same name or the same uid), with a message that says why the two accounts differ (B2c);
     a line with no uid exits 4, as for `--account`. All before npm runs.
   - Every run builds `research-agent/` in the staging tree with `claude-bridge.json` and the `auth.json` link, so a
     run without the flag keeps the folder the runner of R-210 needs.
   - With `--research`, the stores step also makes the research stores folder that account's with mode 0700, below
     folders root's alone (exit 4 otherwise, as for the agents' stores), and its store `{}` with mode 0600 when missing,
     kept when there, each said in a line; without the flag it makes and changes nothing there.
   - The file's header comment and its usage lines say so.
4. **Docs** (`docs/seat/README.md` → `## Engine`): the flag, the research agent folder and the research stores folder,
   the refusals, and that Adrian logs the research account in at step 8.2.
5. **Tests** (`test/seat/engine-setup.test.ts`, and the layout's tests where they list the folders or the links):
   - each install builds `research-agent/` with settings that name no source and `auth.json` linked to the research
     store;
   - `--research` makes the research stores folder the research account's with mode 0700 and the store `{}` with mode
     0600; a next install with the flag keeps a store that is there; an install without the flag makes no research
     stores folder;
   - `--research` naming root's account, the agents' account, or an account the password file lacks exits 1 before
     npm runs; `--research` with no name or with words after it exits 2 with the usage.
6. **Seat check's fixture** (`adrian-rebuild/tools/test-seat-check.mjs`, Decision 3): `engineTree` also builds
   `research-agent/` with its `claude-bridge.json` and root's link `auth.json` to the research store, since
   `adrian-rebuild/tools/seat-check.mjs` takes its 5.3 link checks from `storeLinks` and needs no change; the file's
   Polish summary follows.

## Out of scope

- B16's "Refuse while the runner unit is active": the unit and its name are R-210's, so the refusal comes with it
  (no research run exists at this commit, fact 5).
- The runner, its sandbox, `CLAUDE_CONFIG_DIR` and the research environment (R-210); the login itself (Adrian, step
  8.2).
- Any change of the job's or the coordinator's agent folder or stores.

## Acceptance

- AC-1: `node --test test/seat/engine-setup.test.ts` → exit 0.
- AC-2: `node --test test/platform/engine-install.test.ts test/platform/job-agent-folder.test.ts test/seat/coordinator.test.ts test/runtime/pi-stores.test.ts` → exit 0.
- AC-3: `node --test test/runtime/engine.test.ts test/platform/requirements.test.ts test/cli/init.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat/engine-setup.ts src/platform/engine-install.ts src/platform/job-agent-folder.ts test/seat/engine-setup.test.ts test/platform/engine-install.test.ts test/platform/job-agent-folder.test.ts` → exit 0.
- AC-6: `git grep -n "research" -- seat/engine-setup.ts src/platform/engine-install.ts src/platform/job-agent-folder.ts` → exit 0, each of the three files among the matches (exit 1 at `d2860c87`).
- AC-7 (judgment): the research account's store and folder are that account's alone, the tree stays root's alone with
  exactly the links `storeLinks` names, and nothing of the job's or the coordinator's folders or stores changes.
- AC-8: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0 (Decision 3; the gate does not run it).

## Migration

None in a project: no format of `spec/` or `.limen/` changes. On the seat, the next install builds `research-agent/`
in the tree; the research stores folder appears only when root runs the tool with `--research` (step 8.2).

## Risk

- The research account's store folder lies outside every home, as the agents' stores do; the account can write only
  its own folder (mode 0700), and the tree check accepts the one link into it.

## Rollback

`git revert $(git log --format=%H --grep='^R-209:' adrian-rebuild)`; on the seat, the next install without the change
leaves `/var/lib/limen-research-auth` in place, which root may remove by hand.

## Decisions

Settled by `limen-rebuild-105` under D-183 and D-186, each Adrian's to overturn (2026-12-10):
1. The research stores folder is `/var/lib/limen-research-auth`, beside `/var/lib/limen-engine-auth`, a folder of its
   own since the agents' stores folder is the agents' account's with mode 0700 (fact 1; inventory §1.2).
2. B16's refusal while the runner is active goes to R-210 (Out of scope), since the unit it asks about is R-210's.

Night defaults, for Adrian to confirm in the morning (night run of 2026-12-10/11, settled under D-183 and D-186 and
D-054 (2) (b), on the first implementer's `BLOCKED`):
3. Change 2's third `storeLinks` entry makes 21 cases of `adrian-rebuild/tools/test-seat-check.mjs` fail (840 tools
   tests, 819 pass): `seat-check.mjs:157` takes `STORE_LINKS` from `storeLinks(ENGINE)`, `storeChecks` (`:1873`) runs
   one 5.3 check per link, and the fixture's `engineTree` makes only the two older links. Option (a) of three: the
   ticket's commit changes only that fixture (Change 6, AC-8), so every tools test passes at the commit and the seat
   check keeps one list of links (T-25), as R-150's Decision 1 did for its 5.19 case. Rejected: (b) a seat check of the
   research folder's settings beside the job's and the coordinator's (`seat-check.mjs:1843-1853`), past the ticket's
   scope while nothing on the seat runs from that folder yet; it goes to `outcome.md` → Open points, for R-210, whose
   runner first reads it; (c) a second list of links for the research folder, against Change 2 and T-25.
4. The tests run as an ordinary account, which cannot give a file to another uid, while the research account must
   differ from the agents' (whose fixture uid is the test's own). `EngineInput` gains a seam beside its `move` and
   `run`, through which every change of a store's owner goes (the agents' and the research account's): on the seat it
   takes the uid unchanged; the fixture records each path and uid and gives its own uid unless it runs as root. The
   store's owner is still set inside `atomicWrite`, before the file gets its name. The research test asserts the
   modes (0700, 0600), the `{}` content, and that the tool asked for the research account's uid for exactly the
   research stores folder and its store; as root it also asserts the owner.
