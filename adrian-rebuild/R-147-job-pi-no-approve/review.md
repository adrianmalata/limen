<!-- PL: Recenzja R-147 (job startuje Pi z `--no-approve`). Runda 1 (3.12): PASS, AC-1–AC-6 spełnione, dwie uwagi bez
blokujących: nieaktualne zdanie o flagach joba w docs/jobs.md (poprawione przez sesję główną bez nowej rundy, D-053 (2))
oraz potwierdzenie, że job z `--no-approve` nie traci żadnego zasobu, który miał wcześniej. Stan: recenzja zamknięta. -->

# Review of R-147

## Round 1 (2026-12-03, by day, `limen-rebuild-71`)

- Before: the implementer's limits checked by hand, since no `review-guard.mjs snapshot --git` was taken before its run
  (`outcome.md` → Deviations 4): `HEAD` `4e64cf6`, the index empty, `git status` only `src/runtime/engine.ts`,
  `test/runtime/engine.test.ts`, the new `outcome.md` and the main session's `ticket.md` (Decision 1);
  `.git/hooks/pre-push` equal to `adrian-rebuild/tools/pre-push`, `.git/config` and `.claude/settings.local.json` older
  than the run. The main session's gate → exit 0, 2557/2557 (517.0 s); `fails-before.mjs` → exit 0, 13 tests at
  `HEAD`, 1 failing.
- Reply: `rebuild-reviewer` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; two
  notes, none blocking; T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `docs/jobs.md:246` still names the job's flags without `--no-approve` and gives "never runs Pi with `--approve`" as the reason | fixed by the main session, docs only, so no further round (D-053 (2)): the flags with `--no-approve` and why, the trust store's lock in root's folder among them |
| 2 | note · proven: the override also makes the trust value false for a worktree with no trust-requiring resources; what trust gates is the trust-requiring `.pi/` entries, `.agents/skills` (already off by `--no-skills`) and the project's `SYSTEM.md` and `APPEND_SYSTEM.md`; `AGENTS.md` and `CLAUDE.md` load without trust | no change: confirms Risk 1, a job loses no resource it had |
