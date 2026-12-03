<!-- PL: Recenzja R-143 (magazyn logowań Pi poza drzewem roota). Runda 1 (3.12): PASS, AC-1–AC-7 spełnione, pięć
uwag bez blokujących: zapis roota do folderu konta agentów jest bezpieczny; start koordynatora mógłby przekazać tylko
swoje dowiązanie; kontrola folderu nad magazynami po buildzie npm; nieaktualne zdania w docs/setup.md i docs/jobs.md
(poprawione przez sesję główną bez nowej rundy, D-053 (2)); fails-before w dwóch plikach pokazuje brak interfejsu.
Stan: recenzja zamknięta. -->

# Review of R-143

## Round 1 (2026-12-03, by day, `limen-rebuild-70`)

- Before: `review-guard.mjs compare --git` after the implementer → "within its limits"; the main session's gate →
  exit 0, 2556/2556 (556.6 s); `fails-before.mjs` → exit 0, 97 tests at `HEAD`, 42 failing.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff from `review-guard.mjs diff` and
  `taste.md`, asked to look closely at root's writes into the agents' folder and at the exception's width;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met; five
  notes, none blocking; T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `makeStores` is safe against the account that owns the stores' folder: the folder above is checked root's alone first, and each store is a temp opened `wx`, `fchown` and `fchmod` on its descriptor, then `link()`, which fails on a planted name | no change: confirms the ticket's design |
| 2 | note · observed: the start tool passes both entries of `storeLinks`; the coordinator folder's own would be one step narrower; only root writes either folder | no change (D-092): `outcome.md` → Open point 7, for the ticket that next changes `checkAgentFolder` |
| 3 | note · observed: the refusal of a folder above the stores that others can write comes after npm's build, which it wastes | no change (D-092): `outcome.md` → Open point 8 |
| 4 | note · observed: `docs/setup.md:119`, `:159-160` and `docs/jobs.md:248` still describe the old install | fixed by the main session, docs only, so no further round (D-053 (2)): `--account <agents>`, the coordinator folder's one accepted link, the job folder's link to its store |
| 5 | note · observed: in `engine-setup.test.ts` and the three new coordinator tests, `fails-before` shows the new interface missing, not the mechanism; each test's assertions check the mechanism, and the root-owned and engine-install tests fail at `HEAD` on the mechanism itself | no change: the mechanism tests are those of `root-owned.test.ts` and block `engine`'s mutation check (`outcome.md` → Proof) |
