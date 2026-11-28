<!-- PL: Recenzja ticketu R-113 (dzienny prune archiwizuje niezarejestrowany folder, którego statusu Git nie odczyta).
Runda 1 (28.11, przebieg weekendowy): PASS, kryteria AC-1–AC-8 spełnione, cztery uwagi bez znaleziska blokującego;
dwie (test escapowania części Gita w linii, nieaktualne zdanie `docs/jobs.md:139`) idą do poprawki jako F1–F2
w decyzji 4, dwie zostają bez zmiany z powodem (D-139 trzyma zmianę w `src/runtime/pruning.ts`). Runda 2: PASS, jedna
uwaga (test kopiował brzmienie komunikatu `worktreeChanges`) → G1 w decyzji 5, ostatnia runda. Runda 3: PASS, uwaga
o `outcome.md` poprawiona przez główną sesję. Stan: recenzja zamknięta po trzech rundach. -->

# R-113 review

## Round 1 (2026-11-28, weekend run)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "within its
  limits", exit 0. The main session's `gate.mjs --out node_modules/.rebuild-review/R-113.gate` → exit 0, 1589/1589
  (356.0 s); `fails-before.mjs test/runtime/pruning.test.ts` → exit 0 (the move test fails at `HEAD`, the guard passes).
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/R-113.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; four notes, no blocking finding. Taste questions: T-29, the move test fails at
  `HEAD` for one reason and the guard fails only if a registered candidate stops ending the prune; T-30, the comments
  say why, and every cited ID resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a folder that a job's record in `.limen/jobs/` still names as its worktree fails the prune with `GIT_FAILED` in `unlandedWorktrees` (`src/job/unlanded.ts:231`), before `keptCandidates` runs | no change: D-139 keeps `worktreeChanges` and its other callers as they are, and AC-8 confines the change of `src/` to `src/runtime/pruning.ts`; `outcome.md` → Open point 4, for gate 5.4 |
| 2 | note · observed: no test exercises the escape of Git's part of the line; with no control character in the path, `shownField(words) === words` | fix: F1 (`ticket.md` → Decision 4): Change 1's escape (z. 15) is proven by a test |
| 3 | note · observed: `docs/jobs.md:139` says the daily prune exits 4 with `GIT_FAILED` for "a worktree whose `git status` fails", with no word on a folder Git does not register | fix: F2: the sentence names the registered worktree and points to the move (T-30) |
| 4 | note · guessed: on a Git that reads such a `.git` as `not a git repository`, the guard would fail, since the prune would take the registered worktree for no checkout | no change: the same at `HEAD`, outside D-139, and this machine's Git and the seat's Git 2.56.1 use the newer wording; `outcome.md` → Open point 2 |

A round of fixes follows (a test, D-053 (2)): a fresh `rebuild-implementer` (D-026) with `ticket.md` and this file.

## Round 2 (2026-11-28, weekend run)

- Before: a fresh `rebuild-implementer` made F1–F2 (`DONE`; it showed the move test fails with the escape taken out,
  `outcome.md` → Escape proof); `review-guard.mjs compare --git` → "within its limits", exit 0. The main session's
  `gate.mjs --out node_modules/.rebuild-review/R-113.gate` → exit 0, 1589/1589 (399.5 s); `fails-before.mjs
  test/runtime/pruning.test.ts` → exit 0.
- Reply: `rebuild-reviewer` with the ticket, the new `node_modules/.rebuild-review/R-113.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; one note, no blocking finding. Taste questions: T-29, each test fails for one
  reason, the escape belongs to the move's line; T-30, the comments say why and every ID resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the move test copies `worktreeChanges`'s wording (`test/runtime/pruning.test.ts:258` from `src/project/git.ts:377`), so a reworded message would fail a prune test whose prune still works | fix: G1 (`ticket.md` → Decision 5, the last round): the test reads the message from `worktreeChanges` itself (T-29: one reason to fail) |

The last round of fixes follows (a test, D-053 (2)): a fresh `rebuild-implementer` (D-026) with `ticket.md` and this
file.

## Round 3 (2026-11-28, weekend run)

- Before: a fresh `rebuild-implementer` made G1 (`DONE`; it showed the round-2 test fails on a reworded message and
  the G1 test does not, `outcome.md` → Reword proof); `review-guard.mjs compare --git` → "within its limits", exit 0.
  The main session's `gate.mjs --out node_modules/.rebuild-review/R-113.gate` → exit 0, 1589/1589 (450.2 s);
  `fails-before.mjs test/runtime/pruning.test.ts` → exit 0 (the move test fails at `HEAD` at `:266`).
- Reply: `rebuild-reviewer` with the ticket, the new `node_modules/.rebuild-review/R-113.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; one note, no blocking finding. Taste questions: T-29, each test fails for one
  reason, and the read before the prune is not a second cause; T-30, the comments say why and every ID resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `outcome.md` → Fails before says after its block that the block is from fix round 1, while the block is the run after fix round 2 (`:266`) | fixed by the main session (D-053 (2), `outcome.md` only): the sentence names the run after fix round 2 |

The review is closed after three rounds.
