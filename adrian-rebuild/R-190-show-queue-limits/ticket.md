<!-- PL: Ticket R-190 (T-10, D-107, D-244 (0), (13)): `limen show` nie pokazuje czasu czekania joba w kolejce startu
(pole `queueWait` czyta tylko wake) ani jego limitu czasu (`route.timeout`), `limen seat queue` nie pokazuje progów
diagnozy i porażki kolejki, `limen show --result` może podać ujemną liczbę bajtów dla wyniku, który nie jest poprawnym
UTF-8, a `limen show` wciąż czyta `notify/herdr-prompt`, którego nic już nie pisze. Zmiana: linie `queue-wait` i
`time-limit` w formie nazwa–wartość, progi w nagłówku kolejki, liczba bajtów liczona z surowego bufora, odczyt
`herdr-prompt` usunięty. Stan: done, tryb delegated; noc rozstrzygnęła BLOCKED o szerokości linii bramki (decyzja
(4)) i poprawkę F1 z rundy 1 (decyzja (6)); recenzja zamknięta w rundzie 2. -->

# R-190 `limen show` and `limen seat queue` name the queue wait, the time limit and the thresholds

## Problem

D-244 (0), quoted from `plan.md`: "R-190 (S, `delegated`, `night`, independent): `limen show`'s queue wait and time
limit, `limen seat queue`'s thresholds, the byte count of a result that is not valid UTF-8, the `notify/herdr-prompt`
read dropped"; choice (13) (a), Adrian's ("wszystko zgodnie z rekomendacjami"): "the new lines of `limen show` and
`limen seat queue` in the name–value form (`queue-wait 4m 12s`, `time-limit 3h`, `start gate open: …; settle 30s;
diagnose after 30m, fail after 2h`)". The variant as the sheet rendered it (`evidence/inventories/R-073.md` → 73.13
(a)): "`  queue-wait 4m 12s (diagnosed: <diagnosis>)`, `  time-limit 3h`; queue head `start gate open: <reading>; settle
30s; diagnose after 30m, fail after 2h`", recommended as "the form of `listing.ts:383-401` and `formatDuration`; the
owner-file keys stay findable". The inventory's §7 recommendations: "10. `herdr-prompt` read: recommend drop it (nothing
writes it since a0.5.0; the daily retire archives older folders). 11. Negative byte count: count the bytes left from the
raw buffer's offset of the shown characters; engineering."

The note of `## Tickets` (R-051 OP 6; R-132 OP 3; R-133 OP 1), which D-244 sends here: "`limen show --result` of a
result that is not valid UTF-8 can print a negative "more bytes" count, since the bytes left are counted from the
decoded text (`left`, `src/job/result.ts`); `limen show` still reads an older job's `notify/herdr-prompt` as
`herdr-wake` …, which nothing writes now".

Facts at `81fc3ac1` (read by the main session with `git grep` and `sed -n`, D-161 (b); the inventory §1.5–§1.7 at
`f44bf694`):
1. `limen show`'s name–value lines are `jobBlocks`'s list (`src/job/listing.ts`): `repo`, `parent`, `spawned-by`,
   `candidate`, `round`, `done-by`, `failure`, `engine`, `model`, `tokens`, `unpriced`, `scope`, `advisory`; then the
   sections, among them `herdr-wake`, read from `${jobDir}/notify/herdr-prompt` (`listing.ts`) and put into the JSON view
   by `src/job/view.ts` (`put("herdr-wake", …)`). `docs/jobs.md` says "`limen show <id>` still shows the result of the
   Herdr wake an older Limen sent for a job as `herdr-wake`."
2. A job still in the queue shows `waiting <duration>: <detail>, <n> ahead`; the record's `queueWait` (`since`,
   `diagnosedAt`, `diagnosis`, `leftAt`; `waitOf` in `src/job/record.ts`) is read only by the wake text. The record's
   `route.timeout` is the time limit in milliseconds, null where none was known, absent in a record before R-152.
3. `queueReport` (`src/runtime/queue-report.ts`) prints `start gate <state>: <reading>; settle <duration>`; the wait
   thresholds of the gate file (`diagnoseAfterMs`, `failAfterMs`, defaults `queue-diagnosis-minutes` 30 and
   `queue-fail-hours` 2, `src/runtime/queue-reading.ts`) are not shown, and no test prints the report.
4. `formatDuration` (`src/job/job.ts`) prints `<s>s` below a minute, `<m>m` below an hour, else `<h>h<m>m`, so 3 hours
   is `3h0m`; no test or doc pins a whole-hour form (`git grep '[0-9]h0m'` finds nothing).
5. `resultView` (`src/job/result.ts`) counts `left = found.size - Buffer.byteLength(shown)`, `shown` being decoded text
   in which each invalid byte became U+FFFD (3 bytes), so a cut result of invalid bytes can print a negative count.

Rules: T-10 (lines of at most 100 characters), D-107, T-01, T-21.

## Change

1. Tests first, failing at `81fc3ac1`:
   - `test/cli/show.test.ts`: a job that left the queue shows `  queue-wait <duration>`, with ` (diagnosed:
     <diagnosis>)` when the record holds a diagnosis; a job that never queued shows none; a job with a time limit shows
     `  time-limit <duration>` (`3h` for 10800000 ms), one with a null or absent `timeout` shows none; a job folder that
     holds `notify/herdr-prompt` shows no `herdr-wake` section, in the text and in the JSON view; `limen show --result`
     of a result made of invalid UTF-8 bytes longer than the shown characters prints the bytes left as the file's size
     less the bytes the shown characters came from (each invalid byte one character), never a negative count.
   - `test/runtime/queue-report.test.ts`: the report's gate line ends with `; diagnose after <duration>, fail after
     <duration>`, the defaults as `diagnose after 30m, fail after 2h`, and a gate file's own thresholds as it sets them;
     the off gate's line stays as it is, since no job waits then.
   - A test of `formatDuration` (in `test/cli/show.test.ts` or beside its other callers' tests): whole hours print as
     `<h>h` (`3h`), other times as before (`4m`, `1h30m`, `59s`).
2. `src/job/listing.ts`: the lines `queue-wait` (from `waitOf` of a record whose wait has `leftAt`, the duration from
   `since` to `leftAt`) and `time-limit` (from `route.timeout`) in `jobBlocks`'s name–value list, shown in the compact
   and the detailed view; the `herdr-prompt` read and its section go; `src/job/view.ts` drops `herdr-wake`.
3. `src/runtime/queue-report.ts`: the thresholds after the settle time, in `formatDuration`'s form.
4. `src/job/job.ts`: `formatDuration` drops a zero minutes part after whole hours.
5. `src/job/result.ts`: the bytes left are the file's size less the byte offset, in the raw bytes read, where the shown
   characters end.
6. `docs/commands.md` (`limen show`, `limen seat queue`) and `docs/jobs.md` (the `herdr-wake` sentence goes, the queue
   and the time limit name the new lines).

## Out of scope

- The wake text's queue lines: unchanged.
- `limen status` and `limen board` lines: R-189.

## Acceptance

- AC-1: `node --test test/cli/show.test.ts` → exit 0.
- AC-2: `node --test test/runtime/queue-report.test.ts` → exit 0.
- AC-3: `node --test test/job/listing.test.ts` → exit 0; `node --test test/runtime/queue-reading.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-190.fails
  test/cli/show.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-190.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/job/listing.ts src/job/view.ts src/job/result.ts src/job/job.ts
  src/runtime/queue-report.ts test/cli/show.test.ts test/runtime/queue-report.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): the new lines take the name–value form of `limen show` and the gate line's form, each within 100
  characters for the plant's values.

## Migration

None: the lines read fields every record already has or lacks (D-079); a job folder of an older Limen that holds
`notify/herdr-prompt` keeps the file, which `limen show` no longer prints and the daily retire archives with the folder.

## Risk

- A reader that parsed `herdr-wake` from `limen show --json` loses it; none in this repository reads it
  (`git grep herdr-wake` finds only the writer and the docs).

## Rollback

`git revert $(git log --format=%H --grep='^R-190:' adrian-rebuild)`.

## Decisions

- 2026-12-08 (settled by `limen-rebuild-96` under D-183 while writing this ticket from D-244 (13), Adrian's to
  overturn): (1) every duration of the new lines takes `formatDuration`'s form, the one `limen show` and the gate line
  already use, as 73.13's recommendation names it; `formatDuration` drops the zero minutes after whole hours, so the
  approved `time-limit 3h` and `fail after 2h` print as approved, and a measured wait prints as `waiting` prints it
  (`queue-wait 4m`, not the sheet's illustrative `4m 12s`). (2) `queue-wait` shows only a wait that ended (`leftAt`),
  since a job still queued has its `waiting` line already. (3) The off gate's line names no thresholds: with the gate
  off a detached job starts at once, so no wait reaches them.
- 2026-12-09 (night run, the first implementer's `BLOCKED` before any edit: the gate line with the thresholds is 109 to
  130 characters for every reading, past AC-7's 100; settled under D-183 and D-186, a night default for Adrian to
  confirm): (4) the gate line keeps D-244 (13) (a)'s one-line form, `start gate <state>: <reading>; settle <d>; diagnose
  after <d>, fail after <d>`, whatever its width. The sheet's variant 73.13 (b) put the thresholds on a line of their
  own, and Adrian chose (a), which appends them to the gate line (`evidence/inventories/R-073.md` → 73.13); T-10's width
  of 100 names the help, the board, the footer and `limen status` (R-189 carries the last two), and the report's entry
  and path lines already pass 100. AC-7 reads accordingly: the new name–value lines `time-limit` and `queue-wait`
  (without a diagnosis) and the text the gate line gains, `; diagnose after <d>, fail after <d>`, each within 100
  characters for the plant's values; `queue-wait`'s ` (diagnosed: <diagnosis>)` prints the record's diagnosis whole, as
  the `advisory` line prints it (T-10: content is never cut silently); `outcome.md` records the gate line's width for the
  plant's and the seat's readings. (5) The first implementer's readings stand: the two new lines are `limen show`'s
  alone, in its text (`jobBlocks`, under `detailed`) and in its shown job (`src/job/view.ts`), never a `limen status`
  row (`## Out of scope`: R-189); the view `herdr-wake` leaves is the shown job of `renderJobDirectory`, since `limen
  show` has no `--json`; the test of `formatDuration` goes to `test/job/job.test.ts`, the mirror of `src/job/job.ts`
  (T-29 (1)); the bytes left of a result are counted from the raw buffer's offset where the shown characters end.
- 2026-12-09 (night run, review round 1 note 1, settled under D-183 from T-25 (2); a night default for Adrian to
  confirm): (6) F1: the duration of an ended wait in the start queue, `leftAt - since` of a `QueueWait`, is one pure
  function beside `waitOf` in `src/job/record.ts` (the module of the record's wait), returning milliseconds or
  undefined when the wait has not ended or a time does not parse; `queueWaitText` (`src/job/listing.ts`) and
  `queueWaited` (`src/job/wake-text.ts`) both call it, and neither computes it any more. No line of the wake text, of
  `limen show` or of the docs changes, so the tests of the wake's queue lines and of `queue-wait` stay as they are and
  pass; a unit test of the function in the record module's test file.
