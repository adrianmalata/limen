<!-- PL: Recenzja poprawki hooka tools/decision-guard.mjs: sprawdzenie D-250 uruchomione asynchronicznie liczy się
dopiero, gdy jego koniec dotrze do sesji. Runda 1 (10.12): FAIL, jedno blokujące (powiadomienie dostarczone, gdy sesja
jest bezczynna, ma inny kształt niż załącznik i nie było liczone), sześć uwag; wszystkie poprawione jako F1–F6 albo
przyjęte w ryzyku. Runda 2: PASS, pięć uwag bez blokujących: cztery poprawione bez zmiany zachowania (streszczenie
testu, ryzyko starszych wersji, jedna nazwa, komentarz), jedna odrzucona z powodem; zmiana kodu po PASS bez rundy była
odstępstwem od D-053 (2), więc runda 3 (effort high): PASS, poprawki bez zmiany zachowania, uwagi tylko o statusach.
Stan: zamknięta w rundzie 3. -->

# Decision async review

## Round 1 (2026-12-10, by day)

Inputs: `adrian-rebuild/evidence/decision-async/ticket.md`, `node_modules/.rebuild-review/decision-async.diff` (the
working tree against `f1e1a0e4`), `adrian-rebuild/taste.md`. Before the review: `node --test
adrian-rebuild/tools/test-decision-guard.mjs` → 132/132; the three new tests fail against a copy of `HEAD`'s guard;
`check.mjs` → exit 0; Biome on both files → exit 0. After: `review-guard.mjs compare` → "unchanged";
`review-verdict.mjs` → rejected ("criteria are AC-1, AC-2, AC-3; ticket.md has none", the ticket's fault, finding 5),
then "consistent" on the same reply once the ticket's Acceptance lines carry their ids.

Verdict **FAIL**: AC-1–AC-3 met; one blocking finding.

| # | Finding | Decision |
|---|---|---|
| 1 | blocking · proven: a task notification delivered while the session is idle is a `user` entry of origin `task-notification` with the text as its content, not an `attachment`, so the check stays pending and a push of its id is refused on every try | fix as F1: the guard reads that shape too, and the subagent's report (a peer message from the launched agent, `[Subagent hand-back]`) completes the check as well (`ticket.md` → Problem, Change 1, Decision 2); tests of both shapes; the Risk no longer claims one block for a push |
| 2 | note · proven: under 2.1.341 the report arrives before the attachment, which is written only after the next tool result, so a question asked right after the report is blocked | fix as F2, by F1's report shape: the report completes the check when the session reads it; the real transcript cut right after the report (line 555) now passes, cut before it (line 552) blocks |
| 3 | note · proven: `NOTIFIED_DONE` matched anywhere in the text, so a `failed` notification whose result quotes `<status>completed</status>` completed the check | fix as F3: the header is read alone, anchored at its start (`NOTIFICATION_HEAD`, Decision 3); a test of that case |
| 4 | note · observed: a `completed` notification is also sent while the agent waits on background work of its own | fix as F4 for the idle shape, which marks it (`resultEndsInWaitingNote`); for the attachment shape, which has no such field, kept in `ticket.md` → Risk: a read-only checker starts no background work |
| 5 | note · proven: the Acceptance lines carry no AC-N ids, so `review-verdict.mjs` finds no criteria | fix as F5: `- AC-1:` to `- AC-3:` |
| 6 | note · proven: no `outcome.md`, so no fails-before output | fix as F6: `outcome.md` → Fails before |
| 7 | note · observed: the guard's Polish header had a 131-character line and a line broken mid-sentence (decision-check Open point 11) | fixed: rewrapped to 120 characters |
| T-29 | the loop test guards several filters with no message per case | fixed: one assertion message per case, and the report and idle shapes in tests of their own |
| T-30 | the comment repeated Decision 2's premise, which the transcript contradicts | fixed: `deliveredCall`'s comment names the three shapes and when the session reads the report |

## Round 2 (2026-12-10, by day)

Inputs as in round 1, the diff rewritten after F1–F6 (`node_modules/.rebuild-review/decision-async-2.diff`), with
`review.md` and the draft `outcome.md`. Before the review: tests 134/134; against `HEAD`'s guard 130 pass, 4 fail;
`check.mjs` → exit 0; Biome → exit 0. After: `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
"consistent".

Verdict **PASS**: AC-1–AC-3 met; the reviewer's scan of every asynchronous launch in the seat's transcripts found each
launch that ended completed by the three shapes, and only unfinished ones pending.

| # | Finding | Decision |
|---|---|---|
| 1 | note · proven: the test file's Polish summary still says only a `completed` notification completes a check | fixed: it names the report too |
| 2 | note · proven: a report delivered during a turn is a fourth shape, an `attachment` with `origin.kind: "peer"`, which the guard does not read | rejected: in all 25 asynchronous cases the reviewer found (2.1.328–2.1.340) the `completed` notification's attachment is the next line, and 2.1.341 enqueues both at once, so the third shape completes the check at the same point; a fourth reader adds a moving part for no case |
| 3 | note · proven: `resultEndsInWaitingNote` exists only from 2.1.334, so before it an idle notification of an agent still waiting completes the check | fixed in `ticket.md` → Risk |
| 4 | note · proven: one thing named `pending` and `running` (T-18) | fixed: `pending` and `pendingIds` |
| 5 | note · proven: `checkOf`'s comment did not say it returns `pending` | fixed |

## Round 3 (2026-12-10, by day)

Why: the fixes after round 2 changed code (a rename, a comment) and the test file's summary, and D-053 (2) gives such a
fix a round; the main session had committed them in `a40d4141` without one. Inputs: `ticket.md`, the whole change
(`node_modules/.rebuild-review/decision-async-3.diff`, `f1e1a0e4..a40d4141`), `taste.md`, at the Agent call's `effort:
high` (D-177). The first reply marked AC-2 and AC-3 `unknown` (commands of the main session's gate), which
`review-verdict.mjs` rejects for a `PASS`; the same reviewer, resumed, ran both and replied again. Before and after:
`review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent".

Verdict **PASS**: AC-1–AC-3 met; the edits after round 2 change no expression, condition or string literal.

| # | Finding | Decision |
|---|---|---|
| 1 | note · proven: the edits after round 2 change no behaviour | accepted |
| 2 | note · proven: the round-3 diff left out the `plan.md` part of `a40d4141`, whose `## State` says round 2 closed the review | fixed: `## State` names round 3 |
| 3 | note · proven: the status lines of `ticket.md`, `review.md`, `outcome.md` and the commit message say round 2 | fixed in the three files; the commit message stays as published (the history is not rewritten) |
| 4 | note · observed: `pending` names block lines in `pushCheckReason` beside the ids of `unchecked.pending`, as `unread` does | accepted: the file's existing convention |
| 5 | note · proven: the Risk's second paragraph matches the code | accepted |
