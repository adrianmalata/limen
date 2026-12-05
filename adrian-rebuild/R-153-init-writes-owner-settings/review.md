<!-- PL: Recenzja R-153 (`limen init` zapisuje `limits.json` i `routes.json`, rejestr projektów zachowuje ACL). Runda 1
(5.12, noc): FAIL przez jedno blokujące: test z ACL podawał prawdziwą nazwę konta alertów z seata, którą D-085 trzyma
poza repo; poprawka to neutralna nazwa (Decyzja 8). Dwie uwagi bez zmian: połykanie błędu w hooku wake jest starsze
niż ticket (punkt otwarty), a zatrzymanie sweepu przy błędzie `setfacl` to zamierzone zachowanie ticketu. Runda 2:
PASS bez znalezisk; recenzja zamknięta. -->

# R-153 review

## Round 1 (2026-12-05, night run)

- Before: the implementer's `DONE`; `review-guard.mjs compare --git` → "within its limits"; the gate → exit 1 (tools
  721 of 722: F10 of `adrian-rebuild/tools/test-seat-check.mjs`, two moved citations), fixed by a fresh implementer as
  a night default (`ticket.md` → Decision 7), `compare --git` → "within its limits", the gate → exit 0 (product
  2895/2895, tools 722/722); `fails-before.mjs` → exit 0 (three files, nine tests fail at `HEAD`); `check.mjs` → exit
  0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **FAIL**: AC-1 to AC-6 met; one blocking finding, two notes. T-29: each new test checks one
  mechanism; T-30: the comments give the reason; T-19: the help text stays true.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `test/project/seat.test.ts:30` names the seat's alerts account in the fake ACL, which D-085 keeps on the seat | fix: `ticket.md` → Decision 8 (a neutral account name) |
| 2 | note · observed: a `REGISTRY_ACL` failure in the wake hook's registration is lost in the older catch-all `registerProject(root).catch(() => {})` (`hook/wake.ts:1143`) | no change: the catch is older than this ticket and outside its scope; `outcome.md` → Open points |
| 3 | note · guessed: with a `setfacl` that keeps failing, a sweep that must drop a project stops at `updateRegisteredProjects` before any project's steps | no change: Change 2 chose that the write fails with the program's message, and a registry write that drops the grants would cut the alerts', the poller's and the owner channel's reads |

## Round 2 (2026-12-05, night run)

- Before: a fresh implementer's `DONE` on Decision 8 (`user:reader:r--`); `review-guard.mjs compare --git` → "within
  its limits"; the gate → exit 0 (product 2895/2895, tools 722/722); `fails-before.mjs` → exit 0 (the same nine
  tests); `check.mjs` → exit 0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1 to AC-6 met; no findings. T-29, T-30, T-19 as in round 1; T-21: no person's
  name and no seat account in the diff. The review is closed.
