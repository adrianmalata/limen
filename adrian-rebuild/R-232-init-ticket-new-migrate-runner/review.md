<!-- PL: Recenzja R-232 (`init`, `workspace init`, `ticket new` i `migrate` przez runner T-38, typowane odmowy, N13).
Runda 1 (16.12, noc D-273): PASS, AC-1–AC-6 spełnione, cztery uwagi bez blokujących. Uwaga 2 (nieotypowany wywołujący
`initProject` w `bin/limen-group-fixture.mjs` nie podaje nowego argumentu `again`) do poprawki w rundzie 2
(`ticket.md` → Decision 1), uwagi 1, 3 i 4 poprawione tylko w tekście `outcome.md`. Runda 2: PASS bez znalezisk.
Stan: zamknięta. -->

# Review of R-232

## Round 1 (2026-12-16, night run of D-273)

- Before: `rebuild-implementer` → `DONE` with eight deviations and five open points (`outcome.md`), its tests written
  first and failing at HEAD's code; `compare --git` → "within its limits". The main session's gate → exit 0
  (4349/4349, tools 872/872); its `fails-before.mjs` → exit 0, 24 of 492 failing at `515f1d67` (the seventeen new
  tests, the changed migrate test and six ratchets, `outcome.md` → Fails before). Then `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met (each validate only reads, migrate's planning writes nothing behind `dryRun`, every
  code's site, class and `next` checked); four notes, none blocking; T-29, T-30 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Deviation 5 (e) says HEAD's `pathExists` would have replaced an unreadable `.gitignore` whole; `access` with no mode checks only existence, so an unreadable file read as present and `readFile` threw | fixed in `outcome.md` → Deviation 5 (e) (round 2's update): only an existence check that failed for another reason than a missing path (a link loop) was taken for "absent" |
| 2 | note · proven: `initProject` takes a fourth argument `again: string`, but `bin/limen-group-fixture.mjs`, untyped, passes three, so its `again` is undefined, which `tsc` does not see | fix in round 2 (`ticket.md` → Decision 1): the type says what its callers do |
| 3 | note · observed: `writeNewTicket` runs `newTicketOperation`, so the ticket `limen decide --answers` opens can also end in `STATE_CHANGED` when another run takes the number in between; Deviation 5 (a) names only two `ticket new` runs | `outcome.md` → Deviation 5 (a) names it (round 2's update), no code change: Change 1 holds the next free number for every opening of a ticket, and the exit 3 is safe to run again |
| 4 | note · observed: a `migrate` with nothing to do in a project with no `.limen/` leaves an empty `.limen/` under `jobsLock`; the open point names only the `STATE_CHANGED` case | `outcome.md` → Open points names it (round 2's update), no code change: the lock module makes its folder for every lock (`src/lock.ts`), a property of the lock, not of this ticket |

## Round 2 (2026-12-16, night run of D-273)

- Before: a fresh `rebuild-implementer` (protocol step 6, D-220 (4)) after a new `snapshot --git` → `DONE`: Decision 1
  made in `src/project/setup.ts` (`again` of `initProject`, `initWorkspace`, `initOperation` and
  `workspaceInitOperation` is `string | null` with `null` as its default) and the three text fixes in `outcome.md`; no
  test added or changed, since the runner already read a missing `again` as null and no behaviour changed; `compare
  --git` → "within its limits". The main session's gate → exit 0 (4349/4349, tools 872/872). `review-guard.mjs compare`
  against round 1's review snapshot named only `ticket.md`, `review.md`, `outcome.md` and `src/project/setup.ts` as
  changed since, so round 1's `fails-before.mjs` run stands for the same test files at the same HEAD and was not run
  again. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (the new types match `Operation.again?: string | null`; the codes table's sites match the
  tree); no finding; T-38, T-29, T-30 and T-18 answered.

The review is closed in round 2: no finding.
