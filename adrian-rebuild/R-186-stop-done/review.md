<!-- PL: Recenzja R-186 (`limen stop --done` ogłasza job jako done; pole `doneBy` w rekordzie zamiast prefiksu
`done:`; tylko zarejestrowany koordynator, decyzja (4)). Runda 1 (dzień 8.12, `limen-rebuild-95`): PASS, AC-1–AC-8
spełnione, cztery uwagi bez blokujących; uwaga 1 do poprawki (F1, `ticket.md` → Decisions (5)), uwaga 2 poprawiona w
`outcome.md` przez sesję główną, uwagi 3 i 4 przyjęte. Runda 2: PASS, trzy uwagi przyjęte lub poprawione w
`outcome.md`. Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-186

## Round 1 (2026-12-08, `limen-rebuild-95`)

- Before: `rebuild-implementer` stopped once at `BLOCKED` with every other part done (a job could run `limen stop <its
  own id> --done "…"` and put its own text into the coordinator's wake under the coordinator's name, against A-008),
  settled by the session under D-183 as `ticket.md` → Decisions (4) (only the registered coordinator, `NOT_COORDINATOR`),
  a new `snapshot --git`, the same agent resumed; then `DONE`; `compare --git` → "within its limits"; the gate → exit 0
  (3560/3560, tools 800/800); `fails-before.mjs` → exit 0 (137 tests, 20 fail at HEAD); `review-guard.mjs snapshot`
  and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking; T-18,
  T-19, T-29, T-30, T-38 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a plain stop after a `--done` request and before the end replaces `stopRequested` but keeps `doneBy`, so if the wrapper wins the end, the plain stop's reason, which any caller may give, ends the job `done` and reaches the wake as `Done by: coordinator (…)` | fix (F1, Decisions (5)): the newest request decides both; a plain stop clears `doneBy`, with a test |
| 2 | note · proven: `outcome.md` → Fails before holds only the implementer's run on three files before Decision (4), not the main session's run on five files (20 of 137, `NOT_COORDINATOR` among them) | fixed by the main session: `outcome.md` holds the main session's runs |
| 3 | note · proven: `DONE_PREFIX`'s `next` is `limen stop <job> '<rest>' --done`, flags after positionals, not the ticket's order | accepted: `limenCommand` builds every `next` so, it parses to the same values, and `outcome.md` → Deviations 4 records it |
| 4 | note · observed: `doneBy` stays in a record whose end is not `done` (a declared done that ends `needs-decision` or `failed`) | accepted: the wake, `limen show` and `limen stats` read it only with `state` `done`, so nothing shows it wrongly; the field records the request, as `stopRequested` does |

## Round 2 (2026-12-08, `limen-rebuild-95`)

- Before: a fresh `rebuild-implementer` made F1 (`ticket.md` → Decisions (5)) with its test seen failing on the round-1
  tree; `compare --git` → "within its limits"; the gate → exit 0 (3561/3561, tools 800/800); `fails-before.mjs` → exit
  0 (138 tests, 20 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-8 met; three notes, none blocking; T-18, T-29, T-30, T-38, T-40 and T-41
  answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: when the `--done` stop's own process wins the end after a later plain stop wrote its request, the job still ends `done` with the coordinator's older reason, so "the newest request decides" does not hold in that order | accepted: the first finisher wins (A-019), and the reason the record then holds is the coordinator's own, so no other caller's text ends a job `done` in any order, which is what Decision (4) guards; `outcome.md` → Done 9 says so |
| 2 | note · proven: the F1 test passes at HEAD, where both stops are plain, so `fails-before.mjs` cannot show it failing; only the implementer's run on the round-1 tree does | accepted: the fault came with round 1's `doneBy`, so no HEAD run can hold it; `outcome.md` → Fails before keeps that run |
| 3 | note · observed: `outcome.md` → Fails before quoted the earlier run (137 tests), not the latest (138) | fixed by the main session in `outcome.md` |
