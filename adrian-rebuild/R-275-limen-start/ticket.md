<!-- PL: Ticket R-275 (etap 10, z D-300): krótkie polecenie `limen start <folder projektu>` uruchamia koordynatora zamiast
`/usr/bin/node /opt/limen/seat/coordinator.ts start <folder projektu>`. Polecenie tylko przekazuje start narzędziu roota
na Node roota, więc wszystkie kontrole zostają w jednym miejscu, a długa forma działa dalej. Stan: napisany 22.12. -->

# R-275 `limen start <project folder>` starts a project's coordinator
Vision: V-7

## Problem

- D-300 (Adrian, 2026-12-22): "skróć uruchomienie z `/usr/bin/node /opt/limen/seat/coordinator.ts start
  <folder projektu>` do `limen start <folder projektu>`" (his example named a project's folder on the seat).
- The long form exists because the tool refuses a Node that is not root's alone (D-201): `bin/limen` runs on the first
  `node` of the caller's `PATH`, which in the agents' login shell is the account's own, so a coordinator run in that
  process would end in `ENGINE_UNSAFE`.
- Every hint that tells how to start a coordinator takes its text from `COORDINATOR_START`
  (`src/runtime/coordinator-registration.ts`), and the documents write the long form.

## Change

1. A public command `start` of the object `project` in `src/registry.ts`, with one required argument, the project folder:
   it runs `seat/coordinator.ts start <folder>` of its own Limen package on root's Node (`ROOT_NODE`, by its absolute
   path), on the caller's terminal, and adds no check of its own. The tool's process stays the registered one.
2. Its exit code is the tool's, and exactly one final line ends a failure (T-02): what the tool printed is not printed
   again. A root's Node that is missing refuses with exit 4, naming it.
3. A signal to the pane reaches Pi as with the long form, and no process of the coordinator outlives its end because of the
   added parent.
4. `COORDINATOR_START` becomes `limen start`, so every hint and refusal names the short form; the tool's own usage line
   too. The long form keeps working and is written once, in `docs/seat/README.md` (Coordinator), as the way to start
   without a `limen` on `PATH`.
5. The documents name the short form: `README.md`, `docs/setup.md`, `docs/groups.md`, `docs/commands.md`,
   `docs/seat/README.md`, `docs/seat/agent-setup.md`, and the help. `SECURITY.md` (Registered coordinator, Root-owned
   code) says what the short form trusts: the caller's `PATH` finds `limen` and its first Node, the accepted risk of the
   account's shell start-up files (A-025), while the coordinator itself runs only on root's Node and root's release.

## Out of scope

- A default folder, several projects at once, a start from outside the pane, any change of the tool's checks.

## Acceptance

- AC-1: `node --test test/seat/coordinator.test.ts test/registry.test.ts test/help.test.ts` → exit 0.
- AC-2: `node --test test/runtime/coordinator-registration.test.ts test/bin/limen-group-fixture.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `git grep -n -F 'seat/coordinator.ts start' -- README.md docs/setup.md docs/groups.md docs/seat/agent-setup.md` →
  exit 1 (no match).
- AC-5 (judgment): a test runs `limen start` with a stand-in for root's Node that records its arguments and exits with a
  given code, and shows the same arguments as the long form, the same exit code and one final line; it fails before the
  change. A test shows the refusal without root's Node.

## Migration

None: the long form keeps working.

## Risk

- A parent between the pane and the tool: a signal that ends it alone would leave Pi running, still registered; Change 3
  and its test cover it.

## Rollback

`git revert $(git log --format=%H --grep='^R-275:' limen-a1.1.0 --)`.

## Decisions

- 2026-12-22, Decision 1 (settled under D-183 from D-201, T-25; Adrian's to overturn): the command starts the tool on root's
  Node instead of running it in its own process, so D-201's check stays true and the checks stay in one module.
- 2026-12-22, Decision 2 (settled under D-183 from T-02, T-37 and R-225 Decision 4; Adrian's to overturn): a Pi that exits by
  itself with 1 to 125 gives that code with no final line, in both forms, as R-225 decided: it is Pi's own end, no failure
  of Limen's. Change 2's "exactly one final line ends a failure" is about the failures of `limen` and of the tool. The tool's
  success line and its `next`, which the implementer added in both forms, follow T-02 and T-37 for a registry command.
