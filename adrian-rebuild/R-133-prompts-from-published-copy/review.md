<!-- PL: Recenzja ticketu R-133 (prompty z kopii opublikowanej: wiadomość kontekstowa, powiadomienie, skrót i
ostrzeżenie tablicy, przypomnienia; bez kopii kod 4 w spawn, continue, starcie koordynatora i hookach, linia w
`limen status`). Runda 1 (2.12, dzień, recenzent na effort high): PASS z czterema uwagami; poprawki F1–F3 w Decyzji 11
ticketu (linia statusu dla linku bez drzewa mówi to, co odmowa; `<id>`, który nie jest linkiem, to uszkodzone dane z
jedną linią statusu; dwa komentarze testów), jedna bez zmiany (części jednej wiadomości z dwóch commitów przy
publikacji w trakcie budowy; poprawia je powiadomienie następnego przebiegu). Runda 2: PASS z trzema uwagami, ostatnia
runda poprawek F4–F6 w Decyzji 12 (linia `BAD_DATA` w 100 znakach, kanał właściciela odtwarza drzewo kopii, którego
link nie wskazuje folderu, komentarz `test/plant.ts`). Runda 3: PASS z jedną uwagą bez zmiany (zawinięcie komentarza,
do otwartych punktów). Stan: recenzja zamknięta po trzech rundach. -->

# R-133 review

## Round 1 (2026-12-02, by day, `limen-rebuild-67`)

- Before: the implementer replied `DONE` twice (the first run; Decision 10), each followed by `review-guard.mjs compare
  --git` → within its limits, exit 0 (after a new snapshot for Decision 10, D-035). The main session ran `gate.mjs` →
  exit 0, 2330/2330 (485.3 s), and `fails-before.mjs` → exit 0 (16 of 297 tests in 12 files fail at `HEAD`), and put
  both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 22 tool calls, 146 s, 131,225 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; four notes, no blocking finding. Taste questions: T-29 yes; T-30 yes but one
  comment (note 4); T-40 no new owner step.
- The implementer's deviations accepted in Decision 10 (c).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: each `projectText` call resolves the link again, so a publication during one message's build can give parts of two commits (`src/project/published-copy.ts:392-404`, `src/runtime/context-message.ts:285`) | no change: reading through the link never reads a tree the owner channel removed, while one resolved tree held for a build could vanish and drop a part silently (AC-6); a mixed message lasts one run, since the next run's notice names the files that differ (A-037); `outcome.md` → Open points |
| 2 | note, proven: for a link whose tree is gone `limen status` says "<link> is missing", while the refusal says it names no folder (`src/project/summary.ts` `copyLines`) | fix F1 (`ticket.md` → Decision 11) |
| 3 | note, observed: an `<id>` in the copies folder that is a plain file or folder makes `readlinkSync` throw `EINVAL`, and the whole `limen status` fails (`src/project/published-copy.ts` `linkTarget`) | fix F2 |
| 4 | note, observed: the status test's comment names a workspace the test lacks; `test/cli/spawn.test.ts`'s header comment breaks a line early (`test/cli/status.test.ts:498`, `test/cli/spawn.test.ts:1-5`) | fix F3 |

## Round 2 (2026-12-02, by day, `limen-rebuild-67`)

- Before: the resumed implementer replied `DONE` with F1–F3; `review-guard.mjs compare --git` (after a new snapshot,
  D-035) → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2333/2333 (494.1 s), and
  `fails-before.mjs` → exit 0 (18 of 299 tests in the same 12 files fail at `HEAD`), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 28 tool calls, 160 s, 113,502 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; three notes, no blocking finding. Taste questions: T-29 yes; T-30 yes; T-38 yes;
  T-40 no new owner step; T-10 one status line over 100 characters (note 1).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: F2's `BAD_DATA` copy line of `limen status` is 118 characters on the seat, above T-10's 100 (`src/project/summary.ts:203`) | fix F4 (`ticket.md` → Decision 12), the last round of fixes |
| 2 | note, proven: for a link whose tree is gone the refusal names step 5.1's install, which does not repair it: the owner channel's `keepCopy` returns early when the link's commit is `main`'s tip, through `readCopy`, which never checks the tree (`seat/owner-channel.ts:640-642`) | fix F5 |
| 3 | note, observed: `test/plant.ts`'s header comment breaks its second line early (`test/plant.ts:1-3`) | fix F6 |

## Round 3 (2026-12-02, by day, `limen-rebuild-67`)

- Before: the resumed implementer replied `DONE` with F4–F6; `review-guard.mjs compare --git` (after a new snapshot,
  D-035) → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2335/2335 (491.7 s), and
  `fails-before.mjs` → exit 0 (20 of 331 tests in 13 files fail at `HEAD`, F5's `test/seat/owner-channel.test.ts`
  joining), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 18 tool calls, 173 s, 56,794 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; one note, no blocking finding. Taste questions: T-10 yes (the copy lines 92, 97
  and 78 characters on the seat); T-29 yes; T-30 yes; T-38 yes; T-40 no new owner step. The review is closed.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: `test/cli/status.test.ts:4` breaks its header line early, as F3 and F6 fixed elsewhere; the break was at `HEAD` already | no change: the rounds of fixes are spent and the note is not blocking (D-092); `outcome.md` → Open points |
