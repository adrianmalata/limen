<!-- PL: Ticket R-197 (A-111, D-248): setup roota i doctor dzwonka GitHub odrzucają Node roota w postaci, w jakiej
seat go ma od kroku 7.11 (dowiązanie `/usr/bin/node` do drzewa `/opt/node-v26.15.0-linux-x64`), bo sprawdzają `lstat`
zwykłego pliku i wersję główną dokładnie 24. Oba sprawdzenia mają iść za dowiązaniem, oceniać cel i każdy folder nad
nim oraz folder dowiązania, i przyjmować Node od `NODE_MAJOR` w górę; dokumentacja dzwonka opisuje układ seata. Stan:
zrobiony (tryb delegated, recenzja PASS w rundzie 1). -->

# R-197 The GitHub doorbell's setup and doctor accept root's Node as the seat holds it

## Problem

A-111 (medium, reliability), its Decision: "fix — R-197 (D-248)". Its Direction: "both checks follow a link to its
target and judge the target and every folder above its real path, as the coordinator's start tool and spawn judge
root's Node, and accept the Node version that `## System requirements` names for root; the doorbell's docs name the
seat's layout". D-248, quoted from `plan.md`: "No project on the seat uses the doorbell while D-113 keeps them paused,
so it blocks nothing and is no PATCH: it is stage 8's ticket R-197 (S, `delegated`, night), which also sets the
doorbell's docs that name Node 24 or the copied binary (`docs/seat/README.md` → GitHub doorbell, `docs/remote.md`;
R-193 Open point 3)."

Facts at the commit before this ticket:
1. Since a0.7.0's step 7.11 root's Node on the seat is the tree `/opt/node-v26.15.0-linux-x64`, root's and writable by
   no one else, with four links into it: `/usr/bin/node` and `/usr/local/bin/node` to its `bin/node`,
   `/usr/local/bin/npm` and `/usr/local/bin/npx` (`docs/seat/agent-setup.md` phase 4, set by R-193).
2. The doctor (`src/integrations/github-doctor.ts`, `checkRootInstall`) reports the row "root-owned Node 24
   interpreter" as passed only when `rootExecutable(seat.node)` holds, which begins with `lstat` and
   `entry.isFile()`, so a link fails, and when `node -p "process.versions.node.split('.')[0]"` prints exactly `24`;
   its fix text says "install a root-owned Node 24 binary at /usr/bin/node". `checkPollerService` reports "alternate
   Node path is not worker-controlled" for `/usr/local/bin/node` by the same `rootExecutable`, so the seat's link fails
   it too. `rootExecutable` compares the owner with uid 0 itself. `safeParents` walks the folders above the path's
   real path.
3. Root's setup (`seat/github-setup.ts`) refuses before any change with `requireRootFile(input, at(input, NODE),
   "root's Node", "install root's Node 24 at /usr/bin/node")`, whose `rootOnly` begins with `lstat` and returns "is no
   regular file" for a link. `requireKeySource` uses the same `rootOnly` and relies on that answer to refuse a key
   source that is a link, which must stay refused.
4. The rest of Limen judges root's Node by its real path: `rootOwnedProblem` (`src/platform/root-owned.ts`) takes
   `realpathSync(path)` and walks every folder above it, each root's and not writable by group or others, and
   `nodeWriter` (`src/runtime/engine.ts`) runs it on `process.execPath` before spawn and the coordinator's start.
5. `src/platform/requirements.ts` declares `NODE_MAJOR = 24`: Limen requires Node 24 or newer; `## System
   requirements` gives root 24, and 26 from step 7.11 (D-245).
6. The doorbell's docs name the old form: `docs/seat/README.md` → GitHub doorbell ("It needs root-owned Node 24 …";
   "Use a root-owned Node 24 binary source, not a symlink to `~overment/.nvm`"), and `docs/remote.md` (step 6 and the
   operator trial: "install root-owned Node 24 at `/usr/bin/node` and `/usr/local/bin/node`").

Rules: z. 31, T-12, T-01.

## Change

1. `src/integrations/github-doctor.ts`: the check of a root executable follows a link. A path passes when its real
   target is a regular file, root's, executable and not writable by group or others, with every folder above the real
   path root's and not writable by group or others; and, when the path is a link, the link is root's and the folder
   that holds it, and every folder above that folder's real path, is root's and not writable by group or others (a
   folder another account can write would let it point the link elsewhere). The Node row passes when that holds and
   the Node's major version is at least `NODE_MAJOR` (imported from `src/platform/requirements.ts`); its name and fix
   text name "24 or newer" by that constant and the layout of `docs/seat/agent-setup.md` phase 4, not a copied
   binary, and keep "never link to the worker's NVM home". The alternate Node row uses the same check, and its fix text
   names a link to root's Node or its removal. The release's `bin/limen` and Herdr keep their rows; they get the same
   link-following check, which their files, regular files today, pass as before.
2. `seat/github-setup.ts`: root's Node is judged as in Change 1 (a link is followed and the link's folder is judged
   too); its refusal names `install root's Node as docs/seat/agent-setup.md phase 4 says`. The key source is still
   refused when it is a link (`requireKeySource`), and the release's CLI keeps its check.
3. `docs/seat/README.md` → GitHub doorbell and `docs/remote.md` (both places of fact 6): root's Node as phase 4 of
   `docs/seat/agent-setup.md` installs it, a root-owned release tree linked from `/usr/bin/node` and
   `/usr/local/bin/node`, 24 or newer; never a link into a worker's home such as an NVM folder.
4. Tests, written first and failing before the change: `test/seat/github-setup.test.ts` (a `/usr/bin/node` that is a
   link into a root-owned tree passes the setup's check; a link whose target, a folder above the target, or the
   link's own folder another account can write is refused, naming the path; a key source that is a link is still
   refused) and `test/integrations/github-doctor.test.ts` (the Node row passes for a link into a root-owned tree of a
   Node of major `NODE_MAJOR` or newer, and fails for a major below it and for a link into a folder another account can
   write; the alternate Node row passes for such a link). Where the doctor compares an owner with uid 0, the check
   takes root's uid as a parameter, as the setup's `rootUid` does, so a test runs it on a fixture tree with the test's
   own uid as root's.

## Out of scope

- Any change of the poller's unit, the sudo policy, the release or Herdr's checks beyond following a link.
- The seat: the doorbell stays off while D-113 keeps the projects paused; no deployment step is added.

## Acceptance

- AC-1: `node --test test/seat/github-setup.test.ts` → exit 0.
- AC-2: `node --test test/integrations/github-doctor.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src/integrations/github-doctor.ts seat/github-setup.ts test/seat/github-setup.test.ts test/integrations/github-doctor.test.ts` → exit 0.
- AC-5: `git grep -n -e "Node 24 binary" -e "Node 24 at" -e "Node 24 interpreter" -e "root-owned Node 24" -- src/integrations/github-doctor.ts seat/github-setup.ts docs/seat/README.md docs/remote.md` → exit 1.
- AC-6 (judgment): no path the agents' account can write, the link's own folder included, lets a check pass (z. 14);
  a key source that is a link is still refused.

## Migration

None: the checks accept what they refused; no file on disk or command form changes.

## Risk

- A check that follows a link could pass a link another account can retarget: Change 1 judges the link's folder, as
  the CLI's row already judges `/usr/local/bin` (`checkRootInstall`), and AC-6 asks the reviewer to check it.

## Rollback

`git revert $(git log --format=%H --grep='^R-197:' adrian-rebuild)`.

## Decisions
