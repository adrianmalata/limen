<!-- PL: Recenzja R-174 (strażnik koordynatora ocenia jedno polecenie limen jako to polecenie, a cytowane argumenty
jako dane). Runda 1 (7.12): PASS, kryteria AC-1–AC-5 spełnione, dwie uwagi: opis odmowy w docs/setup.md poprawiony
przez sesję główną, a ograniczenie wspólnego czytnika wywołań zapisane jako otwarty punkt wyniku. Stan: recenzja
zamknięta. -->

# Review of R-174

## Round 1 (2026-12-07, by day, `limen-rebuild-88`)

- Before: `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its limits"; the
  main session's `fails-before.mjs` → exit 0 (1 of 25 tests fails at `HEAD`, the new A-105 test); its gate → exit 0
  (3168/3168, tools 798/798); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met (AC-5: the early return runs only
  for `oneLimenCall`, the old condition of `callTimeout` moved as it was, and a probe still refuses a sleep after `&`,
  `|`, in a group, after a comment line, after a heredoc and after a closed single quote); two notes, none blocking;
  T-29, T-30, T-25 and T-34 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `simpleCommands` reads two contrived calls as one limen command (a heredoc marker inside quotes, an escaped backslash before a line end), so their `sleep` line now passes | no change in R-174: a limit of the one reader of a shell call (`src/job/session-commands.ts`), which `callTimeout`, `timerRefusal`, `limen stats` and the communication hook share at `HEAD`, outside the ticket's Change; the guard is no boundary (z. 14); no ticket of the plan rewrites that reader, so `outcome.md` → Open point 3 (D-092) |
| 2 | note · observed: `docs/setup.md:352` does not name the exemption | fixed by the main session (D-053 (2), a PASS round whose fix touches only `docs/`): the sentence names a call that is one limen command with no command substitution, whose quoted arguments are data; `ticket.md` → Decisions |
