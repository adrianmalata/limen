<!-- PL: Wynik zmiany narzędzi według D-220 (2) i (3): 251 akapitów `## State` przy f22a065c przeniesionych bez strat
do `state-log.md` poleceniem `handover.mjs log-previous`, kształt sekcji i dopisywanie do dziennika pilnowane przez
check.mjs (state-log.mjs), generowany skrót części B `taste-digest.md` pilnowany przez check.mjs, oba pliki
zastrzeżone w review-guard.mjs. Dowód: nowe testy padają przed zmianą, testy narzędzi 722/722, check.mjs i Biome z
kodem 0; dwa otwarte punkty z rundy 3; na końcu teksty, które wkleja Adrian. Stan: zamknięty, recenzja PASS w
rundach 1–3. -->

# Outcome: `## State` keeps the newest entry, the log keeps the rest; the implementer reads a generated digest

## Done

- `adrian-rebuild/tools/state-log.mjs` (new): the pointer; `checkState` (the pointer first, exactly one `Next`, at most
  one entry); `logPrevious` (every paragraph but the pointer and the last `Next` to the end of the log, with a copy of
  that `Next`, a fenced block whole; nothing to do with only the pointer and `Next`; a new log with its summary);
  `checkLog` (the log's text after its summary keeps `HEAD`'s whole text at its start).
- `adrian-rebuild/tools/handover.mjs`: `log-previous`, the log written before the plan, both atomically; exit 0 with
  the count, exit 0 "nothing to move" with no write, exit 1 on a refusal; no safe point, no night-lock check.
- `adrian-rebuild/tools/taste-digest.mjs` (new): `digest()`, every rule T-NN of Part B without its `Why` and
  `Source`; `--out <file>`.
- `adrian-rebuild/tools/check.mjs`: `checkState` on the plan; on the log `checkReferences`, `checkWording`, the `M-NN`
  check and `checkLog` against `HEAD` (read through `git ls-tree`, a git failure an error); the digest against
  `digest(taste.md)`.
- `adrian-rebuild/tools/review-guard.mjs`: `state-log.md` and `taste-digest.md` are the main session's paths.
- Tests: `test-state-log.mjs` (22), `test-taste-digest.mjs` (5), four in `test-handover.mjs`, two in
  `test-review-guard.mjs`.
- The move: `node adrian-rebuild/tools/handover.mjs log-previous` → "moved 250 paragraphs of ## State to
  adrian-rebuild/state-log.md", exit 0 (the pointer inserted; the 251st paragraph is the kept `Next`, copied);
  `plan.md` from 12,073 to about 5,060 lines; then this session's entry above `Next`. `node
  adrian-rebuild/tools/taste-digest.mjs --out adrian-rebuild/taste-digest.md` → exit 0, 77,863 bytes (about 19.5k
  ≈tokens against Part B's 95,668, about 23.9k).
- `plan.md` → `## Agents`: the implementer's inputs (the digest; `## Engine facts` only for an API other than `—`; no
  plan Decisions) and a protocol line on `## State`; the plan's Polish summary has one new sentence.

## Fails before

- AC-2, round 1: the three test files in a copy of `HEAD`'s `adrian-rebuild/tools/` (`git archive`):
  `test-state-log.mjs` and `test-taste-digest.mjs` → `ERR_MODULE_NOT_FOUND` on `state-log.mjs` and `taste-digest.mjs`;
  `node --test --test-name-pattern='log-previous' adrian-rebuild/tools/test-handover.mjs` → fail 1, `actual: 2,
  expected: 0` (the usage exit). Round 2's reviewer found the three `log-previous` tests of that round failing there.
- Fix round 1: `test-state-log.mjs` against round 1's `state-log.mjs` (taken from the round-1 diff) → 21 tests, 19
  pass, 2 fail: "logPrevious has nothing to do when the section holds only the pointer and Next" and "logPrevious
  moves a fenced block whole, with the blank lines inside it"; `test-review-guard.mjs` against `HEAD`'s guard,
  `--test-name-pattern='D-220'` → 2 fail, `actual: 0, expected: 1` each.
- Fix round 2: `node --test --test-name-pattern="last line" adrian-rebuild/tools/test-state-log.mjs` → fail 1 before
  the fix of `checkLog`, pass after. The CLI refusal test passes on round 2's code (it covers the existing mapping of a
  `StateRefusal` to exit 1) and cannot pass on `HEAD`'s tool, which has no `log-previous`.
- `check.mjs` on the plan before the move: 4 errors (the pointer missing, 8 `Next` paragraphs, 64 entries, the digest
  missing).

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-state-log.mjs adrian-rebuild/tools/test-taste-digest.mjs
  adrian-rebuild/tools/test-handover.mjs adrian-rebuild/tools/test-review-guard.mjs` → tests 80, pass 80, exit 0.
- AC-3: `node adrian-rebuild/tools/check.mjs` → "taste digest: current; … state log: 32 references, 0 revisit
  signals; … 0 errors", exit 0.
- AC-4: `node --test --test-timeout=180000 adrian-rebuild/tools/test-*.mjs` → tests 722, pass 722, exit 0 (26 s).
- AC-5: `npx biome check --error-on-warnings adrian-rebuild` → "Checked 42 files", exit 0.
- AC-6: a comparison script (the section split as `stateSection` splits it) over `git show HEAD:adrian-rebuild/plan.md`
  and the log: 251 paragraphs at `HEAD`, 251 in the log after its heading and intro, each equal in order and bytes
  (715,819 bytes joined); the kept `Next` is `HEAD`'s last one. All three reviewers reproduced it. Between paragraphs,
  the one run of two blank lines in `HEAD`'s section (before "`limen-rebuild-45` (2026-11-27") became one (round 3,
  note 3).

## Deviations

- AC-2 is not `fails-before.mjs`, which copies only the product's `test/`; the test files ran in a copy of `HEAD`'s
  tools instead, as for D-216 (3)'s `Tools:` change.
- The digest keeps every field but `Why` and `Source`, not only `Rule` and `Check` (`ticket.md` → Decision 1).
- From the reviews: Change 7 (`review-guard.mjs`), the exit 0 on nothing to move, the fenced blocks, `HEAD`'s log read
  through `git ls-tree`, and `checkLog` on the whole text (`ticket.md` → Decisions 4 and 5).

## Open points

1. Round 3, note 1: `ENTRY` counts an entry that opens with a session's name and " (", or with `Night run`; forms
   the log used before ("`limen-rebuild-N`, after the night (", "`limen-rebuild-N` after the night", "Day session
   of …") do not count, so a second entry in such a form passes `checkState`. The pointer prescribes the counted form.
   No ticket rewrites `state-log.mjs`; a later `Tools:` change takes it if a session writes another form.
2. Round 3, note 2: the CLI refusal test of `log-previous` asserts the plan unchanged but not the log still absent
   (T-38 (4)); `logPrevious` throws before either write, so the code is safe. Same placement as point 1.

## Unmeasured

- The saving per session and per implementer run: `evidence/cost-2026-12-04.md`'s replay (about 10k tokens a main
  session for `## State`, about 3 % of the total for the digest) is a prediction; the next days' transcripts, measured
  by the same method, show it.

## For Adrian to paste

1. `.claude/agents/rebuild-implementer.md`:
   - The two summary lines that start "# PL: delegated: czyta ticket.md, całą Part B taste.md" become
     "# PL: delegated: czyta ticket.md, generowany skrót części B taste.md (taste-digest.md), rubrykę i `## Engine
     facts`" and "# PL: planu tylko przy tickecie z API innym niż —; pisze najpierw test, który pada,"; after "została
     w pliku." add the line "# PL: 4.12 skrót części B zamiast całej i bez decyzji planu (D-220 (3))."
   - `## Inputs`, items 1–5:

     ```
     1. `ticket.md` in the ticket folder: problem, change, out of scope, acceptance criteria, migration, risk, rollback,
        and `## Decisions` (answers to earlier `BLOCKED` questions). It quotes every plan decision and engine fact the
        change relies on.
     2. `adrian-rebuild/taste-digest.md`, in full: every rule T-NN of `taste.md` Part B without its `Why` and `Source`
        (generated, D-220 (3)); every rule applies to the code you write. Read a rule's `Why` in `adrian-rebuild/taste.md`
        only when the digest leaves its intent unclear.
     3. `adrian-rebuild/input/zasady-budowy-harnessu.md`: the owner's harness principles, cited as "z. N" (Polish).
     4. `adrian-rebuild/plan.md` → `## Engine facts`, only when the ticket's row in `## Tickets` names an API other than
        `—`. Do not read the plan's `## Decisions`: `ticket.md` quotes those the change relies on.
     5. The findings the ticket names in `adrian-rebuild/audit.md`: read only those `### A-NNN` sections (the file is
        long). The `Decision` field is final.
     ```
   - `## Order of work`, step 1: "contradicts `taste.md`, the plan's decisions or a finding's `Decision`" becomes
     "contradicts `taste.md`, a decision `ticket.md` quotes, or a finding's `Decision`".
   - `## Rules`: "Paths reserved for the main session: `adrian-rebuild/plan.md`, `changes.md`, `audit.md` and
     `taste.md`;" becomes "Paths reserved for the main session: `adrian-rebuild/plan.md`, `state-log.md`, `changes.md`,
     `audit.md`, `taste.md` and `taste-digest.md`;".
2. `adrian-rebuild/input/prompt.md`, stage 5, the bullet of `rebuild-implementer`: "czyta `ticket.md`, `taste.md` i
   rubrykę, pisze najpierw test, potem zmianę, a na koniec szkic `outcome.md`;" becomes "czyta `ticket.md`, generowany
   skrót części B `taste.md` (`adrian-rebuild/taste-digest.md`, D-220 (3)) i rubrykę, a `## Engine facts` planu tylko
   przy tickecie z API innym niż `—`; pisze najpierw test, potem zmianę, a na koniec szkic `outcome.md`;".
3. `.claude/settings.local.json` → `permissions.allow`, beside the `handover.mjs` rule: `"Bash(node
   adrian-rebuild/tools/taste-digest.mjs *)"`, so a session that changes `taste.md`, a night run's too, can write the
   digest that `check.mjs` then requires (round 2, note 4).
