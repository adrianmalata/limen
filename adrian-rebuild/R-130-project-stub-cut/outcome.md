<!-- PL: Wynik R-130 (2.12, przy `240f4d9`, zamknięty): stub projektu `templates/limen-extension.ts` i kopia
repozytorium `.pi/extensions/limen.ts` usunięte przez `git rm`, `limen init` nie pisze ani nie zgłasza stuba, a kopia
w projekcie jest pozostałością „the project stub (R-130)”, którą `limen status` wypisuje, a `limen init
--drop-leftovers` usuwa (tylko ten plik). `LIMEN_PACKAGE` ma rodzaj `removed`, `packageRoot()` to pakiet działającego
modułu, a testy z innym pakietem używają pokrętła testowego `LIMEN_PACKAGE_ROOT`; fikstura grupy podaje liderowi każdy
hook koordynatora przez `--extension`. Testy zakresu 228/228, `tsc`, Biome i `check.mjs` z kodem 0, `fails-before`
z kodem 0; bramka sesji głównej 2172/2172, recenzja PASS w rundzie 1. Po decyzji 6 `CONTRIBUTING.md` i komentarz
`test/hook/steering.test.ts` nazywają narzędzie startowe zamiast stuba (punkt otwarty 1 zamknięty). -->

# R-130 outcome

## Done

1. The stub goes (Change 1). `templates/limen-extension.ts` and the repository's own `.pi/extensions/limen.ts` are
   removed with `git rm` (two staged deletions). `limen init` drops the copy from its list in `initialize`
   (`src/project/setup.ts`), so it writes no hook file and prints no `created` or `kept` line for one; the module's
   header says why (the start tool passes the hooks from its own install).
2. The leftover (Change 2, Decision 1). `LEFTOVERS` (`src/project/leftovers.ts`) gains the plain entry
   `{ path: ".pi/extensions/limen.ts", feature: "the project stub (R-130)" }` next to the OMP one, with no marker and no
   byte comparison: under `--no-extensions` no copy loads, edited or not. `limen status` lists it under `Leftover
   files`, and `limen init --drop-leftovers` removes that file only; the project's other files under `.pi/` stay. The
   overlap rule of `test/project/leftovers.test.ts` holds: `.pi/` is no owner path.
3. `LIMEN_PACKAGE` ends (Change 3). Its registry entry (`src/config.ts`) is `kind: "removed"` with the replacement
   "nothing (hooks load from the Limen install the coordinator's start tool belongs to)", so `limen status` lists it
   under `Environment settings Limen no longer reads`, and a job's environment no longer carries it (it was the
   crossing exception; `JOB_PASSES` is unchanged, a removed name never passes). `packageRoot()`
   (`src/project/inherit.ts`) is the package of the running module; in test mode only, the new test knob
   `LIMEN_PACKAGE_ROOT` ("a folder in place of the Limen package that runs, whose files the context message and the
   leftovers read and the alerts hint names") names another one. Its callers are unchanged: the context message's
   package texts, the leftovers' `AGENTS.md` comparison and the alerts hint of `limen status`; none of them loads code.
4. Texts (Change 4).
   - `src/job/spawning.ts` (`claimsOwnerFacingLead`): "export LIMEN_PACKAGE to a package that ships group-peer, then
     reload that pane" becomes "switch it on, then reload that pane".
   - `src/runtime/hook-set.ts`'s header: the start tool, the one way a coordinator starts, passes every hook a
     coordinator can hold by its absolute path in its own install (`coordinatorHooks`), and each hook gates itself in
     its factory, so the start tool's list stays the same whatever the module switches say.
   - `docs/setup.md`: the "Hook stub" bullet becomes "No hook file" (the start tool passes every coordinator hook from
     the release with `--no-extensions`; a hook a session does not need registers nothing); "Old hook copies" loses
     "next to the stub" (Decision 5); "Leftover files" names `.pi/extensions/limen.ts`; the `.pi/extensions/limen.ts`
     row leaves the project files table.
   - `docs/seat/agent-setup.md` phase 5: `limen init` adds `spec/`, `.agents/limen/` and a `.gitignore` line, and no
     hook file, since the start tool loads Limen's hooks from `/opt/limen`.
   - `docs/groups.md`: the lead is started with the start tool (its command and a link to its section), or `/reload`ed
     after the module is switched on; the start tool sets `LIMEN_COORDINATOR=1` and passes every coordinator hook,
     `hook/group-peer.ts` among them.
   - `docs/commands.md`: the `Leftover files` paragraph names `.pi/extensions/limen.ts`; the environment paragraph gives
     `LIMEN_PACKAGE` as an example of a name Limen no longer reads, with its replacement, and the exceptions read until
     a ticket are `LIMEN_WORKER_MODEL` (R-062) and `LIMEN_COORDINATOR` (R-131).
   - `docs/jobs.md`: a job's commands still read one setting from the environment, `LIMEN_WORKER_MODEL`.
   - `bin/limen-group-fixture.mjs` (Decision 2): the lead's command is `pi --no-extensions` followed by one
     `--extension "<path>"` per entry of `coordinatorHooks()` of the candidate package (`hook/wake.ts`,
     `hook/communication.ts`, `hook/statusline.ts`, `hook/group-peer.ts`), then the route; the `export LIMEN_PACKAGE`
     line is gone; `LIMEN_COORDINATOR`, `PATH`, `LIMEN_TEST_MODE` and `LIMEN_HOME` stay (Decision 5). `pi` stays by
     name: the fixture proves a lead by hand on a laptop, without root's install.
5. Tests (Change 5).
   - `test/cli/init.test.ts`: "limen init: in a new repository it writes no .pi/extensions/limen.ts and no .omp/
     folder, and no line names the file" (replaces the test that compared the copy with the template); new "limen init
     --drop-leftovers drops an edited .pi/extensions/limen.ts as the cut project stub and keeps the project's other
     extension". The file's header line says init writes no hook file.
   - `test/project/leftovers.test.ts`: new "listLeftovers names an edited .pi/extensions/limen.ts as a leftover of the
     cut project stub" and "dropLeftovers removes .pi/extensions/limen.ts and keeps the project's other files under
     .pi/".
   - `test/cli/status.test.ts`: the OMP leftover's content is written inline (the template is gone); new "limen status
     lists a .pi/extensions/limen.ts left by the cut project stub as a leftover file" (see Deviations 1).
   - `test/config.test.ts`: the inventory moves `LIMEN_PACKAGE` to `removed` and adds the knob `LIMEN_PACKAGE_ROOT`;
     the exceptions are `LIMEN_WORKER_MODEL` and `LIMEN_COORDINATOR`; the removed name's replacement is checked; the
     reader test uses `LIMEN_WORKER_MODEL` as its exception; `LIMEN_PACKAGE` stays in the spawner's environment and is
     now in each `dropped` list, and `CROSSING` is `LIMEN_WORKER_MODEL` alone.
   - `test/runtime/context-message.test.ts`: the three tests that build a changed package set `LIMEN_PACKAGE_ROOT`;
     new "T-03: a LIMEN_PACKAGE that names an empty folder leaves every message to the texts of the running package".
   - `test/hook/communication.test.ts`: the picture specs test sets `LIMEN_PACKAGE_ROOT`.
   - `test/s4-steering.test.ts`: the project's folders are made before its files (no `.pi/extensions` comes from init
     now); the coordinator gets `coordinatorHooks()` of the running package, each by its own `--extension`, as the start
     tool passes them, plus whatever `.ts` `.pi/extensions` still holds, as a Pi started by hand would load it; no
     `LIMEN_PACKAGE`; after the second init that folder is empty (`[]`, was `["limen.ts"]`).
   - `test/bin/limen-group-fixture.test.ts`: the fixture's run is a shared helper; new "A-025: the group fixture's lead
     loads each coordinator hook of the candidate package by its own --extension, with no LIMEN_PACKAGE export" parses
     the printed `pi` line (`pi --no-extensions`, then the `--extension` values equal `coordinatorHooks()`).
   - `test/hook/wake.test.ts`: `fakeCoordinator`'s comment says the start tool passes the wake hook before every other
     hook (`coordinatorHooks`, src/runtime/coordinator-session.ts).

## Proof

All from the repository root, at `HEAD` `240f4d9`, on the final tree. By D-161 (a) I ran the tests of the scope,
`npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-8). The counts are `node --test`'s summary lines.

- AC-1 `node --test test/cli/init.test.ts`: exit 0; tests 16, pass 16, fail 0.
- AC-2 `node --test test/project/leftovers.test.ts`: exit 0; tests 23, pass 23, fail 0.
- AC-3 `node --test test/cli/status.test.ts`: exit 0; tests 37, pass 37, fail 0.
- AC-4 `node --test test/config.test.ts`: exit 0; tests 23, pass 23, fail 0.
- AC-5 `node --test test/bin/limen-group-fixture.test.ts`: exit 0; tests 2, pass 2, fail 0.
- AC-6 `node --test test/runtime/context-message.test.ts test/hook/communication.test.ts test/s4-steering.test.ts`:
  exit 0; tests 127, pass 127, fail 0.
- The other tests of the changed modules and docs: `node --test --test-concurrency=4 test/help.test.ts
  test/job/finalize.test.ts test/project/owner-files.test.ts test/structure.test.ts test/runtime/hook-set.test.ts
  test/hook/wake.test.ts test/seat/coordinator.test.ts test/job/spawning.test.ts test/runtime/roles.test.ts
  test/templates.test.ts test/plant.test.ts test/s8-groups.test.ts`: exit 0; tests 208, pass 208, fail 0.
- AC-7 (the main session's; I ran it once for this file) `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-130.fails`: exit 0 (`## Fails before`).
- AC-9 `npx biome check --error-on-warnings .`: exit 0 ("Checked 354 files … No fixes applied."). `npx tsc --noEmit`:
  exit 0, no output. `node adrian-rebuild/tools/check.mjs` and `npx biome check --error-on-warnings adrian-rebuild`:
  exit 0 each (the implementer's runs after this file was written, then the main session's before the commit).
- AC-8 (the main session's): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-130.gate` → exit
  0, 2172/2172 (449.3 s); its `fails-before.mjs` run is in `## Fails before`.
- AC-10 `git grep -n 'limen-extension' -- src seat hook bin templates docs test`: exit 1, no line.
- Comment widths: three added comment lines were 121 characters; after rewrapping them (comments only),
  `git diff -U0 -- src bin test | grep -E '^\+(//| \*)' | awk 'length($0)-1 > 120'` lists none, and `npx tsc
  --noEmit` exit 0, `npx biome check --error-on-warnings .` exit 0, `node --test test/config.test.ts
  test/cli/init.test.ts test/bin/limen-group-fixture.test.ts` exit 0, tests 41, pass 41, fail 0.
- AC-11 (judgment), for the reviewer: no file of `src/`, `hook/`, `bin/` or `seat/` reads `LIMEN_PACKAGE` (it is only
  a `removed` entry of `src/config.ts`), `templates/` holds no loader, `packageRoot()` takes another package only from
  a test knob in test mode, and the one hook list a coordinator gets is `coordinatorHooks()` by absolute path, which the
  start tool (R-050) and now the group fixture pass. A project's old copy is a listed and droppable leftover; nothing
  of Limen loads it.
- Not run, by D-161 (a): AC-8, the gate.

## Fails before

The main session's run after Decision 6, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-130.fails` → exit 0, "test/bin/limen-group-fixture.test.ts, test/cli/init.test.ts,
test/cli/status.test.ts, test/config.test.ts, test/hook/communication.test.ts, test/hook/steering.test.ts,
test/hook/wake.test.ts, test/project/leftovers.test.ts, test/runtime/context-message.test.ts, test/s4-steering.test.ts
fail at HEAD (exit 1)"; tests 258, pass 238, fail 20 (the same 20 tests as the implementer's run before Decision 6,
whose comment-only change to `test/hook/steering.test.ts` adds that file to the list and no failure). The same 20
failed in the implementer's own run of the eight AC files at `HEAD`'s code before the change (tests 228, pass 208,
fail 20). Each failure, with its reason (paths shortened to `…`):

- `test/cli/init.test.ts`: "limen init: in a new repository it writes no .pi/extensions/limen.ts …": actual
  `[true, false, ['created .pi/extensions/limen.ts']]`, expected `[false, false, []]`. "limen init --drop-leftovers
  drops an edited .pi/extensions/limen.ts …": `HEAD` prints `no leftover files`.
- `test/project/leftovers.test.ts`: "listLeftovers names an edited .pi/extensions/limen.ts …": actual `[]`, expected
  the entry `{ feature: 'the project stub (R-130)', path: '.pi/extensions/limen.ts' }`; "dropLeftovers removes
  .pi/extensions/limen.ts and keeps …": the file stays.
- `test/cli/status.test.ts`: "limen status lists a .pi/extensions/limen.ts left by the cut project stub …": the
  status output has no `Leftover files` section.
- `test/config.test.ts`: "the registry holds every name …" (`LIMEN_PACKAGE: 'exception'` where `'removed'` is
  expected, and no `LIMEN_PACKAGE_ROOT`); "each exception names the ticket …" (`LIMEN_PACKAGE: 'R-130, crosses'` is
  still an exception); the four "A-004: …" tests of a job's environment (`LIMEN_PACKAGE` crosses into the job instead
  of being dropped).
- `test/runtime/context-message.test.ts`: "T-03: a LIMEN_PACKAGE that names an empty folder …": `ENOENT … open
  '…/limen-context-package-…/templates/capability.md'` from `packageSource` (`src/runtime/context-message.ts:229`):
  at `HEAD` the variable chooses the package. "T-01: a coordinator's message throws …" ("Missing expected exception:
  templates/registers/glossary.md"), "T-10: each kind of package part …" and "A-037: an edit below the capability
  file's ## Cue …": `HEAD` reads no `LIMEN_PACKAGE_ROOT`, so the changed package is not read.
- `test/hook/communication.test.ts`: "A-041: with the picture module on, a picture specs file that holds only its
  source comment …": the reminder still holds the running package's `Picture module` header, for the same reason.
- `test/bin/limen-group-fixture.test.ts`: "A-025: the group fixture's lead loads each coordinator hook …": actual
  `[['pi', '--no-extensions'], ['…/templates/limen-extension.ts'], true]`, expected the four hook paths of
  `coordinatorHooks()` and `false`.
- `test/s4-steering.test.ts`: "a second init removes old hook copies, …": `1 !== 0` at line 104, the fake
  coordinator's exit code. Its stderr, captured in a scratch copy of `HEAD` with this test laid over it (`stdio` of the
  spawn pointed at a file there, nothing else changed): `Error: limen is not on PATH; cannot load package hooks` at
  `findPackage (file:///…/repo/.pi/extensions/limen.ts:25:8)`: at `HEAD` init leaves the stub, and the stub, with no
  `LIMEN_PACKAGE`, looks for the package through `PATH` (A-025). The two tests after it in that file, "A-037: a
  coordinator's first model call ends with the board digest …" and "A-086: the system prompt a coordinator's hooks
  return …", fail with it, since they read the files of that session (`ENOENT … coord/fake-system.txt`).
- `test/hook/wake.test.ts` changes only a comment and passes at `HEAD`.

Changed tests that pass at `HEAD` too, since they only follow the cut: the OMP leftover test of
`test/cli/status.test.ts` (inline content), the reader test of `test/config.test.ts` (`LIMEN_WORKER_MODEL` as its
exception), and the T-03 test of `test/bin/limen-group-fixture.test.ts` (moved into the shared helper).

## Deviations from the ticket

1. `test/cli/status.test.ts` gains one test beyond Change 5's "(the OMP leftover's content written inline)": "limen
   status lists a .pi/extensions/limen.ts left by the cut project stub as a leftover file", the CLI proof of Change 2's
   "`limen status` lists a project's copy", next to the OMP one.
2. The knob's name, `LIMEN_PACKAGE_ROOT`, is mine; the ticket names only its kind. It follows `packageRoot()` and the
   other knobs that stand for a root folder (`LIMEN_COPY_ROOT`, `LIMEN_PROC_ROOT`).
3. `docs/commands.md`'s `Leftover files` paragraph (line 194) names the new leftover, beside the environment
   paragraph (line 196) that the ticket names.

## Unmeasured

No metric of `plan.md` → `## Measurement` covers R-130. Its effect on the seat is deployment work: step 5.4 runs `limen
init --drop-leftovers` in each project after its coordinator runs through the start tool, and step 5.6 checks that
the coordinator pane's environment holds no `LIMEN_PACKAGE` (`limen status` lists one for removal). Both are
`unmeasured` here, no M-NN. The fixture's printed lead command was not run with a real Pi (no laptop lead in this run).

## Decision 6 (after the first `DONE`)

The two texts of the first run's Open point 1, by `ticket.md` → Decision 6, text only:
- `CONTRIBUTING.md:24`: "Installed project stubs and job launches name these paths" → "The coordinator's start tool
  and job launches name these paths".
- `test/hook/steering.test.ts:9-11` (the comment above its one test): steering is in no coordinator's set, "so the
  start tool's hook list (`coordinatorHooks`) leaves it out, and in a coordinator that loads it all the same its
  factory asks git nothing, whose unexpected error could otherwise keep the hooks after it from loading". The start
  tool's list holds `wake`, `communication`, `statusline` and `group-peer`, never `steering`, so the comment says the
  list leaves it out rather than that it loads there; "could" stands where the old text said "would", since how Pi
  1.5.1 goes on after a factory that throws in one of several `--extension` files is not read here (the fake engine
  stops at it).

Proof, from the repository root, on the tree with both changes:
- `node --test test/hook/steering.test.ts`: exit 0; tests 1, pass 1, fail 0.
- `npx biome check --error-on-warnings .`: exit 0.
- `git grep -n -i 'project stub' -- CONTRIBUTING.md test/hook/steering.test.ts`: exit 1, no line.
- `node adrian-rebuild/tools/check.mjs` and `npx biome check --error-on-warnings adrian-rebuild`: exit 0 each (run
  after this section was written).
- Not run, as the main session asked: `fails-before.mjs` and the gate.

## Open points

1. Closed by `ticket.md` → Decision 6 (the section above): `CONTRIBUTING.md:24` and the comment of
   `test/hook/steering.test.ts` no longer name the stub.
2. Three rebuild tools in reserved paths still set `LIMEN_PACKAGE`: `adrian-rebuild/tools/role-context.mjs` (`:97`,
   `:253`), `adrian-rebuild/tools/same-task.mjs:265` (the same-task runner's coordinator) and
   `adrian-rebuild/tools/fake-pi-rpc.mjs:46`. For `role-context.mjs` the name is now a no-op: it imports every module
   from the extracted package, so `packageRoot()` is that package anyway. The same-task runner sets it for the stub of
   the measured project's commit: unless the engine arguments after `--` name the hooks, its coordinator loads Limen's
   hooks only through that stub, which an old copy still reads straight from the environment; a project commit after
   step 5.4's drop gives that coordinator no Limen hook, so the runner would need to pass `coordinatorHooks()` of its
   `--limen` checkout as the fixture now does (observed in the code, not run). For gate 5.5: M-05's same-task runs
   after step 5.4 need that change, a `Tools:` commit under D-105 (the main session's note).
3. `bin/limen-group-fixture.mjs` switches no group module on in its fixture, so the printed lead's `group-peer` hook
   registers nothing and `limen group start` refuses with `MODULE_OFF` until the lead writes `.agents/limen/limits.json`
   (observed in the code; existed before R-130, out of its scope).
