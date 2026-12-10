<!-- PL: Recenzja R-204 (partia wiadomości grupy jako nagłówek i jedna linia JSON; token tylko z linii samego
nagłówka; wynik narzędzia członka zachowuje `structuredContent`). Runda 1 (noc 10/11.12): PASS, kryteria AC-1–AC-7
spełnione, sześć uwag bez blokady; jedną (pole `job` w `docs/groups.md`) poprawiła sesja główna według D-053 (2),
pięć odrzucono z powodem dla tego ticketu (R-207, R-082, R-085, Decision 2). Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-204

## Round 1 (2026-12-10, night run)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3869/3869, tools
  840/840); `fails-before.mjs` → exit 0 (7 of 18 tests of the three changed files fail at HEAD); `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; six notes, none blocking; T-29, T-30 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the header's form has three copies, the writer (`src/job/group-events.ts`), the anchored reader (`hook/group-peer.ts`) and the unanchored `exec` of `src/commands/group-wait.ts:119`; T-25 (2) puts the reader beside the writer | rejected for this ticket: R-207 removes `limen group wait` (its row), and the third copy goes with it; the reader's move beside the writer goes to R-207 with it, which rewrites the delivery path of a member; already `outcome.md` → Open points 1 |
| 2 | note · proven: `docs/groups.md` says "`job` the job the event comes from", but a lead's event carries `lead-<session>` and the group's result `limen` | fixed by the main session (D-053 (2), a PASS round whose fix touches only `docs/`): "`job` the member's job the event comes from (`lead-SESSION` for the lead, `limen` for the group's result)" |
| 3 | note · proven: `length` is `event.text.length`, UTF-16 code units, where the docs say "characters" | rejected: it is the unit of the 8,000-character bound the same paragraph names and `acceptBatch` sums, so the field and the bound agree; a second word for it in one place would make them look different |
| 4 | note · proven: new uses of "cabinet" (`const cabinet`, "the cabinet's events folder"), which T-18 replaces with plain names | rejected for this ticket: "cabinet" is the module's word today (`docs/groups.md` already said "Omitted detail stays in the cabinet"), and the rename of every use is R-085's (T-18); one ticket renaming a part would leave two words for one folder |
| 5 | note · proven: T-27 (1), the diff changes three handlers inside `groupPeer`, which keeps its "split pending" suppression | rejected for this ticket: R-002's review settled the same case for the same function (`R-002-cut-finish-webhooks/review.md`, round 1, note 2), and R-203's did again (round 1, note 2): the split is R-082's ratchet and R-206 rewrites the lead's part; `outcome.md` → Open points 2. The `message_end` handler's own suppression went (T-27 (1)) |
| 6 | note · guessed: a header line alone in a member's own tool output (for example a peer's round file it reads) still counts, and a pending token of its own could be read from the shared receipts folder | no change: the residual Decision 2 names, since a real delivery's header is also a line of a member's own tool output; a mark changes only the receipt's transport state, which `docs/groups.md` says proves nothing about the member's reading; `outcome.md` → Open points 3 |
