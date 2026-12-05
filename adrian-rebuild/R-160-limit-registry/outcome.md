<!-- PL: Wynik R-160: nowy moduł `src/limit-registry.ts` trzyma 92 limity (wartość, jednostka, miejsce egzekwowania,
powód, źródło, klucz właściciela, test), a każde miejsce egzekwujące bierze z niego wartość; tabelę w `docs/setup.md`
generuje z niego jedna funkcja, a test pada, gdy się różnią. `test/templates.test.ts` wymaga znacznika `limit:` albo
`judgment` przy każdej liczbie-limicie w `templates/`. Runda poprawek 1 dodała cięcia z decyzji 7 i 8 (z listą trafień
`git grep`) i cytaty z decyzji 9; runda poprawek 2 (decyzja 10) dodała sterowanie przed limitem czasu, ostrzeżenia o
ciszy i oknach widoków, progi kolejki startu i inne trafienia nowych wzorców, a test miejsc czyta kod przez drzewo
składni; decyzja 11 dodała trzy liczniki nieudanych przebiegów przed alertem i trzy domyślne wartości bramki kolejki
startu, z wykluczeniami zapisanymi w liście trafień i w punkcie otwartym 9. Stan: zamknięty w nocy 5/6.12 — bramka
2994/2994, `fails-before` zaliczony (jedna obca porażka zmierzona, A-100, R-168), recenzja rundy 3 PASS; decyzje
nocne 5, 6, 8, 10 (2) i 11 czekają na potwierdzenie Adriana. -->

# R-160 outcome

## What was done

The first run of the implementer made Changes 1–5 and stopped at `BLOCKED` on the marks in the files `limen init`
copies; the second run applied Decision 6, ran the tests of the scope and wrote this draft; the third run made review
round 1's fixes (Decision 7, `## Fix round 1`), the fourth those of Decision 8 (the same section, items 5–7), the fifth
the citations of Decision 9 after the main session's gate (item 8), the sixth review round 2's fixes (Decision 10,
`## Fix round 2` items 1–5), the seventh those of Decision 11 (the same section, item 6), and the items below read as
of it.

1. **The registry** (Change 1, Decisions 1, 4, 5, 7, 8, 10 and 11): `src/limit-registry.ts` (new) holds `LIMITS`, 92 entries, each
   with `id`, `value`, `unit`, `enforcedAt` (one or more places, each a path and the function or constant there),
   `reason`, `source` (T-NN or A-NNN), `ownerKey` where the owner's `limits.json` may set it (`toolCalls`, `toolStall`,
   `prepare`, `wakeGrace`, `handoffPercent`, `maxOpenDecisions`) and `test` (a file and a fragment of a test's title).
   `limitValue(id)` gives a value in its unit, `limitMilliseconds(id)` a duration's in milliseconds; the module imports
   nothing. The entries cover facts 1 and 6 (`context-lines`, `output-bytes`, `job-minutes`, `tool-calls`,
   `record-bytes`, `line-width`, `group-wait-seconds`, `board-lines`, `label-characters`, `github-answer-characters`,
   `note-words`, `open-decisions`, `ticket-words`, the four bullet bounds of `## Scope` and `## Out of scope`,
   `check-minutes`, `check-tail-lines`, `check-tail-bytes`, `proven-tickets`) and the constants of fact 2 that Decision
   1 counts as limits, since a role or the owner meets them: `tool-stall-minutes`, `stall-idle-percent`,
   `prepare-minutes`, `wake-grace-minutes`, `handoff-percent`, `handoff-step-percent`, `group-reserve-seconds`,
   `github-request-characters`, `job-token-characters`, `result-characters`, `verdict-bytes`, `share-characters`,
   `sleep-seconds`, `bash-call-seconds`, `status-days`, `picture-files`; and those of Decision 7 (1) and (2):
   `github-title-characters`, `github-body-characters`, `github-discussion-characters`, `github-comment-characters`,
   `github-fragment-characters`, `github-log-lines`, `foreign-work-characters`, `picture-summary-characters`,
   `group-minutes`; the 30 of Decision 8 (`## Fix round 1` item 5); the 10 of Decision 10 (`## Fix round 2` items 1, 2
   and 4); and the 6 of Decision 11 (`## Fix round 2` item 6). A duration's unit is seconds, minutes, hours or days; a
   count of runs in a row is in attempts or runs.
2. **The enforcing sites** (Change 1, T-25): 58 files of `src/`, `hook/` and `seat/` read their value from the entry
   (`limitValue` or `limitMilliseconds`) instead of a literal. Exported copies that existed only to share a value go:
   `GITHUB_ANSWER_MAX` (`src/integrations/github-review.ts`), `RECENT_MS` (`src/job/listing.ts`) and
   `MAX_CONTEXT_LINES` (no longer exported from `src/runtime/context-message.ts`); their readers take the entry.
   `src/job/spawning.ts` gains `taskLabel` (the 80-character cut), `src/spec/ticket-rules.ts` builds its two `fix`
   texts from the bullet bounds, and `src/platform/systemd-units.ts` and `src/job/reference.ts` build their messages
   from the value. Comments that restated a value ("else 3 minutes", "900", "30 minutes by default") name the registry.
3. **The docs** (Change 2): `docs/setup.md` → `### Limit registry` after `### Limits file`, an introduction, and the
   table between `<!-- limits:begin -->` and `<!-- limits:end -->` that `limitTable()` generates (limit, value with its
   unit, where, why with its source, owner key). The introduction names the kind of a limit and the exceptions of
   Decisions 8, 10 and 11 (`## Fix round 1` item 6, `## Fix round 2` items 5 and 6), the two marks and, by Decision 6, says that
   the files `limen init` copies carry none and that `test/templates.test.ts` lists their lines.
4. **The registry's test** (Change 3): `test/limit-registry.test.ts` (new): the section equals `limitTable()` (A-084);
   it stands under `### Limit registry` after `### Limits file`; the ids are unique and in the mark's form; every
   entry's test file exists and holds a test whose title holds the fragment; every place exists, imports
   `src/limit-registry.ts`, reads the entry by its id and declares the named function or constant, each in its code,
   read through the TypeScript syntax tree, so a comment counts for none (Decision 10 (3), with a fixture test); every
   source is a T-NN or A-NNN; and, in a test of its own (Decision 7 (4)), a place of an entry with an owner key holds
   that key as a string in its code.
5. **Tests a limit needed** (Change 1's `test`): where no test showed a limit's refusal or cut, one was added:
   `GROUP_TIMEOUT_SHORT` (`test/cli/group.test.ts`), the label's 80 characters (`test/cli/spawn.test.ts`), the
   record's 1 MiB (`test/job/record.test.ts`), the share's 4000 characters (`test/s8-groups.test.ts`), the no-job
   answer's 1600 characters (`test/integrations/github-claims.test.ts`), the prepare limit
   (`test/runtime/job-setup.test.ts`), PROVEN's 10 tickets (`test/project/lanes.test.ts`) and the picture check's 10,000
   files (`test/picture/dataset.test.ts`, new); and in fix round 1 the claim's cuts
   (`test/integrations/github-poller.test.ts`), the terminal comment's fragment and log lines
   (`test/integrations/github-outbound.test.ts`, new), the foreign-work report's line (`test/runtime/foreign-work.test.ts`),
   the picture summary (`test/picture/picture-model.test.ts`, new) and the group's default time limit
   (`test/cli/group.test.ts`); for Decision 8 the 22 tests that `## Fix round 1` item 5 names; for Decision 10 the
   six that `## Fix round 2` items 1, 2 and 4 name; and for Decision 11 the three holds of the start queue's gate that
   `## Fix round 2` item 6 names. `GROUP_TIMEOUT_SHORT`
   leaves the list of refusals with no test in
   `test/registry.test.ts`. The mistake guard's import test (`test/runtime/mistake-guard.test.ts`) admits the registry,
   which imports nothing.
6. **The templates check** (Change 4, Decisions 2, 3, 5 and 6): `test/templates.test.ts` reads every Markdown file under
   `templates/`, blanks HTML comments, code spans and fenced code, and finds every number of a bound (digits or number
   words after a bound word, or before a unit). A line's number must be covered by a `<!-- limit: <id> -->` mark whose
   entry has that value and unit, or the line carries `<!-- judgment -->`; a limit mark that covers no number, a mark
   of an unknown id and a judgment mark with nothing to cover fail too. In a file `limen init` copies
   (`templates/styleguide.md`, `templates/spec/**`), any mark fails, and `LISTED_LINES` (file, fragment of the line,
   limit id or `judgment`) gives the lines their marks, checked the same way; an entry that finds not exactly one line,
   or names a file init does not copy, fails. A unit test shows the scan on a fixture, and one shows the list on a
   fixture (a mark fails, an unlisted bound fails, a stale fragment fails).
7. **The marks** (Decisions 3 and 5): `limit:` marks on `group-member.md:6` (`group-wait-seconds`), `manual.md:44`
   (`job-token-characters`), `manual.md:51` (`label-characters`, with `judgment` for "about forty characters", R-067)
   and `manual.md:97` (`note-words`); `judgment` marks on `judge.md:7`, `keeper.md:14`, `worker.md:15`, `manual.md:59`,
   `manual.md:119`, `modules/quality/manual.md:2`, `picture/CONTRACT.md:85` and `:89`, `registers/agent.md:15`,
   `registers/owner.md:15`, `:19` and `:26`, `registers/specs.md:7` and `:8`. Each mark follows the line's last
   character with no space, so a stripped line equals the old one. `templates/styleguide.md`, `templates/spec/vision.md`
   and `templates/spec/build.md` are as at HEAD; `LISTED_LINES` holds `context-lines` for `styleguide.md:3` and
   `vision.md:3`, and `proven-tickets` and `judgment` for `build.md:5`.
8. **The tests that read package texts**: `test/runtime/context-message.test.ts` and `test/hook/communication.test.ts`
   strip inline comments as the context message does; the A-011 test reads the project's styleguide whole, since a
   project file keeps its comments (D-142). No budget and no reference file changed.

## Fix round 1

Review round 1 (`review.md` → Round 1), ticket Decision 7 (1)–(4) (items 1–4); finding 5 is rejected there and left as
it was. Then ticket Decision 8 (1)–(3) (items 5–7), drawn from the sweep the third run reported as Open point 5, and,
after the main session's gate, ticket Decision 9 (item 8).

1. **The claim's cuts** (7 (1)): `github-title-characters` 500, `github-body-characters` 6,000,
   `github-discussion-characters` 12,000 and `github-comment-characters` 4,000, read by `newClaim`
   (`src/integrations/github-poller.ts`). A test through `acceptGithubComment` shows the cut of a title, a body and a
   triggering comment, each with its line. A discussion's at most three listings keep at most 3,500 characters each
   (`writersOnly`), which leaves it below 12,000 but for a few notice lines, so `boundedContext` is exported and its
   test gives it the discussion's bound.
2. **Cuts a person or a role reads, and a run's default** (7 (2)): `github-fragment-characters` 1,600
   (`terminalComment`) and `github-log-lines` 10 (`evidenceOf`) of `src/integrations/github-outbound.ts`,
   `foreign-work-characters` 300 (`kept`, `src/runtime/foreign-work.ts`), `picture-summary-characters` 200
   (`firstSentence`, `src/picture/picture-model.ts`) and `group-minutes` 90 (`groupStartOptions`,
   `src/job/group-control.ts`), each with a test of its cut or default. The templates check finds no number on
   `modules/group/manual.md:13` ("defaults to 90m": no bound word before it, and `m` is no unit of the scan), so the
   line has no mark.
3. **No copy of a registry value** (7 (3)): the help's "8-character token" and "at most 120 words" (`src/registry.ts`)
   are built from `job-token-characters` and `note-words`; `GROUP_TIMEOUT_SHORT` ends "--timeout above 60s", from
   `group-reserve-seconds` (Deviation 4); `jobToken` (`src/job/job.ts`) draws half as many random bytes as
   `job-token-characters` and keeps that many hex characters, and it is a third place of that entry, so the registry's
   place test checks that it reads it. The help's other copies of registry values follow the same rule (Deviation 3).
   The help's text is unchanged: `test/help.test.ts` and its staleness test of `docs/commands.md` pass.
4. **One test, one mechanism** (7 (4)): "each limit's source is a rule of taste or a finding of the audit" and "a
   limit with an owner key has a place that reads that key of the project's limits file" are two tests.

Test first: with the nine entries in `LIMITS`, `src/job/job.ts` a place of `job-token-characters` and the new tests
written, but no place reading its new entry and the docs table as before, `node --test test/limit-registry.test.ts`
gave 7 tests, 5 pass, 2 fail, for the expected reasons (the A-084 one shows the table's nine missing rows and the old
`job-token-characters` row):

```
✖ A-084: the limits section of docs/setup.md equals the table the registry generates (12.762144ms)
✖ T-10: every place a limit names exists, imports src/limit-registry.ts, reads the limit by its id and declares the named function or constant (5.963078ms)
  + [
  +   'group-minutes: src/job/group-control.ts: reads no limit "group-minutes"',
  +   'github-title-characters: src/integrations/github-poller.ts: reads no limit "github-title-characters"',
  +   'github-body-characters: src/integrations/github-poller.ts: reads no limit "github-body-characters"',
  +   'github-discussion-characters: src/integrations/github-poller.ts: reads no limit "github-discussion-characters"',
  +   'github-comment-characters: src/integrations/github-poller.ts: reads no limit "github-comment-characters"',
  +   'github-fragment-characters: src/integrations/github-outbound.ts: imports no src/limit-registry.ts',
  +   'github-fragment-characters: src/integrations/github-outbound.ts: reads no limit "github-fragment-characters"',
  +   'github-log-lines: src/integrations/github-outbound.ts: imports no src/limit-registry.ts',
  +   'github-log-lines: src/integrations/github-outbound.ts: reads no limit "github-log-lines"',
  +   'job-token-characters: src/job/job.ts: imports no src/limit-registry.ts',
  +   'job-token-characters: src/job/job.ts: reads no limit "job-token-characters"',
  +   'foreign-work-characters: src/runtime/foreign-work.ts: reads no limit "foreign-work-characters"',
  +   'picture-summary-characters: src/picture/picture-model.ts: imports no src/limit-registry.ts',
  +   'picture-summary-characters: src/picture/picture-model.ts: reads no limit "picture-summary-characters"'
  + ]
  - []
```

After the places read their entries and the table was regenerated, 7 of 7 pass. The seven new tests of the cuts and
the default passed before that too (7 of 7), as they should: the code cut there before, and the registry keeps it.

5. **The remaining cuts** (8 (1)): 30 entries join `LIMITS`; each place reads its value from its entry (`limitValue`)
   instead of a literal, and each entry names a test of its cut, 22 of them new (marked *new*). Two places of one meaning
   and value share an entry: `tool-detail-characters`, `named-files`, `failure-tail-lines`, `quoted-value-characters`.

   | Entry | Value | Places | Test |
   |---|---|---|---|
   | `steer-log-characters` | 120 characters | `hook/steering.ts` `preview` | `test/hook/steering.test.ts`, *new* |
   | `github-excerpt-characters` | 1,200 characters | `src/integrations/github-poller.ts` `writersOnly` | `test/integrations/github-poller.test.ts`, *new* |
   | `github-listing-characters` | 3,500 characters | the same `writersOnly` | the same file, *new* |
   | `github-listing-comments` | 100 comments | the same file's `discussionOf` (its `PAGE` before) | the same file, *new* |
   | `github-receipt-characters` | 250 characters | the same file's `unconfirmedReceipt` (Deviation 6) | the same file, *new* |
   | `team-reason-characters` | 240 characters | `src/job/group-rounds.ts` `teamEnding` (Deviation 6) | `test/job/group-rounds.test.ts`, *new* |
   | `group-delivery-events` | 8 events | `src/job/group-events.ts` `acceptBatch` | `test/job/group-events.test.ts`, *new* |
   | `group-delivery-characters` | 8,000 characters | the same `acceptBatch` | the same file, *new* |
   | `herdr-request-bytes` | 1 MiB | `src/integrations/coordinator-wake.ts` `herdrPrompt` | `test/integrations/coordinator-wake.test.ts`, *new* |
   | `start-wakes` | 3 wakes | `hook/wake.ts` `SUMMARY_ABOVE` | `test/hook/wake.test.ts` (A-033, four jobs) |
   | `tab-jobs` | 3 jobs | `hook/wake.ts` `jobDisplay` | `test/hook/wake.test.ts`, *new* |
   | `status-value-characters` | 160 characters | `src/job/listing.ts` `displayed` | `test/job/listing.test.ts`, *new* |
   | `status-tool-characters` | 24 characters | `src/job/view.ts` `runningFacts` | `test/job/view.test.ts`, *new* |
   | `log-tail-lines` | 20 lines | `src/job/listing.ts` `readLog` | `test/job/listing.test.ts`, *new* |
   | `log-tail-bytes` | 4 KiB | the same `readLog` | the same file, *new* |
   | `reference-candidates` | 10 jobs | `src/job/reference.ts` `listed` (`CANDIDATES`) | `test/job/reference.test.ts`, *new* |
   | `reference-hint-characters` | 3 characters | the same file's `hints` (`HINT_LENGTH`) | the same file, *new* |
   | `changed-paths` | 5 paths | `src/job/read-only.ts` `difference` (`SHOWN_PATHS`) | `test/job/read-only.test.ts` |
   | `named-files` | 20 files | `src/job/landing.ts` `checkOwnerFiles` (`NAMED_OWNER_FILES`); `seat/owner-channel.ts` `named` (`NAMED_FILES`) | `test/cli/land-refusals.test.ts` (OWNER_FILES) |
   | `failure-tail-lines` | 20 lines | `src/spec/lanes.ts` `passHook` (`HOOK_LINES`); `seat/deploy.ts` `verify` (`OUTPUT_TAIL_LINES`) | `test/project/lanes.test.ts` (HOOK_REJECTED) |
   | `quoted-value-characters` | 40 characters | `src/boundary.ts` `cut` (`SHOWN`); `src/job/migration.ts` `migrateFolder` | `test/boundary.test.ts` |
   | `ticket-quote-characters` | 60 characters | `src/spec/acceptance.ts` `quoted` (`QUOTED`) | `test/spec/acceptance.test.ts`, *new* |
   | `ask-fewest-options` | 2 options | `src/owner/question-changes.ts` `checkedParts` | `test/cli/ask.test.ts` (QUESTION_PARTS, one option) |
   | `ask-most-options` | 3 options | the same `checkedParts` | `test/cli/ask.test.ts`, *new* |
   | `gh-reason-characters` | 200 characters | `src/runtime/checks-step.ts` `callFailure` (`REASON_CHARACTERS`) | `test/runtime/checks-step.test.ts`, *new* |
   | `ranked-units` | 3 units | `src/runtime/queue-diagnosis.ts` `ranked` (`RANKED`) | `test/runtime/queue-diagnosis.test.ts` |
   | `picture-reason-characters` | 160 characters | `src/picture/activity.ts` `jobActivity` | `test/picture/activity.test.ts`, *new* |
   | `tool-detail-characters` | 80 characters | `src/runtime/stream.ts` `toolDetail`; `src/picture/activity.ts` `commandDetail` | `test/runtime/stream.test.ts`, *new* |
   | `egress-target-characters` | 260 characters | `seat/egress-proxy.ts` `shortened` (`SHOWN`) | `test/seat/egress-proxy.test.ts`, *new* |
   | `egress-head-bytes` | 8 KiB | `seat/egress-proxy.ts` `HEAD_LIMIT` | `test/seat/egress-proxy.test.ts` |

   The messages that stated a value now build it from the entry: `limen ask`'s refusal "where it needs 2 or 3" and its
   help's "give 2 or 3" (`src/registry.ts`, Deviation 9); a comment that restated one names its constant or the
   registry. No text a role reads changes: the values are those of the code before.
6. **The docs' introduction** (8 (2)): `docs/setup.md` → `### Limit registry` opens with the kind of (1) ("The bounds in
   Limen's code that refuse, cut (with a notice or without), stop or warn on what a role, the owner or a person gives,
   reads or runs, an excerpt inside a message and a list cut at a count included") and the exceptions of (2) ("the shown
   length of a format, such as a commit's 12 characters, a date's 10 or the slug of a job id's 32 …; Limen's own polls,
   retries, lock waits, staleness bounds and network timeouts …; a read guard of a file only Limen writes, but the job
   record's (`record-bytes`); and the layout of the help, but its width (`line-width`)") in place of "Every bound". The
   module comment of `src/limit-registry.ts` says the same.
7. **The sweep** (8 (3)): three `git grep` commands, run at HEAD `501b8008`, the tree before any of R-160, so they find
   every bound as the literal or constant it was; the same commands on the working tree find the same places (their
   lines moved, each reading its entry now, some through a local name the pattern does not match) and no other.

   (a) A literal or constant bound of `slice` or `substring`, as a first-part cut `(0, N)` or a last-part cut `(-N)`,
   78 matches:

   ```
   git grep -nP '\.(slice|substring)\((?:0, *|-)(?:\d{2,}|[3-9]|[A-Z][A-Z0-9_]+\b(?!\.)|limitValue)' HEAD -- src hook seat
   ```

   (b) Every call of `boundedContext` and `clipped`, and of the other cut functions the variable-bound `slice`s of (a)'s
   files lead to (`clip`, `within`, `tail`), 18 matches:

   ```
   git grep -nE '\b(boundedContext|clipped|clip|within|tail)\(' HEAD -- src hook seat
   ```

   (c) A comparison of a length, a size or a count with a number or a constant, 49 matches:

   ```
   git grep -nP '(?:\.(?:length|size|byteLength)|\b[a-z]*(?:[Cc]ount|[Ll]ines|[Ww]ords|[Bb]ytes|[Cc]haracters|used))\s*(?:[<>]=?|===)\s*(?:\d[\d_]{1,}|[3-9]\b|[A-Z][A-Z0-9_]+\b|limitValue)|(?:\b\d[\d_]+|\b[3-9]|\b[A-Z][A-Z0-9_]+)\s*(?:[<>]=?|===)\s*[\w.]+\.(?:length|size|byteLength)\b' HEAD -- src hook seat
   ```

   Every match, by its place at HEAD, in an entry:
   - `board-lines`: `hook/communication.ts:513` (c).
   - `check-tail-lines`: `src/job/criteria-output.ts:75` (c).
   - `context-lines`: `seat/owner-channel.ts:577` (c), `src/runtime/context-message.ts:301` (a), `:302` (c).
   - `github-answer-characters`: `src/integrations/github-claims.ts:83` (c), `src/integrations/github-poller.ts:477` (c).
   - `github-title-characters`, `github-body-characters`, `github-discussion-characters`, `github-comment-characters`:
     `src/integrations/github-poller.ts:718`, `:719`, `:720`, `:724` (b); `:137` (b) is `boundedContext` itself.
   - `github-fragment-characters`: `src/integrations/github-outbound.ts:95` (a); `github-log-lines`: `:68` (a).
   - `github-excerpt-characters`: `src/integrations/github-poller.ts:810` (a, c); `github-listing-characters`: `:811` (c);
     `github-listing-comments`: `:777` (c); `github-receipt-characters`: `:852` (a).
   - `foreign-work-characters`: `src/runtime/foreign-work.ts:328` (b); `:322` (b) is `within` itself.
   - `label-characters`: `src/job/spawning.ts:300` (a).
   - `line-width`: `seat/alerts.ts:886`, `:889` (c), `:890` (a); `src/help.ts:18`, `src/parser.ts:218`,
     `src/owner/questions.ts:153`, `:159` (c), through `WIDTH`; `src/platform/systemd-units.ts:196` (c);
     `src/runtime/foreign-work.ts:406` (b); `src/spec/ticket-outcome.ts:94`, `:105` (b), `:114` (c); `:147` (b) is
     `clipped` itself.
   - `note-words`: `src/job/landing.ts:249` (c). `ticket-words`: `src/spec/ticket-rules.ts:287` (c).
   - `picture-files`: `src/picture/dataset.ts:44` (c), `:56` (a). `picture-summary-characters`:
     `src/picture/picture-model.ts:713` (c), `:716` (a).
   - `proven-tickets`: `src/spec/lanes.ts:108` (a).
   - `result-characters`: `src/job/result.ts:113` (a), `:109` (c), and `src/project/handoff-archive.ts:154` (a), `:151`
     (c); `RESULT_READ` and `SHOWN_BYTES` there are four bytes for each of its characters, the read window of the cut.
   - `share-characters`: `src/job/group-events.ts:40` (c). `group-delivery-events` and `group-delivery-characters`:
     `:273` (c).
   - `verdict-bytes`: `src/job/result.ts:85` (c).
   - `steer-log-characters`: `hook/steering.ts:371` (a, c). `start-wakes`: `hook/wake.ts:894` (c). `tab-jobs`:
     `hook/wake.ts:1493` (a, c), `:1501` (a).
   - `team-reason-characters`: `src/job/group-rounds.ts:243` (a). `herdr-request-bytes`:
     `src/integrations/coordinator-wake.ts:91` (c).
   - `status-value-characters`: `src/job/listing.ts:473` (a, c). `log-tail-lines`: `:509` (a). `log-tail-bytes`: `:510`
     (c). `status-tool-characters`: `src/job/view.ts:182` (b); `:248` (b) is `clip` itself.
   - `reference-candidates`: `src/job/reference.ts:187` (a). `reference-hint-characters`: `:166` (c).
   - `changed-paths`: `src/job/read-only.ts:98` (a). `named-files`: `src/job/landing.ts:781` (a),
     `seat/owner-channel.ts:587` (a). `failure-tail-lines`: `src/spec/lanes.ts:743` (a), `seat/deploy.ts:429` (c),
     `:430` (a).
   - `quoted-value-characters`: `src/boundary.ts:96`, `:110` (c), `src/job/migration.ts:557` (a).
     `ticket-quote-characters`: `src/spec/acceptance.ts:172` (a, c).
   - `ask-fewest-options` and `ask-most-options`: `src/owner/question-changes.ts:223` (c).
   - `gh-reason-characters`: `src/runtime/checks-step.ts:189` (a). `ranked-units`: `src/runtime/queue-diagnosis.ts:87`
     (a).
   - `picture-reason-characters`: `src/picture/activity.ts:108` (a). `tool-detail-characters`: `:386` (a),
     `src/runtime/stream.ts:127` (a).
   - `egress-target-characters`: `seat/egress-proxy.ts:212` (a, c). `egress-head-bytes`: `:153` (c).

   Every other match, out by (2):
   - The shown length of a hash: `hook/wake.ts:948`; `seat/alerts.ts:224`, `:254`, `:522` and `seat/main-watch.ts:525`
     (`TIP_CHARACTERS`); `seat/owner-channel.ts:974`; `src/commands/answer.ts:27`; `src/commands/keeper.ts:79`, `:192`
     (7); `src/job/criteria-output.ts:25` (a folder named by its tip); `src/job/criteria-runs.ts:220`, `:233`, `:487`;
     `src/job/criteria.ts:94`; `src/job/listing.ts:258`; `src/job/read-only.ts:248`; `src/job/wake-text.ts:89`;
     `src/lock.ts:394` (32 hex characters of the lock's identity hash); `src/owner/question-changes.ts:275`, `:397`;
     `src/project/coverage-rule.ts:224` and `src/project/replaying.ts:61`, `:277`, `:331` (`HELD_DIGITS`);
     `src/project/project-wake.ts:59`, `:195`, `:217` (`KEY_DIGITS`); `src/runtime/checks-step.ts:193`,
     `src/runtime/hold-step.ts:199` and `src/runtime/owner-step.ts:297` (`SHORT`); `src/runtime/coordinator-session.ts:37`
     (`ID_DIGITS`, a hash of the project's root); `src/spec/ticket-outcome.ts:47`, `:100` (7).
   - The shown length of a date: `seat/deploy.ts:437` (a tag's date and time); `src/boundary.ts:269` (a time's
     milliseconds); `src/job/job.ts:133`; `src/job/record.ts:630`, `src/spec/lanes.ts:799` and
     `src/spec/ticket-moves.ts:188` (a month); `src/job/statistics.ts:396`, `:514`, `:583`, `:662`;
     `src/owner/questions.ts:182`; `src/spec/tickets.ts:379`.
   - The slug of a job id: `src/job/job.ts:131` (32).
   - Limen's own polls: `src/integrations/github-poller.ts:338`, `:892`, `:922`, the poll's page of GitHub's API, which
     reads the next page until one is short, so it cuts nothing.
   - A read guard of a file only Limen writes: `src/project/check-records.ts:135` (a check record);
     `src/project/published-copy.ts:298`, `:448`, `:548`, `:657` (the copy's state, hold, land-owner and repository
     files); `src/picture/activity.ts:384` (b), the last 4 KiB of the job's log, which the wrapper writes (`:451` (b) is
     `tail` itself).
   - A format, as a hash's or a date's: `src/project/git.ts:370`, a field of `git status --porcelain -z` (two letters, a
     space, a path) shorter than 4 is no entry.
   - No cut: `src/runtime/pruning.ts:539`, `:607`, `:647` (b), a `within` that asks whether a path lies in a folder.

   Test first (Decision 8): the 22 new tests were written before any place changed. Against the code as it was,
   `node --test` of twelve of their files gave 92 tests, 91 pass, 1 fail, the one that imports a function not written
   yet (`SyntaxError: The requested module '../../src/job/group-rounds.ts' does not provide an export named
   'teamEnding'`), and the new `test/hook/wake.test.ts` and `test/cli/ask.test.ts` tests passed (2 of 2): the code cut
   there before, and the registry keeps it. The four new tests of `test/integrations/github-poller.test.ts` were not run
   before the change (their file imports `unconfirmedReceipt`, written with the change). Then, with the 30 entries in
   `LIMITS` and no place reading them, `node --test test/limit-registry.test.ts` gave 7 tests, 5 pass, 2 fail, for the
   expected reasons: the A-084 test (the table's 30 missing rows) and the place test, whose faults were:

   ```
   ✖ A-084: the limits section of docs/setup.md equals the table the registry generates (12.351349ms)
   ✖ T-10: every place a limit names exists, imports src/limit-registry.ts, reads the limit by its id and declares the named function or constant (9.985019ms)
     + [
     +   'picture-reason-characters: src/picture/activity.ts: imports no src/limit-registry.ts',
     +   'picture-reason-characters: src/picture/activity.ts: reads no limit "picture-reason-characters"',
     +   'tool-detail-characters: src/runtime/stream.ts: imports no src/limit-registry.ts',
     +   'tool-detail-characters: src/runtime/stream.ts: reads no limit "tool-detail-characters"',
     +   'tool-detail-characters: src/picture/activity.ts: imports no src/limit-registry.ts',
     +   'tool-detail-characters: src/picture/activity.ts: reads no limit "tool-detail-characters"',
     +   'github-excerpt-characters: src/integrations/github-poller.ts: reads no limit "github-excerpt-characters"',
     +   'github-listing-characters: src/integrations/github-poller.ts: reads no limit "github-listing-characters"',
     +   'github-listing-comments: src/integrations/github-poller.ts: reads no limit "github-listing-comments"',
     +   'github-receipt-characters: src/integrations/github-poller.ts: reads no limit "github-receipt-characters"',
     +   'github-receipt-characters: src/integrations/github-poller.ts: declares no unconfirmedReceipt',
     +   'team-reason-characters: src/job/group-rounds.ts: imports no src/limit-registry.ts',
     +   'team-reason-characters: src/job/group-rounds.ts: reads no limit "team-reason-characters"',
     +   'team-reason-characters: src/job/group-rounds.ts: declares no teamEnding',
     +   'group-delivery-events: src/job/group-events.ts: reads no limit "group-delivery-events"',
     +   'group-delivery-characters: src/job/group-events.ts: reads no limit "group-delivery-characters"',
     +   'herdr-request-bytes: src/integrations/coordinator-wake.ts: imports no src/limit-registry.ts',
     +   'herdr-request-bytes: src/integrations/coordinator-wake.ts: reads no limit "herdr-request-bytes"',
     +   'steer-log-characters: hook/steering.ts: imports no src/limit-registry.ts',
     +   'steer-log-characters: hook/steering.ts: reads no limit "steer-log-characters"',
     +   'start-wakes: hook/wake.ts: imports no src/limit-registry.ts',
     +   'start-wakes: hook/wake.ts: reads no limit "start-wakes"',
     +   'tab-jobs: hook/wake.ts: imports no src/limit-registry.ts',
     +   'tab-jobs: hook/wake.ts: reads no limit "tab-jobs"',
     +   'status-value-characters: src/job/listing.ts: imports no src/limit-registry.ts',
     +   'status-value-characters: src/job/listing.ts: reads no limit "status-value-characters"',
     +   'status-tool-characters: src/job/view.ts: imports no src/limit-registry.ts',
     +   'status-tool-characters: src/job/view.ts: reads no limit "status-tool-characters"',
     +   'log-tail-lines: src/job/listing.ts: imports no src/limit-registry.ts',
     +   'log-tail-lines: src/job/listing.ts: reads no limit "log-tail-lines"',
     +   'log-tail-bytes: src/job/listing.ts: imports no src/limit-registry.ts',
     +   'log-tail-bytes: src/job/listing.ts: reads no limit "log-tail-bytes"',
     +   'reference-candidates: src/job/reference.ts: reads no limit "reference-candidates"',
     +   'reference-hint-characters: src/job/reference.ts: reads no limit "reference-hint-characters"',
     +   'changed-paths: src/job/read-only.ts: imports no src/limit-registry.ts',
     +   'changed-paths: src/job/read-only.ts: reads no limit "changed-paths"',
     +   'named-files: src/job/landing.ts: reads no limit "named-files"',
     +   'named-files: seat/owner-channel.ts: reads no limit "named-files"',
     +   'failure-tail-lines: src/spec/lanes.ts: reads no limit "failure-tail-lines"',
     +   'failure-tail-lines: seat/deploy.ts: imports no src/limit-registry.ts',
     +   'failure-tail-lines: seat/deploy.ts: reads no limit "failure-tail-lines"',
     +   'quoted-value-characters: src/boundary.ts: imports no src/limit-registry.ts',
     +   'quoted-value-characters: src/boundary.ts: reads no limit "quoted-value-characters"',
     +   'quoted-value-characters: src/job/migration.ts: imports no src/limit-registry.ts',
     +   'quoted-value-characters: src/job/migration.ts: reads no limit "quoted-value-characters"',
     +   'ticket-quote-characters: src/spec/acceptance.ts: reads no limit "ticket-quote-characters"',
     +   'ask-fewest-options: src/owner/question-changes.ts: imports no src/limit-registry.ts',
     +   'ask-fewest-options: src/owner/question-changes.ts: reads no limit "ask-fewest-options"',
     +   'ask-most-options: src/owner/question-changes.ts: imports no src/limit-registry.ts',
     +   'ask-most-options: src/owner/question-changes.ts: reads no limit "ask-most-options"',
     +   'gh-reason-characters: src/runtime/checks-step.ts: imports no src/limit-registry.ts',
     +   'gh-reason-characters: src/runtime/checks-step.ts: reads no limit "gh-reason-characters"',
     +   'ranked-units: src/runtime/queue-diagnosis.ts: imports no src/limit-registry.ts',
     +   'ranked-units: src/runtime/queue-diagnosis.ts: reads no limit "ranked-units"',
     +   'egress-target-characters: seat/egress-proxy.ts: imports no src/limit-registry.ts',
     +   'egress-target-characters: seat/egress-proxy.ts: reads no limit "egress-target-characters"',
     +   'egress-head-bytes: seat/egress-proxy.ts: imports no src/limit-registry.ts',
     +   'egress-head-bytes: seat/egress-proxy.ts: reads no limit "egress-head-bytes"'
     + ]
     - []
   ```

   After the places read their entries and the table took the 30 rows, 7 of 7 pass.

8. **The seat check's citations** (Decision 9, Change 6): `SYSTEM_UNITS` moved from `seat/deploy.ts:96` to `:98`, so
   its comment in `adrian-rebuild/tools/seat-check.mjs` cites `:98`. Every other citation there whose line or range held
   its subject at HEAD `501b8008` and that the change moved follows it: `seat/deploy.ts:87-96` and `:436-439`,
   `seat/egress-proxy.ts:120,194,221`, `:246-248` and `:344`, `seat/owner-channel.ts:779`, `:1312-1326` and
   `:1379-1387`, `hook/handoff.ts:31-32`, `hook/steering.ts:30-31` and `:223-274`. Only comments change; eight
   citations that missed their subject at HEAD already stay as they were (Open point 7). Test first, the gate's failing
   test before the fix, `node --test --test-reporter=dot adrian-rebuild/tools/test-seat-check.mjs` → exit 1, 300
   tests, 299 pass, 1 fail:

   ```
   ✖ F10: a literal the module copies from another file stands on the line its comment cites there (2.911321ms)
     + [
     +   'SYSTEM_UNITS cites seat/deploy.ts:96'
     + ]
     - []
   ```

   After the fix, 300 of 300 pass.

## Fix round 2

Review round 2 (`review.md` → Round 2), ticket Decision 10 (1)–(4) (items 1–4) and the docs that follow from (2) (item
5). Finding 2 is rejected there; its open point is Open point 8. Then ticket Decision 11 (item 6), drawn from this
fix's Open point 9, before the gate and review of the round; item 4's lists read as of it.

1. **The deadline steer** (10 (1)): `deadline-steer-percent` 80 percent (A-059). `deadlineSteer` (`src/runtime/wrapper.ts`,
   new and exported, as Deviation 6's functions) gives the steer's time at the entry's share of the job's time limit
   and the whole minutes it names, at least one; `runInternalJob` sets its timer from it (the timer's local name,
   `deadlineSteer` before, is `steerTimer`). The comments that named the "80 %" steer name the deadline steer.
2. **Warnings and windows** (10 (2)): each place reads its entry (`limitMilliseconds`), each entry names a test of its
   warning or window (*new* where none showed it):

   | Entry | Value | Places | Test |
   |---|---|---|---|
   | `silence-seconds` | 90 seconds | `src/job/view.ts` `runningFacts` (yellow); `src/project/summary.ts` `runningAttention` (`limen status`) | `test/job/view.test.ts`, *new*; and `test/cli/status.test.ts`, *new*, for the summary |
   | `silence-red-minutes` | 5 minutes | `src/job/view.ts` `runningFacts` (red) | `test/job/view.test.ts`, *new* |
   | `quiet-minutes` | 5 minutes | `src/picture/activity.ts` `QUIET_MS` | `test/u11-live-activity.test.ts` |
   | `check-quiet-minutes` | 15 minutes | `src/picture/activity.ts` `CHECK_QUIET_MS` | the same test |
   | `finished-shown-minutes` | 60 minutes | `src/picture/activity.ts` `FINISHED_SHOWN_MS` | the same file |
   | `github-unconfirmed-seconds` | 90 seconds | `src/integrations/github-poller.ts` `reconcileWithoutJob` | `test/integrations/github-poller.test.ts`, *new* |
   | `queue-diagnosis-minutes` | 30 minutes | `src/runtime/queue-reading.ts` `DEFAULT_WAIT` | `test/runtime/start-queue.test.ts` |
   | `queue-fail-hours` | 2 hours | the same `DEFAULT_WAIT` | the same file |

   Two places of one meaning and value share `silence-seconds`: the yellow silence of `limen show` and the silence of
   `limen status`. The three constants of `src/picture/activity.ts` read their entries and are no longer exported; the
   u11 test pins the values its names say. The poller's notice and the start queue's two thresholds are other bounds
   of that kind, which the sweep of item 4 found: past `github-unconfirmed-seconds` a person on the thread is told that
   no job started; past `queue-diagnosis-minutes` a waiting job gets a diagnosis its coordinator hears, and past
   `queue-fail-hours` it ends failed, a stop of Decision 1's kind (A-036). The seat's `start-gate.json` may set either
   threshold (the reason says so; the owner key column is `limits.json`'s alone), and the message that names a pair
   of thresholds out of order ("30m by default", "2h by default") is built from the entries. The comment of
   `reconcileWithoutJob` names its entry.
3. **The place test reads code** (10 (3)): `placeCode` (`test/limit-registry.test.ts`) walks a place's TypeScript
   syntax tree: a read is a call of `limitValue` or `limitMilliseconds` whose first argument is the id; the import (by
   `test/imports.ts`'s `importsOf`) and the declaration of the named function or constant count in code alone, and the
   owner-key test takes the key as a string literal in code (Deviation 11). A fixture test shows a file that names
   the id, the import and the constant only in comments with its three faults. Each file is parsed once.
4. **The sweep** (10 (4)): four `git grep` commands, run at HEAD `501b8008` as those of `## Fix round 1` item 7, so they
   find every bound as the literal or constant it was. Every match is listed below by its place at HEAD, in an entry or
   out with its kind named (Decision 8 (2) with Decision 10 (2)); a kind that is no bound at all is named as such.

   (d) A fraction or a percent of a bound, `* 0.`, `/ 100`, `100 *` and `percent` in any case, 61 matches:

   ```
   git grep -niE '\* ?0\.[0-9]|/ ?100\b|\b100 ?\*|percent' HEAD -- src hook seat
   ```

   (e) Every duration constant or literal: a literal in thousands (`_000`, `* 1000`, `* 1_000`), a `const`, `let` or
   `function` named for a duration (`Ms`, `_MS`, `Seconds`, `_SECONDS`, `_SEC`, `_S`, `Minutes`, `_MINUTES`, `Hours`,
   `_HOURS`, `Days`, `_DAYS`), a duration string (`"90m"`, `"1min"`) and an hour's or a day's seconds, 189 matches:

   ```
   git grep -nE '[0-9]_000\b|\* ?1_?000\b|\b(const|let|function)\s+[A-Za-z_]*(Ms|_MS|Seconds|_SECONDS|_SEC|_S|Minutes|_MINUTES|Hours|_HOURS|Days|_DAYS)\b|"[0-9]+(ms|s|m|h|min)"|\b3_?600\b|\b86_?400\b' HEAD -- src hook seat
   ```

   (f) Every numeric upper-case constant of `src`, `hook` and `seat`, fact 2's constants, 212 matches, of which the 122
   that (e) does not match are listed under (f) (Deviation 12):

   ```
   git grep -nE '^\s*(export )?const [A-Z][A-Z0-9_]* = [0-9]' HEAD -- src hook seat
   ```

   (g) A byte size in a literal outside such a constant (`* 1024`, a MiB, or 4, 8, 16, 32 or 64 KiB written out), 13
   matches (Deviation 12):

   ```
   git grep -nE '\* ?1024\b|\b1_?048_?576\b|\b(4_?096|8_?192|16_?384|32_?768|65_?536)\b' HEAD -- src hook seat | grep -vE '^\S+:[0-9]+:\s*(export )?const [A-Z][A-Z0-9_]* = [0-9]'
   ```

   (d), in an entry:
   - `deadline-steer-percent`: `src/runtime/wrapper.ts:370`.
   - `handoff-percent` and `handoff-step-percent`: `hook/handoff.ts:35`, `:38`, `:59` (the default and its comments),
     `:127`, `:128`, `:130` (the reminder's text), `:155`, `:156`, `:159`, `:161`, `:164`, `:166` (the reminder's
     threshold); `src/project/limits.ts:63`, `:66`, `:76`, `:83`, `:103`, the owner key `handoffPercent`, which the
     limits file's reader takes as a whole percent from 1 to 99 (the form of a percent, no bound on the setting).
   - `stall-idle-percent`: `src/runtime/stalled-tool.ts:18`, `:22`, `:106`, `:122`.
   - `queue-cpu-idle-percent` and `queue-memory-free-percent` (Decision 11): `src/runtime/queue-reading.ts:33`, `:146`,
     `:161`, `:166`, `:168`, `:197`, the machine's CPU idle and memory free that the gate compares with them (the
     `Reading` type, `readLoad`, `memoryFree`, `percent`, `lastReading`), and `:54`, the gate file's form of a share
     (`GATE_FIELDS`); the defaults themselves are (e)'s `:46`.

   (d), out:
   - No bound, a share measured and shown or recorded: `hook/statusline.ts:54`, `:165`, `:192`, `:193`, `:207`, `:208`,
     `:209` (the context's share and its bar in the footer); `src/runtime/pi-api.ts:196`, `:199`, `:548`, `:774`
     (Pi's context share); `src/job/finalize.ts:94`, `:136`, `src/job/listing.ts:329`, `src/job/record.ts:262`, `:266`,
     `:1578`, `:1711`, `:1716`, `:1717`, `src/runtime/wrapper.ts:184`, `:259`, `:403` (a scope's peak CPU share, M-09);
     `src/runtime/queue-diagnosis.ts:73`, `:78` (a unit's share of the machine); `src/runtime/stalled-tool.ts:23`,
     `:128` (the top of that scale, all of the machine); `src/project/provider-usage.ts:19`, `:22` (the provider's own
     use of its window, read, not bounded by Limen).
   - A format: `src/job/statistics.ts:565` (tenths of a unit), `src/project/model-prices.ts:216` (cents),
     `seat/egress-proxy.ts:306` (a comment's address range, `// 100.64.0.0/10`).

   (e), in an entry:
   - `job-minutes`: `src/runtime/wrapper.ts:56`, `:228`. `deadline-steer-percent`: `src/runtime/wrapper.ts:375` (the
     minutes it names). `tool-stall-minutes`: `src/runtime/stalled-tool.ts:15`, `:27`, `src/runtime/wrapper.ts:729`
     (the stall's window). `stall-idle-percent`: `src/runtime/stalled-tool.ts:122`. `prepare-minutes`:
     `src/runtime/job-setup.ts:7`, `:36`. `wake-grace-minutes`: `src/job/wake-delivery.ts:16`, `:19`.
   - `group-wait-seconds`: `src/commands/group-wait.ts:11`. `group-reserve-seconds`: `src/job/group-control.ts:45`.
     `group-minutes`: `src/job/group-control.ts:46`, `:315` (the `--timeout` it defaults).
   - `check-minutes`: `src/spec/acceptance.ts:57`, `:223` (a Check's own `[timeout]`, which replaces it);
     `src/job/criteria-runs.ts:46`, `:344` (the minute of a time limit, which a test knob shortens).
   - `status-days`: `src/job/listing.ts:36`. `sleep-seconds`: `src/runtime/mistake-guard.ts:19`, `:43`, `:142` (the
     seconds of a sleep's argument). `bash-call-seconds`: `:24`.
   - `silence-seconds`: `src/job/view.ts:190`, `src/project/summary.ts:461`. `silence-red-minutes`:
     `src/job/view.ts:188`. `quiet-minutes`, `check-quiet-minutes`, `finished-shown-minutes`:
     `src/picture/activity.ts:84`, `:86`, `:88`. `github-unconfirmed-seconds`: `src/integrations/github-poller.ts:431`.
     `queue-diagnosis-minutes` and `queue-fail-hours`: `src/runtime/queue-reading.ts:48`, `:49`.
     `queue-settle-seconds`, with `queue-cpu-idle-percent` and `queue-memory-free-percent` (Decision 11):
     `src/runtime/queue-reading.ts:46` (`DEFAULT_GATE`).
   - Sizes in thousands, no durations: `github-request-characters` `src/integrations/github-copy.ts:137`;
     `share-characters` `src/job/group-events.ts:8`; `group-delivery-characters` `:273`; `result-characters`
     `src/job/result.ts:17`; `picture-files` `src/picture/dataset.ts:9`.

   (e), out by Limen's own timing:
   - Polls, how often Limen reads, samples or refreshes: `hook/group-peer.ts:101`; `hook/statusline.ts:22`, `:24`;
     `hook/wake.ts:73`, `:74`, `:76`, `:81`; `seat/units.ts:89`, `:90`, `:91`, `:176`, `:177`, `:178`, `:237`, `:238`
     and `src/platform/systemd-units.ts:104`, `:105`, `:106`, `:153`, `:154`, `:155` (the timers of Limen's units);
     `src/job/spawning.ts:128`; `src/lock.ts:27`; `src/picture/picture-serve.ts:12`, `:13`;
     `src/platform/linux.ts:58`; `src/runtime/checks-step.ts:31`; `src/runtime/queue-reading.ts:50`;
     `src/runtime/reap.ts:33`; `src/runtime/stalled-tool.ts:16`, `:32`; `src/runtime/start-queue.ts:51`, `:53`, `:55`;
     `src/runtime/sweeping.ts:78` (the daily steps); `src/runtime/wrapper.ts:53`, `:684`.
   - Retries: `seat/egress.ts:157` (the proxy unit's restart); `src/integrations/coordinator-wake.ts:38`, `:100` (no
     time left for another attempt); `src/integrations/github-poller.ts:422` (a handoff tried again after 30 s);
     `src/integrations/herdr.ts:71`.
   - Waits: `src/job/quota.ts:10`, `:12`, `:14` (Decision 10 (2) names them; Open point 9); `src/job/group-control.ts:658`;
     `src/job/group-rounds.ts:83`; `src/job/spawning.ts:130`, `:1109`; `src/job/steer-delivery.ts:15`;
     `src/job/stopping.ts:121`; `src/lock.ts:25`; `src/runtime/reap.ts:29`, `:31`, `:366`, `:368`, `:374` (a stop's
     grace from TERM to KILL, and the waits for a process to go); `src/runtime/start-queue.ts:435`.
   - Staleness bounds, after which Limen treats its own claim, lock, cache, reading or pending step as stale:
     `hook/steering.ts:23`; `hook/wake.ts:80`, `:83` (the log's reason of a lost wake names the claim's bound);
     `src/job/criteria-runs.ts:53` (a pending run's runner, which the sweep starts again); `src/job/group-cabinet.ts:207`;
     `src/job/group-events.ts:10`; `src/job/wake-delivery.ts:13`; `src/lock.ts:32`; `src/project/provider-usage.ts:18`;
     `src/runtime/reap.ts:27` (a job's startup grace before a reap or a prune); `src/runtime/recovery.ts:42`;
     `src/runtime/retiring.ts:23` (the age of a landed or abandoned job's marker before retire takes its folder);
     `src/runtime/sweeping.ts:69` (the age of the coordinator hook's stamp and of an event no coordinator heard,
     after which the sweep rings it itself; Open point 9).
   - Timeouts of Limen's calls to the network or to a tool: `hook/wake.ts:275`, `:1616`; `seat/alerts.ts:87`;
     `seat/deploy.ts:92`, `:93`, `:97`; `seat/egress-proxy.ts:25`, `:27`, `:29` (`:29` the 15-minute idle tunnel of a
     job's connection, out by Decision 11 as a network timeout); `seat/engine-setup.ts:73`;
     `seat/main-watch.ts:87`, `:88`, `:89`, `:91`; `seat/owner-channel.ts:129`, `:130`, `:131`, `:132`;
     `seat/program.ts:13`; `seat/sweep-units.ts:24`; `seat/usage-poll.ts:39`; `src/integrations/coordinator-wake.ts:8`,
     `:79`, `:98`; `src/integrations/github-claims.ts:618`; `src/integrations/github-poller.ts:203`, `:831`;
     `src/integrations/herdr.ts:69`, `:76`, `:272`, `:620`, `:623`; `src/job/group-rounds.ts:28`;
     `src/job/spawning.ts:1004`; `src/platform/linux.ts:48`, `:56`, `:75`, `:77`; `src/platform/requirements.ts:33`;
     `src/platform/systemd-units.ts:58`, `:60` (the sweep's and the usage poll's unit timeouts);
     `src/project/summary.ts:534`, `:582`; `src/runtime/checks-step.ts:33`.

   (e), out, no bound in code:
   - A unit, a conversion, a format or a measured time: `hook/statusline.ts:197` (the provider's 5-hour window's
     name), `:217`; `seat/usage-poll.ts:150`; `src/boundary.ts:268` (a time zone's offset);
     `src/integrations/github-poller.ts:161`, `:163` (GitHub's retry-after and reset seconds);
     `src/job/criteria-runs.ts:48` (the longest delay of one Node timer); `src/job/group-control.ts:495` (the minutes
     left, in `group status`); `src/job/job.ts:142` (the units of the `--timeout` form), `:254` (`formatDuration`);
     `src/job/listing.ts:326`, `:468`, `:469` (CPU seconds and a rate limit's retry minutes in a text);
     `src/job/migration.ts:413`, `:443`; `src/job/record.ts:1406`, `:1408`, `:1472` (the reset date a provider's limit
     text names); `src/job/statistics.ts:548`, `:558`, `:561`; `src/job/view.ts:74` (`formatAge`);
     `src/platform/linux.ts:638`, `:639`; `src/project/git.ts:172` (a day of slack in Limen's own `git log --since`
     read); `src/project/limits.ts:98` (`limitMs`, the reader of the limits file's durations);
     `src/project/model-prices.ts:113`; `src/project/summary.ts:442` (the minutes a job ran);
     `src/runtime/pi-api.ts:354` (the largest time a `Date` holds); `src/runtime/queue-diagnosis.ts:26`, `:78`;
     `src/spec/ticket-folders.ts:271`.
   - A value `limen init` proposes for an owner file, which then holds the bound, as `maxJobs` (Open point 1):
     `src/project/setup.ts:45`, `:46`, `:47`, the worker's, the reviewer's and the keeper's route time limits (90m,
     60m, 15m) in `routes.json` (out by Decision 11).

   (f), the constants (e) does not match, in an entry:
   - `board-lines` `hook/communication.ts:79`; `handoff-percent` `hook/handoff.ts:38`; `handoff-step-percent` `:43`;
     `start-wakes` `hook/wake.ts:89`; `line-width` `seat/alerts.ts:86`, `src/parser.ts:177`,
     `src/platform/systemd-units.ts:65`, `src/runtime/foreign-work.ts:45`, `src/spec/ticket-outcome.ts:19`;
     `bridge-excerpt-bytes` `seat/bridge-contract.ts:25` (new; see below the lists); `failure-tail-lines`
     `seat/deploy.ts:27`, `src/spec/lanes.ts:52`; `egress-head-bytes` `seat/egress-proxy.ts:23`;
     `egress-target-characters` `:31`; `named-files` `seat/owner-channel.ts:485`, `src/job/landing.ts:763`;
     `output-bytes` `seat/program.ts:18`; `quoted-value-characters` `src/boundary.ts:23`; `herdr-request-bytes`
     `src/integrations/coordinator-wake.ts:14`; `github-fragment-characters` `src/integrations/github-outbound.ts:13`;
     `github-log-lines` `:15`; `github-listing-comments` `src/integrations/github-poller.ts:46`;
     `github-answer-characters` `src/integrations/github-review.ts:13`; `check-tail-lines`
     `src/job/criteria-output.ts:16`; `check-tail-bytes` `:18`; `note-words` `src/job/landing.ts:89`; `changed-paths`
     `src/job/read-only.ts:32`; `record-bytes` `src/job/record.ts:57`; `reference-hint-characters`
     `src/job/reference.ts:21`; `reference-candidates` `:23`; `verdict-bytes` `src/job/result.ts:26`; `open-decisions`
     `src/owner/questions.ts:21`; `picture-summary-characters` `src/picture/picture-model.ts:184`;
     `gh-reason-characters` `src/runtime/checks-step.ts:41`; `context-lines` `src/runtime/context-message.ts:32`;
     `foreign-work-characters` `src/runtime/foreign-work.ts:43`; `ranked-units` `src/runtime/queue-diagnosis.ts:14`;
     `stall-idle-percent` `src/runtime/stalled-tool.ts:22`; `tool-calls` `src/runtime/wrapper.ts:57`;
     `ticket-quote-characters` `src/spec/acceptance.ts:104`; `proven-tickets` `src/spec/lanes.ts:48`; `ticket-words`
     `src/spec/ticket-rules.ts:48`.
   - Decision 11, a count of runs in a row after which the alerts warn the owner: `held-commit-runs` `seat/alerts.ts:93`
     (`BLOCKED_AFTER`); `failed-runs` `seat/main-watch.ts:73` (`UNWATCHED_AFTER`, which the alerts' `publish:failed`
     and `check:unread` read too); `stuck-attempts` `src/job/record.ts:1167` (`STUCK_ESCALATION`, which `limen
     status` reads through `escalatedStuck` as well).

   (f), out:
   - Retries, a count of attempts before Limen gives up a step or stops trying again:
     `src/integrations/coordinator-wake.ts:9`, `src/job/criteria-runs.ts:55`, `src/job/group-events.ts:9`,
     `src/job/quota.ts:8` (`QUOTA_RESUMES`, Decision 10 (2); Open point 9), `src/job/wake-delivery.ts:14`,
     `src/lock.ts:34`.
   - A bound of Limen's own call, the kind of its timeouts: `seat/deploy.ts:26` (the output of a deploy's command),
     `src/runtime/checks-step.ts:35` (the size of `gh`'s answer), `:37` (GitHub's largest page of check runs, the size
     of one API request, out by Decision 11).
   - A read guard of what only Limen or the system writes: `src/job/record.ts:58`, `:746`,
     `src/project/check-records.ts:37`, `src/project/project-wake.ts:32`, `src/project/published-copy.ts:60`, `:399`,
     `:492`, `:585`; and the depth of a walk, against a cycle: `src/platform/ancestry.ts:9` (the process tree),
     `src/project/coverage-rule.ts:35` (a chain of the coverage trailers `limen replay` writes).
   - A format: `hook/statusline.ts:30` (the bar's ten cells); `seat/main-watch.ts:68`, `seat/owner-channel.ts:124`,
     `src/project/coverage-rule.ts:40`, `src/project/project-wake.ts:30`, `src/runtime/checks-step.ts:43`,
     `src/runtime/coordinator-session.ts:26`, `src/runtime/hold-step.ts:32`, `src/runtime/owner-step.ts:46` (the shown
     length of a hash); `src/integrations/github-review.ts:15` (a nonce's length); `src/job/record.ts:547`,
     `src/lock.ts:36` (a pid's range); `seat/egress.ts:66`, `:68` (a uid's range); `seat/egress-proxy.ts:344` (the
     NAT64 prefix).
   - The layout of a generated view, whose width `line-width` bounds: `src/help.ts:10`, `:11`, `:14`;
     `src/job/statistics.ts:83`.
   - A system requirement, which T-12 declares in its own module: `src/platform/requirements.ts:25` (Node 24).
   - No bound: file modes, umasks and root's uid (`seat/coordinator.ts:61`; `seat/engine-setup.ts:89`, `:91`, `:93`,
     `:95`, `:97`, `:99`; `seat/owner-channel.ts:136`; `src/integrations/github-poller.ts:108`;
     `src/integrations/github-settings.ts:29`, `:30`, `:32`; `src/platform/root-owned.ts:25`, `:29`;
     `src/project/check-records.ts:39`, `:40`; `src/project/published-copy.ts:397`; `src/runtime/foreign-work.ts:51`);
     ports (`seat/egress-proxy.ts:21`, `seat/egress.ts:34`, `src/picture/picture-serve.ts:9`); versions of a file's
     form (`src/job/record.ts:49`, `src/project/check-records.ts:35`, `src/project/published-copy.ts:50`, `:391`,
     `:488`, `:582`); units and byte values (`src/platform/linux.ts:86`, `src/runtime/queue-diagnosis.ts:15`,
     `src/job/criteria-output.ts:21`, `src/job/spawning.ts:717`); the chunk of a read (`src/job/criteria-output.ts:20`,
     `src/job/read-only.ts:40`, `src/project/handoff-archive.ts:28`); a default priority
     (`src/runtime/start-queue.ts:50`); the top of a scale (`src/runtime/stalled-tool.ts:24`,
     `src/project/provider-usage.ts:20`); and the size above which a prompt goes to Herdr by its socket, not as an
     argument, which cuts nothing (`src/integrations/coordinator-wake.ts:13`).

   (g), in an entry: `log-tail-bytes` `src/job/listing.ts:510`, `:511`.

   (g), out:
   - A read window of a file the wrapper, the engine or a job writes, no narrower than the cut it feeds, so no reader
     meets it: `src/job/listing.ts:505` (the last 8 KiB of a job's log, of which `log-tail-lines` and `log-tail-bytes`
     show less); `src/integrations/github-poller.ts:525` and `src/job/record.ts:777` (the 64 KiB of a job's result and
     log the terminal GitHub comment reads, of which `github-fragment-characters` and `github-log-lines` keep less);
     `src/picture/activity.ts:384` (the last 4 KiB of a job's log, for its last command, which
     `tool-detail-characters` cuts) and `:407` (the first 64 KiB of a session file, for its model);
     `src/integrations/github-review.ts:171` (the first 4 KiB of a job's `task.md`, for the claim's marker on its first
     line).
   - A bound of Limen's own call, the kind of its timeouts: `src/commands/keeper.ts:186`, `src/job/landing.ts:856`,
     `src/project/git.ts:1013`, `src/spec/ticket-check.ts:211` (the output buffer of a `git` call).
   - A format: `src/job/listing.ts:328` (a memory peak in MiB).

   (f) found one cut of Decision 8 (1)'s kind that no earlier pattern matched: the bridge contract's excerpt of 60
   bytes of each side of a mismatch (`seat/bridge-contract.ts`, `excerpt`), a message the person who runs the
   contract reads (T-31 (2)). It is `bridge-excerpt-bytes`, read by `excerpt`, with a new test, "a mismatch shows the
   first 60 bytes of the record from the byte that differs" (`test/seat/bridge-contract.test.ts`).

   On the working tree the same commands find the same places, each reading its entry now (through `limitValue`,
   `limitMilliseconds` or a constant that reads it), and the lines the change added: `deadlineSteer`'s `/ 100` and
   `60_000`, `runningAttention`'s local `silentMs`, `DEFAULT_GATE`'s reads of `queue-cpu-idle-percent` and
   `queue-memory-free-percent`, which (d) finds by their ids, and the registry's own `DURATION_MS` and ids
   (`src/limit-registry.ts` is untracked, so `git grep` of the working tree needs `--untracked` to search it).
5. **The docs** (10 (2)): `docs/setup.md` → `### Limit registry` and the module comment of `src/limit-registry.ts` name
   the kind with Decision 10 (2)'s additions ("a warning about a job or a run after a time (a silence, a quiet job, a
   deadline) and a time window that decides which jobs a view lists included") and Limen's own timing as Decision 10
   (2) draws it ("its polls, its retries (a timer that rings only after several failed runs in a row), its waits (a
   quota resume, a lock, the start queue's gate), the bounds after which it treats its own claim, lock, cache or
   reading as stale, and the timeouts of its calls to the network or to a tool"). The table takes the ten rows.

Test first (Decision 10). The new tests were written before any place changed:

- `node --test --test-name-pattern="80 % steer comes" test/runtime/wrapper.test.ts` → exit 1, the file fails to load,
  for the expected reason:

  ```
  SyntaxError: The requested module '../../src/runtime/wrapper.ts' does not provide an export named 'deadlineSteer'
  ✖ test/runtime/wrapper.test.ts (295.961569ms)
  ℹ tests 1
  ℹ pass 0
  ℹ fail 1
  ```

- The tests of a warning or a window that the code gave before passed against it, as they should, since the registry
  keeps the code's values: `node --test test/job/view.test.ts` → exit 0, 3 of 3 (the yellow and the red silence);
  the poller's notice at 90 seconds, 1 of 1; the bridge contract's excerpt, 1 of 1; `limen status`'s silence, 1 of 1.
- The place test's fixture, with the place test still matching text (its faults computed from the file's text), →
  `node --test test/limit-registry.test.ts` exit 1, 8 tests, 7 pass, 1 fail:

  ```
  ✖ a place whose file names a limit's id only in comments, and its import and its constant only there, has three faults (1.064615ms)
    + []
    - [
    -   'demo-lines: src/demo.ts: imports no src/limit-registry.ts',
    -   'demo-lines: src/demo.ts: reads no limit "demo-lines"',
    -   'demo-lines: src/demo.ts: declares no LINES'
    - ]
  ```

  With the syntax-tree reading, 8 of 8 pass: no place of the 76 entries read its entry only in a comment.
- With the ten entries in `LIMITS` and no place reading them, `node --test test/limit-registry.test.ts` → exit 1, 8
  tests, 6 pass, 2 fail, for the expected reasons: the A-084 test (the table's ten missing rows) and the place test:

  ```
  ✖ A-084: the limits section of docs/setup.md equals the table the registry generates (12.642252ms)
  ✖ T-10: every place a limit names exists, imports src/limit-registry.ts, reads the limit by its id and declares the named function or constant (335.77613ms)
    + [
    +   'deadline-steer-percent: src/runtime/wrapper.ts: reads no limit "deadline-steer-percent"',
    +   'quiet-minutes: src/picture/activity.ts: reads no limit "quiet-minutes"',
    +   'check-quiet-minutes: src/picture/activity.ts: reads no limit "check-quiet-minutes"',
    +   'finished-shown-minutes: src/picture/activity.ts: reads no limit "finished-shown-minutes"',
    +   'github-unconfirmed-seconds: src/integrations/github-poller.ts: reads no limit "github-unconfirmed-seconds"',
    +   'silence-seconds: src/job/view.ts: reads no limit "silence-seconds"',
    +   'silence-seconds: src/project/summary.ts: reads no limit "silence-seconds"',
    +   'silence-red-minutes: src/job/view.ts: reads no limit "silence-red-minutes"',
    +   'queue-diagnosis-minutes: src/runtime/queue-reading.ts: imports no src/limit-registry.ts',
    +   'queue-diagnosis-minutes: src/runtime/queue-reading.ts: reads no limit "queue-diagnosis-minutes"',
    +   'queue-fail-hours: src/runtime/queue-reading.ts: imports no src/limit-registry.ts',
    +   'queue-fail-hours: src/runtime/queue-reading.ts: reads no limit "queue-fail-hours"',
    +   'bridge-excerpt-bytes: seat/bridge-contract.ts: imports no src/limit-registry.ts',
    +   'bridge-excerpt-bytes: seat/bridge-contract.ts: reads no limit "bridge-excerpt-bytes"'
    + ]
    - []
  ```

  The place test did not name `declares no deadlineSteer` then, since the wrapper's timer had that local name. After
  the places read their entries and the table took the ten rows, 8 of 8 pass.

6. **The counts before a warning and the start queue's gate** (Decision 11): six entries join `LIMITS`, each read by
   its place (`limitValue` or `limitMilliseconds`) and named with a test of its warning or hold (*new* where none
   showed it at the bound):

   | Entry | Value | Places | Test |
   |---|---|---|---|
   | `stuck-attempts` | 3 attempts | `src/job/record.ts` `escalatedStuck` (`STUCK_ESCALATION` before) | `test/cli/status.test.ts`, "R-032: limen status names each job the sweep failed to end three times in a row" (two and three attempts) |
   | `failed-runs` | 15 runs | `seat/main-watch.ts` `UNWATCHED_AFTER` | `test/seat/main-watch.test.ts`, "D-117: … sends main:unwatched once, at the 15th run in a row" |
   | `held-commit-runs` | 2 runs | `seat/alerts.ts` `BLOCKED_AFTER` | `test/seat/alerts.test.ts`, "R-055: a commit one run of the owner channel held sends no uncovered-commit line, and one a second run still held sends one" |
   | `queue-cpu-idle-percent` | 25 percent | `src/runtime/queue-reading.ts` `DEFAULT_GATE` | `test/runtime/queue-reading.test.ts`, *new* |
   | `queue-memory-free-percent` | 20 percent | the same `DEFAULT_GATE` | the same file, *new* |
   | `queue-settle-seconds` | 60 seconds | the same `DEFAULT_GATE` | the same file, *new* |

   `UNWATCHED_AFTER` is one count for three alerts, `main:unwatched` of the main watcher and the owner channel's
   `publish:failed` and the checks step's `check:unread`, which `seat/alerts.ts` reads from the watcher; so
   `failed-runs` has one place, as `wake-grace-minutes` has `wakeGraceMs` though the alerts ring it (Deviation 16).
   The seat's `start-gate.json` may set each of the gate's three values, as it may the queue's two thresholds; the
   reason says so, and the owner key column stays `limits.json`'s. Out, by Decision 11, each with its kind in item 4's
   lists and in Open point 9: the route time limits `limen init` proposes (`src/project/setup.ts:45`–`:47`), the egress
   proxy's 15-minute idle tunnel (`seat/egress-proxy.ts:29`) and the checks step's page of 100 check runs
   (`src/runtime/checks-step.ts:37`). The docs' introduction and the module comment of `src/limit-registry.ts` name the
   new kinds ("stop, hold back or warn", "a warning … after a count of runs in a row (a job the seat sweep failed to
   end, a watched `main` out of reach, a commit that holds publication), the start queue's gate") and the three
   exclusions' kinds ("the timeouts of its calls … and of the connections it carries, such as the egress proxy's idle
   tunnel; the size of one request it makes, such as a page of check runs; a value `limen init` writes into an owner
   file, such as a route's time limit, which the owner's file then holds"); Limen's retries keep their place among its
   own timing, as how often it tries a step again. The table takes the six rows. Comments that restated a value name
   the constant or the entry (Deviation 17).

Test first (Decision 11). The three tests of the gate's holds were written before any place changed, and passed
against the code as it was, as they should, since the registry keeps the code's values: `node --test
test/runtime/queue-reading.test.ts` → exit 0, 11 of 11. The three counts had tests of their warnings at the bound
already. Then, with the six entries in `LIMITS` and no place reading them, `node --test test/limit-registry.test.ts` →
exit 1, 8 tests, 6 pass, 2 fail, for the expected reasons: the A-084 test (the table's six missing rows) and the place
test:

```
✖ A-084: the limits section of docs/setup.md equals the table the registry generates (13.067229ms)
✖ T-10: every place a limit names exists, imports src/limit-registry.ts, reads the limit by its id and declares the named function or constant (523.145279ms)
  + [
  +   'stuck-attempts: src/job/record.ts: reads no limit "stuck-attempts"',
  +   'failed-runs: seat/main-watch.ts: imports no src/limit-registry.ts',
  +   'failed-runs: seat/main-watch.ts: reads no limit "failed-runs"',
  +   'held-commit-runs: seat/alerts.ts: reads no limit "held-commit-runs"',
  +   'queue-cpu-idle-percent: src/runtime/queue-reading.ts: reads no limit "queue-cpu-idle-percent"',
  +   'queue-memory-free-percent: src/runtime/queue-reading.ts: reads no limit "queue-memory-free-percent"',
  +   'queue-settle-seconds: src/runtime/queue-reading.ts: reads no limit "queue-settle-seconds"'
  + ]
  - []
```

After the places read their entries and the table took the six rows, 8 of 8 pass.

## Proof

All from the repository root, on 2026-12-05/06. The full gate (AC-4) and `fails-before.mjs` (AC-3) were not run by the
implementer (D-161 (a)); the main session runs them.

Fix round 2, Decision 11, on the tree with its fixes:

| Command | Exit | Tests |
|---|---|---|
| `node --test test/limit-registry.test.ts test/templates.test.ts` (AC-1) | 0 | 20 pass, 0 fail |
| `node --test test/help.test.ts test/runtime/wrapper.test.ts test/job/record.test.ts test/cli/group.test.ts` (AC-2) | 0 | 146 pass, 0 fail |
| `node --test` of the changed places' tests, the new ones and their callers: `test/runtime/queue-reading.test.ts`, `test/runtime/start-queue.test.ts`, `test/runtime/queue-diagnosis.test.ts`, `test/boundary.test.ts`, `test/seat/main-watch.test.ts`, `test/seat/alerts.test.ts`, `test/cli/status.test.ts`, `test/cli/sweep.test.ts`, `test/runtime/reap.test.ts`, `test/s3-finish-wake.test.ts`, `test/plant.test.ts`, `test/cli/stop.test.ts`, `test/s2-herdr.test.ts`, `test/project/published-copy.test.ts`, `test/seat/owner-channel.test.ts`, `test/seat/units.test.ts` | 0 | 417 pass, 0 fail |
| `node --test` of the repository scans and the context tests: `test/registry.test.ts`, `test/structure.test.ts`, `test/references.test.ts`, `test/config.test.ts`, `test/operation.test.ts`, `test/final-line.test.ts`, `test/parser.test.ts`, `test/runtime/mistake-guard.test.ts`, `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts`, `test/job/usage.test.ts` | 0 | 389 pass, 0 fail |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (F10 after the edits of `seat/alerts.ts`, whose line count stays, and `seat/main-watch.ts`, which no citation names) | 0 | 300 pass, 0 fail |
| `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 441 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |

Fix round 2, Decision 10, on the tree with its fixes:

| Command | Exit | Tests |
|---|---|---|
| `node --test test/limit-registry.test.ts test/templates.test.ts` (AC-1) | 0 | 20 pass, 0 fail |
| `node --test test/help.test.ts test/runtime/wrapper.test.ts test/job/record.test.ts test/cli/group.test.ts` (AC-2) | 0 | 146 pass, 0 fail |
| `node --test` of the changed places' tests, the new ones and their callers: `test/job/view.test.ts`, `test/u11-live-activity.test.ts`, `test/integrations/github-poller.test.ts`, `test/seat/bridge-contract.test.ts`, `test/cli/status.test.ts`, `test/runtime/start-queue.test.ts`, `test/runtime/queue-reading.test.ts`, `test/picture/activity.test.ts`, `test/s3-finish-wake.test.ts`, `test/cli/show.test.ts`, `test/hook/handoff.test.ts`, `test/hook/steering.test.ts`, `test/picture/serve.test.ts`, `test/cli/picture.test.ts`, `test/cli/sweep.test.ts`, `test/seat/units.test.ts`, `test/hook/wake.test.ts`, `test/job/statistics.test.ts`, `test/seat/alerts.test.ts`, `test/runtime/queue-diagnosis.test.ts` | 0 | 407 pass, 0 fail |
| `node --test` of the repository scans and the context tests: `test/structure.test.ts`, `test/references.test.ts`, `test/registry.test.ts`, `test/boundary.test.ts`, `test/runtime/mistake-guard.test.ts`, `test/config.test.ts`, `test/operation.test.ts`, `test/final-line.test.ts`, `test/parser.test.ts`, `test/plant.test.ts`, `test/job/usage.test.ts`, `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts` | 0 | 437 pass, 0 fail |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (F10 after the edits of `hook/handoff.ts` and `seat/bridge-contract.ts`) | 0 | 300 pass, 0 fail |
| `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 441 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |

`test/cli/github.test.ts` and `test/s10-doorbell.test.ts` were not run here: they need the gate's environment, and the
main session's gate decides them (Open points 2 and 4); the poller's change is one bound read from its entry, at the
value it had.

Fix round 1, Decision 9, on the tree with its fix:

| Command | Exit | Tests |
|---|---|---|
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (before the fix) | 1 | 300 tests, 299 pass, 1 fail: F10 (`## Fix round 1` item 8) |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 300 pass, 0 fail |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

Fix round 1, Decision 8, on the tree with its fixes:

| Command | Exit | Tests |
|---|---|---|
| `node --test test/limit-registry.test.ts test/templates.test.ts` (AC-1) | 0 | 19 pass, 0 fail |
| `node --test test/help.test.ts test/runtime/wrapper.test.ts test/job/record.test.ts test/cli/group.test.ts` (AC-2) | 0 | 145 pass, 0 fail |
| `node --test` of the changed modules' tests, the new ones included: `test/integrations/github-poller.test.ts`, `test/integrations/coordinator-wake.test.ts`, `test/hook/steering.test.ts`, `test/hook/wake.test.ts`, `test/job/listing.test.ts`, `test/job/view.test.ts`, `test/job/reference.test.ts`, `test/job/read-only.test.ts`, `test/job/group-events.test.ts`, `test/job/group-rounds.test.ts`, `test/picture/activity.test.ts`, `test/runtime/stream.test.ts`, `test/runtime/checks-step.test.ts`, `test/runtime/queue-diagnosis.test.ts`, `test/seat/egress-proxy.test.ts`, `test/seat/deploy.test.ts`, `test/seat/owner-channel.test.ts`, `test/seat/land-owner.test.ts`, `test/spec/acceptance.test.ts`, `test/project/lanes.test.ts`, `test/boundary.test.ts` | 0 | 345 pass, 0 fail |
| `node --test` of the changed commands' CLI tests and the repository scans: `test/cli/ask.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/show.test.ts`, `test/cli/status.test.ts`, `test/cli/migrate.test.ts`, `test/s8-groups.test.ts`, `test/group-extensions.test.ts`, `test/hook/group-peer.test.ts`, `test/picture/serve.test.ts`, `test/spec/ticket-rules.test.ts`, `test/runtime/mistake-guard.test.ts`, `test/structure.test.ts`, `test/references.test.ts`, `test/config.test.ts`, `test/operation.test.ts`, `test/final-line.test.ts`, `test/parser.test.ts`, `test/registry.test.ts` | 0 | 440 pass, 0 fail |
| `node --test` of other callers: `test/s3-finish-wake.test.ts`, `test/fake-engine.test.ts`, `test/cli/continue.test.ts`, `test/s2-herdr.test.ts`, `test/job/criteria-runs.test.ts`, `test/u7-job-ids.test.ts`, `test/s9-housekeeping.test.ts`, `test/cli/sweep.test.ts`, `test/runtime/start-queue.test.ts`, `test/seat/units.test.ts`, `test/seat/egress.test.ts`, `test/cli/spawn.test.ts`, `test/cli/land.test.ts`, `test/job/landing.test.ts` | 0 | 321 pass, 0 fail |
| `node --test test/help.test.ts test/registry.test.ts test/cli/ask.test.ts test/references.test.ts` (after the help's "give 2 or 3" was built from the entries) | 0 | 70 pass, 0 fail |
| `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 441 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |

Fix round 1, Decision 7, on the tree with its fixes:

| Command | Exit | Tests |
|---|---|---|
| `node --test test/limit-registry.test.ts test/templates.test.ts` (AC-1) | 0 | 19 pass, 0 fail |
| `node --test test/help.test.ts test/runtime/wrapper.test.ts test/job/record.test.ts test/cli/group.test.ts` (AC-2) | 0 | 145 pass, 0 fail |
| `node --test` of the fix's modules and their callers: `test/integrations/github-poller.test.ts`, `test/integrations/github-outbound.test.ts`, `test/runtime/foreign-work.test.ts`, `test/picture/picture-model.test.ts`, `test/picture/dataset.test.ts`, `test/job/id.test.ts`, `test/job/job.test.ts`, `test/job/group-control.test.ts`, `test/job/reference.test.ts`, `test/registry.test.ts`, `test/s8-groups.test.ts`, `test/group-extensions.test.ts`, `test/cli/picture.test.ts`, `test/cli/sweep.test.ts`, `test/s10-doorbell.test.ts`, `test/runtime/mistake-guard.test.ts` | 1 | 207 tests, 206 pass, 1 fail: `test/s10-doorbell.test.ts`, outside the gate's environment; see Open point 4 |
| `node --test` of the repository scans and the CLI tests of the changed help: `test/structure.test.ts`, `test/references.test.ts`, `test/boundary.test.ts`, `test/config.test.ts`, `test/operation.test.ts`, `test/final-line.test.ts`, `test/parser.test.ts`, `test/u7-job-ids.test.ts`, `test/s9-housekeeping.test.ts`, `test/cli/status.test.ts`, `test/cli/spawn.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/show.test.ts`, `test/cli/old-names.test.ts`, `test/spec/imports.test.ts` | 0 | 439 pass, 0 fail |
| `node --test test/cli/github.test.ts` (outside the gate's environment) | 1 | 81 tests, 56 pass, 25 fail, as in the second run; see Open point 2 |
| `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 435 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |

The second run, before review round 1:

| Command | Exit | Tests |
|---|---|---|
| `node --test test/limit-registry.test.ts test/templates.test.ts` (AC-1) | 0 | 18 pass, 0 fail |
| `node --test test/help.test.ts test/runtime/wrapper.test.ts test/job/record.test.ts test/cli/group.test.ts` (AC-2) | 0 | 144 pass, 0 fail |
| `node --test test/runtime/context-message.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` | 0 | 169 pass, 0 fail |
| `node --test` of the other changed tests: `test/hook/communication.test.ts`, `test/integrations/github-claims.test.ts`, `test/project/lanes.test.ts`, `test/registry.test.ts`, `test/runtime/job-setup.test.ts`, `test/runtime/mistake-guard.test.ts`, `test/s8-groups.test.ts`, `test/picture/dataset.test.ts` | 0 | 168 pass, 0 fail |
| `node --test` of the entries' other test files: `test/seat/land-owner.test.ts`, `test/s3-finish-wake.test.ts`, `test/runtime/stalled-tool.test.ts`, `test/seat/alerts.test.ts`, `test/hook/handoff.test.ts`, `test/job/reference.test.ts`, `test/cli/land-refusals.test.ts`, `test/spec/ticket-rules.test.ts`, `test/job/criteria-runs.test.ts`, `test/cli/show.test.ts`, `test/job/finalize.test.ts`, `test/cli/status.test.ts` | 0 | 290 pass, 0 fail |
| `node --test` of the changed modules' unit tests: `test/integrations/github-poller.test.ts`, `test/job/group-control.test.ts`, `test/job/id.test.ts`, `test/job/landing.test.ts`, `test/job/spawning.test.ts`, `test/job/wake-delivery.test.ts`, `test/platform/systemd-units.test.ts`, `test/runtime/foreign-work.test.ts`, `test/spec/acceptance.test.ts`, `test/spec/ticket-outcome.test.ts`, `test/seat/owner-channel.test.ts`, `test/seat/units.test.ts`, `test/picture/serve.test.ts`, `test/project/limits.test.ts` | 0 | 186 pass, 0 fail |
| `node --test` of the repository scans: `test/structure.test.ts`, `test/references.test.ts`, `test/boundary.test.ts`, `test/config.test.ts`, `test/operation.test.ts`, `test/final-line.test.ts`, `test/parser.test.ts`, `test/u7-job-ids.test.ts`, `test/s9-housekeeping.test.ts` | 0 | 239 pass, 0 fail |
| `node --test test/limit-registry.test.ts test/templates.test.ts test/cli/init.test.ts test/project/owner-files.test.ts test/references.test.ts` (after the docs edit) | 0 | 50 pass, 0 fail |
| `node --test test/cli/github.test.ts` (outside the gate's environment) | 1 | 81 tests, 56 pass, 25 fail; see Open point 2 |
| `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 433 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |

Decision 6's test first: with the new templates check in place and the three marks still in the files init copies,
`node --test test/templates.test.ts` gave 12 tests, 11 pass, 1 fail, for the expected reason:

```
✖ T-10: every number of a bound in templates/ sits on a line marked, or in a file init copies listed, with its registry limit or as a rule of judgment (6.541107ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + [
  +   'templates/spec/build.md:5: limen init copies this file, so its mark goes into the list of the templates test',
  +   'templates/spec/vision.md:3: limen init copies this file, so its mark goes into the list of the templates test',
  +   'templates/styleguide.md:3: limen init copies this file, so its mark goes into the list of the templates test'
  + ]
  - []
```

After the marks left the three files, 12 of 12 pass.

## Fails before

The main session's run after fix round 2 (Decisions 10 and 11), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-160.fails` (AC-3) → exit 0: the 38 new and changed test files at HEAD `501b8008` give
698 tests, 689 pass, 9 fail. Eight failures are the mechanism's tests: `test/limit-registry.test.ts` and
`test/templates.test.ts` (no `src/limit-registry.ts`); the import tests of the mistake guard
(`test/runtime/mistake-guard.test.ts:254`) and of `src/boundary.ts` (`test/boundary.test.ts`), which admit the
registry; `test/integrations/github-poller.test.ts`, `test/job/group-rounds.test.ts` and
`test/runtime/wrapper.test.ts` (the exported `unconfirmedReceipt`, `teamEnding` and `deadlineSteer` they test do not
exist at HEAD); and `GROUP_TIMEOUT_SHORT`'s message (`test/cli/group.test.ts:239`), "above 60s" built from the entry
where HEAD says "above 1m" (Deviation of fix round 1). The ninth, "T-10: every line of an open question in limen
status is at most 100 characters, a word of 150 characters cut across lines" (`test/cli/status.test.ts`), is a test
R-160 does not change, in code it does not change: its output held the alerts' install hint. It was measured, not
rerun for a green result: 10 runs of `node --test test/cli/status.test.ts` alone on R-160's tree, 10 of 10 pass (48
of 48, 51–55 s); finding A-100, ticket R-168 (`ticket.md` → Decision 12, `plan.md` D-225). The other files' new tests
pass at HEAD, as they should: they show refusals, cuts and warnings that the code made before the registry (item 5),
and the registry must keep them. The runs before: 33 files, 620 tests, 7 fail (after fix round 1); 14 files, 388
tests, 3 fail (before it).

The gate (AC-4) after fix round 2: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-160.gate`
→ exit 0, 2994 of 2994 tests in 786 s, and 745 of 745 of `adrian-rebuild/tools` (D-213); `test/cli/github.test.ts`
and `test/s10-doorbell.test.ts` pass there (Open point 2). The gates before: after fix round 1, 2984 of 2984 and 745
of 745, once the run before Decision 9 had failed 1 of the 745 (F10 of `test-seat-check.mjs`, the citation Decision 9
fixed); before fix round 1, 2954 of 2954.

## Deviations

1. **Number words and bound words of the scan.** Change 4 names "the words one to twenty and hundred"; the scan also
   reads thirty to ninety and thousand, so fact 7's "about forty characters" (`manual.md:51`) is found. Its bound words
   add "over", "no more than" and "after" (fact 7's "After ten reads", `worker.md:15`, and "After ten proven
   landings", `modules/quality/manual.md:2`) to the ticket's "such as" list, and its units add sentences, hours and
   bytes.
2. **Tests beyond the two new files** (item 5): Change 1 requires every entry to name a test of its refusal or cut;
   eight limits had none, so eight tests were added, seven in existing files and one in a new file,
   `test/picture/dataset.test.ts`.
3. **The help's other copies** (fix round 1): Decision 7 (3) names two copies in the help; `src/registry.ts` held three
   more of registry values, and the group start's usage line one, all now built from their entries by the same rule
   (T-25): `status --all`'s "older than 7 days" (`status-days`), `group wait`'s "at most 20 s" (`group-wait-seconds`),
   `group start --timeout`'s "default 90m" and `GROUP_START`'s `[--timeout 90m]` (`src/job/group-control.ts`,
   `group-minutes`). No text changes.
4. **`GROUP_TIMEOUT_SHORT`'s text** (fix round 1): "with --timeout above 1m" becomes "with --timeout above 60s", the
   entry's seconds in the `--timeout` form, exact for any value; `formatDuration` (`src/job/job.ts`) would give "1m"
   now but round a reserve that is no whole number of minutes down. `test/cli/group.test.ts` expects the new text.
5. **`boundedContext` exported** (fix round 1): for the test of `github-discussion-characters` (`## Fix round 1`
   item 1); the function is unchanged.
6. **Two cuts moved into exported functions** (Decision 8): the handoff's receipt became `unconfirmedReceipt`
   (`src/integrations/github-poller.ts`) and a team's end line `teamEnding` (`src/job/group-rounds.ts`), each the
   expression it was with the entry in place of the literal, so a unit test shows the cut; a test through a poll's
   handoff or a group's end needs a Herdr and a finished group run. Their callers' text is unchanged.
7. **Entries beyond the list of Decision 8 (1)**: its "any other the sweep of (3) finds" adds 15 entries to the 15 it names:
   `github-listing-comments` (the discussion's first page, which says when more may exist), `status-tool-characters`
   and `log-tail-bytes` (beside its 160 and 20 lines), `start-wakes`, `tab-jobs`, `herdr-request-bytes`,
   `group-delivery-events`, `group-delivery-characters`, `reference-hint-characters`, `ask-fewest-options`,
   `ask-most-options`, `ranked-units`, `ticket-quote-characters`, `egress-target-characters`, `egress-head-bytes`, and
   `quoted-value-characters` takes `src/boundary.ts`'s refused value beside the migration's 40 (the same meaning and
   value). Open point 5 weighs the three that are closest to (2).
8. **Two existing tests changed** (Decision 8): `test/boundary.test.ts`'s import test admits `src/limit-registry.ts`,
   which imports nothing, as the mistake guard's does (item 5 of `## What was done`); and the new test of
   `reference-candidates` carries no refusal code in its name, since `test/registry.test.ts`'s T-38 scan holds every
   such test of a change command to the shared snapshot, and this one is the resolver's unit test of the list's cut,
   not of the refusal, which `JOB_NOT_EXACT`'s tests show.
9. **The `limen ask` texts of the option count** (Decision 8): the refusal's "where it needs 2 or 3"
   (`src/owner/question-changes.ts`) and the help's "give 2 or 3" (`src/registry.ts`) are built from the two entries, by
   Decision 7 (3)'s rule; the texts are unchanged.
10. **The sweep's command (b)** (Decision 8 (3)): it lists every call of `boundedContext` and `clipped` and also of
    `clip`, `within` and `tail`, the cut functions with a bound argument that (a)'s files hold, so the cut of a status
    row's tool name (`clip(…, 24)`) is in the list; and the commands run at HEAD, so a place the change made read its
    entry through a local name is still in the list.
11. **The place test reads the whole place through its syntax tree** (Decision 10 (3)): the decision names the read;
    the same walk also takes the import and the declared function or constant, and the owner-key test the key, from
    code alone, so no check of a place counts a comment. A read is now a call of `limitValue` or `limitMilliseconds`
    with the id, which every place makes; an id in a string elsewhere no longer counts either.
12. **The sweep's patterns** (Decision 10 (4)): (d) takes `percent` in any case and adds `100 *`, so the constants
    `HANDOFF_PERCENT` and `IDLE_PERCENT` and the measured shares are listed; (e) adds to the names and literals the
    decision gives the other duration names (`Seconds`, `_SEC`, `_S`, `Minutes`, `Hours`, `Days` and their upper-case
    forms), `function` names, duration strings and an hour's or a day's seconds, so `CHECK_TIMEOUT_MINUTES`,
    `REFUSED_SECONDS`, `"90m"` and the systemd timers are listed; (f), every numeric upper-case constant, is a third
    command, by the ticket's Risk ("a `git grep` of the constants of fact 2"), and (g), a byte size written in a
    literal, a fourth, for the read windows that no other command lists. (f) found `bridge-excerpt-bytes` and the retry
    counts of Open point 9, which no other pattern matched.
13. **Entries beyond the list of Decision 10**: its "any other such bound" adds `github-unconfirmed-seconds` (a notice to
    a person) and `queue-diagnosis-minutes` (a diagnosis its coordinator hears), and Decision 1's "stops" adds
    `queue-fail-hours` beside it; Decision 8 (1)'s excerpt adds `bridge-excerpt-bytes`; and `silence-seconds` takes
    `limen status`'s 90 s beside `limen show`'s (the same meaning and value). The unit `hours` joins the registry's units
    for `queue-fail-hours`.
14. **Code shapes of fix round 2**: `deadlineSteer` is exported from `src/runtime/wrapper.ts` for its unit test, as
    Deviation 6's functions, and the timer's local name became `steerTimer`; `QUIET_MS`, `CHECK_QUIET_MS` and
    `FINISHED_SHOWN_MS` are no longer exported, and `test/u11-live-activity.test.ts` pins their values in constants of
    its own; `DEFAULT_WAIT_TEXT` of `src/runtime/queue-reading.ts` is built from the two entries. Comments that restated
    a value name the deadline steer or the entry: `src/runtime/wrapper.ts` ("80 %"), `src/integrations/github-poller.ts`
    ("90 s"), `seat/bridge-contract.ts` (`EXCERPT_BYTES` goes), `hook/handoff.ts` ("30 when unset … every further 10
    points") and the module comment of `src/runtime/queue-reading.ts`.
15. **Two more tests than one per entry**: `silence-seconds` names the view's test, and `test/cli/status.test.ts` gains
    "limen status shows a running job whose log has had no line for 90 seconds as silent, in whole minutes" for its
    second place; the opening comment of that file names it and is rewrapped.
16. **Ids, units, sources and places of Decision 11**: the decision names the constants, not the entries, so their
    ids are this run's (`stuck-attempts`, `failed-runs`, `held-commit-runs`, and `queue-` before the gate's values as
    before the queue's thresholds), and the units `attempts` and `runs` join the registry's. The two counts of failed
    runs cite T-02 ("ring only after several in a row"), the held commit T-22 (the owner channel's hold), the gate
    A-036. `failed-runs` is the one entry of `UNWATCHED_AFTER`'s three alerts (`## Fix round 2` item 6), with
    `seat/main-watch.ts` its one place, by the rule of `wake-grace-minutes`. `STUCK_ESCALATION` goes: it was exported
    but read only by `escalatedStuck`, which now reads the entry and is the place.
17. **Comments that restated the new values** (Decision 11): they name the constant or the entry, in the places'
    files (`seat/alerts.ts`, its module comment and the events' comments, rewrapped to the same line count so the seat
    check's citations of the file do not move; `seat/main-watch.ts`; `src/job/record.ts`; the module comment of
    `src/runtime/queue-reading.ts`) and in three files that described the counts (`src/project/summary.ts`,
    `src/runtime/reap.ts`, `src/project/published-copy.ts`); only comments change there.
18. **Tests of the gate's holds** (Decision 11): three unit tests of `gateOpen` and `settleLeft` at the default gate,
    "the default gate holds a start while the CPU is less than 25 % idle, and lets it pass at 25 %", "… while less than
    20 % of the memory is free, and lets it pass at 20 %" and "… for 60 seconds after the seat's last start"
    (`test/runtime/queue-reading.test.ts`), since the queue's tests hold a job at a reading far below the gate, not at
    its value. The settle's test reads the settle left 30 s after a planted start and allows for the time the read took,
    so it waits for nothing (T-31 (4)).

## Unmeasured

- `unmeasured`, M-01 (fixed context per role, `context-size.mjs`, `--project` on the seat): that the marks add nothing
  to a role's fixed context in a project on the seat. Here, M-13's budget tests (`test/runtime/context-message.test.ts`)
  pass with the budgets and the reference files unchanged; the package texts' marks are stripped by code and the files
  init copies carry none.

## Open points

1. AC-6 (judgment) for the reviewer: `maxJobs` and `testLineCap` are owner settings with no value in code (no `maxJobs`
   makes a start refuse, no `testLineCap` is no cap), so they have no entry; `### Limits file` describes them. Fact 2's
   other constants are each in `## Fix round 2` item 4's list (f), in an entry or out with its kind.
2. `test/cli/github.test.ts` outside the gate's environment: 25 tests fail, 24 `github poll` tests and one `github
   work` test whose claim a poll writes, each with "unsafe owner or permissions on /tmp" or an `ENOENT` of a file the
   refused poll would have written; the cut test of `github-request-characters` passes. The gate's private `TMPDIR`
   (`adrian-rebuild/tools/gate-env.mjs`) avoids it, and the main session's gate passed them all. The first run's
   report counted 21.
3. Decisions 5, 6, 8, 10 (2) and 11 are night defaults for Adrian to confirm (D-054 (2) (b)).
4. `test/s10-doorbell.test.ts` outside the gate's environment (fix round 1): its first `limen github poll` exits 4, the
   poll's refusal of Open point 2 under the shared `/tmp`; the run with the gate's private `TMPDIR` was not allowed
   here, so the main session's gate is its proof. The fix changes no behaviour on the poll's path: the four cuts keep
   their values, and `jobToken` gives the same 8 hex characters.
5. AC-6 for the reviewer (Decision 8): the third run's Open point 5 is done by `## Fix round 1` items 5–7, and the
   sweep's list is closed. Three entries sit closest to (2)'s exceptions and joined by (1)'s words alone: the egress
   proxy's 8 KiB request head (`egress-head-bytes`, a protocol guard on what a job's tools send, which no real tool
   reaches), Herdr's 1 MiB request (`herdr-request-bytes`, Herdr's own bound, which the claim's cuts keep a group's
   prompt far below) and the 3 characters below which a refused reference lists no candidates
   (`reference-hint-characters`, a matching threshold of a refusal's hints). Moving any of them under (2) removes its
   entry, its place's read and its test's mention; the code keeps its value.
6. Fix round 1's patterns missed a bound held in a constant whose comparison names no length or count; fix round 2's
   (d)–(g) list them (`src/job/view.ts`'s silences are entries now), and (g) lists the read windows, such as the 8 KiB
   that `src/job/listing.ts` reads of a job's log for `log-tail-bytes`.
7. Decision 9 (`## Fix round 1` item 8): eight citations of `adrian-rebuild/tools/seat-check.mjs` into files the change
   touched missed their subject at HEAD `501b8008` already, so this run left them as they were: `src/job/record.ts:55`
   (`JOB_STATES`, now `:61`), `:605` (the guarded open, `GUARDED_FLAGS`, now `:769`), `seat/owner-channel.ts:1274`
   (`REFUSING_SHELLS`, now `:1281-1282`), `seat/alerts.ts:86` (`REPORTED`, now `:90`), `seat/alerts.ts:643` (an exit 4
   of a folder the alerts cannot read; the line at HEAD ends `stateFolder`'s refusal, and which refusal it means is not
   clear), `hook/communication.ts:55-61` (the four custom types, now `:57-64`), `hook/wake.ts:97` (`WAKE_TYPE`, now
   `:99`) and `src/platform/systemd-units.ts:153` (the usage timer's `2min`, now `:155`). No test reads them: F10 checks
   only a `const` of a string literal that the cited file holds. By D-222 (3) the main session may take their
   correction into R-160 (comments only) or leave it to a later ticket.
8. Review round 2's finding 2, rejected for this ticket (T-43): `github-discussion-characters` (12,000 characters)
   cuts nothing a thread can give, since `newClaim` takes at most three listings of `github-listing-characters`
   (3,500) each and a few notice lines; so its test calls the exported `boundedContext` with the entry, and the place
   test shows that `newClaim`'s file reads the entry in its code. Whether the bound stays, is lowered to what a
   discussion can hold, or goes with its entry is a later decision.
9. AC-6 for the reviewer and Adrian (Decisions 10 and 11): Decision 11 settled the matches the sixth run listed here
   as closest to Decision 10's line, by its own night default (Open point 3).
   - In (`## Fix round 2` item 6): the counts of runs in a row after which the owner is warned, `STUCK_ESCALATION` 3
     (`stuck-attempts`), `UNWATCHED_AFTER` 15 (`failed-runs`) and `BLOCKED_AFTER` 2 (`held-commit-runs`), since each
     decides when a reader is shown a warning, not when Limen tries again; and the start queue's gate, 25 % CPU idle,
     20 % memory free and a 60 s settle between starts (`queue-cpu-idle-percent`, `queue-memory-free-percent`,
     `queue-settle-seconds`), which hold a start back and which the seat's `start-gate.json` may set.
   - Out, each with its kind in `## Fix round 2` item 4's lists: the route time limits `limen init` proposes
     (`src/project/setup.ts:45`–`:47`: worker 90m, reviewer 60m, keeper 15m), written once into `routes.json`, whose
     value is then the owner's and is what the code enforces, as `maxJobs` 1 (Open point 1); the worker's 90m equals
     `job-minutes`, the wrapper's limit for a start whose route gives none. The egress proxy's 15-minute idle tunnel
     (`seat/egress-proxy.ts:29`), a network timeout on a job's tool's connection. The checks step's page of 100 check
     runs (`src/runtime/checks-step.ts:37`), the size of one API request; a commit with more fails the read.
   - Still closest to the line, out by Decision 10 (2), and a one-entry change each if judged in (the code keeps its
     value either way): the quota's resumes, `QUOTA_RESUMES` 3 and `OVERDUE_MS` 15 minutes (`src/job/quota.ts:8`,
     `:14`), after which the alerts ring a job the subscription limit stopped, which Decision 10 (2) keeps out by name
     as Limen's resumes and waits, though Decision 11's reason ("when a reader is shown a warning") reads on them too;
     and the sweep's 5 minutes before it sends a Herdr notification for an event no coordinator heard
     (`src/runtime/sweeping.ts:69`), a staleness bound of the coordinator hook's stamp. Review round 3's note 1 names
     the same two; they wait for Adrian's word on Decisions 10 (2) and 11.
10. Review round 3's note 2: the place test of `test/limit-registry.test.ts` checks that a place's file reads the id
    in code and declares the named function or constant, not that the read lies inside that function (`status-days`
    names `scanJob`, whose module-level `RECENT_MS` reads the entry). No ticket rewrites the test; a later change of
    the registry's test may bind each read to its function.
11. Review round 3's note 3: the test of `deadlineSteer` (`test/runtime/wrapper.test.ts`) checks the steer's time and
    the whole minutes it names in one test, two outputs of one function (T-29 (3)); a split is one more test, for the
    next change of the steer.
12. A-100 (`plan.md` D-225): `fails-before.mjs` after fix round 2 failed one test R-160 does not change, in
    `test/cli/status.test.ts`; measured (10 of 10 alone on this tree), not rerun for a green result; R-168 reproduces
    and fixes it.
