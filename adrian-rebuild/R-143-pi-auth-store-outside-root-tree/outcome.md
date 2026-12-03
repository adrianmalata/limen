<!-- PL: Wynik R-143 (szkic implementera, 3.12, przy `5af65f1`): `auth.json` w obu folderach agentów to dowiązanie
roota do magazynu logowań konta agentów w `/var/lib/limen-engine-auth` (0700, magazyny 0600, `{}` gdy brak, bez zmian
gdy są), a `engine-setup.ts install` bierze `--account <agents>`. Jedno miejsce (`storeLinks`
w `src/platform/job-agent-folder.ts`) mówi, które dowiązanie może wyjść poza drzewo roota; kontrola drzewa
(`rootOwnedTreeProblem`), narzędzie startu koordynatora i blok `engine` przyjmują dokładnie je. Testy zakresu, `tsc`,
Biome i `check.mjs` przechodzą; sesja główna: bramka 2556/2556, `fails-before.mjs` 42 z 97 padają przed zmianą;
recenzja PASS w rundzie 1, nieaktualne zdania w docs/setup.md i docs/jobs.md poprawione przez sesję główną. Stan:
zamknięty. -->

# R-143 outcome

## Done

1. Change 1, the install module (`src/platform/engine-install.ts`).
   - `EngineInstall` gains `stores`, `agentStore` and `coordinatorAgentStore`.
   - On the seat, `engineInstall()` gives `/var/lib/limen-engine-auth` with `pi-agent.json` and
     `coordinator-agent.json`, each named after its agent folder.
   - In test mode, the stores follow the install root's test knob: `LIMEN_ENGINE_DIR` gives the folder `<root>-auth`
     beside it (Deviation 2).
   - `engineInstallAt(root, stores)` takes the stores' folder. The seat tool lays out its staging tree with the
     folder it installs the stores in.
   - `ENGINE_SETUP` is now `node /opt/limen/seat/engine-setup.ts install --account <agents>`.
2. Change 3, the one place.
   - `storeLinks(install)` in `src/platform/job-agent-folder.ts` maps each agent folder's `auth.json` to that folder's
     store. It is the only definition of which link may lead outside root's alone.
   - `rootOwnedTreeProblem(folder, top, accepted)` in `src/platform/root-owned.ts` takes those links
     (`AcceptedLinks`). Its walk does not follow such a link when all three hold: the link is at a given path, root
     owns the link itself, and `readlink` gives exactly the given target.
   - Any other link is checked at its target, as before. That includes a link of another name to the store, and
     `auth.json` with another target.
   - The walk compares each given path by its folder's real path, as it names the entries it reads (Deviation 8).
3. Change 2, the seat tool (`seat/engine-setup.ts`).
   - Arguments: `install --account <name>` is the only form. Missing or extra words, or a name that is no system
     account name, exit 2 with the usage line.
   - Account checks: the account is looked up through `seat/accounts.ts`. One that does not exist, or one with uid 0,
     is refused with exit 1. A line with no uid exits 4. All three checks run before the lock and before npm.
   - Links: `makeAgentFolders` makes each `auth.json` as a link to its store, through `storeLinks`.
     `makeRootsAlone` makes each link root's and leaves it as it is, as it already did for every link.
   - Tree check: the check of the staging tree passes `storeLinks` of the staging layout.
   - Stores, made by `makeStores` after the build and the second running-job check, before the swap. A failure there
     removes the staging tree.
     - It refuses (exit 4) when a folder above the stores' folder is not root's alone, or when the stores' path is no
       folder.
     - Otherwise it makes the folder the account's, with mode 0700 and root's group (Deviation 1).
     - In that folder, each missing store is written as `{}`, the account's, with mode 0600. The write uses
       `atomicWrite` with `exclusive` and `owner`, so root never writes through a name the account controls.
     - A store that is already there is kept as it is.
   - The header comment and the usage line name `--account <agents>`.
4. Change 4: `seat/coordinator.ts`'s `checkAgentFolder(install, retry)` passes `storeLinks(install)`. Any other entry
   that is not root's alone is still refused with `COORDINATOR_AGENT_FOLDER`.
5. Change 5: the comment of `AUTH_STORE` says why the store is a link: Pi 1.5.1 locks it at every read, beside the file
   a link names, and only the store moves (A-094). The module's header names the link too. The job's check is
   unchanged, since it reads only the folder and its settings file.
6. Change 6, block `engine` of `adrian-rebuild/tools/seat-check.mjs`.
   - `treeNotRootAlone` accepts exactly root's link at each `storeLinks` path with its target.
   - New check, one per agent folder: `5.3 <folder>/auth.json is root's link to <store>`.
   - New check: `5.3 /var/lib/limen-engine-auth is the agents' account's with mode 0700, below folders root's alone`.
   - `test-seat-check.mjs`: the passing seat holds the links and the stores. Seven new cases each break one thing:
     a link of another name, a link with another target, a link owned by the agents, a plain file, the stores' mode,
     the stores' owner, and the folder above the stores.
   - Both Polish summaries follow.
7. Change 7, tests (each file fails at `HEAD`; see Fails before).
   - `test/platform/engine-install.test.ts`: the stores' paths on the seat, under the test knob, and below another
     root.
   - `test/platform/root-owned.test.ts`: four tests of the exception.
     - The given link is accepted, though its target is not root's alone.
     - A link of another name is checked at its target.
     - The given path with another target is checked at that target.
     - A path through a link to its folder is accepted.
   - `test/platform/job-agent-folder.test.ts` (new, the module's own test): `storeLinks` gives exactly the two links.
   - `test/seat/coordinator.test.ts`: a start that accepts the link. Two refusals: a link of another name, and
     `auth.json` to the job's store.
   - `test/seat/engine-setup.test.ts`, the install's layout:
     - the links, root's, with their targets;
     - the stores' folder and the stores' owner, mode and content;
     - a present store is kept.
   - `test/seat/engine-setup.test.ts`, the refusals:
     - the usage words, a missing account and root's account;
     - a line with no uid;
     - a file at the stores' path;
     - a folder above the stores that others can write.
8. Change 8, docs.
   - `docs/seat/agent-setup.md:138` names `install --account $WORKER`, the stores, and why the store lies outside the
     tree. Line 278 (Upgrade 4) names the same command and says the stores are kept.
   - `docs/seat/README.md` → Engine names the command with `<agents>` and its exit 2 and exit 1 refusals. It describes
     the links, the stores' folder and modes, and why only the store moves. Its "When it fails" list gains the two
     stores failures.

## Proof

Each command was run from the repository root on the final tree.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/seat/engine-setup.test.ts test/seat/coordinator.test.ts test/platform/root-owned.test.ts test/platform/engine-install.test.ts` | 0 | 96 / 96 |
| `node --test test/platform/job-agent-folder.test.ts` | 0 | 1 / 1 |
| AC-2 `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 271 / 271 |
| `node --test test/structure.test.ts test/references.test.ts test/registry.test.ts test/config.test.ts test/runtime/engine.test.ts test/platform/requirements.test.ts test/s1-spawn.test.ts test/seat/accounts.test.ts test/cli/continue.test.ts test/cli/init.test.ts test/job/spawning.test.ts test/group-extensions.test.ts` | 0 | 244 / 244 |
| AC-3 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-143.fails` | 0 | 97 run at `HEAD`, 42 fail |
| `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings .` | 0 | 394 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 38 files |
| AC-5 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| AC-6 `git grep -n -e 'engine-setup.ts install --account' -- docs/seat/agent-setup.md` | 0 | lines 138 and 278 |

The main session's runs on the same tree: AC-4, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-143.gate` → exit 0, 2556 / 2556 (556.6 s); AC-3 again → exit 0, 97 run at `HEAD`, 42
fail, as above. After review round 1 the main session changed only `docs/setup.md` and `docs/jobs.md` (Open point 1).

A mutation check of block `engine`: with `storeLink` in `seat-check.mjs` returning false,
`node --test adrian-rebuild/tools/test-seat-check.mjs` gives 19 failures. They are the engine block's passing seat and
its cases. With the function restored, the run passes 271 / 271.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-143.fails` gives exit 0. It ran the
five new and changed test files at `HEAD` `5af65f1`, whose code is that of `cd70581`. Result: tests 97, pass 55,
fail 42, ending with "fail at HEAD (exit 1)".

Failing on their mechanism:

- `test/platform/engine-install.test.ts`: the three path tests. `engineInstall()` has no `stores`, `agentStore` or
  `coordinatorAgentStore`. Example: `actual: { root: '/opt/limen-engine', … coordinatorAgentFolder:
  '/opt/limen-engine/coordinator-agent' }`, where `expected` also holds `stores: '/var/lib/limen-engine-auth'`.
- `test/platform/root-owned.test.ts`: the test that accepts the link, and the test of a path through a link. The walk
  follows the link and names the store:
  ```
  ✖ D-202: a link below the folder at a path the check is given, naming exactly the target given with it, is accepted as it is, though its target is not root's alone
    actual: { kind: 'writable', part: '…/stores/agent.json', text: '…/stores/agent.json is writable by its group or by others (mode 666)' }
    expected: undefined
  ```
- `test/platform/job-agent-folder.test.ts` fails on load: `SyntaxError: The requested module
  '../../src/platform/job-agent-folder.ts' does not provide an export named 'storeLinks'`.
- `test/seat/engine-setup.test.ts`: every test fails. The tool at `HEAD` takes `install` alone, so
  `install --account agents` exits 2, for example:
  ```
  ✖ a folder above the stores of logins that others can write ends the install with exit 4 naming it, before the swap
    AssertionError [ERR_ASSERTION]: usage: node /opt/limen/seat/engine-setup.ts install (given: install --account agents)
    actual: [ 2, false, false, false ]
    expected: [ 4, false, false, false ]
  ```
- `test/seat/coordinator.test.ts`: the three new tests fail at their setup. The install module declares no store, so
  `mkdir(install.stores)` throws `TypeError [ERR_INVALID_ARG_TYPE]: The "path" argument must be of type string …
  Received undefined`.

Guards that pass at `HEAD` by design, since `HEAD` follows every link:

- In `root-owned.test.ts`, the two tests that check a link of another name, and the given path with another target,
  at the target.
- The two coordinator refusals would pass at `HEAD` for the same reason. They fail there only because no store path
  exists.

The implementer's own run before any source change, with the tests above in place, showed the same failures:
`node --test test/platform/engine-install.test.ts test/platform/root-owned.test.ts
test/platform/job-agent-folder.test.ts` gave tests 28, fail 6. The seat tests showed every engine-setup test at exit
2, and the three coordinator tests with `TypeError … Received undefined`.

## Deviations from the ticket

1. The group of the stores' folder and of each store is root's (`rootGid`), not the account's primary group.
   - The seat's one account lookup (`seat/accounts.ts`, `AccountEntry`) gives no gid. Adding one would change that
     module and its test, which `## Change` does not name.
   - With modes 0700 and 0600, no group reads either.
2. In test mode the stores' folder derives from the existing knob `LIMEN_ENGINE_DIR`: `<root>-auth` beside it, through
   the default of `engineInstallAt`'s second parameter. No new knob was added, and `src/config.ts`'s description of
   `LIMEN_ENGINE_DIR` was left as it was.
3. `test/platform/job-agent-folder.test.ts` is a new file, the module's own test, which Change 7 allows. AC-1's command
   does not name it.
4. The ticket names two refusals of `--account`; three more failure paths were added, each with a test.
   - A name that is no system account name exits 2, as the alerts and egress installs do.
   - A password line with no uid exits 4, as egress does.
   - A stores' path that is no folder exits 4.
5. The stores are made after the build and the second running-job check, just before the swap.
   - A refusal at either check therefore leaves no store behind.
   - A failure while making them removes the staging tree, as every failure before the swap does.
6. Existing tests changed beyond the new ones.
   - The engine-setup fixture's password file gains root's line, whose home lies in the fixture, since the
     running-job check reads every home's registry.
   - The agents' uid is the test's own, or nobody's when the tests run as root.
   - The fixture gains a `lib/` folder that stands for `/var/lib`.
   - `input()` passes `--account agents` and `stores`.
   - "every entry of the installed tree is owned by root, …" counts only a link's owner, since a link has no mode of
     its own.
   - The usage test checks six word lists.
7. The `ENGINE_SETUP` text, with the placeholder `<agents>`, is in the seat tool's `next` lines also after the account
   is known. The ticket asks only that `ENGINE_SETUP` and the usage name `--account <agents>` (Open point 4).
8. `rootOwnedTreeProblem` resolves each accepted link's folder by its real path before the walk. Without that, a path
   through a link would fail safe: refused, never accepted. A test shows it.

## Unmeasured

None of M-01–M-13 measures this change. Whether Pi on the seat takes its lock through the link, and so whether a
coordinator turn and a job's first model call run, is shown by the Migration's seat steps: 5.3, block `engine`, then
5.4. A further write Pi may try in a root-owned agent folder (Risk 2, D-179 (2)) shows there too. It is a fix of its
own.

## Open points

1. Closed by the main session after review round 1 (note 4): other docs described the old install.
   - `docs/jobs.md:248` still says the job agent folder holds "an empty `auth.json` (`{}`, as Pi writes it when it is
     missing)".
   - `docs/setup.md:119`, `:159` and `:160` name `node /opt/limen/seat/engine-setup.ts install` without `--account`.
   - Both now name `--account <agents>`, the coordinator folder's one accepted link and the job folder's link to
     `/var/lib/limen-engine-auth/pi-agent.json`.
2. `seat/accounts.ts`'s header lists the tools that share the lookup; `seat/engine-setup.ts` now uses it too.
3. `src/config.ts`'s `LIMEN_ENGINE_DIR` description does not say that the stores lie beside the folder in test mode.
4. The seat tool's `next` lines could name the account it was given, as egress's `again` does. That would thread the
   account through every function that names `ENGINE_SETUP`.
5. The code checks of the install and the start tool still treat `auth.json` linked to a target that is root's alone
   as they did before: they check it at its target and pass it (Change 4: "as now"). Only block `engine`'s new check
   fails it.
   - Pi would then fail on the lock with `EACCES`, as at a0.5.0.
   - A link to a target that is not root's alone is refused by all three checks.
6. When the tests run as an ordinary user, the fixture's agents' uid equals the uid that stands for root's. The
   stores' owner assertions then cannot tell the two apart; the modes 0700 and 0600 do. As root (uid 0) they can.
7. Review round 1, note 2 (no change, D-092): the start tool passes both entries of `storeLinks`, not only the
   coordinator folder's own; a link root itself put in the coordinator folder to the job folder's store would pass its
   walk. Only root writes either folder, so nothing is exposed; passing the one entry would be one step narrower, for
   the ticket that next changes `checkAgentFolder` (R-142 touches the start tool).
8. Review round 1, note 3 (no change, D-092): the refusal of a folder above `/var/lib/limen-engine-auth` that others
   can write comes after npm's build, which it then wastes; the check could run beside the account's lookup, before
   the lock. It leaves no trace either way.
