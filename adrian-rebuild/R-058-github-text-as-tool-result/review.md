<!-- PL: Recenzja ticketu R-058 (dzwonek GitHuba jako wskaźnik, `limen github show <root> <claim>` z blokami
niezaufanych danych, tekst autorów bez prawa zapisu wycięty z claimu, komentarze App według widoczności repo i po skanie
sekretów). Runda 1 (2.12, dzień, recenzent na effort high): PASS z pięcioma uwagami; poprawki F1–F4 w Decyzji 12
ticketu (testy odpowiedzi końcowej padają z jednego powodu, test linii stderr przy nieznanej widoczności, linie
graniczne porównywane po każdym końcu linii i bez znaków formatu, test złoty `github show` rozdzielony), jedna bez
zmiany (konta botów wypadają z dyskusji, do otwartych punktów). Runda 2: PASS z dwiema uwagami, ostatnia runda poprawek
F5–F6 w Decyzji 13 (test linii stderr pada z jednego powodu, test `GITHUB_STATE` dla `github show`). Runda 3: PASS bez
znalezisk. Stan: recenzja zamknięta po trzech rundach. -->

# R-058 review

## Round 1 (2026-12-02, by day, `limen-rebuild-67`)

- Before: the implementer replied `DONE` three times (the first run; Decision 10; Decision 11's S10 fix), each followed
  by `review-guard.mjs compare --git` → within its limits, exit 0 (after a new snapshot for Decision 10, D-035). The
  main session ran `gate.mjs` → exit 1, 2302/2303 (S10, Decision 11), then exit 0, 2303/2303 (479.4 s), and
  `fails-before.mjs` → exit 0 (21 of 229 tests in 8 files fail at `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 38 tool calls, 348 s, 144,929 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; five notes, no blocking finding. Taste questions: T-29 not every test (notes 1 and
  5); T-30 yes; T-18 yes.
- The implementer's deviations accepted in Decision 10 (c): 1 (`github ensure` in `src/commands/github-read.ts`), 2
  (`src/integrations/github-copy.ts` and `src/integrations/github-coordinator.ts`), 4 (the cut counts the four texts
  only), 6 (the scan reads the whole text the fragment is cut from), 8 (a failed visibility read on the poll's stderr);
  3 (`github show` public, in the help), 5 (the trimmed comparison) and 7 (the stable link is `claim.url`; the head SHA
  is a review's pinned head) accepted with them.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: three terminal-reply tests fail at `HEAD` for two reasons, the new `Request:` line in `limenFields` and the posted fragment (`R-058.fails:661-663`, `:718-725`, `:762-767`) | fix F1 (`ticket.md` → Decision 12) |
| 2 | note, proven: no test covers the stderr line of a failed visibility read, the reporting path of Deviation 8 (`src/integrations/github-poller.ts:1137`) | fix F2 |
| 3 | note, guessed: a forged closing line after a lone `\r`, or holding a zero-width character, stays unmarked (`src/integrations/github-copy.ts:155`) | fix F3: lines split on every line terminator and compared without format characters, within Change 2's mechanism; no random marker, since a near-match fools a model either way and a fixed line keeps the output stable |
| 4 | note, guessed: bot accounts, the App's own earlier replies among them, probably fail the permission check, so their entries are dropped and counted (`src/integrations/github-poller.ts:793`) | no change: it fails safe, as A-007 asks; the coordinator reads the thread at its URL; `outcome.md` → Open points |
| 5 | note, observed: the `github show` golden test checks the blocks and the marking of a forged closing line in one test (T-29 (3); `test/cli/github.test.ts:1001`) | fix F4 |

## Round 2 (2026-12-02, by day, `limen-rebuild-67`)

- Before: the resumed implementer replied `DONE` with F1–F4; `review-guard.mjs compare --git` (after a new snapshot,
  D-035) → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2308/2308 (456.5 s), and
  `fails-before.mjs` → exit 0 (26 of 234 tests in the same 8 files fail at `HEAD`), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 38 tool calls, 251 s, 150,676 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-29 mostly (note 1); T-30 yes;
  T-18 yes; T-40 no new owner step; T-41 the coordinator can run `github show`.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: F2's test fails at `HEAD` for two reasons, the missing stderr line and the posted fragment, which `test/integrations/github-poller.test.ts:208` already tests alone (T-29 (3); `test/cli/github.test.ts:846`) | fix F5 (`ticket.md` → Decision 13), the last round of fixes |
| 2 | note, observed: `docs/remote.md:144` lists `show` among the commands that fail with `GITHUB_STATE`, but no test covers it, as R-057 Decision 12 gave each such command one (`test/cli/github.test.ts:1553-1590`) | fix F6 |

## Round 3 (2026-12-02, by day, `limen-rebuild-67`)

- Before: the resumed implementer replied `DONE` with F5 and F6 (tests only); `review-guard.mjs compare --git` (after
  a new snapshot, D-035) → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2309/2309 (508.1 s),
  and `fails-before.mjs` → exit 0 (27 of 235 tests in the same 8 files fail at `HEAD`; F5's test on the stderr line
  alone), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 40 tool calls, 188 s, 140,679 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; no finding. Taste questions: T-29 yes for the round's delta; T-30 yes; T-18 yes;
  T-40 no new owner step; T-41 the coordinator can run `github show`. The review is closed.
