<!-- PL: Recenzja R-201 (narzędzie seata konta research instaluje spool i usługę, która skanuje każdą prośbę
ponownie). Runda 1 (10.12, w dzień): FAIL, jedno blokujące znalezisko: przy trybie spoola 1730 agenci nie mają
odczytu katalogu, więc synchronizacja folderu w zapisie atomowym pada po umieszczeniu prośby; poprawka: tryb 1770.
Uwaga o teście dwóch mechanizmów też do poprawy, dwie uwagi przyjęte (ryzyko B2c, notatki R-210 i R-202). Runda 2:
PASS, znalezisko naprawione; uwagi o teście kolejności i o szerokości trzech komentarzy przyjęte lub skierowane do
R-202 i R-210. Stan:
recenzja zamknięta w rundzie 2. -->

# Review of R-201

## Round 1 (2026-12-10, by day)

- Before: the first `rebuild-implementer` → `BLOCKED` (the tool's basename), settled as Decisions 4 and 5 and the
  same agent resumed (D-220 (4)) → `DONE`; Adrian removed the two untracked files of the old paths (`rm` is denied to
  the sessions); `compare --git` → "within its limits"; the gate → exit 0 (3846/3846, tools 840/840);
  `fails-before.mjs` → exit 0 (7 test files fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-7 met; one blocking finding and three notes; T-29, T-30 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: with the spool at mode 1730 the agents have no read on the folder, so `atomicWrite`'s folder sync (`open(path, "r")`, `src/atomic-write.ts` line 230) fails with EACCES after the request is linked; the submit removes its record, the request stays and is queued with no slot held | to fix: `ticket.md` → Decisions 6 (mode 1770) |
| 2 | note · observed: the scan never checks a request's `folder` beyond its form, so a job writing the spool directly can put any `[a-z0-9-]` text there, which reaches `queue/`, the journal and the refusal file | accepted: B2c's `accepted-risk` covers a token deliberately encoded by a job; R-201 sends nothing to the network; to R-210's note (D-092): the runner uses `folder` only as its own file name, never in the engine's task or a fetch |
| 3 | note · observed: one test checks the name order and the stuck folder's exit 4, so it fails for two reasons (T-29 (3)) | to fix: `ticket.md` → Decisions 7 |
| 4 | note · observed: a job that unlinks and re-creates a request's name between the scan's read and its `unlink` has its second file removed unscanned, its record left `queued` | accepted: only a deliberate job of the agents' account can do it (the submit writes with `exclusive`), within B2c's `accepted-risk`; the record left `queued` without a request is R-202's note already (R-200 `review.md` → Round 1, note 1) |

## Round 2 (2026-12-10, by day)

- Before: a fresh `rebuild-implementer` (D-220 (4)) made Decisions 6 and 7 → `DONE` (the install's test failed at
  round 1's mode before the fix); `compare --git` → "within its limits"; the gate → exit 0 (3847/3847, tools
  840/840); `fails-before.mjs` → exit 0 (7 test files fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; three notes, none blocking; T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: round 1's finding 1 is fixed (`SPOOL_MODE` "1770", no 1730 left, the default ACL's mask stays `rw-`) | none needed |
| 2 | note · proven: the name-order test passes with the scan's own `.sort()` removed, since Node's `readdir` already gives byte order on Linux | accepted: the test checks the order the scan promises and fails on a read that does not sort (`opendir`); a test of the sort alone would test an implementation detail (T-29); recorded in `outcome.md` |
| 3 | note · proven: comment lines past the repository's 120 columns, which Biome does not enforce for comments: `src/research/requests.ts` line 8, `test/seat/units.test.ts` line 2 (and, by the implementer, `seat/research-account.ts` line 9) | to the notes of R-202 and R-210 (D-092), which touch those files next |
