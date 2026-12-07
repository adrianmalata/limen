<!-- PL: Recenzja R-172 (konto agentów nie rozwiązuje nazw przez lokalne interfejsy systemd-resolved). Runda 1 (7.12):
PASS, kryteria AC-1–AC-6 spełnione, cztery uwagi: kolejność jednostki przy starcie systemu (okno, w którym gniazdo jest
otwarte przed sesjami użytkownika) i długość linii instalacji poprawia runda 2; dwie zostają z powodem. Runda 2 (7.12):
PASS, dwie uwagi bez zmiany kodu, zapisane w outcome.md. Stan: recenzja zamknięta. -->

# Review of R-172

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a `rebuild-implementer` made the change after one `BLOCKED` (the ACL entry by uid, `ticket.md` →
  `## Decisions`); `review-guard.mjs compare --git` → "within its limits"; the main session's `fails-before.mjs` →
  exit 0 (the egress test file fails to load at `HEAD`); its gate → exit 0 (3153/3153, the tools' tests 797/797);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; four notes, none
  blocking; T-29, T-30 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: at `HEAD` the egress test file fails to load (a missing export), so its fails-before run shows one failure, not each new test at its own assertion | no change: `outcome.md` says so; the seat-check tests' hand run shows the cases one by one |
| 2 | note · guessed: the resolver unit has default dependencies and no order before the agents' sessions, so at boot resolved's socket is open to the account until the unit runs | fixed in round 2: `Before=systemd-user-sessions.service` (`ticket.md` → `## Decisions`) |
| 3 | note · observed: the exact mode 0644 has two routes, `chmodSync` here and `atomicWrite`'s `owner` | no change: `owner` also chowns, which a test as a normal account cannot do to root |
| 4 | note · observed: the install's resolver line is about 170 characters, over the 100 the file's `HEADER` names | fixed in round 2: at most 100 characters |

## Round 2 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` (D-220 (4)) made round 1's two fixes after one `BLOCKED` (which install lines
  the width test covers: option (c), `ticket.md` → `## Decisions`); `review-guard.mjs compare --git` → "within its
  limits"; round 2's tests failed before its fix (3 of 31, `outcome.md` → `## Fails before`); the main session's
  gate → exit 0 (3154/3154, the tools' tests 797/797); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with `ticket.md`, the whole diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; two notes, none blocking; T-10,
  T-29, T-30 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: two more uninstall lines are over 100 characters (110 and 216), beside the summary line Open point 5 names | no round (two used; a text, no guarantee; D-092): `outcome.md` → Open point 5 names all three, for R-085 or a ticket of the seat tools' output width |
| 2 | note · guessed: at boot the order before `systemd-user-sessions.service` holds back logins and user managers, not a system unit running as the account with no such order; none is known | no change: `outcome.md` → Open point 6, shown by step 7.6's `systemd-analyze critical-chain` |
