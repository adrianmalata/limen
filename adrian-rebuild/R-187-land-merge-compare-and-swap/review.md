<!-- PL: Recenzja R-187 (merge `limen land` poza checkoutem przez `git merge-tree`, cel przesuwany przez `moveMain`
metodą compare-and-swap, commit samego boardu po landzie, który nic nie zamyka, `BOARD_IN_JOB`). Runda 1 (noc 8/9.12):
PASS, AC-1–AC-9 spełnione, trzy uwagi bez blokujących; uwaga 1 do poprawki (F1, `ticket.md` → Decisions (6)), uwagi
2 i 3 przyjęte. Runda 2: pierwsza odpowiedź odrzucona przez `review-verdict.mjs` (linia 1 nie była PASS/FAIL), druga
PASS z czterema uwagami; uwagi obu odpowiedzi przyjęte lub przeniesione do Open points w `outcome.md`. Stan: recenzja
zamknięta w rundzie 2. -->

# Review of R-187

## Round 1 (2026-12-08, night run)

- Before: `rebuild-implementer` → `DONE` with no `BLOCKED`; `compare --git` → "within its limits"; the gate → exit 0
  (3573/3573, tools 800/800); `fails-before.mjs` → exit 0 (190 tests, 8 fail at HEAD); `review-guard.mjs snapshot`
  and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met; three notes, none blocking; T-29,
  T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a branch that commits a path the target's checkout holds as an ignored file passes land's validate (`git status` skips ignored files), but `moveMain` lists the file as uncommitted, so every run of that land ends in STATE_CHANGED "the uncommitted files … changed", though nothing changed and no run again mends it; before, `git merge` overwrote the file | fix (F1, Decisions (6)): land's validate refuses such a file with UNCOMMITTED_OVERLAP by the mover's own listing, so the refusal is true and comes before any work (T-38, T-01); the mover is unchanged |
| 2 | note · observed: the STATE_CHANGED of the close's re-read names the close's two held facts ("the active tickets … or HEAD of …") rather than the one that changed | accepted: the close holds exactly those two facts and one of them changed, so the message is true; naming the one needs `stateChanged` to carry its `what` as a field (`src/operation.ts`), a change of the runner outside Change 4; `outcome.md` → Deviations 2 records it |
| 3 | note · observed: `LandInjection` gains `closeChecked`, which the ticket does not name | accepted: a test seam like `checked`, which no setting reads (T-03), and without it the Change 1 close test would race the lock (z. 17); `outcome.md` → Deviations 1 records it |

## Round 2 (2026-12-08, night run)

- Before: a fresh `rebuild-implementer` made F1 (`ticket.md` → Decisions (6)) with its test seen failing on the round-1
  tree (STATE_CHANGED in place of UNCOMMITTED_OVERLAP); `compare --git` → "within its limits"; the gate → exit 0
  (3574/3574, tools 800/800); `fails-before.mjs` → exit 0 (191 tests, 9 fail at HEAD, F1's among them); the main
  session put that run into `outcome.md` → Fails before; `review-guard.mjs snapshot` and `diff`.
- First reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged";
  `review-verdict.mjs` → exit 1, "line 1 is "FAIL is not warranted; verdict follows.", not PASS or FAIL", so the reply
  was rejected and the review ran again (protocol step 5). Its five notes, none blocking, are kept below as 2a–2e,
  since the second reply repeats none of them.
- Second reply: `rebuild-reviewer` (effort `high`) with the same three paths and the sentence that line 1 is `PASS` or
  `FAIL` alone; `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met; four
  notes, none blocking; T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · guessed: validate lists the files to refuse on `mergePaths` (`HEAD...tip`, no renames), the move on `changedPaths(before, merge)`, so a rename on the target's side with uncommitted work in the renamed file passes validate and fails the move | accepted: `outcome.md` → Open points holds it; listing the merge commit's own paths means building the merge in validate, which writes objects, and before R-187 `git merge` refused such a land as well |
| 2 | note · observed: `limen land` and `limen spawn` still run inside a job's scope and write the board | accepted: Decision (5) names six commands and `## Out of scope` keeps spawn; the registered coordinator, which lands, is never a job |
| 3 | note · guessed: a `commit.gpgSign` with no working signer would fail the probe's `commit-tree` and name `merge-tree` as missing | accepted: land's and the owner step's `commitMergeTree` would fail the same way, so the probe reports a git that cannot land; `outcome.md` → Open points |
| 4 | note · observed: the content-merge test and the extended fast-forward test pass at `81fc3ac1` | accepted: Change 1 asks for them to pin Decision (1) against a temporary-index merge, and `outcome.md` → Fails before says so |
| 2a | note · observed (first reply): a land that closes nothing, beside an uncommitted edit of `spec/build.md`, merges and then gives the board commit's TICKETS_UNCOMMITTED as STATE_CHANGED (exit 3) | accepted for a later ticket (D-092): the message carries the refusal's fix and the land to run after it, so the land is not stuck as F1's was; the class is the one Change 4 asks for a refusal after the merge; `outcome.md` → Open points |
| 2b | note · observed (first reply): CHECKOUT_BEHIND says "main of <root>" also for another checked-out target | accepted for a later ticket: words of `src/project/main-move.ts`, `outcome.md` → Open points |
| 2c | note · observed (first reply): `boardOperation` repeats the shape of `specFixOperation` (T-25 (2)) | rejected: the guarantee and the policy live once, in `commitOnHead`, `boardRefusal` and the ticket lanes' lock (T-25 (1)); the two operations compose them with their own subject, trailer, `by` and, for `spec fix`, the root with no Git |
| 2d | note · observed (first reply): `limen migrate` and `limen init` write the board and do not refuse in a job's scope | accepted: outside Decision (5)'s six commands; `outcome.md` → Open points |
| 2e | note · guessed (first reply): a land killed between `moveHead` and `followCommit` refuses its run again with TARGET_STAGED | accepted for a later ticket: the window is `moveMain`'s for every mover, the hold step's too; `outcome.md` → Open points |
