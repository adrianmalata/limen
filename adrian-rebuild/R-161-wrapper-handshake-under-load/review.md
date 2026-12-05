<!-- PL: Recenzja R-161 (przyczyna w komunikacie czekania na handshake wrappera). Runda 1 (noc 5/6.12): PASS, cztery
uwagi bez poprawek — jedna potwierdza odchylenie implementera, jedna odrzucona z powodem (przyrostek komunikatu to
jedno wyrażenie, sprawdzone testem SIGTERM), dwie to obserwacje. Stan: recenzja zamknięta. -->

# R-161 review

## Round 1 (2026-12-05/06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-161.diff` (the change at HEAD
`51f1dc0b`), after the main session's gate (exit 0, 2997/2997, tools 745/745) and `fails-before.mjs` (exit 0, 2 of 8
fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-5 met (AC-5: `outcome.md` → Cause records the five runs and takes branch 3; `HANDSHAKE_MS` and
`src/config.ts` stay; the bound's and the outside TERM's messages each have a test that fails at HEAD on the text
alone).

Findings and what the main session does with each:
1. note · proven · Change 1's third item names an "existing test" of a wrapper that exits before its handshake; none
   existed, so the implementer wrote it (its Deviation 1). **No change**: the deviation is recorded in `outcome.md`.
2. note · proven · the exit-code test's pattern `\(it ended with exit code 3\b` accepts the old and the new text, so
   only the SIGTERM test checks the suffix "before its handshake". **Rejected**: the cause is one template,
   `` `it ended with ${end.signal ?? `exit code …`} before its handshake` `` (`src/job/spawning.ts`, `waitForHandshake`),
   so the suffix is the same expression for a signal and an exit code, and the SIGTERM test fails without it; the
   exit-code test's purpose is the part HEAD already gave (Change 1: "keeps its message").
3. note · observed · `waitForHandshake` takes a third parameter, `bound`, that only the tests pass; no variable or
   setting is added (T-03 kept). **No change**.
4. note · observed · the diff edits A-100's evidence in `adrian-rebuild/audit.md`, outside `## Change`. **No change**:
   it is the main session's record of the data of Change 3's runs for A-100 and R-168 (Decision 4, D-225), as D-225
   itself wrote A-100; it changes no code.

Taste questions: T-29 yes (each test fails for one reason); T-30 yes (the comment at the fixed cause says why, A-099).
