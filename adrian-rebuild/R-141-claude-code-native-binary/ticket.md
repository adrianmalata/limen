<!-- PL: Ticket R-141 (D-178, D-199): instalacja silnika (`seat/engine-setup.ts`) z `--ignore-scripts` zostawia w
pakiecie Claude Code 500-bajtowy zastępnik `bin/claude.exe`, bo binarium natywne kopiuje dopiero skrypt `postinstall`,
którego root nie uruchamia. Przy a0.5.0 root podlinkował je ręcznie; ten ticket robi to w kodzie: po npm narzędzie
znajduje pakiet platformy hosta i linkuje jego `claude` w miejsce, które wskazuje `bin.claude`, a bez pakietu kończy
kodem 4. Stan: napisany 3.12 przez `limen-rebuild-74`; zrobiony w nocy 3–4.12 (Decyzja 1: jednorazowa porażka
niezwiązanego testu w pierwszej bramce zmierzona metodą D-133, znalezisko A-097 i ticket R-154; Decyzja 2: odchylenia
przyjęte po rundzie 1 recenzji), zamknięty. -->

# R-141 The engine install places Claude Code's native binary without its install script

## Problem

Seen on the seat at a0.5.0's step 5.3 (D-199, settled by the session under D-183 and D-186): block `engine` failed
"the Claude Code the install recorded prints its version as the agents' account". D-199 quoted: "npm's
`@anthropic-ai/claude-code` 2.1.335 installed with `--ignore-scripts` (`seat/engine-setup.ts`, `NPM_FLAGS`) keeps its
500-byte placeholder `bin/claude.exe`, which exits 1 with \"reinstall without --ignore-scripts / --omit=optional\",
since its `postinstall` (`install.cjs`) is what copies or hard-links the platform package's native binary over it; npm
did install `@anthropic-ai/claude-code-linux-x64` with its `claude` (420 MB), an optional dependency". "(1) The one-off
step: root hard-linked `claude-code-linux-x64/claude` over `claude-code/bin/claude.exe` in
`/opt/limen-engine/node_modules/@anthropic-ai/`, running no script, so R-049's guarantee (no package script runs as
root) holds; `--version` as the agents' account printed `2.1.335 (Claude Code)`, and block `engine` passed 13 of 13.
(2) R-141 … does the same in code: after npm, `engine-setup.ts` finds the platform package of the host (as
`install.cjs` maps platform and architecture), links or copies its binary over the placeholder `bin.claude` names, and
ends with exit 4 when there is none; still `--ignore-scripts`. Until R-141 is deployed, `engine-setup.ts install` (a
newer Claude Code, `docs/seat/agent-setup.md` step 4) brings the placeholder back, so it runs only with step (1) after
it."

Facts at `3cb3e0a` (gathered by the main session, D-161 (b)):
1. `seat/engine-setup.ts:66`: `NPM_FLAGS = ["--ignore-scripts", "--no-audit", "--no-fund"]`; both the first install
   (`npm install … @anthropic-ai/claude-code@latest`) and each next one (`npm ci`, then `npm install --save-exact
   @anthropic-ai/claude-code@latest`) run with them (`build`, `:257-293`).
2. `build` then runs `checkIntegrity`, `claudeCodeExecutable` (`:400-417`: the `claude` entry of the installed
   package.json's `bin`, inside the package, missing → exit 4), `checkClaudeCodeVersion`, `makeAgentFolders` (each
   agent folder's `claude-bridge.json` names that executable at its installed path), `makeRootsAlone` (`:531-544`:
   owner root, no group or others write, every file readable) and the root-owned tree check; a failure before the swap
   removes the staging tree and leaves the installed tree (`install`, `:203-253`).
3. `CLAUDE_CODE = { package: "@anthropic-ai/claude-code" }` (`src/platform/engine-install.ts:40`); no constant names a
   platform package.
4. The tests' fake npm (`test/seat/engine-setup.test.ts`, `unpack`, `:106-127`) gives Claude Code `bin: { claude:
   "cli.js" }` with a working file, so no test has the placeholder layout the seat has.
5. The root-owned tree check (`src/platform/root-owned.ts`) reads owners and modes; it has no rule on link counts, so a
   hard link inside the tree passes as any file does.
6. The platform package's name on the seat was `@anthropic-ai/claude-code-linux-x64` with its binary `claude` at the
   package's top (D-199): `<package>-<process.platform>-<process.arch>`. Claude Code's `install.cjs` is not vendored,
   and the ticket's API is `—`: the seat's block `engine` (step 5.3) is the check.

Rules: A-025 and R-049 (no package script runs as root), D-178 (3) and (4), T-01 (a missing part is an exit 4 that
names it, never a silent success), z. 2 (the tool's exit code, not its text, decides).

## Change

1. `seat/engine-setup.ts`, `build`: after npm and before `claudeCodeExecutable`, a step places the host's native
   binary: the platform package `${CLAUDE_CODE.package}-${process.platform}-${process.arch}` below the staging tree's
   `node_modules`, its file `claude`, hard-linked over the file that Claude Code's `bin.claude` names (a temp name in
   the same folder, then a rename over it, so the name never points at nothing). A missing platform package or binary
   ends the install with exit 4 naming the expected path ("report it in a ticket; <root> keeps the Claude Code it has"),
   before the swap, so the installed tree stays. npm keeps `--ignore-scripts`. One line in the tool's output names the
   binary placed. The header comment and `docs/seat/agent-setup.md` step 4 and `docs/seat/README.md` → Engine say so.
2. Tests first, failing at `3cb3e0a`, in `test/seat/engine-setup.test.ts`: the fake npm unpacks Claude Code as the
   seat's npm does (`bin: { claude: "bin/claude.exe" }`, a placeholder file) and the host's platform package with its
   `claude`; then (a) after a first install and after a next one, the file `bin.claude` names in the installed tree
   holds the platform binary's bytes and is root's alone; (b) a run with no platform package exits 4 naming its
   expected path, removes the staging tree and leaves the installed tree as it was; (c) npm still runs with
   `--ignore-scripts` (the existing test stays).

## Out of scope

- Claude Code's other platform variants (musl, `install.cjs`'s fallbacks): the seat is Ubuntu x64; another host gets
  exit 4 naming the package it looked for.
- `plan.md` → `## Deployment` 5.3's sentence on the hand link (the main session's, at the commit).
- Running the binary in a test: the fake binary is never executed.

## Acceptance

- AC-1: `node --test test/seat/engine-setup.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-141.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-141.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -e '--ignore-scripts' -- seat/engine-setup.ts` → exit 0 (the flag stays).
- AC-6 (judgment): no path of the change runs a package script or any program of the installed packages; a missing
  platform package or binary is exit 4 before the swap, never a tree with the placeholder.

## Migration

No format on disk changes. On the seat, step 5.3 after a0.6.0's deployment: `engine-setup.ts install --account
<agents>` with no hand link after it, then block `engine` (Claude Code's `--version` as the agents' account).

## Risk

- A Claude Code release that renames its platform package or its binary ends the install with exit 4 and keeps the
  installed tree; the seat keeps working on the Claude Code it has.
- A hard link fails across file systems; the staging tree holds both names, so it does not.

## Rollback

`git revert $(git log --format=%H --grep='^R-141:' adrian-rebuild --)`; on the seat, the deployment of the tag before,
and D-199 (1)'s hand link after each install.

## Decisions

- Decision 1 (2026-12-04, in the night, at `7c6f5d0`; settled by the session under D-183 and D-186, `plan.md` D-211):
  the main session's first gate (`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-141.gate`)
  exited 1, 2661 of 2662, on "ticket done closes the recorded tabs of the finished jobs of the ticket it closed and
  names each" (`test/cli/ticket.test.ts`: `[false, []]` for the two close lines and the fake Herdr's closes), a test
  that executes nothing this ticket changes. It is not rerun for a green result (D-029, z. 17); by D-133's method it is
  measured: `node --test --test-name-pattern="ticket done closes the recorded tabs" test/cli/ticket.test.ts` ten times
  on this ticket's tree → 10 of 10 pass, each about 1.9 s (the test's code is `HEAD`'s, so no separate run at `HEAD`).
  The failure is finding A-097 with the fix ticket R-154; this ticket's gate runs once more, and a failure of it is
  again a D-029 finding, which ends the night (the same step failed twice, z. 1). The second gate → exit 0, 2662/2662.
- Decision 2 (2026-12-04, in the night, review round 1: `PASS` with four notes, `review.md`; settled by the session
  under D-183 and D-186): the implementer's deviations are accepted: (1) `atomicLink` in `src/atomic-write.ts` with its
  tests, since T-25 (1)'s scan bans `link` and `rename` in `seat/` outside that module; (2) the placement right after
  `claudeCodeExecutable`, which reads and checks the file `bin.claude` names, still after npm and before the version
  check, the agent folders, the tree check and the swap; (3) the refusal of a target or binary that is no plain file
  of the staging tree at its own real path (A-025); (4) both places of `docs/seat/agent-setup.md` that the ticket's
  "step 4" fits. Note 3 (a double failure in `atomicLink`) needs no change, note 4 is rejected; no round of fixes.
