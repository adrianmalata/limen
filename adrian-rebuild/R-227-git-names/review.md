<!-- PL: Recenzja R-227 (moduł `src/git-names.ts` ze wzorcami identyfikatorów Gita, nazwą projektu i `refs/heads/main`,
`ROOT_NODE` jako jedyna stała ścieżki Node'a roota, skan T-25). Runda 1 (16.12, noc D-273, przebieg 4, po poprawce
bramki według decyzji 2–4): PASS, AC-1–AC-5 spełnione, cztery uwagi bez blokujących; wszystkie bez zmian, z powodem,
uwaga 4 dopisana do `outcome.md` → Open points 5. Stan: zamknięta w rundzie 1. -->

# Review of R-227

## Round 1 (2026-12-16, night run 4 of D-273)

- Before: `rebuild-implementer` → `DONE` with five deviations and three open points; `compare --git` → "within its
  limits". The main session's gate → exit 1: `npm run check` 4369/4369, the tools' tests failed in
  `adrian-rebuild/tools/test-seat-check.mjs` on the stale `COMMIT` import of `seat-check.mjs` (`ticket.md` → Decision
  2). Three fresh implementers in turn (Decisions 2, 3 and 4, the last two night defaults of D-054 (2) (b)): the first
  two replied `BLOCKED` on the next stale read of the same file (`PROJECT_NAME`, then the tool's own `ROOT_NODE` with
  a citation of `seat/units.ts`), the third `DONE` (`test-seat-check.mjs` 356/356); `compare --git` → "within its
  limits" after each run the session checked. The main session's gate again → exit 0 (4369/4369, tools 872/872);
  `fails-before.mjs` → exit 0 (`test/git-names.test.ts`, the planning refusal, the T-25 scan with 36 literals and T-29's
  placement fail at `e683ea81`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-5 met (AC-1's one failure under plain `node --test` is the GitHub doctor's poller-state
  test, which refuses the world-writable `/tmp` and passes in the gate's private `TMPDIR`; AC-3 and AC-4 from the
  gate's `npm run check`, which runs `tsc --noEmit` and a wider Biome check); every caller checked site by site to take
  what it took at `e683ea81`, Picture's lower-casing included; four notes, none blocking; T-29, T-30 and T-25 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the held branch's name pattern (`src/project/replaying.ts:57`, `[0-9a-f]{${HELD_DIGITS}}`) neither reads the module nor stands in the scan's exception list, though Change 2 says such forms do one or the other | unchanged: `outcome.md` → Deviation 2 gives the reason (its count is the substitution `HELD_DIGITS`, so no literal holds an id's length, and it names a held branch, not an object id); Change 2 lists it among the forms "no other caller shares", and a form the scan cannot see needs no exception |
| 2 | note · observed: `adrian-rebuild/tools/seat-check.mjs` keeps its own copies of the SHA-1 id (`:422`, `:467`) and of `refs/heads/main`, outside the scan's folders | unchanged: Change 5 scans `src/`, `hook/`, `bin/` and `seat/`, and Decision 4 fixes only what broke the tool's tests; recorded in `outcome.md` → Open points 4 (D-092) |
| 3 | note · guessed: the watcher takes 64-hex tips but makes its copy with git's default hash, so a real SHA-256 remote likely needs a SHA-256 copy first | unchanged: older than this ticket, recorded in `outcome.md` → Open points 1 and Unmeasured |
| 4 | note · observed: `ROOT_NODE`'s doc comment (`src/platform/engine-install.ts:93-97`) lists its readers, a list the next reader makes stale, while T-30 (1) asks for the reason and a pointer | unchanged: the comment gives the reason (a move of root's Node is one change) and the pointer (the scan of `test/structure.test.ts`); the list is the readers Change 3 named, and trimming it is a code change worth no further round (D-053 (2)); recorded in `outcome.md` → Open points 5 for the part of R-082 that next touches the file (D-092) |
