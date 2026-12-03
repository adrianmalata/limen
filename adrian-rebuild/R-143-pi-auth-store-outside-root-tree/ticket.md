<!-- PL: Ticket R-143 (A-094, A-025, D-166, D-202): naprawa etapu 5 znaleziona przy wdrożeniu a0.5.0. Pi 1.5.1 przy
każdym odczycie swojego magazynu logowań `auth.json` zakłada blokadę `auth.json.lock` obok pliku, a katalogi agentów
w instalacji silnika należą tylko do roota, więc koordynator nie wysyła żadnej wiadomości (EACCES) i joby trafią na
to samo. Zmiana: `auth.json` w obu katalogach agentów to dowiązanie roota do pliku konta agentów poza drzewem silnika;
kontrole drzewa przyjmują dokładnie to dowiązanie. Stan: napisany 3.12 przy `cd70581` przez `limen-rebuild-70`,
gotowy do implementacji przez `rebuild-implementer`; po nim tag a0.5.1. -->

# R-143 Pi's store of logins lies outside root's engine tree, so the coordinator and jobs can lock it

## Problem

Seen on the seat at a0.5.0, step 5.4 (`plan.md` → `## State` → "`limen-rebuild-70`", D-202): both coordinators,
started with `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>`, print at start
`Error: models.json error: Availability refresh: EACCES: permission denied, mkdir
'/opt/limen-engine/coordinator-agent/auth.json.lock'`, and every message the owner sends ends with `Error: Credential
store read failed for pi-claude: EACCES: permission denied, mkdir '/opt/limen-engine/coordinator-agent/auth.json.lock'`;
no turn runs.

Facts at `cd70581`:
1. Pi 1.5.1 reads its store of logins through `FileAuthStorageBackend.withLock` (`pi@1.5.1/dist/core/auth-storage.js`,
   lines 63-79): it creates the file when missing, then takes `proper-lockfile`'s `lockSync` on it (line 51) for every
   read, also when it writes nothing. The lock is a folder `<file>.lock` made beside the file; Pi locks "the resolved
   file so symlinked aliases of auth.json share one lock" (line 50), so for a link the lock folder is made beside the
   link's target. The store's path is `<agent folder>/auth.json` (`pi@1.5.1/dist/core/agent-session-services.js`, line
   58), with no setting of its own.
2. Root's seat tool makes both agent folders in the engine's tree, each with the bridge's settings and an empty store
   `{}` (`seat/engine-setup.ts:398-408`, `makeAgentFolders`), makes the whole tree root's, writable by no one else
   (`:416-430`, `makeRootsAlone`), and checks it with the tree check (`:218`). D-166 assumed Pi only writes the store
   when it is missing (`src/platform/job-agent-folder.ts:28-29`, `AUTH_STORE`); the lock was not known.
3. The coordinator's start tool refuses an agent folder that is not root's alone with all it holds
   (`seat/coordinator.ts:266-277`, `checkAgentFolder` → `rootOwnedTreeProblem`), and the tree check follows a link
   below the folder and checks it at its target (`src/platform/root-owned.ts:160-171`), so a link to a file the
   agents' account owns is refused today.
4. A job runs Pi with the job agent folder (`src/platform/job-agent-folder.ts`, `jobAgentFolder`), made the same way,
   so its first model call meets the same refusal; `checkJobAgentFolder` (`:158-167`) checks the folder, the folders
   above it and the bridge's settings file, not every entry.
5. The bridge does not use the store's content for its provider: its provider's auth resolves to the dummy key
   `"not-used"` once Claude Code's own login exists (`bridge@5.0.3/src/native-provider.ts#L91-L99`), and Claude Code
   runs with its own login in the account's `~/.claude`.
6. The bridge reads `claude-bridge.json` from the agent folder at every query (`bridge@5.0.3/src/index.ts#L1092`,
   `loadConfig(cwd)`), so that file must stay where no job can write it (A-094); only the store may move.
7. Block `engine` of `adrian-rebuild/tools/seat-check.mjs` checks the engine's tree root's alone with links checked at
   their targets (`treeNotRootAlone`, `:918-938`) and both agent folders' settings.
8. The install takes no argument but `install` (`seat/engine-setup.ts:110-115`); the owner channel's and the egress
   installs take the account they serve as `--account <name>` (`docs/seat/README.md`).

Rules: z. 1 (a coordinator that cannot run a turn is a failure the deployment must not hide), A-094 and A-025 (what
a session loads stays root's), T-01, T-02, D-166, D-179 (2), D-202.

## Change

1. `src/platform/engine-install.ts`: the install module declares the folder of the agents' stores of logins outside
   the engine's tree, `/var/lib/limen-engine-auth`, and one store per agent folder in it, named after the folder
   (`pi-agent.json`, `coordinator-agent.json`), as paths of the install (`engineInstall()`), with the test knob of the
   install root (or one beside it) for the tests.
2. `seat/engine-setup.ts`:
   - `install --account <name>`: the account that runs the engine (the agents' account); a missing or extra argument
     is a usage error (exit 2), an account that does not exist or is root's is refused (exit 1);
   - it makes the stores' folder owned by that account, mode 0700, with every folder above it root's alone, and each
     store owned by it, mode 0600, holding `{}` when missing, kept as it is when present;
   - in each agent folder, `auth.json` is a link, root's, to that folder's store; the settings file stays a file
     there, root's alone;
   - the tree's check and `makeRootsAlone` leave that one link as it is: the check accepts, in each agent folder,
     exactly the entry `auth.json` as a link whose target is that folder's store, and nothing else;
   - `ENGINE_SETUP` and the usage line name `--account <agents>`; the header comment follows.
3. `src/platform/root-owned.ts` (or the agent folder module): the one place that says which link of an agent folder
   may lead outside root's alone, used by the install's check, the start tool's `checkAgentFolder` and the job's
   check, so no caller has its own exception.
4. `seat/coordinator.ts`: `checkAgentFolder` accepts that link and refuses any other entry that is not root's alone, as
   now.
5. `src/platform/job-agent-folder.ts`: the comment of `AUTH_STORE` says why the store is a link (Pi locks it at every
   read); a job's check needs no change unless the shared place of Change 3 is its natural home.
6. `adrian-rebuild/tools/seat-check.mjs`, block `engine`: the tree check accepts exactly that link with that target;
   a new check that each agent folder's `auth.json` is a link, root's, to its store, that the stores' folder is the
   agents' account's with mode 0700 and every folder above it root's alone; its tests in
   `adrian-rebuild/tools/test-seat-check.mjs`; the Polish summaries follow.
7. Tests first, each failing at `cd70581`: in `test/seat/engine-setup.test.ts` the install's layout (the link, its
   target, the folder's owner and mode, a present store kept, the refusals of `--account`); in
   `test/seat/coordinator.test.ts` a start that accepts the link and one that refuses a link of another name or with
   another target; in `test/platform/root-owned.test.ts` (or the module's own test) the one exception.
8. Docs: `docs/seat/agent-setup.md` (lines 138 and 278) and `docs/seat/README.md` → Engine name `--account` and the
   stores' folder, and why the store is outside the tree.

## Out of scope

- R-141 (Claude Code's native binary, stage 6): the install at a0.5.1 still leaves the placeholder, and root's hand
  link of D-199 (1) follows it.
- R-142 (Pi only on root's Node, stage 6).
- Any other write Pi may attempt in an agent folder once the store is readable (D-179 (2)): step 5.4 shows it on the
  seat; a new one is a fix of its own.

## Acceptance

- AC-1: `node --test test/seat/engine-setup.test.ts test/seat/coordinator.test.ts test/platform/root-owned.test.ts test/platform/engine-install.test.ts`
  → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-143.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-143.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'engine-setup.ts install --account' -- docs/seat/agent-setup.md` → exit 0 (exit 1 at `cd70581`).
- AC-7 (judgment): in each agent folder, `auth.json` is the only entry that leads outside root's alone, its target is
  that folder's store from the install module, and the install's check, the start tool's and block `engine`'s accept
  exactly that link: a link of another name, or `auth.json` with another target, is still refused.

## Migration

No format of a project changes. On the seat, after a0.5.1's deployment (0.2): root runs
`node /opt/limen/seat/engine-setup.ts install --account <agents>` again, then D-199 (1)'s hand link of Claude Code's
native binary until R-141, then block `engine`; then step 5.4 again. The install keeps the tree before it at
`/opt/limen-engine.previous`, so its rollback is that rename and a0.5.0's deployment.

## Risk

- The store's content becomes writable by the agents' account, so a job can write logins for any provider there. The
  coordinator's and the jobs' route is root's (`/etc/limen/coordinator-route.json`, the spawn's flags), the bridge
  ignores the store for its provider (fact 5), and `--offline` stops Pi's downloads; a stored login of another provider
  is used only by a session that switches to that provider.
- Once the store is readable, Pi may try another write in a root-owned agent folder (fact 2; D-179 (2)); the seat's
  next 5.4 shows it, and that is a fix of its own.
- Several jobs at once lock one store; `lockSync` retries ten times 20 ms (fact 1), and `maxJobs` is 1 by default.

## Rollback

`git revert $(git log --format=%H --grep='^R-143:' adrian-rebuild --)`; on the seat, the rename of
`/opt/limen-engine.previous` back and a0.5.0's deployment; `/var/lib/limen-engine-auth` may stay.

## Decisions

Settled when the ticket was written (2026-12-03, by day, `limen-rebuild-70`; the session's reading under D-183 and
D-186, each Adrian's to overturn):
1. A fix and a PATCH tag a0.5.1, not 0.7's rollback (D-202, after D-148; the projects stay paused, D-113).
2. Only the store moves: the bridge reads its settings file at every query (fact 6), so an agent folder the agents'
   account could write, even one made fresh per session, would let a job change the coordinator's Claude Code path
   mid-session (A-094).
3. The stores lie in a folder of their own outside the engine's tree and outside the agents' home, owned by the
   account, so block `engine`'s tree stays root's alone, and the path does not depend on the home's layout.
4. One store per agent folder, so a job's lock never waits on the coordinator's.
5. `--account <name>` as the owner channel's and the egress installs take it (fact 8), not a guess from the checkouts.
