<!-- PL: Recenzja R-080 (model Picture tylko z danymi zapisów: treść jako Markdown, bez renderera HTML, schemat
`architecture-map-model/4`, przypięcia otwartych próśb, `ticket.no-touches` tylko w Picture). Runda 1 (noc 9/10.12):
PASS, AC-1–AC-16 spełnione, sześć uwag bez blokujących; uwaga 1 (brak testu Change 2) i uwaga 3 do poprawki jako F1–F2,
z F3 (słowo z decyzji 8 w `docs/picture.md`), `ticket.md` → Decisions 9–11; pozostałe przyjęte. Runda 2: PASS, trzy
uwagi przyjęte (Open points). Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-080

## Round 1 (2026-12-10, night run)

- Before: the first `rebuild-implementer` stopped at `BLOCKED` before any edit (Change 7's second source line in
  `manual.md` against T-09's test), settled by the night under D-183 as `ticket.md` → Decisions 6 and 7, a night
  default; `compare --git` → "within its limits", a new `snapshot --git`; the second implementer made Changes 1–6 and
  9's code and tests and stopped at `BLOCKED` ("plant" in Change 7's `specs.md` line against the T-18 test), settled
  as Decision 8, a night default; `compare --git` → "within its limits", a new `snapshot --git`; the third implementer
  finished from the working tree → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3706/3706, tools
  800/800); `fails-before.mjs` → exit 0 (21 tests, 10 fail at HEAD), put into `outcome.md` → Fails before;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-16 met (AC-8 and AC-9 from the Proof
  table, the reviewer's own runs refused by the permission list; the main session's gate runs both); six notes, none
  blocking; T-25, T-27, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: no test covers Change 2 (`readPicture` reads the open requests of the primary checkout, keeps kind `request`, maps the ticket by `questionTicket`) | fix (F1, Decisions 9): a test in `test/cli/picture.test.ts`, from the project and from a linked worktree |
| 2 | note · observed: the reviewer could not run AC-8 and AC-9 | no action: the main session's gate runs `tsc` and Biome (exit 0) |
| 3 | note · proven: `templates/picture/CONTRACT.md` → "Ticket front matter" says "Picture adds one rule", while it now also warns `ticket.no-touches` | fix (F2, Decisions 10): the section names both rules |
| 4 | note · proven: `docs/jobs.md:41` still says an active ticket without `touches` warns, with no Picture condition | accepted: R-081's (Decision 7 (7)), `outcome.md` → Open points |
| 5 | note · proven: `LiveJob.work` in `/activity.json` changes from `f932` to `F932` | accepted: Change 5 asks for it; no reader in the repository and Picture is off on every project |
| 6 | note · observed: T-29 (6), the test of `src/picture/markdown.ts` stays in `test/u6-frontmatter.test.ts` | accepted: Change 9 and AC-3 name that file; the test files' names are R-083's, `outcome.md` → Open points |

## Round 2 (2026-12-10, night run)

- Before: a fresh `rebuild-implementer` made F1–F3 (`ticket.md` → Decisions 9–11): F1's two CLI tests pass on the
  round-1 tree, where Change 2 already was, and the implementer showed each catching its fault by an in-place change
  of `src/picture/picture-build.ts`, restored after (the main session's `review-guard.mjs compare` against the
  round-1 snapshot names no change of that file); `compare --git` → "within its limits"; the gate → exit 0
  (3708/3708, tools 800/800); `fails-before.mjs` → exit 0 (29 tests, 12 fail at HEAD, F1's two among them), put into
  `outcome.md` → Fails before; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged"; `review-verdict.mjs`
  → "consistent". Verdict **PASS**: AC-1–AC-16 met (AC-8 and AC-9 by the reviewer's own runs this time); three notes,
  none blocking; T-25, T-27, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the ticket template's line 7 still tells a copier to write today's date | accepted: R-081's (Decision 7 (7)), `outcome.md` → Open points |
| 2 | note · guessed: `primaryCheckoutOf` takes the shared Git folder's parent as the primary checkout; in a submodule or a separate Git folder it names no checkout and the model silently shows no request pins (serve's `primaryJobs` did the same at HEAD) | accepted (D-092): a project is a plain clone, and the reading is HEAD's serve's; `outcome.md` → Open points, for the ticket that next changes the lookup |
| 3 | note · observed: new text says "plant" ("the plant's body") while Decisions 8 and 11 chose "place" | accepted: there it names the dataset's `kind: plant` value, as `CONTRACT.md`'s "plant root" did before; the T-18 test reads package texts, and `docs/` names the map's own kinds |
