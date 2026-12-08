<!-- PL: Recenzja R-073 (jeden renderer części właściciela dla stopki i nagłówka `limen status`, stopka i bloki pytań
jako wpisy czatu Pi, jedna linia `limen ask`/`limen escalate`, wycięte podsumowanie z rejestru właściciela). Runda 1
(dzień 8.12, `limen-rebuild-94`): PASS, AC-1–AC-9 spełnione, sześć uwag bez blokujących; „footer” w dwóch plikach
`docs/` poprawiony przez sesję główną (D-053 (2)), trzy uwagi do notatek R-189, R-191 i R-085 (D-092), dwie przyjęte.
Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-073

## Round 1 (2026-12-08, `limen-rebuild-94`)

- Before: `rebuild-implementer` made the change (`DONE`, three deviations, five open points); `compare --git` →
  "within its limits"; the main session's gate → exit 1 (product 3502/3502, tools 795/800: the stub engine API of
  `adrian-rebuild/tools/role-context.mjs` lacked `registerEntryRenderer`), recorded in `ticket.md` → Decisions (5) with
  Change 9; a fresh `rebuild-implementer` made that fix (`DONE`); `compare --git` → "within its limits"; the gate →
  exit 0 (3502/3502, tools 800/800); `fails-before.mjs` → exit 0 (30 tests, 6 fail at HEAD, three files at load);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met (the vendored-contract test ran,
  0 skipped); six notes, none blocking; T-14, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: D-244 (9) has gaps in `docs/` outside Change 6's list: "footer" still names Pi's bar in `docs/herdr-status.md` and `docs/remote.md` | fixed by the main session, a `docs/` fix of a `PASS` round (D-053 (2)): "status line" in `docs/herdr-status.md` (three places) and `docs/remote.md` (two); `node --test test/references.test.ts test/structure.test.ts test/help.test.ts` → exit 0 (103/103) |
| 2 | note · proven: the comments reflowed in `hook/statusline.ts` and `src/runtime/pi-api.ts` have ragged line breaks | to R-085's notes (`plan.md` → Notes of R-073), which renames the `PiFooter*` types there with T-18's words and rewraps them (D-092) |
| 3 | note · observed: two hook tests combine mechanisms (the renderers' registration with the wrap; three block sources with the no-repeat rule and the order) | accepted: each fails for one cause of the footer and block channel, as the reviewer's T-29 answer says |
| 4 | note · observed: no hook test puts a wake in the session branch to show that it does not reset the footer's Done window (T-16's Check); the code relies on `ownerText`, tested on its own | to R-191's notes (`plan.md` → Notes of R-073), which changes the communication hook next (D-092) |
| 5 | note · guessed: `limen status` throws from its head when `ownerParts` throws (a published commit the local repository lacks), where the copy line used to report the copy's problem and the rest printed | to R-189's notes (`plan.md` → Notes of R-073), which rewrites the status lines next: the head reports a part it cannot read and goes on (T-01), with a test (D-092) |
| 6 | note · observed: the footer holds `running <time>`, so while a job runs each coordinator run appends a new footer | accepted: the text comparison of T-15 working as D-244 (5) shaped the item; `outcome.md` → Open point 4 names the per-loop case |
