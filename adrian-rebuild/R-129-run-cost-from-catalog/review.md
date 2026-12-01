<!-- PL: Recenzja ticketu R-129 (koszt każdego przebiegu w cenach API z katalogu modeli Pi, plik cen seata, koszt w
`limen stats` i `limen show`). Runda 1 (1.12, dzień, recenzent na effort high): pierwsza odpowiedź odrzucona przez
`review-verdict.mjs` za format znalezisk, powtórzona przez tego samego recenzenta bez zmiany ocen; PASS, siedem uwag.
Sesja główna poprawia trzy w rundzie poprawek (F1: identyfikator modelu z pliku sesji wypisywany przez `shownField`,
F2: dwa testy rozdzielone według T-29 (3), F3: słowo „plant” w komentarzu testu); cztery bez zmian. Runda 2: PASS, trzy uwagi
bez zmian (błąd handlera `session_start` Pi łapie i zgłasza, sesja trwa). Stan: recenzja zamknięta po dwóch
rundach. -->

# R-129 review

## Round 1 (2026-12-01, by day, `limen-rebuild-63`)

- Before: the implementer replied `BLOCKED` (a test outside the change failed once in a direct run), settled by the
  session as Decision 4 (not a finding: a run outside `gate.mjs` is no evidence); its work was complete in the tree;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 1916/1916
  (405.4 s), and `fails-before.mjs` → exit 0 (27 of 128 at `HEAD`), and put that run into `outcome.md` →
  `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 42 tool calls, 249 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → exit 1, every finding line without its ` · <evidence>` part (AU-126). The same reviewer,
  resumed, restated the reply with the same judgments (no tool call, 17 s); `compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-11 met; seven notes, no blocking finding. Taste questions: T-29 two tests combine
  reasons (note 3), T-30 mostly yes ("plant" in a test comment).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: the type contract's checks of the cost fields pass vacuously on the vendor copy, whose `cost` is `any` without `@earendil-works/pi-schema` | no change: Deviation 4 discloses it; the run-time guard `piModels` checks real data, and step 5.18 checks the registry on the seat |
| 2 | note: several new contract tests fail at `HEAD` on the adapter's missing exports, since `fails-before` lays the helper over `HEAD` too | no change: the helper is the mechanism; the fixture tests check each field after the change |
| 3 | note: `test/runtime/pi-api.test.ts:370` combines three refusals and `test/project/model-prices.test.ts:175` two reasons (T-29 (3)) | fix F2 (`ticket.md` → Decision 5): one test per refusal and per reason |
| 4 | note: a coordinator's price failure can be lost: the refusal writer skips the write without process info, and a later guard refusal replaces the file (T-01) | no change: the coordinator refusal file's one-entry form is the guard's, older than this ticket; `outcome.md` → Deviation 1 names it; the price file only measures (settled by the session under D-183, D-186) |
| 5 | note: a model id read from a session file a job can write is printed raw on `limen stats`' Not read line and `limen show`'s `unpriced` line, and already on `limen show`'s `model` line | fix F1 (`ticket.md` → Decision 5): each through `shownField`, the `model` line too, as R-054's F1 did for paths (z. 16) |
| 6 | note: T-01's one `bestEffort` helper does not exist, so the price capture has its own try/catch, and no test checks the failure in `limen show` | no change: the failure lands in `sideFailures` and the log, which `limen show` and `status --all` already print and test for other side failures |
| 7 | note: a job with no usage entries shows `$0.00` without a price file | no change: no entry is unpriced, so AC-11 holds |

T-30's "plant" in `test/cli/show.test.ts` is fix F3 (T-18: "project").

## Round 2 (2026-12-01, by day, `limen-rebuild-63`), the first round of fixes

- Before: the resumed `rebuild-implementer` made F1–F3 (`ticket.md` → Decision 5), also splitting a third test by the
  same rule and escaping the requested model on the `model` line (`outcome.md` → Deviation 9), and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 1922/1922
  (398.1 s), and `fails-before.mjs` → exit 0 (29 of 130 at `HEAD`, both F1 tests among them), and put that run into
  `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 41 tool calls, 229 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-11 met; three notes, no blocking finding. Taste questions: T-29 mostly yes (note 1), T-30
  yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: the F1 test of `limen show` checks two code paths (the `model` line's route and the `unpriced` reason) | no change: Decision 5 prescribes one test of both lines; each path is one escaping |
| 2 | note: `lineOf` now requires `model` on a `usage` entry and `modelId` on a `model_change` entry, so a line without them is an unread line | no change: Pi's types require both (vendor `session-manager.d.ts:31-42`), so only a malformed line is affected, and it is named, not dropped (T-01) |
| 3 | note, guessed: `keepPriceFailure` rethrows `PRICES_NOT_RECORDED` from `session_start`; no test shows how a job's Pi treats a rejected handler | no change: checked by the main session in the vendor copy of Pi 1.5.1, `dist/core/extensions/runner.js:821` (`emit`) catches a handler's error and reports it through `emitError`, so the session goes on; step 5.18 sees it on the seat |

The review is closed after two rounds.
