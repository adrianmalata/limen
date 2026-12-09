<!-- PL: Recenzja R-194 (pliki wejściowe hooków ładujące kod natywnie przez `createRequire`, teksty o `/reload`).
Runda 1 (9.12): PASS, AC-1–AC-8 spełnione, sześć uwag bez blokujących; uwagę 5 (docs/groups.md i krok 0.3) poprawiła
sesja główna, pozostałe przyjęte z powodem. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-194

## Round 1 (2026-12-09, `limen-rebuild-99`)

- Before: `rebuild-implementer` (by its name) → `BLOCKED` (eight stray untracked files it could not remove; Adrian
  removed them, Decision 3) → resumed → `DONE`; `compare --git` → exit 1 on `ticket.md` alone, the main session's own
  Decision 3 without a new snapshot, accepted by Adrian (Decision 4); a fresh `rebuild-implementer` for Decision 5 →
  `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3652/3652, tools 800/800); `fails-before.mjs` →
  exit 0 (8 of 203 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; six notes, none blocking; T-29 and
  T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: an orphan comment line "// the coordinator's" in `src/runtime/coordinator-session.ts`'s header | accepted: a comment's wrap with no effect; a fix of a code file gets a round (D-053 (2)), so it goes to `outcome.md` → Open points for R-086, which makes comments resolve |
| 2 | note · observed: no test runs the entry through jiti as Pi does (`moduleCache: false`, `tryNative: false`) | accepted: the ticket's Risk 2; jiti is not vendored, and seat step 8.4 starts each coordinator and a job (M-14) |
| 3 | note · guessed: in a job Pi turns Node's compile cache on, so "caches nothing on disk" holds only for the coordinator | accepted: both sentences (`docs/setup.md:312`, `docs/seat/README.md:40`) stand in the coordinator's sections, where `NODE_DISABLE_COMPILE_CACHE=1` is set; a job's cache lies in its own 0700 `TMPDIR`, as jiti's did before |
| 4 | note · observed: module state is now shared across hooks and kept through `/reload`; no defect found | accepted: checked by the reviewer case by case |
| 5 | note · observed: `docs/groups.md:29` names `hook/group-peer.ts` as passed, and `## Deployment` 0.3 opens with `/reload` | fixed by the main session (D-053 (2)): `docs/groups.md` names the entry; 0.3 says to end the Pi session and run the start tool again, since `/reload` keeps the loaded code; `node --test test/references.test.ts` → exit 0 |
| 6 | note · observed: the job-argv assertion is in two test files, one more spawn | accepted: `outcome.md` → Deviation 3; one spawn of a few seconds in a gate of minutes |
