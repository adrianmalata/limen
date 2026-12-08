<!-- PL: Wynik R-179 (A-034, T-42; D-237 (2)), z 8.12. Koordynator dostaje listę aktywnych decyzji
właściciela jako ukrytą wiadomość `limen-decisions` przy starcie przebiegu, po skrócie tablicy, tylko gdy kontekst nie
ma tej samej listy (porównanie tekstu T-15); po wygaśnięciu ostatniej dostaje `Owner decisions: none active.`. Zadanie
workera i recenzenta ticketu ma sekcję `## Owner decisions` z aktywnymi decyzjami zakresu tego ticketu, trzymaną w
validate spawnu (T-38 (2)). Przypomnienie i opis notatki przekazania sesji nie wymieniają już decyzji. Stan: done;
bramka 3534/3534, `fails-before` 15 z 138 na HEAD, recenzja runda 1 PASS z pięcioma uwagami (otwarte punkty 3–4). -->

# R-179 outcome: Active owner decisions reach the coordinator each run and a ticket's jobs

Drafted by the implementer on 2026-12-08 under D-161 (a): the tests of the ticket's scope and of the files whose code
the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-6) and the review are the main
session's. `ticket.md` → Decisions (1)–(4) are followed as written; the points that needed an engineering choice are
under Deviations.

## Done

1. **One reader (Change 2, T-25 (1)).** `src/owner/decisions.ts`: `activeDecisions(root, scope?)` reads the project's
   entries once and returns its active decisions by number, with a scope (`project` or `ticket:FNNN`) only those of
   that scope; the rule itself is one private function, `activeAmong(entries, today, scope?)`, which `decisionLines`
   (`limen status`) applies to its own single read, so its list and its "No longer active" count come from one read.
   `decisionLine(decision)` is the whole line for a model, `D-NNN <decision> (<scope>, until <until>)`, on one line
   (`oneLine`) and never cut; `limen status`'s `activeLine` and it share one form (`lineWith`), the status line still
   fitted to 100 characters with `…`.
2. **The coordinator's list (Change 3, Decisions (1), (2)).** `hook/communication.ts`: a fourth `before_agent_start`
   handler, registered after the board digest's (D-120's order: cue, notice, digest, decisions), returns a hidden
   `limen-decisions` custom message, never a system prompt:

   ```
   <limen-decisions>
   Owner decisions (2 active):
   D-005 <decision> (ticket:F001, until ticket-done)
   D-006 <decision> (project, until revoked)
   </limen-decisions>
   ```

   It is returned only when the compaction-aware context holds no such message or its newest one has another text (the
   digest's rule, T-15's text comparison), so a session's first run gets it, an unchanged list comes no second time,
   every change (a new entry, a revoke or supersede, a day passed, a ticket closed) sends the new list, and after a
   compaction that summarised it, it comes again. Once no decision is active, a context that holds an earlier list gets
   `Owner decisions: none active.` in the same tag pair; a context that holds none gets nothing. A job's session gets
   none. The three after-cue handlers are now registered by one loop (`afterCue`), which keeps `limenCommunication`
   within Biome's 70 lines.
3. **The task (Change 4, Decision (3)).** `src/job/spawning.ts`: `spawnDecisions` reads the active decisions of the
   ticket's scope (`ticket:FNNN`) for a worker or a reviewer of a ticket's number, under `view.hold`, so a `limen
   decide` between validate and apply ends the spawn in `STATE_CHANGED` before its first write (T-38 (2)); `ticketTask`
   adds `## Owner decisions` with one `- D-NNN …` line each after a worker's `## Criteria` (T-07's order) and before
   `## Prior findings`, the seam and the lead, or for a reviewer after the ticket's sections; no section when the
   ticket has none. Decisions of the project's scope stay out (`## Out of scope`).
4. **The handoff (Change 5, Decision (4)).** `hook/handoff.ts`: the reminder and the tool's note description drop
   "the decisions the owner gave in this conversation that no file holds yet"; `docs/seat/README.md` drops it from the
   handoff paragraph and says why the note carries no decision.
5. **Texts and docs (Change 6, T-09).** `templates/manual.md`: the reason of the `limen decide` sentence is now "because
   your runs get the active list and a ticket's jobs get its entries in their task" (was "because the conversation ends
   at a handoff and `limen status` lists active entries"); the coordinator's message with every module on went from
   32,015 to 32,020 bytes, 8,004 to 8,005 ≈tokens, budget 8,156 unchanged; the coordinator's reference was rewritten
   with `node --test test/rewrite-references.ts` (116/116 pass) and read in `git diff` (one line, that sentence).
   `docs/jobs.md`: the task's `## Owner decisions` in "How a job gets its ticket", and in "Owner decisions" how the
   coordinator's runs and the ticket's jobs get the active entries; `docs/commands.md` (`decide`): one sentence with a
   pointer; `docs/setup.md` ("Hooks", see Deviations).
6. **Tests.** `test/hook/communication.test.ts`: the message's content (each active entry whole, a 144-character
   decision uncut; expired, revoked and superseded entries out), no second send of the same list, the new list after
   each of the four changes (one test each, the passed day on a mocked `Date`), `none active.` after an earlier list,
   nothing with no entry and no list, the list again after a compaction, none in a job, and the order cue → digest →
   decisions; the existing `NO_PUBLISHED_COPY` test expects a fifth result, `ran`, for the new handler, which reads no
   file of the published copy. `test/job/spawning.test.ts`: the golden task of a worker (criteria, owner decisions,
   seam, lead) and of a re-review (sections, owner decisions, prior findings, lead, candidate) with D-001 of F002 active
   and an expired, a revoked, another ticket's and a project's entry left out; the `STATE_CHANGED` race of the hold.
   `test/hook/handoff.test.ts`: the reminder, and the tool's and the note's descriptions, name no decision.

## Proof

After the change, from the repository root on 2026-12-08, after the last source edit:

- `npx tsc --noEmit` → exit 0.
- AC-1: `node --test test/hook/communication.test.ts` → exit 0; 102 tests, 102 pass, 0 fail.
- AC-2: `node --test test/job/spawning.test.ts` → exit 0; 19 tests, 19 pass, 0 fail.
- AC-3: `node --test test/hook/handoff.test.ts` → exit 0; 17 tests, 17 pass, 0 fail.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0; 57 tests, 57 pass, 0 fail.
- AC-7: `npx biome check --error-on-warnings src/owner/decisions.ts hook/communication.ts src/job/spawning.ts
  hook/handoff.ts test/hook/communication.test.ts test/job/spawning.test.ts test/hook/handoff.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- `node --test --test-concurrency=4 --test-timeout=180000 test/references.test.ts test/structure.test.ts
  test/templates.test.ts test/registry.test.ts test/help.test.ts test/cli/status.test.ts test/cli/decide.test.ts
  test/cli/answer.test.ts` (the comment, structure, template and registry scans, and the commands that read the
  entries through `src/owner/decisions.ts`) → exit 0; 264 tests, 264 pass, 0 fail.
- `node --test --test-concurrency=4 --test-timeout=180000 test/cli/spawn.test.ts test/s1-spawn.test.ts` (every spawn
  path through `ticketTask` and the new hold) → exit 0; 136 tests, 136 pass, 0 fail.
- `node --test test/rewrite-references.ts` (before the last source edit, which touched only comments of
  `src/job/spawning.ts` and the hold's test) → exit 0; 116 tests, 116 pass, 0 fail; `git diff` of
  `test/runtime/context-message/` shows the one sentence of the manual.

The main session's runs (D-161 (a)):

- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-179.gate` → exit 0; 3534 tests, 3534
  pass, 0 fail; the tools 800/800.
- AC-5: below, under `## Fails before`.
- After review round 1: `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0.

## Fails before

The implementer's runs at `c64bb9b4` (R-138's commit), with the new tests and no source change yet, from the
repository root:

- `node --test --test-name-pattern="owner decision|A-034|limen-decisions" test/hook/handoff.test.ts
  test/hook/communication.test.ts` → 13 tests, 2 pass, 11 fail (output piped to grep, so no exit code kept). The
  nine communication tests fail because no handler returns a `limen-decisions` message (the run's messages are
  `[ 'limen-turn-cue' ]`, or
  `[ 'limen-turn-cue', 'limen-board' ]` with a board); both handoff tests because the reminder and the note's
  description hold "decisions" (`[ true, true, true, true, true ]` for `[…, false, …]`). The two that pass (nothing with
  no entry and no list; none in a job) hold at `HEAD` too.
- `node --test --test-name-pattern="Owner decisions" test/job/spawning.test.ts` → 2 tests, 0 pass, 2 fail (exit
  code not kept): the worker's and the re-review's task have no `## Owner decisions` section (`actual` goes from the
  criteria, or the ticket's sections, straight to `## Seam` or `## Prior findings`). The hold's race test was written
  after the change; the `fails-before.mjs` run below shows it fails at `HEAD`.

Then, with the whole change in the working tree, `node adrian-rebuild/tools/fails-before.mjs --out <scratchpad
file> test/hook/communication.test.ts test/job/spawning.test.ts test/hook/handoff.test.ts` → exit 0
("fails-before: exit 0"); at `HEAD` with the new tests, 138 tests, 123 pass, 15 fail, these:

- A-034: a coordinator's run returns a hidden limen-decisions message that lists each active owner decision whole, and
  no other
- A-034: a coordinator's next run with the same active decisions returns no limen-decisions message
- A-034: after a new entry / a revoke / a day passed / a ticket closed the coordinator's next run returns the new list
  of active decisions (four tests)
- A-034: once no decision is active, a coordinator whose context holds an earlier list gets Owner decisions: none
  active.
- A-034: after a compaction that summarised the list the coordinator's next run returns it again
- A-034: a coordinator's run with a board and an active decision returns the cue, the board digest, then the list
- NO_PUBLISHED_COPY: with no published copy a coordinator's session_start and each before_agent_start handler that
  reads a project file fail with it (the expected fifth result, `ran`, of the new handler)
- A-034: a worker's task holds ## Owner decisions with its ticket's active entries, after its criteria and before its
  seam and lead
- A-034: a re-review's task holds ## Owner decisions with its ticket's active entries, after its ticket's sections and
  before its prior findings
- A-034: a worker spawn whose ticket's owner decisions change between its checks and its writes ends in STATE_CHANGED
  and writes nothing ("Missing expected rejection.")
- the reminder asks for the handoff tool at a clean point and one line to the owner, and names no owner decision
- the handoff tool's description and its note's description name no owner decision

AC-5, the main session's run: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-179.fails test/hook/communication.test.ts test/job/spawning.test.ts
test/hook/handoff.test.ts` → exit 0 ("fails-before: test/hook/communication.test.ts, test/job/spawning.test.ts,
test/hook/handoff.test.ts fail at HEAD (exit 1)"); at `HEAD` 138 tests, 123 pass, 15 fail, the same 15 as above.

## Deviations

1. **`docs/setup.md` changes, a file outside Change 6:** its "Hooks" section said a run gets "two more hidden Pi custom
   messages" and that the board digest "comes in the coordinator only, last"; it now says "up to three", the digest no
   longer "last", and names the `limen-decisions` list, read from `.limen/decisions/`, not the published copy. Leaving
   it would have made the doc false.
2. **`decisionLines` does not call `activeDecisions`:** it needs every decision for its count, so it applies the one
   rule (`activeAmong`) to the read it makes anyway; calling `activeDecisions` there would read the folder twice and
   let a `limen decide` in between make the count and the list disagree. The hook and the task call `activeDecisions`.
3. **The spawn holds the ticket's decisions** (`view.hold`, T-38 (2)), which the ticket does not name: without it a
   `limen decide` run in the same assistant message as a `limen spawn` (Pi runs tool calls in parallel, E-19) could give
   the job a task without an entry recorded before the job was created. A test covers the race.
4. **The message's form:** the ticket fixes the line, `D-NNN <decision> (<scope>, until <until>)`, and `Owner
   decisions: none active.`; the header `Owner decisions (N active):` (as `limen status`'s, without the folder) and the
   tag pair `<limen-decisions>` (as the cue's, the notice's and the digest's, D-114 (3)) are mine. In the task the lines
   are Markdown list items (`- D-NNN …`), as the criteria's; in the message they are bare, as the notice's.
5. **`none active.` only against an earlier list in the context:** with entries that are all no longer active and no
   list in the context (a new session, or a compaction that summarised the last list), nothing is sent; the ticket's
   case "no entry ever and none in the context" is read as "no list in the context", per Decision (2)'s "after an
   earlier one".
6. **The place of `## Owner decisions`:** "after the ticket's sections and before `## Prior findings`" is read with
   T-07's order, so a worker's section comes after its `## Criteria`.

## Open points

1. **A compaction can keep a stale list in its summary:** the list's message comes again after a compaction only while
   some decision is active; if the last one ended after the summary was written, nothing says `none active.` (Deviation
   5). The same holds for the board digest's rule.
2. **A continuation gets no new entries:** its task is the coordinator's instruction (`docs/jobs.md`), so an entry
   recorded after a job's spawn reaches only a later spawn of the ticket (Decision (3)); the coordinator can name it in
   the instruction.
3. **A damaged entry fails the list's handler on every run** with `BAD_DATA`, which Pi shows as an extension error,
   until the file is repaired; `limen status`, `limen decide` and the spawn of any ticket's worker or reviewer refuse
   with the same error (`docs/jobs.md` says so since review round 1, note 2).
4. **A forged entry reaches the models (review round 1, note 1):** a process of the agents' account can write a
   `.limen/decisions/` file that no quote check passed, and since this ticket the coordinator's runs and the ticket's
   job tasks read it as the owner's, where before only `limen status` showed it; gate 2's accepted risk of the same
   account (records on the agents' account) covers it, and `docs/jobs.md` names it.

## Unmeasured

- The list as one Limen custom message in the coordinator's session file, a job's task with its ticket's entry, and
  the list without an entry after its `--until` date, on the seat: seat step 7.10, `unmeasured` here; the model's view
  of the message under the bridge, M-02.
- Whether the list in context lowers owner touchpoints (decisions asked again): `unmeasured`, M-08 and M-05.
- The coordinator's context message size on the seat: `unmeasured` there, M-01; the budget test (M-13) passes here.
