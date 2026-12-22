<!-- PL: Wynik R-275 (szkic wykonawcy, 22.12): `limen start <folder projektu>` oddaje swój proces narzędziu startu roota
uruchomionemu na Node roota, więc nie ma dodatkowego procesu nadrzędnego, a sygnały, kod wyjścia i końcowa linia są takie
jak w długiej formie. Podpowiedzi i dokumenty podają krótką formę, a `seat/deploy.ts` długą, gdy wdrożone wydanie nie ma
jeszcze tego polecenia. Start w prawdziwym panelu Herdr potwierdził krok 10.3 (22.12). -->

# R-275 outcome

## What was done

1. **The command** (Change 1): the registry entry `start` of the object `project`, with one required argument shown as
   `<project folder>`; its adapter `src/commands/start.ts` calls `startCoordinator` (`src/runtime/coordinator-start.ts`).
   That runs `<this package>/seat/coordinator.ts start <folder as given>` with root's Node.
2. **No added parent** (Changes 2 and 3): the command does not start the tool as a child. It replaces its own process with
   root's Node by `process.execve` (in Node since 22.15; `limen` needs 24). The tool keeps the pid the pane's shell
   started, its terminal, folder and environment. So a signal reaches the tool as in the long form, nothing of `limen` is
   left to outlive the coordinator or to be killed alone, the registered process is the tool's, and `src/main.ts` can
   print nothing after it.
3. **Root's Node missing** (Change 2): `ENGINE_MISSING`, exit 4, naming the path and the reason, also when the account
   cannot run the file. It is the command's only check. A root's Node that the system cannot run as a program ends with
   `STEP_FAILED`, exit 4; `bin/limen` drops Node's warning that `process.execve` is experimental, which would otherwise
   follow the final line there.
4. **The hints** (Change 4): `COORDINATOR_START` is `limen start`, the tool's usage line too. Where the tool's step is
   exactly a start, `next` now holds it (deviation 1).
5. **The success line**: a Pi that exits 0 ends the tool with T-02's line of class `ok` on stdout (deviation 2).
6. **`seat/deploy.ts`** names `limen start` only when the release it just deployed holds `src/commands/start.ts`, and else
   the start tool by its path: step 10.5 returns to a1.0.1, where `limen start` is an unknown command.
7. **The test knob** `LIMEN_ROOT_NODE` (`src/config.ts`, read by `rootNode` of `src/platform/engine-install.ts`) gives a
   test its stand-in for root's Node; root's release ignores it, as every knob (T-03, A-119).
8. **The documents** (Change 5): the six files of the ticket, the help and the generated sections of `docs/commands.md`
   (`test/rewrite-doc-sections.ts`) name the short form; the long form stands once, in `docs/seat/README.md`
   (Coordinator). `SECURITY.md` says what the short form trusts.
9. **The registry's refusals**: `start` declares none. Its own path throws no refusal, and the tool's stay in
   `START_ENTRY`, as `github work` names only its own codes and not spawn's.

## Proof

From the repository root, on Node 26.13.1 (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/seat/coordinator.test.ts test/registry.test.ts test/help.test.ts` → exit 0; tests 105, pass 105.
- AC-2 `node --test test/runtime/coordinator-registration.test.ts test/bin/limen-group-fixture.test.ts` → exit 0; tests
  19, pass 19.
- AC-3 `npx tsc --noEmit` → exit 0.
- AC-4 `git grep -n -F 'seat/coordinator.ts start' -- README.md docs/setup.md docs/groups.md docs/seat/agent-setup.md` →
  exit 1, no match.
- AC-5 `test/cli/start.test.ts`, 5 tests: the stand-in's words, folder, exit codes 0, 1 and 4 and its output once; a real
  refusal of the tool, equal byte for byte to the long form's, with one final line; the pid of the command is the tool's,
  and a SIGHUP to it reaches the tool; the refusal without root's Node; a root's Node that cannot run.
- The files that run a changed module or name the start, in parts side by side: `test/seat` and `test/bin` → 594 of 594;
  `test/integrations`, `test/platform` and `test/registry.test.ts` → 245 of 245; `test/runtime` → 554 of 554;
  `test/structure.test.ts`, `test/config.test.ts` and `test/cli/start.test.ts` → 179 of 179; `test/cli/github.test.ts` →
  105 of 105; the init, steer, decide and group tests of `test/cli` → 176 of 176; each exit 0. `test/cli/spawn.test.ts` →
  171 of 172: `SPAWN_COORDINATOR_ROLE` still expected the long form in the refusal's text, which this ticket changes; with
  that expectation changed, that test alone → exit 0.
- By hand, in a pseudo-terminal of `script`, with a stand-in that ignores SIGINT and runs a child as the tool runs Pi: in
  both forms the process group holds the tool and its child and nothing else, Ctrl-C ends the child, the tool ends after
  it, and the child's blocked and ignored signals are the same.
- `node adrian-rebuild/tools/check.mjs` → exit 0. `npx biome check --error-on-warnings .` → exit 0, and the same on
  `adrian-rebuild` → exit 0.

## The tests that failed before the change

The tests were written first and failed; the final test files over a copy of HEAD's code, outside the repository, give:

`node --test test/cli/start.test.ts` → exit 1; tests 5, pass 0, fail 5, each on `unknown command "start"`, such as:

```text
✖ limen start of a folder that does not exist ends as the start tool run by its path does, with the one final line of BAD_PROJECT_ROOT
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +   stderr: 'unknown command "start"\n' + …
  +     '{"class":"usage","code":"UNKNOWN_COMMAND","next":"limen --help"}\n',
  -   stderr: "/tmp/…/gone does not exist; name the project's folder: /usr/bin/node /opt/limen/seat/coordinator.ts start <project folder>\n" +
  -     '{"class":"usage","code":"BAD_PROJECT_ROOT","next":null}\n',
```

`node --test test/seat/coordinator.test.ts test/seat/deploy.test.ts` → exit 1; tests 102, pass 94, fail 8: the success line,
both `PI_SIGNALLED`, `SCOPE_FAILED` at 126, the usage line, `BAD_PROJECT_ROOT` below the top-level, `ENGINE_UNSAFE` of the
Node, and the deployment's next step. With only the constant changed, the deployment of an older release named `limen
start`, which that release does not have, so its test failed for that reason too.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-275.fails` → exit 0:
the new and changed test files over HEAD's code fail in

```text
✖ BAD_PROJECT_ROOT: a folder with .agents/limen below its Git top-level exits 2 naming the top-level it found, with its start in next, and runs nothing
✖ ENGINE_MISSING: limen start without root's Node exits 4 naming it, and changes nothing
✖ ENGINE_UNSAFE: a Node that the uid accepted as root's does not own exits 4 naming it and /usr/bin/node, with limen start in next, and runs and registers nothing
✖ GITHUB_NO_COORDINATOR: github deliver while the project's registered coordinator is gone exits 1, names the start's command, prompts no pane and leaves the snapshot identical
✖ PI_SIGNALLED: Pi ended by a signal ends the tool with exit 4 naming the signal, with the start again in next
✖ PI_SIGNALLED: a Pi that exits 143 or 129, 128 plus the number of SIGTERM or SIGHUP, ends the tool with exit 4 naming the signal and the status
✖ SCOPE_FAILED: a scope that exits 126 ends the tool with exit 4 naming the status, with the start again in next
✖ SPAWN_COORDINATOR_ROLE: a coordinator spawn exits 1, names the start of the project's coordinator, its groups' too, and leaves no job folder
✖ STEP_FAILED: a limen start whose root's Node cannot run as a program exits 4 with the final line last, and changes nothing
✖ T-19: limen --help in a project whose checkout switches the group module on while its published copy does not marks every module [off]
✖ T-19: limen --help in a project whose limits file switches the group module on marks it [on] and every other module [off]
✖ T-19: limen --help in a project with no published copy marks every module [off], though its checkout switches one on, and exits 0
✖ T-19: limen --help outside every project prints the general help of Change 4, each module [off], and ends with the success line
✖ a Pi that exits 0 ends the tool with the final line of class ok alone on stdout
✖ a deployment names limen start as the coordinators' next step when the release it deployed holds that command, and the start tool by its path when it does not
✖ any other words than start and one folder exit 2 with the usage, and run nothing
✖ limen start becomes the start tool's process, so a signal to it reaches the tool and no process of its own stays above
✖ limen start of a folder that does not exist ends as the start tool run by its path does, with the one final line of BAD_PROJECT_ROOT
✖ limen start: runs this package's start tool with root's Node on the folder as given, and ends with the tool's exit code and what the tool printed, once
✖ test/platform/engine-install.test.ts
✖ the function refuses the caller of a project with no registration, naming that none is live and the start's command
✖ the registry holds every name of R-015's inventory with the kind it gives, and no other name
```

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-275.gate` → exit 0: tests 4672, pass
4672; tool tests 875, pass 875.

## Deviations from the ticket

1. **`next` of the tool's failures.** The ticket speaks of hints and refusals, not of `next`. Once the start is a Limen
   command, T-37, D-046 (1) and R-225 Decision 2 put a step that is exactly that command in `next` and out of the message,
   so `PI_SIGNALLED`, `SCOPE_FAILED` (126 to 128), the Node's `ENGINE_UNSAFE` and `ENGINE_MISSING`, and
   `BAD_PROJECT_ROOT` below a top-level do so. Steps with other words before the start keep `next` null, and so do
   `NOT_COORDINATOR` and `GITHUB_NO_COORDINATOR`: there the owner starts it in a Herdr pane, not the caller.
2. **The tool's success line.** The ticket asks for one final line on a failure. T-02 and T-37 ask it of every registry
   command on success too, and only the tool can print it here. The long form prints it as well. R-225 left the seat tools'
   success lines out of its scope and did not reject them.
3. **`bin/limen`** and **`seat/deploy.ts`** are not named in `## Change`; points 3 and 6 above say why they changed.

## Unmeasured

Measured on the seat, 2026-12-22 (step 10.3): four coordinators started with `limen start` in their Herdr panes and
answered; each is registered by a live process (block `coordinator`, 0.3). At the commit:

- The start in a real Herdr pane on the seat, with root's Node, Pi and the bridge: `unmeasured`, seat step 10.3; the
  ticket's row names no M-NN.

## Open points

1. A Pi that ends with a status of its own from 1 to 125 gives `limen start` that exit code and no final line, as the
   long form does: R-225 Decision 4 passes Pi's status on, and no class of T-02 fits it. The ticket keeps the tool's exit
   code, so this stays, and `docs/commands.md` says it.
2. `process.execve` is marked experimental in Node. When the call itself fails, Node 26 throws, which ends in
   `STEP_FAILED`; an older Node 24 may abort the process instead (not checked here, no Node 24 on this laptop). The check
   before the call covers a missing file and one the account may not run.
3. When root's own Node is the unsafe one, the tool's `ENGINE_UNSAFE` still names the start as the next step, as the long
   form did, though only root's repair of that Node helps.
4. A root's Node that the account may run by its mode and that is no program (from the review) ends in `STEP_FAILED` with the
   system's message, which names neither root's Node nor a step.
