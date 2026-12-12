<!-- PL: Ticket R-215 (etap 8, trzecia część podziału R-202 według D-261): koordynator słyszy o pytaniu badawczym raz,
przez wake projektu nowego rodzaju `research`, zostawiany, gdy pytanie dochodzi do stanu końcowego; nagłówek to fakt,
potem polecenie: dla `done` liczba otwartych rozbieżności oceny, dla `refused` kod i komunikat skanera, dla `failed`
rodzaj awarii. `limen spawn researcher` kończy się kodem 2 z `next` na `limen research submit "<słowa zadania>"`,
`limen spawn judge` kodem 2 z pustym `next`, a `limen continue` starego joba badacza albo sędziego odmawia. Stan:
napisany 11.12 z inwentarza R-202, sprawdzony przy `e991b6d8` (po R-202); w nocy 11/12.12 Decyzja 1 (cztery uwagi
rundy 1 do poprawki w rundzie 2). -->

# R-215 The coordinator hears a question once, by a wake that counts its open divergences or names its refusal, and a spawn of a researcher or a judge refuses
Vision: V-2, V-7

## Problem

- D-251 (6): "The scanner's refusal reaches the coordinator as a project wake of its own kind whose header is a fact,
  then a command, as `hold`'s and `check`'s (Q-161 (a)); the judgment's wake holds the number of open divergences in
  its header (T-35 Check). `limen spawn researcher` exits 2 with a `next` built from its task words, `limen research
  submit \"<those words>\"` (`NextOf`, `src/old-names.ts` line 31; T-37); `limen spawn judge` exits 2 with a null
  `next`, since Limen starts the judge (§6)." D-251 (13): "`researcher` and `judge` stay roles of
  `src/runtime/roles.ts` (route keys, the 80 % steer, the record's role), started only by the runner; old records of
  either role still read and show, and `limen migrate` still counts them (the inventory's §5, with a fixture)."
- T-35 Check: "the number of open divergences is a field of the wake header"; T-35 (4): open divergences reach Adrian
  only through `limen ask --kind decision`.
- D-261 (1), (2): this part is B13, B14 (the wake side) and B15 of `evidence/inventories/R-202.md` §4(b), and 4(a) 2:
  - B13: "`research`, keyed by the question's folder (`FOLDER`, `requests.ts:75`), left once when the question reaches
    a terminal state (`done`, `refused`, `failed`; never for a `quota` wait […]). The header is computed at delivery:
    for `refused` from the research state's `refused/<project>.<folder>.json` (written by the research account, so no
    job can forge its message; the scanner's message holds no question text, A-008); for `done` and `failed` from the
    record's validated fields (counts are integers, paths built by Limen from the folder) […]. A judgment that is no
    synthesis says so with its line number only."
  - B14: "The wake carries counts and line numbers only".
  - B15: "A role flag in the role table (e.g. `startedBy: \"runner\"` on `researcher` and `judge`) and one check in
    `validateSpawn` before `requireJobModules` (so `exit 2` precedes `MODULE_OFF`), not inside `resolvePreamble`, which
    the runner calls with source `record` […]. `next` for `researcher` = `limenCommand(\"research submit\", {
    positionals: [task] })` from the task words; `null` with `--task-file` or `-` (no words to carry), and for `judge`.
    `limen continue` of an old researcher or judge record refuses (exit 1, `next` null), since the runner alone starts
    them (D-251 (13)). `src/old-names.ts:425`'s `instead` text, which teaches `limen spawn researcher \"task\"`, changes."
  - 4(a) 2, the example form (fact, then command, as the `group` kind, `docs/groups.md:41`): "`Research <folder> was
    refused: <CODE>: <scanner's message>.` / `Rewrite the question and run limen research submit again.`; `Research
    <folder>: Limen filed spec/research/<folder>/judgment.md, which holds N open divergences (M of them resolved with a
    guessed citation).` / `Settle each open divergence yourself; ask the owner a true tie with limen ask --kind
    decision.` (T-35 (4))".
- The note of `## Tickets` for R-215 (R-214 `review.md` → Round 1, note 3; D-092): "a routes file whose `researcher`
  entry is a list of two, valid for a question since R-214, makes `jobRoute(root, "researcher")` refuse
  `ROUTE_MISSING` ("expected an object"), so `limen spawn researcher` and a researcher continuation refuse with that
  code (`src/job/spawning.ts`, `src/job/continuation.ts`) until R-215 gives them their own refusal."
- Today at `e991b6d8`, R-202's commit (checked there): `src/project/project-wake.ts` `KINDS` (`hold`, `check`, `escalation`,
  `quality`, `group`), `leaveProjectWake`, `projectWakeHeader`; `src/job/spawning.ts` `validateSpawn` and
  `requireJobModules`; `src/job/continuation.ts`; `src/runtime/roles.ts` `JOB_ROLES`; `src/old-names.ts` `NextOf` and
  the spawn role flag's `instead` (`:425` at `368084c1`); the research step `src/runtime/research-step.ts` (R-202), whose `ended` writes a `refused` or `failed` question and
  whose filing of `judgment.md` ends it `done`; the record's `judgment` field holds the open count, or the line of a
  judgment that is no synthesis (`JudgmentCount`, `src/research/requests.ts:142-144`), and no count of guessed
  resolutions apart.

## Change

1. **The wake** (`src/project/project-wake.ts`, the research step of R-202): a project wake of kind `research`, keyed
   by the question's folder, left once when the step moves a question to `done`, `refused` or `failed`; its header is
   computed at delivery from the record's validated fields and, for `refused`, from the research state's refusal file,
   with the forms of 4(a) 2: a fact, then a command; for `done` the record's open count, or the judgment's line when it
   is no synthesis; for `failed` the kind; never a reason's or a
   report's text (B14, A-008). `gone` when the record does not read.
2. **The refusals** (`src/runtime/roles.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `src/old-names.ts`): a
   flag of the role table marks `researcher` and `judge` as started by the runner alone; `limen spawn` of either exits
   2 before `MODULE_OFF` and before any route is read, so a `researcher` list in `routes.json` gives
   no `ROUTE_MISSING`, `researcher` with `next` `limen research submit "<task words>"` and `null` for `--task-file`
   or `-`, `judge` with `next` `null`; `limen continue` of an old record of either refuses (exit 1, `next` `null`); old
   records still read, show and count in `limen migrate`; the spawn role flag's `instead` names `limen research submit`.
3. **Docs** (D-121): `docs/commands.md` (the wake, the refused spawns), `docs/setup.md` (the module's roles that
   refuse), the wake kinds' list wherever the docs keep it.
4. **Tests first**, failing at `HEAD` (T-28 (4)), one mechanism a test (T-29): `test/project/project-wake.test.ts`
   (each terminal state's header; the count as a field, T-35 Check; `gone`), `test/runtime/research-step.test.ts`
   (one wake a question), `test/cli/spawn.test.ts` and `test/cli/continue.test.ts` (the exits and `next`s, with the
   module off too, and with a `researcher` list in `routes.json`), `test/cli/migrate.test.ts` (old records still counted), `test/cli/old-names.test.ts` (the
   `instead` text).

## Out of scope

- The manual `templates/modules/research/manual.md`, which still names `limen spawn researcher` and `limen spawn judge`
  until R-078 rewrites it in this stage (its marker `removed by R-078 (G1.11)`; research is off by default).
- The 5-hour limit's wait, which leaves no wake (R-216).

## Acceptance

- AC-1: `node --test test/project/project-wake.test.ts test/runtime/research-step.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/migrate.test.ts test/cli/old-names.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src test` → exit 0.
- AC-5: `git grep -n -F 'limen spawn researcher \"task\"' -- src/old-names.ts` → exit 1.
- AC-6 (judgment): the wake's header holds only Limen's data, the research state's refusal message and integers; a
  spawn of either role writes nothing before it exits 2.

## Migration

`limen spawn researcher|judge` and `limen continue` of their old records refuse with a `next` (T-18 Migration), with
fixtures whose snapshots show nothing changed (T-38); old records still read and count in `limen migrate`.

## Risk

- A coordinator that still spawns a researcher by habit gets exit 2 and the ready `limen research submit` command.

## Rollback

`git revert $(git log --format=%H --grep='^R-215:' adrian-rebuild)`.

## Decisions

Settled by the night run of 2026-12-11/12 under D-183 and D-186, each Adrian's to overturn:
1. **Review round 1's notes to fix** (`review.md` → Round 1, notes 2, 4, 7 and 8; the round-2 fixes, by a fresh
   `rebuild-implementer`):
   (1) T-29 (2): the four test names that hold a second refusal code (`test/cli/spawn.test.ts`, "… exits 2 before
   MODULE_OFF, …" and "… exits 2, not ROUTE_MISSING, …"; `test/cli/continue.test.ts`, "… exits 1 before MODULE_OFF …"
   and "… exits 1, not ROUTE_MISSING, …") keep `ROLE_BY_RUNNER` as their one identifier and say the other behaviour in
   words (e.g. "before the module's switch is read", "with no refusal of a missing route"); the assertions stay.
   (2) T-37: `researchNext` (`src/old-names.ts`) takes `-` as no words, as `runnerSpawn` does, so `spawn --role
   researcher -` names `limen research submit --help`; a test in `test/cli/old-names.test.ts`, failing at `HEAD`.
   (3) T-29 (3): the test "ROLE_BY_RUNNER: a judge spawn, and a researcher spawn with --task-file or -, …"
   (`test/cli/spawn.test.ts`) becomes three tests, one a mechanism, each with `ROLE_BY_RUNNER` as its one identifier:
   a judge spawn exits 2 with no next; a researcher spawn whose `--task-file` names a folder exits 2 with no next before
   the file is read; a researcher spawn with `-` and an empty stdin exits 2 with no next before stdin is read; each
   leaves the snapshot identical.
   (4) D-121: `docs/commands.md` → the research wake's sentence (line 464 at round 1) says "no regular file", as the
   wake's `gone` reason does, not "no such file".
   Note 6 goes to R-078's notes in `## Tickets` (D-092); notes 1, 3 and 5 need no change (`review.md`).
