<!-- PL: Ticket R-151 (A-094, A-096, D-181, D-208): naprawa etapu 5 znaleziona przy wdrożeniu a0.5.2. Claude Code pod
bridge'em ma włączoną auto-pamięć: koordynatorzy scratcha i ledgera zapisali notatki w `~/.claude/projects/<cwd>/memory/`
konta agentów, a Claude Code ładuje `MEMORY.md` do każdej nowej sesji, więc model sam pisze trwałe instrukcje poza
plikami właściciela i opublikowaną kopią. Zmiana: Limen ustawia `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` koordynatorowi i
każdemu jobowi, a blok `coordinator` sprawdza zmienną i brak nowych plików pamięci. Stan: napisany 3.12 przez
`limen-rebuild-72`, gotowy dla `rebuild-implementer`; po nim tag a0.5.3. -->

# R-151 Claude Code's auto memory is off in every session of Limen

## Problem

Seen on the seat at a0.5.2 (`plan.md` → `## State` → "`limen-rebuild-72`", D-208): within 40 minutes the scratch
coordinator wrote `~/.claude/projects/-home-adrian-limen-scratch/memory/` with `MEMORY.md`,
`main-published-by-owner-channel.md` and `skip-review-when-evidence-is-proven.md`, and ledger's coordinator wrote
`~/.claude/projects/-home-adrian-ledger/memory/` with `MEMORY.md` and `limen-ts-deletion-leftover.md`, both in the
agents' account's home; the scratch coordinator told the owner it "saved to memory" a rule to skip a planned review
when its own evidence settles the result.

Facts at `cabafe9`:
1. Claude Code's documentation (Memory, https://code.claude.com/docs/en/memory.md): "To disable auto memory via
   environment variable, set `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`", and "While auto memory is on, the first 200 lines
   or 25KB of `MEMORY.md` … load at session start"; the settings key `autoMemoryEnabled` turns it off too, but the
   coordinator's bridge loads no settings source and a job's loads `["project"]` only (E-15, D-179 (3)), so only the
   environment reaches both.
2. Limen sets a job's engine environment from `JOB_SETS` and the coordinator's from `COORDINATOR_SETS`
   (`src/config.ts`), each with `DISABLE_UPDATES` "1" for Claude Code (D-017); neither sets
   `CLAUDE_CODE_DISABLE_AUTO_MEMORY`. Claude Code under the bridge gets that environment: block `coordinator`'s 5.20
   check passed "every process of a coordinator's scope has DISABLE_UPDATES=1" and the same for a running job.
3. A memory file is written by the model of a session, kept in the agents' home, and loaded into the next session of
   the same working directory, outside the owner files and the published copy that every prompt and setting comes from
   (A-094, A-096, D-181, R-133); a job's worktree is a working directory too, which `limen continue` reuses.

Rules: z. 14 and z. 15 (a guarantee in code, not prose; a model's own text is no instruction to a later session),
A-094, A-096, D-181, T-01, D-208.

## Change

1. `src/config.ts`: `CLAUDE_CODE_DISABLE_AUTO_MEMORY` with the value "1" in `JOB_SETS` and in `COORDINATOR_SETS`, each
   with its `carries` text (fact 1, 3); the registry's other lists that name the engine's names follow.
2. Tests first, failing at `cabafe9`: the environment of every job role and of the coordinator's start holds
   `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` over any value the spawner or the shell holds (`test/config.test.ts`,
   `test/seat/coordinator.test.ts`, `test/s1-spawn.test.ts`, whichever hold today's `DISABLE_UPDATES` cases).
3. `adrian-rebuild/tools/seat-check.mjs`, block `coordinator`: beside 5.20's `DISABLE_UPDATES` lines, "every process of
   <a coordinator's scope | a running job's scope> has CLAUDE_CODE_DISABLE_AUTO_MEMORY=1"; and a 5.3 line "no memory
   file of the agents' Claude Code changed since the newest coordinator start": no file below
   `~/.claude/projects/*/memory/` of the agents' account with a modification time after the newest registration's
   `startedAt`. Their tests in `adrian-rebuild/tools/test-seat-check.mjs`.
4. Docs: where a job's and the coordinator's environment is listed (`docs/jobs.md` → A job's environment,
   `docs/seat/README.md` or `docs/seat/agent-setup.md` where they name `DISABLE_UPDATES`), the new name beside it.

## Out of scope

- The memory folders already on the seat: a seat step of a0.5.3 (`plan.md` → `## Deployment`, D-208) moves them into
  root's snapshot and removes them.
- Claude Code's built-in plugin `cc-plugin-agents-md@builtin`, which reads `AGENTS.md` as project instructions when no
  `CLAUDE.md` is present (the same documentation page): whether it runs under the bridge's settings and doubles
  Limen's context message for a project with `AGENTS.md` alone is for R-144's contract test and the seat, an open
  point in `outcome.md`.

## Acceptance

- AC-1: `node --test test/config.test.ts` → exit 0.
- AC-2: `node --test test/seat/coordinator.test.ts` → exit 0.
- AC-3: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-151.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-151.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n -e 'CLAUDE_CODE_DISABLE_AUTO_MEMORY' -- src/config.ts` → exit 0 (exit 1 at `cabafe9`).

## Migration

No format on disk changes. On the seat: a0.5.3's deployment with the coordinators ended; root moves the agents'
memory folders into the snapshot of 0.1 and removes them; the coordinators started again; block `coordinator`.

## Risk

- A Claude Code release may rename the variable; block `coordinator`'s 5.3 line shows a memory file written after the
  start, and the type contract's next run is the place to pin it.

## Rollback

`git revert $(git log --format=%H --grep='^R-151:' adrian-rebuild --)`; on the seat, the deployment of a0.5.2.

## Decisions

None yet.
