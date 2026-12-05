<!-- PL: Ticket R-160 (T-10, D-217 (3)): jeden rejestr limitów w kodzie (wartość, jednostka, miejsce egzekwowania,
powód, źródło, test), z którego kod egzekwujący bierze wartości, generowany do sekcji `docs/setup.md`, oraz test T-10,
który wymaga, by każda liczba-limit w `templates/` pochodziła z rejestru albo miała znacznik reguły osądu. Stan:
napisany 4.12 przez `limen-rebuild-79` z faktów zebranych przy `18d53216` (M, D-161 (b)); noc 5/6.12 odświeżyła
fakty przy `a9d00166` (limity z R-065, R-068, R-155 i R-159 wchodzą do rejestru, decyzja nocna 5); `active`. -->

# R-160 One registry of limits in code, generated into the docs, with T-10's check over `templates/`

## Problem

Sources:
- T-10, quoted: "Code enforces every checkable limit where the artefact is created or accepted; everything else is an
  explicitly marked rule of judgment; no limit lives only in prose. One registry of limits in code (value, place of
  enforcement, reason) is generated into the docs (A-084)" … "Check: a test per registry limit (exit code 1 with a
  message); a script that requires every number in `templates/` to come from the registry or carry the judgment-rule
  mark; a test that nothing is cut silently; a width test for every generated view."
- D-217 (3), quoted: "R-160 (M, `delegated`, `night`, no dependency): T-10's registry of limits in code (value, place
  of enforcement, reason), generated into the docs, with T-10's `Check` script over `templates/` (open point 24; the
  notes of R-046 and R-135)."
- `## Tickets` notes: R-135's (`land-owner` refuses an owner file over 1,000 lines, `MAX_CONTEXT_LINES`, and one over
  the runner's 16 MiB output, `MAX_OUTPUT_BYTES` of `seat/program.ts`; "both join T-10's registry of limits") and
  R-046's ("neither exists, and R-114 built only the budgets"). R-159's Out of scope: its 30-min default and its tail's
  bound "join it whichever lands second".
- A-084: generated docs, with a test that fails when they differ from the code (the precedent: `docs/commands.md`'s
  section between `<!-- registry:public:begin -->` markers, `test/help.test.ts`).

Facts at `18d53216`:
1. No registry exists; each limit is a constant beside its use, among them: `MAX_CONTEXT_LINES` 1000
   (`src/runtime/context-message.ts:32`, the cut of an owner file in the context message, with its notice);
   `DEFAULT_TIMEOUT_MS` 90 min and `MAX_TOOL_CALLS` 900 (`src/runtime/wrapper.ts:56-57`, the second overridable by
   `toolCalls`); `RECORD_BYTES` 1 MiB (`src/job/record.ts:55`); `WIDTH` 100 (`src/parser.ts:177`, the help);
   `LINE_LIMIT` 100 (`seat/alerts.ts:83`, `src/platform/systemd-units.ts:65`); `WAIT_CAP_MS` 20 s
   (`src/commands/group-wait.ts:11`); `MAX_OUTPUT_BYTES` 16 MiB (`seat/program.ts:18`); `BOARD_ADVISORY_LINES` 120
   (`hook/communication.ts:77`, an advisory); the task's first line cut at 80 characters into the label
   (`src/job/spawning.ts:299`); `GITHUB_ANSWER_MAX` 1600 (`src/integrations/github-review.ts:13`). The owner's settings
   and their ranges are `src/project/limits.ts:63-71` (`toolStall`, `toolCalls`, `wakeGrace`, `handoffPercent`,
   `maxJobs`, `testLineCap`).
2. About 130 upper-case constants of `src`, `hook` and `seat` carry a size or a time; most are Limen's own machinery
   (polls, retries, lock waits, claim staleness, network timeouts of seat tools), which no role or owner meets.
3. Numbers of a bound in `templates/` (HTML comments left out): `group-member.md:6` "within 20 seconds";
   `manual.md:44` "the last 8 characters of the id"; `manual.md:51` "the first 80 characters of the task";
   `picture/CONTRACT.md:85` "under 25 words"; `spec/vision.md:3` and `styleguide.md:3` "capped at 1000 lines";
   `registers/owner.md:15` "at most one path in a sentence"; `registers/specs.md:6` "under five hundred";
   `spec/build.md:5` and `:11` "at most three bullets".
4. The context message strips every HTML comment, own-line and inline (`src/runtime/context-message.ts:255`), so a
   mark in a comment costs a role no token.

Facts at `a9d00166`, refreshed by the night run of 2026-12-05/06 (18 commits after `18d53216`; Decision 5):
5. Moved: `BOARD_ADVISORY_LINES` is `hook/communication.ts:79`, `RECORD_BYTES` `src/job/record.ts:57`; the rest of
   fact 1 stands where it was.
6. Limits that tickets landed since `18d53216` enforce, each a local constant: `NOTE_WORDS` 120
   (`src/job/landing.ts:89`, `land --note`, R-065); `OUTCOME_WIDTH` 100 (`src/spec/ticket-outcome.ts:19`, the generated
   `outcome.md`, R-065); `MAX_OPEN_DECISIONS` 2 (`src/owner/questions.ts:21`, owner key `maxOpenDecisions`, R-068);
   `MOST_WORDS` 500 and `ITEM_BOUNDS` (Scope 3–6, Out of scope 2–4 bullets) (`src/spec/ticket-rules.ts:48`, `:52`,
   `limen ticket check`, R-155); `CHECK_TIMEOUT_MINUTES` 30 (`src/spec/acceptance.ts:57`) and the tail's
   `TAIL_LINES` 20 and `TAIL_BYTES` 4096 (`src/job/criteria-output.ts:16`, `:18`), R-159; `LINE_LIMIT` 100
   (`src/runtime/foreign-work.ts:45`). One fact 1 left out: `PROVEN_SHOWN` 10 (`src/spec/lanes.ts:48`, the board's
   PROVEN).
7. Fact 3 at `a9d00166`: `registers/specs.md` no longer holds "under five hundred" (R-155 moved the bound into
   `ticket check`); new bound numbers are `manual.md:97` "at most 120 words" (`land --note`, now enforced),
   `manual.md:51` "about forty characters" (the label, R-067), `manual.md:119` "about two hundred words",
   `worker.md:15` "After ten reads", `spec/build.md:5` "the last ten landed features" (`PROVEN_SHOWN`) and
   `modules/quality/manual.md:2` "After ten proven landings"; `spec/build.md:11` lies inside an HTML comment.

## Change

1. A new module `src/limit-registry.ts`: `LIMITS`, one entry per limit (Decision 1), each with `id`, `value`, `unit`,
   `enforcedAt` (the path and function that refuse, cut, stop or warn), `reason`, `source` (T-NN or A-NNN), the
   `limits.json` key when the owner may set it, and `test` (a test file and a fragment of a test's title that shows the
   limit's refusal or cut). Each enforcing site of fact 1 takes its value from its entry, so a value exists once (T-25).
2. `docs/setup.md` gains `### Limit registry` after `### Limits file`, a table between `<!-- limits:begin -->` and
   `<!-- limits:end -->` generated from `LIMITS` by one function (id, value with unit, where, why, owner key).
3. `test/limit-registry.test.ts` (new): the docs section equals the generated text (A-084); every entry's `test` names
   an existing file holding a test whose title contains the fragment; every `enforcedAt` path exists and imports
   `src/limit-registry.ts`; ids are unique.
4. T-10's check over `templates/` in `test/templates.test.ts` (Decision 2): every number of a bound in a template's
   text outside HTML comments and code spans (digits, or the words one to twenty and hundred, next to a bound word such
   as at most, under, within, capped at, up to, first, last, or to a unit such as characters, lines, words, bullets,
   seconds, minutes) sits on a line that carries `<!-- limit: <id> -->` whose entry has that value and unit, or
   `<!-- judgment -->`. The lines of fact 3 get their marks (Decision 3).
5. Tests first, each failing at the ticket's base: the two new test files' checks fail at `18d53216` (no module, no
   section, no marks).

## Out of scope

- New enforcement of a limit the code does not enforce yet (the label at 40 characters: R-067; TRACK ≤ 3 and the board
  at 120 lines in the board's command: R-066; the ticket's prose sections in `ticket check`: R-155 or a later ticket;
  `land --note` at 120 words: R-065). Each such ticket adds its entry and turns its line's mark from `judgment` to
  `limit:`; a ticket that lands after R-160 and adds a limit adds its entry (R-159's 30-min default and tail bound,
  when R-159 lands later).
- The test that nothing is cut silently and the width test of every generated view (T-10's other `Check` parts): the
  per-view tests that exist stay; no new one here.
- Limen's own timing (fact 2): not limits in T-10's sense (Decision 1).

## Acceptance

- AC-1: `node --test test/limit-registry.test.ts test/templates.test.ts` → exit 0.
- AC-2: `node --test test/help.test.ts test/runtime/wrapper.test.ts test/job/record.test.ts test/cli/group.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-160.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-160.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): every limit of Decision 1's kind that the code enforces at the ticket's base is in `LIMITS`, its
  enforcing site reads its value from there, and every number of a bound in `templates/` is either an entry's or
  marked `judgment`.

## Migration

None: no file on disk, command or setting changes. `limen init` copies `templates/spec/` with the marks; they are HTML
comments, which no reader shows.

## Risk

- A missed limit stays a local constant; the reviewer answers AC-6 from fact 1's list and a `git grep` of the
  constants of fact 2.
- The bound-word pattern can miss a phrasing; T-09's review question on new template sentences remains.

## Rollback

`git revert` of the R-160 commit.

## Decisions

Settled by `limen-rebuild-79` on 2026-12-04 under D-183 and D-186 from T-10, D-217 and the facts above; each is
Adrian's to overturn.

- Decision 1: a limit of the registry is a bound in code that refuses, cuts, stops or warns on an artefact, a run or a
  setting that a role or the owner meets: a size, a count, a width, the length of a format a role types (the job
  token's 8 characters), or the duration of a job or a wait a role makes (the group wait's 20 s). Limen's own polls,
  retries, lock waits, staleness bounds and network timeouts are not, since no role or owner acts on them (T-43: no
  limit without a reader).
- Decision 2: the templates check is a test in the gate, not a script in `adrian-rebuild/tools/`, so it runs on every
  ticket (z. 14); its marks are HTML comments, which the context message strips (fact 4), so they cost no token.
- Decision 3: of fact 3, `limit:` marks go on the lines of an enforced limit (20 seconds, 8 characters, 80 characters,
  1000 lines); `judgment` on the others at this commit (25 words, one path, five hundred, three bullets), each turned
  into `limit:` by the ticket that enforces it (Out of scope).
- Decision 4: the module's name is `limit-registry`, not `limits`, since `src/project/limits.ts` reads the owner's
  `limits.json` (T-18); an owner-settable entry names its key, and `src/project/limits.ts` keeps reading the file.
- Decision 5 (2026-12-05, the night run; night default, for Adrian to confirm in the morning, D-054 (2) (b)): the
  ticket's base is `a9d00166`, the HEAD the night starts it from, so AC-6 reads facts 5–7 with facts 1 and 3. The
  limits of fact 6 join `LIMITS` now, by the rule of R-159's Out of scope ("whichever lands second") and this ticket's
  Out of scope, which assumed those tickets would land after R-160; their enforcing sites read their values from
  their entries, and the template lines of a limit now enforced (`manual.md:97`, `spec/build.md:5`) carry `limit:`
  marks, the others `judgment`. Out of scope's "`land --note` at 120 words: R-065" and "the ticket's prose sections
  in `ticket check`: R-155" are thus done here, not by those tickets.
