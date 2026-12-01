<!-- PL: Recenzja ticketu R-049 (narzędzie roota `seat/engine-setup.ts install`, odmowa innej wersji Pi i bridge'a,
sprawdzanie drzewa silnika i folderu agenta jako własności roota). Runda 1 (1.12, dzień, recenzent na effort high):
FAIL z jednym znaleziskiem blokującym (na świeżym seacie narzędzie odmawia bez zarejestrowanego projektu, a `limen
init` odmawia bez Pi, więc żadne nie rusza) i ośmioma uwagami; poprawki F1–F8 w Decision 12 ticketu, jedna uwaga bez
zmian. Runda 2: PASS z pięcioma uwagami (opis nieudanej pierwszej zmiany nazwy poprawiony w dokumentacji, trzy do R-050, jedna bez zmian). Stan: recenzja zamknięta po dwóch rundach. -->

# R-049 review

## Round 1 (2026-12-01, by day, `limen-rebuild-64`)

- Before: the implementer replied `BLOCKED` once (the tool's basename, settled as Decision 11 and D-189), then `DONE`;
  the two untracked files of its first draft were removed by the main session (D-190); `review-guard.mjs compare
  --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 1962/1962 (394.6 s), and
  `fails-before.mjs` → exit 0 (11 test files fail at `HEAD`), and put that run into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 37 tool calls, 458 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **FAIL**. AC-1–AC-16 met; one blocking finding, eight notes. Taste questions: T-18 yes, T-29 partly (note
  3), T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking, proven: on a fresh seat the tool refuses with exit 4 for want of a project registry or a registered project (`seat/engine-setup.ts:107` → `seat/running-jobs.ts:137-142`, `:84-94`), while `limen init`, the only way to register one, refuses without root's Pi (`src/project/setup.ts:19`); `docs/seat/agent-setup.md` runs the tool in phase 4 before phase 5's `limen init`. Checked by the main session at the same lines | fix F1 (`ticket.md` → Decision 12) |
| 2 | note: the running-job check runs once, before npm (up to 15 min a run), not again before the swap, so a job spawned during the build has the tree renamed under it, which Decision 2 meant to prevent | fix F2: code, so it gets round 2 anyway |
| 3 | note: nothing stops two root runs at once; a second run removes the `.new` tree the first still builds (`seat/engine-setup.ts:123-125`) | fix F3 |
| 4 | note: T-29 (3): `test/s1-spawn.test.ts:350` checks three mechanisms in one test | fix F4 |
| 5 | note: T-25 (2): the missing-path rule is copied (`src/platform/root-owned.ts:50` = `seat/registries.ts:34`, inline at `src/platform/engine-install.ts:102`), and `missingPackage` is defined twice (`src/platform/requirements.ts:100`, `src/runtime/engine.ts:120`) | fix F5 |
| 6 | note: `fails-before` shows the new init, spawn, engine and deploy tests failing at `HEAD` only at import (through `test/plant.ts`'s `BRIDGE`) | no change: as R-054's round 1 note 2, a test whose fixture needs the ticket's new export can fail at `HEAD` only by not loading, and the reviewer read each as failing on its assertion too; `outcome.md` → `## Fails before` says so |
| 7 | note: `docs/seat/README.md:29` says a failure before the rename exits 4; an error that is no `SeatFailure` exits 5, and a failed rename in `swap` can leave no previous tree (`seat/engine-setup.ts:90`, `:346`) | fix F6 |
| 8 | note: root needs npm on its `PATH`, but phase 4 extracts only `bin/node` (`docs/seat/agent-setup.md:124`, `:134`; `outcome.md` → Open point 2) | fix F7 |
| 9 | note, guessed: a next install writes the lockfile's exact Claude Code version into `package.json` while the kept lockfile's root holds the spec `latest`; whether `npm ci` accepts that pair is known only at step 5.3 (Deviation 2) | fix F8: the guess is removed by design, not left to the seat |

## Round 2 (2026-12-01, by day, `limen-rebuild-64`), the first round of fixes

- Before: the resumed `rebuild-implementer` made F1–F8 (`ticket.md` → Decision 12) and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 1971/1971
  (410.9 s), and `fails-before.mjs` → exit 0 (12 test files fail at `HEAD`, `test/system-error.test.ts` among them),
  and put that run into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 33 tool calls, 274 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-16 met; five notes, no blocking finding. Taste questions: T-18 yes, T-29 mostly (note
  4), T-30 yes, T-40 no owner wait, T-41 a root action by design.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: when the swap's first rename (installed tree → `.previous`) fails, the old previous tree is already removed and the staging tree stays, which `docs/seat/README.md` → "When it fails" did not say (`seat/engine-setup.ts:405-406`) | fixed by the main session in `docs/seat/README.md` (D-053 (2): a `PASS` round whose fix touches only `docs/`): the installed tree stays, no previous tree, the new tree at `.new` until the next run, exit 5 |
| 2 | note: a Claude Code `package.json` without a valid `version` still installs; jobs record `unavailable` instead of a refusal (`seat/engine-setup.ts:175-178`, `:318-321`) | to R-050's notes (D-092): R-050 extends `seat/engine-setup.ts` with the coordinator agent folder; `outcome.md` → Open point 5 |
| 3 | note, guessed: a non-missing read error of Claude Code's `package.json` escapes `installedVersion` inside the async `capturedVersions` and could surface as an unhandled rejection (`src/job/spawning.ts:932-940`) | to R-050's notes with note 2; unlikely on the seat, where the tool makes every entry readable |
| 4 | note: T-29 (3): `test/runtime/engine.test.ts:90` and `test/seat/engine-setup.test.ts:237` each hold a second mechanism | to R-050's notes: a split of tests R-050 extends, not worth a third run of this ticket (settled by the session under D-183, D-186) |
| 5 | note: F5 put `missingPackage` in `src/platform/requirements.ts`, which `src/runtime/engine.ts` imports; whether F5 meant `engine-install.ts` is ambiguous | no change: F5 asked for one definition in a module both callers import, and `requirements.ts` is that module; one definition holds |

The review is closed after two rounds.
