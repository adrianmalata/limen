<!-- PL: Recenzja ticketu R-137 (ustawienia z kopii opublikowanej: jedno miejsce odczytu `limits.json` przez
`promptRoot`, limit linii testów z wizji kopii, komunikaty z plikiem kopii i `land-owner`, raport różnic plików
właściciela w `limen migrate`, workspace bez kopii kończy się kodem 4, poller bez praw do `limits.json` checkoutu).
Runda 1 (3.12, noc, recenzent na effort high): PASS z pięcioma uwagami; poprawki F1, F3–F5 w Decyzji 10 ticketu
(rozpoznanie workspace bez uruchamiania gita, komunikaty modułu group i `NO_PUBLISHED_COPY`, podział testu raportu,
kroki workspace w `docs/setup.md`), jedna bez zmiany (raport czyta `limits.json` kopii jako dane do porównania). Runda
2: PASS z pięcioma uwagami, ostatnia runda poprawek F6–F7 (podział testu raportu bez kopii, zdanie nagłówka) i trzy
poprawki tekstu sesji głównej. Runda 3: PASS z dwiema uwagami bez zmiany (do notatek R-062 i otwartych punktów). Stan:
recenzja zamknięta po trzech rundach. -->

# R-137 review

## Round 1 (2026-12-03, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2482/2482 (526.1 s), and `fails-before.mjs` → exit 0 (31 of 705 tests in 28 files fail at
  `HEAD`), and put both runs into `outcome.md`; it also rewrote plan step 5.17 (the poller's rights go; root removes
  the old ones).
- Reply: `rebuild-reviewer` at effort `high`: 44 tool calls, 318 s, 204,807 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; five notes, no blocking finding. Taste questions: T-01, T-02, T-03, T-04, T-11,
  T-21, T-25, T-27, T-38 yes; T-29 yes but one migrate test (note 4); T-30 mostly; T-40 no new wait; T-41 no command.
- The implementer's deviations 1–7 accepted (Decision 10).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, guessed: with no copy, the poller's and the alerts' `NO_PUBLISHED_COPY` goes through `noPublishedCopy`, which runs `git rev-parse` (`workspaceRoot`) as that account in the worker's checkout; git's ownership check would make it call a Git project "a workspace without Git", and the poller is documented to run no git there (`src/project/published-copy.ts:204-207`, `src/project/git.ts:58-60`) | fix F1 (`ticket.md` → Decision 10) |
| 2 | note, observed: `src/project/owner-drift.ts` reads the copy's `limits.json` a second time, outside `limitsText`, so a copy file that is no regular file counts as no switches (`:73`, `:140-144`) | no change: the report compares every owner file's text as data, `limits.json` among them, and is no setting (A-011 holds, as the reviewer says); Decision 4's "one place" is the one reader of a setting, which Decision 10 words so |
| 3 | note, observed: messages outside Change 7 still say to switch the group module on in `.agents/limen/limits.json` without the copy or `land-owner`, and `NO_PUBLISHED_COPY` says only prompts come from the copy (`src/job/spawning.ts:809`, `src/job/group-control.ts:166`, `:270`, `:276`, `src/project/published-copy.ts:210`) | fix F3 |
| 4 | note, observed: one migrate test checks the clean run, the file drift and the switch drift together (T-29 (3)) | fix F4 |
| 5 | note, observed: `docs/setup.md` → Adjacent-repository workspaces lists the module's steps right after saying a workspace has no copy, so they cannot succeed | fix F5 |

## Round 2 (2026-12-03, in the night, run 1)

- Before: a fresh implementer did F1 and F3–F5 and replied `BLOCKED` on `check.mjs` alone (the main session's step
  5.17 had dropped "(R-126)"), settled as Decision 11; `review-guard.mjs compare --git` → within its limits, exit 0;
  its deviations 9–10 accepted (`workspaceByEntries` keeps the `.agents/limen` condition; the messages name the copy's
  file in words). The main session ran `check.mjs` → exit 0 after the fix, `gate.mjs` → exit 0, 2486/2486 (526.1 s),
  and `fails-before.mjs` → exit 0 (35 of 761 tests in 30 files), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 49 tool calls, 310 s, 164,003 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; five notes, no blocking finding. Taste questions: T-29 yes but the HEAD report
  test (note 4); T-30 yes, one header sentence hard to parse (fix F7); T-40 no; T-41 no command; T-18 no help text.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: `outcome.md` → Open point 1 says step 5.17 still grants the poller the limits file | fix by the main session (D-053 (2)): the open point says the main session rewrote 5.17 |
| 2 | note, observed: `ticket.md`'s PL summary says "decyzje 3–9" | fix by the main session |
| 3 | note, observed: `outcome.md` records no `check.mjs` run after Decision 11's fix | fix by the main session: its exit 0 recorded |
| 4 | note, observed: the report test without a copy checks file drift and switch drift together (T-29 (3)) | fix F6 (`ticket.md` → Decision 12), as F4 split the copy report's |
| 5 | note, guessed: with a copy the report compares the worktree's raw bytes with the copy's, so git eol or smudge filters could list a file whose `HEAD` text equals the copy (`src/project/owner-drift.ts:125-131`, `:151-152`) | no change: such a line over-reports and hides nothing, and the projects' owner files carry no filter (none in their `.gitattributes` is known); `outcome.md` → Open points |
| T-30 | the `src/project/modules.ts` header sentence ending "which the other refusals that need a module name" is hard to parse | fix F7 |

## Round 3 (2026-12-03, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F6–F7 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0); the main session made notes 1–3's text fixes. `gate.mjs` → exit 0, 2487/2487 (525.3 s),
  `fails-before.mjs` → exit 0 (36 of 762 tests in 30 files), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 51 tool calls, 357 s, 202,078 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-01, T-03, T-11, T-18, T-21,
  T-25, T-27, T-29, T-30, T-38 yes; T-40 no; T-41 no command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the test-line cap reads `spec/vision.md` through `readOptional`, which catches every error, so a vision in the copy that exists but cannot be read switches the cap off without a word; the old `git show HEAD:` read did the same (`src/project/inherit.ts:37-43`, `src/job/landing.ts:746-747`) | no change (D-092: the rounds of fixes are spent): to R-062's notes, whose `testLineCap` in `limits.json` replaces this read; `outcome.md` → Open points |
| 2 | note, observed: the comment above the workspace-spawn `NO_PUBLISHED_COPY` test says "whatever its folder's own limits file says", while its fixture switches nothing on (`test/cli/spawn.test.ts:170-187`) | no change (D-092): `outcome.md` → Open points; `workspace init`'s test covers a folder that switches the module on |
