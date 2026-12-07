<!-- PL: Recenzja R-072 (`limen decide`: decyzje właściciela ze sprawdzonym cytatem). Runda 1 (7.12): PASS, kryteria
AC-1–AC-10 spełnione, siedem uwag nieblokujących: dwa odchylenia już zapisane w outcome.md (pusty cytat jako
BAD_ARGUMENT parsera, wpis odwołania bez zakresu i terminu), walidacja treści każdej wiadomości (sprawdzona: przyjmuje
każdą część z typem), brak klucza `ids`, nieścisła nazwa typu Pi w komentarzu, forma `D-NNN` wspólna z decyzjami planu
i brak testu wyścigu T-38; trzy ostatnie trafiają do punktów otwartych outcome.md. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-072

## Round 1 (2026-12-07, by day, `limen-rebuild-89`)

- Before: `rebuild-implementer` made the change (`DONE`, four deviations and six open points in `outcome.md`);
  `review-guard.mjs compare --git` → "within its limits"; the main session's `fails-before.mjs` → exit 0 (the three
  files fail at `HEAD`, 22 of 72 tests); its gate → exit 0 (3246/3246, tools 800/800); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-10 met; seven notes, none blocking;
  T-29, T-30, T-41, T-40, T-18 and T-14 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `--quote ""` exits 2 with the parser's `BAD_ARGUMENT`, not 1 with the command's code | accepted: the shared parser reads an empty flag value as missing for every command (T-02's usage class), nothing is written, and `outcome.md` → Deviation 1, `docs/commands.md` and a test say so |
| 2 | note · proven: a revoke entry holds no decision, scope or until, and `--revokes` with them is refused | accepted: a revoke's own scope or end would mean nothing, as Change 4's "a revoke takes no decision text" implies; `outcome.md` → Deviation 2 and `docs/jobs.md` |
| 3 | note · proven: `messageOf` validates the content of every role, so a malformed tool result becomes an unread line of `limen stats` | accepted: the main session read `partOf` (`src/job/usage.ts`), which takes any part with a string `type` and an optional `text`, so Pi's image, tool-call and thinking parts pass; Pi writes no part without a type |
| 4 | note · proven: `decide` declares no `ids` key | no change: `outcome.md` → Open point 1; nothing reads the key, and T-37's list of ids is D-022's |
| 5 | note · proven: a comment of `src/job/usage.ts` cites pi-ai's `Message` at `types.d.ts:377-381`, where `UserMessage` stands | no change in R-072 (a code file, so a fix would cost a round for a name): `outcome.md` → Open points; the ticket that next changes the owner-message function (R-076, owner touchpoints in `limen stats`) corrects it |
| 6 | note · observed: owner decision ids `D-NNN` share their form with the plan's decision ids, so a product comment's example passes the T-30 scan by resolving to an unrelated plan decision | no change: Decision (2) fixed the form as `Q-NNN`'s; `outcome.md` → Open points |
| 7 | note · observed: no T-38 race test (an entry ended between validate and apply) | no change: the re-check exists (`view.hold` of the target), as in `limen answer`, which has none either; `outcome.md` → Open points |
