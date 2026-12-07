<!-- PL: Wynik R-072 (A-034, T-16, T-42; D-237), zamknięty 7.12 (bramka 3246/3246, recenzja PASS w rundzie 1). Jedna
funkcja `ownerText` w `src/job/usage.ts` rozpoznaje wiadomość właściciela (wpis Pi z rolą `user`) dla hooka wake,
czytnika sesji `limen stats` i sprawdzenia cytatu. Nowe `limen decide` (koordynator zarejestrowany) zapisuje
niezmienne wpisy `.limen/decisions/D-NNN.json` z cytatem z bieżącej sesji (`PI_SESSION_FILE`), zakresem i końcem,
z `--supersedes` i `--revokes`; stan wpisu jest wyliczany, a `limen status` pokazuje aktywne i liczy pozostałe.
Odstępstwa: pusty `--quote ""` daje kod 2 ze wspólnego parsera; odwołanie nie bierze `--scope` ani `--until`. -->

# R-072 outcome: `limen decide`, owner decisions with a checked quote, a scope and a lifetime

Done on 2026-12-07: the implementer's runs below (D-161 (a)), the main session's gate and `fails-before.mjs` (exit 0) and the
review (PASS in round 1, `review.md`). The tests of the ticket's scope, `npx tsc --noEmit`, `check.mjs`
and Biome pass; the full gate is the main session's.

## Done

1. **The one owner-message function (Change 2; T-16, A-034 revision 4), in `src/job/usage.ts`.**
   - `ownerText(message: PiWords): string | undefined`: a Pi message of role `user` is the owner's, and its words are
     its string content as it is, else its text parts joined by `\n` (an image-only owner message has the words `""`);
     any other role, a custom message (`custom`), a tool result (`toolResult`) or an assistant message, gives
     `undefined`. `PiWords` is `{ role, content? }`, which both `PiMessage` of `src/runtime/pi-api.ts` and a session
     file's `message` fit.
   - `messageOf` (the session file reader) validates the message's content (`optional(contentOf)`) and calls
     `ownerText`; an owner message becomes an entry of kind `user` with a new optional field `text`, its words. A
     `custom_message` (wake, context message, cue) and a footer (`custom`) are no `message` entry, so they never reach
     it. `startsRun` reads the kind through the constant `OWNER_MESSAGE`.
   - `ownerWords(file: SessionFile)`: the words of each owner message of a read file, which the quote check reads.
   - `hook/wake.ts`, `message_start`: `ownerText(event.message) !== undefined` sets `ownerTurnAt`, in place of
     `message.role === "user"`. Behaviour is unchanged.
2. **`src/owner/decisions.ts` (new, Change 3): the one store of owner decisions (T-25 (1)).**
   - Entries `.limen/decisions/D-NNN.json`: a decision `{ id, quote, decision, scope, until, supersedes?, session, at
     }`, a revoke `{ id, quote, revokes, session, at }` (Deviation 2). `session` is the Pi session id from the file's
     name. Written once by `atomicWrite(…, { exclusive: true })` under the lock of the folder `.limen/decisions/`.
   - `projectDecisions(root)`: every entry by number, none while the folder is missing (`ENOENT` only); a file that is
     no entry (the validator `entryOf`: the fields of its kind, the id, a `project` or `ticket:FNNN` scope, an end of
     the right form, `ticket-done` only for a ticket's scope) or whose id is not its name's is `BAD_DATA`.
   - `decisionState(decision, entries, today)`: `revoked by D-MMM` or `superseded by D-MMM` when a later entry names
     it; `expired` when its day is before the seat's local day (`localDay`, the day itself still active) or its ticket
     is in `closedFeatures` (`done/`, `dropped/`, the archive); else `active`. Never stored.
   - `decisionLines(root)`, for `limen status`: `Owner decisions (N active; whole entries in .limen/decisions/):`, one
     line per active decision `  D-NNN <decision> (<scope>, until <until>)` within `WIDTH`, the text cut at a space
     with a visible `…` when it does not fit (`fitted`, the label rule of T-24), and `  No longer active (expired,
     revoked or superseded): <n>`; nothing while no decision exists. A revoke holds no decision, so neither line counts
     it.
   - `decideOwner(input, cwd, again)`, the operation of `limen decide` (T-38): validate checks, in order, the
     registered coordinator (`registeredCoordinator`, `NOT_COORDINATOR`); the form (`DECISION_FORM`: a decision needs
     its non-blank text, `--scope` and `--until`; a revoke takes none of them and no `--supersedes`), the scope
     (`BAD_SCOPE`), the end (`BAD_UNTIL`: `ticket-done` with `project`, a day the calendar lacks, a day before today),
     the ids (`BAD_DECISION_ID`), all usage errors (exit 2); the entries (`BAD_DATA` before the lock); the current
     session (`NO_SESSION_FILE` without `PI_SESSION_FILE`; `SESSION_NOT_REGISTERED` for a file not directly in
     `coordinatorSessions(coordinatorId(root))`, a name that holds no session id the registration lists, or a file
     that is missing or no regular file, each with why); the quote (`QUOTE_NOT_FOUND` unless the trimmed quote is
     non-empty and an owner message's words include it exactly, the rule of `limen answer`); a ticket scope's ticket
     (`TICKET_CLOSED`, `NO_TICKET`); and the entry it supersedes or revokes (`DECISION_NOT_FOUND`, with `limen status`
     in `next`; `DECISION_NOT_ACTIVE`, naming its state), a fact held for apply's re-check under the lock (a concurrent
     end of it is `STATE_CHANGED`). Apply takes the next id and writes the entry.
   - `recordedLine(entry)`: `D-NNN is recorded: <decision> (<scope>, until <until>)`, `; it supersedes D-MMM` after a
     supersede, or `D-NNN is recorded: it revokes D-MMM`.
3. **`limen decide` (Change 4).** `src/commands/decide.ts` (new) through `operationHandler`, `next` null, no `ids`
   (Open point 1). `src/registry.ts`: object `owner`, kind `change`, public, abbreviated, summary "record the owner's
   decision, quoted from this session", schema `--quote` (required), the optional text `decision`, `--scope`,
   `--until`, `--supersedes`, `--revokes`, the refusals above, example `limen decide --quote "zawsze w UTC" "Export
   dates in UTC." --scope project --until 2026-12-31`.
4. **`limen status` (Change 5).** `src/project/summary.ts` prints `decisionLines` after the open questions.
5. **`rule`'s refusal (Change 5).** `src/old-names.ts`: `instead` adds "and limen decide records a time-bound
   instruction in the owner's own words for one project"; `next` stays null (D-046 (1)), with the comment saying why.
6. **Manual and docs (Change 6).** `templates/manual.md` → "Questions for the owner": one sentence, "Record a decision
   the owner gives in this conversation with `limen decide --quote "<the owner's words>" "<decision>" --scope
   project|ticket:FNNN --until <YYYY-MM-DD>|ticket-done|revoked`, its text in plain technical English, because the
   conversation ends at a handoff and `limen status` lists each active entry.", and `A-034, T-42` in the section's
   source comment; the coordinator's reference `test/runtime/context-message/owner-facing-coordinator.md` rewritten
   (`node --test test/rewrite-references.ts`). `docs/commands.md`: the generated help lines, the two usage lines, a
   paragraph on `decide` and its refusals in "Questions for the owner", and the `Owner decisions` section of `limen
   status` in "Inspect jobs". `docs/jobs.md`: a section "Owner decisions" on `.limen/decisions/` (the fields, the
   derived state, `BAD_DATA`, the account-writable folder), and the `limen rule` line of "Priority budget".
7. **Tests (Change 1).** `test/cli/decide.test.ts` (new, 20 tests); `test/job/usage.test.ts` (two new tests, and the
   entries test expects the owner message's `text`); `test/cli/status.test.ts` (two new tests); `test/cli/old-names.test.ts`
   (`RULE_LINE`); `test/help.test.ts` (the two help lines of `decide` in the golden). `test/registry.test.ts` needed no
   change: its coverage scans find a success test `limen decide: …` and a `CODE: …` test with the shared snapshot for
   every new code.

## Fails before

The tests were written first and run at `f6e7450e` with the source unchanged:
`node --test test/cli/decide.test.ts test/job/usage.test.ts test/cli/status.test.ts` → exit 1; 72 tests, 50 pass, 22
fail:

- `test/cli/decide.test.ts`, all 20 fail: `limen decide` is no command (`2, 'UNKNOWN_COMMAND'` where the test expects
  `1, 'QUOTE_NOT_FOUND'`, `2, 'DECISION_FORM'`, and so on).
- `test/job/usage.test.ts` fails as a file: `SyntaxError: The requested module '../../src/job/usage.ts' does not provide
  an export named 'ownerText'` (no shared owner-message function).
- `test/cli/status.test.ts`, 1 fails: "A-034: limen status lists each active owner decision on one line …" →
  `actual: [ 0, [], [] ]`, the expected `Owner decisions (4 active; …)` lines absent. The other new test, "limen
  status prints no owner decisions while .limen/decisions/ holds none", passes before and after, as it should.

AC-7, as the ticket writes it: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-072.fails test/cli/decide.test.ts test/job/usage.test.ts test/cli/status.test.ts` →
exit 0, "test/cli/decide.test.ts, test/job/usage.test.ts, test/cli/status.test.ts fail at HEAD (exit 1)"; 72 tests, 50
pass, 22 fail, the same 22 as above.

## Proof

From the repository root, on the final tree; the full gate is the main session's (D-161 (a)).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/cli/decide.test.ts test/job/usage.test.ts test/cli/status.test.ts test/registry.test.ts test/cli/old-names.test.ts test/hook/wake.test.ts test/structure.test.ts test/runtime/context-message.test.ts test/templates.test.ts` (AC-1 to AC-6) | 0 | 366 / 366 pass |
| `node --test test/help.test.ts test/cli/stats.test.ts test/job/statistics.test.ts test/fake-engine.test.ts test/cli/answer.test.ts test/cli/ask.test.ts test/references.test.ts test/final-line.test.ts test/hook/communication.test.ts test/hook/handoff.test.ts test/s3-finish-wake.test.ts test/runtime/coordinator-registration.test.ts test/cli/continue.test.ts test/limit-registry.test.ts test/config.test.ts test/parser.test.ts test/operation.test.ts` (what the change reaches beyond the ACs; `limen stats --sessions` counts as before) | 0 | 384 / 384 pass |
| `node --test test/rewrite-references.ts` (rewrote the coordinator's reference; runs `test/runtime/context-message.test.ts` and `test/cli/continue.test.ts`) | 0 | 102 / 102 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on the AC-9 files | 0 | 8 files |
| `npx biome check --error-on-warnings` on the other changed tests | 0 | 4 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-072.fails …` (AC-7) | 0 | 22 of 72 fail at HEAD, all three files |
| The main session: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-072.fails …` (AC-7, protocol step 4) | 0 | 22 of 72 fail at HEAD, all three files |
| The main session: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-072.gate` (AC-8) | 0 | 3246 / 3246 pass, tools 800 / 800 |
| `rebuild-reviewer`, round 1 (`review.md`) | — | PASS, AC-1–AC-10 met, seven notes |

## Deviations

1. **An empty `--quote ""` exits 2 with `BAD_ARGUMENT`, not 1.** Change 1 asks that "a quote that is empty or only
   spaces … exit 1 with their code"; the shared parser (T-19 (3)) reads an empty flag value as a missing one for every
   command (`readFlag` in `src/parser.ts`), before `decide` runs. A quote of spaces only reaches the check and exits 1
   with `QUOTE_NOT_FOUND`, as in `limen answer`. Both write nothing; the test "BAD_ARGUMENT: limen decide with an
   empty --quote exits 2 at the shared parser and writes nothing" holds it, and `docs/commands.md` says it.
2. **A revoke takes no `--scope` and no `--until`, and its entry has neither.** Change 4 says "`--scope` and `--until`
   required" and "a revoke takes no decision text", and Change 3 lists `decision`, `scope` and `until` in every entry.
   A revoke ends another entry for good, so a scope or an end of its own would mean nothing: `--revokes` with a
   decision, `--scope`, `--until` or `--supersedes` exits 2 with `DECISION_FORM`, and the entry is `{ id, quote,
   revokes, session, at }`. The validator refuses a revoke's file that holds a decision's fields.
3. **Refusals Change 4 does not name**: `NO_SESSION_FILE` and `SESSION_NOT_REGISTERED` (the session file's two
   refusals, which Change 4 asks to name why), `DECISION_FORM`, `BAD_SCOPE`, `BAD_UNTIL`, `BAD_DECISION_ID`,
   `DECISION_NOT_FOUND` and `DECISION_NOT_ACTIVE` are new codes; the ticket scope reuses `NO_TICKET` and
   `TICKET_CLOSED` of the ticket commands, and the quote `QUOTE_NOT_FOUND` of `limen answer`. Two choices within
   them: a ticket scope must name an open ticket (planned or active), since a closed ticket's decision would be
   `expired` at once (`TICKET_CLOSED`); and a day before today is refused (`BAD_UNTIL`), since the entry would be
   `expired` at once.
4. **`ownerText` validates every message's content** (`optional(contentOf)` in `messageOf`), not only an owner
   message's, so that the role is decided in one place: a `message` entry whose content is neither a string nor a list
   of parts with a string `type` is now an unread line, `BAD_DATA`, where before only an assistant message's content
   was checked. Pi writes no such entry; the counts of `limen stats --sessions` are unchanged on every test fixture.

## Unmeasured

- Whether the coordinator's bash tool sets `PI_SESSION_FILE` under the bridge on the seat, and whether a quote from
  Adrian's last message passes and one from a wake is refused there: seat step 7.3 (`plan.md` → `## Deployment`); no
  M-NN of `## Measurement` covers it. The engine fact is from Pi's code (`core/tools/bash.js:159-171`, `:185`).
- The coordinator manual's new sentence: the coordinator's reference grew by 313 bytes, and its context message with
  every module on from ≈9,496 to ≈9,575 tokens (bytes / 4, measured with the budget test's method), under the budget of
  11,832; the role's budget test passes (`test/runtime/context-message.test.ts`); the final budgets are R-086's (M-13).

## Open points

1. **No `ids` key for a decision.** T-37 and D-022 list `job`, `ticket` and `question`; Change 4 asks only that the
   line print the id, and no process reads it, so `decide` returns none. A key `decision` (`D-NNN`) would extend
   `src/outcome.ts`'s `Ids`, its validator and the registry's `IDS` test.
2. **A coordinator whose registration lists no session** (its wake hook did not run `addCoordinatorSession`) gets
   `SESSION_NOT_REGISTERED` for its real current session; the message names the registration. On the seat the wake
   hook adds each session at its start (A-033), so step 7.3 shows it.
3. **The check reads the whole session file**, every branch (Decision (3)), so a quote from an owner message on an
   abandoned branch of Pi's tree passes; that is the owner's word all the same.
4. **`.limen/decisions/` is account-writable** (G2's accepted risk, Risk 3): a job could write an entry or a line of
   the coordinator's session file. R-179 delivers the active entries to the coordinator and the jobs.
5. **A comment names the wrong Pi type** (review round 1, note 5): `src/job/usage.ts` cites pi-ai's `Message` at
   `types.d.ts:377-381`, where `UserMessage` stands (`Message` is at line 450); the ticket that next changes the
   owner-message function, R-076, corrects it.
6. **Owner decision ids share the plan's form** (review round 1, note 6): `D-NNN` in a product comment passes the T-30
   scan by resolving to an unrelated decision of `adrian-rebuild/plan.md`; Decision (2) chose the form as `Q-NNN`'s.
7. **No race test of T-38** (review round 1, note 7): an entry that ends between validate and apply is re-checked by
   `view.hold`, which no test runs, as for `limen answer`.
