<!-- PL: Specyfikacja zmiany narzędzi według D-220 (2) i (3) w formie D-105 (test najpierw, recenzja), bez numeru
R-NNN: sekcja `## State` planu trzyma tylko wskaźnik, najnowszy wpis i `Next`, starsze akapity przenosi do
`state-log.md` polecenie `handover.mjs log-previous`, a `check.mjs` pilnuje kształtu sekcji i dopisywania do dziennika;
implementer czyta generowany skrót części B `taste.md` (`taste-digest.md`), którego aktualność sprawdza `check.mjs`.
Stan: zamknięty 4.12 przez `limen-rebuild-80`: recenzja PASS w rundach 1–3 (review.md), wynik w outcome.md. -->

# `## State` keeps the newest entry, the log keeps the rest; the implementer reads a generated digest of Part B

## Problem

D-220 (2): `## State` keeps only the newest entry and `Next`, the older entries move to `adrian-rebuild/state-log.md`,
with `check.mjs` and `handover.mjs` where they read the section. D-220 (3): `rebuild-implementer` reads a generated
digest of `taste.md` Part B (each rule's title, `Rule` and `Check`), kept current by `check.mjs`, no plan Decisions,
and `## Engine facts` only for a ticket whose API is not `—`. Measured in `evidence/cost-2026-12-04.md`: `## State`
cut to the current entry saves about 10k tokens a session; the digest about 3 % of the total.

Facts at `f22a065c`:
1. `## State` is the plan's last section, lines 5017–12073 of 12073 (about 7,050 lines, about 64 % of the file): 80
   sessions' entries, `Next` lists and handover paragraphs, paragraphs separated by blank lines.
2. `check.mjs` reads `plan.md` whole: `checkReferences` (every backticked `path:line` exists at `rebuild-base`),
   `checkWording` (T-17's filler words and empty `Revisit when:`) and `checkMeasurements` (every `M-NN` is a row of
   `## Measurement`) also check the text of `## State`; nothing reads the section by name
   (`git grep -n 'State' -- adrian-rebuild/tools/check.mjs` → no hit on the section).
3. `handover.mjs` does not read `plan.md` (`start`, `close-previous` only); its permission rule
   `Bash(node adrian-rebuild/tools/handover.mjs *)` is in `.claude/settings.local.json`, so a new subcommand runs by day
   and at night with no new rule. `start` and `close-previous` refuse while a night holds `.night/lock` (D-102), which
   a command the night itself runs must not.
4. `taste.md` Part B is lines 636–1634 (95,668 bytes, about 23.9k ≈tokens): 43 rules `### T-NN <title>`, each with
   the fields `Rule`, `Why`, `Check` and `Source`, then three blocks that are no rules (`### Facts from the open
   questions`, `### Changes to gate 2 decisions made in stage 3`, `### Part A items settled by earlier rules`).
5. Ten rules carry more fields than the four, each a part of the rule with its own shape or a dated addition: T-01
   (`Shape of the best-effort function`), T-02 (`Where the code is set`, D-028), T-15 (`Language`, `Shape reference`,
   `Footer channel`, `Footer checks`), T-16 (`Owner message`), T-18 (`Conflicts resolved`, `Migration`, `Structure`,
   `` `wait` is `rejected` ``), T-19 (`Help variant`, the additions of D-039–D-041 and D-214), T-22 (`Committing a
   ticket` and its recovery line), T-23 (`Draft`), T-32 (`Where the contract runs`, D-055), T-37 (identifiers, D-022;
   `code` and `next`, D-045, D-046). Title, `Rule` and `Check` alone are 61,768 bytes (about 15.4k ≈tokens); every
   field but `Why` and `Source` 77,033 bytes (about 19.3k ≈tokens).
6. `.claude/agents/rebuild-implementer.md` → `## Inputs` items 2 and 4 make the implementer read Part B in full and
   the plan's `## Decisions` and `## Engine facts`; `plan.md` → `## Agents` says the same. Both definitions are
   Adrian's to paste (D-220 (3)); the rebuild prompt (`input/prompt.md`) is his.
7. `atomic-write.mjs` has `writeAtomic` and `takeOut` (`--out <file>`, D-018); `gate.mjs` runs every
   `adrian-rebuild/tools/test-*.mjs` (D-213).

Rules: z. 3 and priority 4 (a fixed context per turn and role), z. 19 (resume from files), z. 14 and z. 21 (the shape
held by code, not by prose), z. 29 (moving text loses none), T-25 (one module per guarantee), T-29, D-018, D-105's
form.

## Change

1. `adrian-rebuild/tools/state-log.mjs` (new), the one module of the section's shape and of the log:
   - the pointer: `## State` opens with a paragraph that starts "Older entries: `adrian-rebuild/state-log.md`";
   - `checkState(planText)`: errors when the section is missing, does not open with the pointer, holds no or more than
     one paragraph that starts with `Next`, or more than one paragraph that opens an entry (one that starts with a
     session's name in backticks and " (", or with `Night run`);
   - `logPrevious(planText, logText)`: keeps the pointer (inserted when missing) and the last `Next` paragraph in the
     section and appends every other paragraph of the section and a copy of that `Next`, in their order, to the log;
     creates the log with its Polish summary and heading when there is none; refuses when the section holds no `Next`;
     with nothing besides the pointer and `Next` it has nothing to do (Decision 4 (b));
   - `checkLog(logText, headLogText)`: errors when the log's text after its summary comment does not start with that
     of `HEAD`'s log (the log is only appended to).
2. `adrian-rebuild/tools/handover.mjs`: the subcommand `log-previous` runs `logPrevious` on `adrian-rebuild/plan.md`
   and `adrian-rebuild/state-log.md` of the repository, writes the log first and the plan second, each atomically (a
   failure between them leaves a paragraph in both, never in none), prints how many paragraphs it moved, exit 0; a
   refusal exits 1; nothing to move exits 0 and writes nothing. It needs no safe point and no free night lock: a night
   run's session runs it too.
3. `adrian-rebuild/tools/taste-digest.mjs` (new): `digest(tasteText)` returns the digest: its Polish summary, a heading,
   a line on how it is made and checked, then every rule `### T-NN` of Part B with every line but its `Why` and
   `Source` fields; the CLI `node adrian-rebuild/tools/taste-digest.mjs --out <file>` writes it atomically.
4. `adrian-rebuild/tools/check.mjs`: `checkState` on the plan; on the log `checkReferences`, `checkWording`, the
   `M-NN` check and `checkLog` against `HEAD`; an error when `adrian-rebuild/taste-digest.md` differs from
   `digest(taste.md)`, naming the command that writes it.
5. Tests first: `adrian-rebuild/tools/test-state-log.mjs` and `adrian-rebuild/tools/test-taste-digest.mjs` (new), and
   in `adrian-rebuild/tools/test-handover.mjs` a test of `log-previous`.
6. The move itself: the pointer paragraph written, then `node adrian-rebuild/tools/handover.mjs log-previous`, then
   this session's entry above `Next`; `adrian-rebuild/taste-digest.md` written by its tool.
7. `adrian-rebuild/tools/review-guard.mjs`: `state-log.md` and `taste-digest.md` join the main session's paths, as
   `plan.md` and `taste.md` are (Decision 4 (e)), with a test each in `adrian-rebuild/tools/test-review-guard.mjs`.
8. `plan.md` → `## Agents`: the implementer reads the digest, and `## Engine facts` only for a ticket whose API is not
   `—`; a protocol line on `## State` and `log-previous`. The texts Adrian pastes into
   `.claude/agents/rebuild-implementer.md` and the rebuild prompt go into `outcome.md`.

## Out of scope

- `.claude/agents/rebuild-implementer.md`, `.claude/settings.local.json` and `input/prompt.md`: Adrian's to paste.
- The reviewer's inputs (D-220 (3): it reads `taste.md` whole).
- `plan.md`'s Polish summary block (about 390 lines): only its new sentence.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-state-log.mjs adrian-rebuild/tools/test-taste-digest.mjs
  adrian-rebuild/tools/test-handover.mjs adrian-rebuild/tools/test-review-guard.mjs` → exit 0.
- AC-2: the three test files, copied into `HEAD`'s `adrian-rebuild/tools/` (`git archive HEAD adrian-rebuild/tools`
  into a temporary directory), fail there: `test-state-log.mjs` and `test-taste-digest.mjs` on their missing modules,
  the `log-previous` test of `test-handover.mjs` on exit 2. (`fails-before.mjs` copies only the product's `test/`.)
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0, after the move.
- AC-4: `node --test adrian-rebuild/tools/` with every `test-*.mjs` → exit 0.
- AC-5: `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-6: every paragraph of `HEAD`'s `## State` is in the log or in the section, in order (a comparison in
  `outcome.md`).

## Migration

None for Limen's projects: only the rebuild's own files change.

## Risk

A session that writes its entry without `log-previous` fails `check.mjs` at its commit (a second entry), which names
the command. A paragraph that opens with a session's name but is no entry ("`limen-rebuild-78` starts …") does not
match, since an entry opens with the name and " (". The digest drops a rule's `Why`, so an implementer that needs a
rule's reason reads `taste.md`.

## Rollback

`git revert` of the `Tools:` commit restores `## State` whole (the log's paragraphs came from it) and the tools.

## Decisions

1. (settled under D-183, Adrian's to overturn) The digest keeps every field of a rule but `Why` and `Source`, so the
   dated additions and shapes of fact 5 stay in it (about 19.3k ≈tokens instead of about 15.4k): they bind as the
   `Rule` does, and an implementer without them would write against an older rule (T-02's "only the wrapper sets the
   exit code", T-37's `ids`). D-220 (3)'s "title, `Rule` and `Check`" read as "the rule as it binds, and its check".
2. (settled under D-183) The move is a command, not an edit by hand: a session's Edit of a 30–60-line paragraph run
   costs its text twice in output and can drop a line; `log-previous` moves the paragraphs as they are. It lives in
   `handover.mjs`, whose permission rule exists and whose takeover acts the sessions already run (fact 3); the
   section's rules live in `state-log.mjs`, which `check.mjs` imports (T-25).
3. (settled under D-183) The log also gets a copy of the `Next` that stays, so it keeps what each session was given,
   as `## State` kept it until now.
4. 2026-12-04, review round 1 (`PASS`, six notes; `review.md`), fixed by the main session: (a) note 2, T-29: the five
   tests that checked two or three mechanisms are split, one mechanism each; (b) note 3, T-02: nothing to move is
   nothing to do, exit 0 with no write, as `close-previous`'s "nothing to close" (this amends Changes 1 and 2); (c)
   note 4: `check.mjs` reads `HEAD`'s log through `git ls-tree` first, so a git failure is an error, not "no log";
   (d) note 5: paragraphs split at blank lines outside fenced blocks only, so a fenced block moves whole, with a test;
   (e) found by the main session in the same round: `review-guard.mjs` reserved `plan.md` but not the log its text
   moved to, nor the digest made from `taste.md`, so an implementer could change either unseen; both join the
   reserved paths (Change 7). Note 1 (`outcome.md`) is written with the round; note 6 (seat paths moved from
   `plan.md`) needs no change: the move adds no exposure, as the reviewer measured.
5. 2026-12-04, review round 2 (`PASS`, five notes; `review.md`), the second and last fix round: (a) note 2 (proven):
   `checkLog` compared against `HEAD`'s text without its last newline, so text added to the last line passed; it
   compares the whole text now, with a test that failed before; (b) note 3: a test of the CLI's refusal (no `Next`,
   exit 1, nothing written); (c) note 4: the allow-list rule for `taste-digest.mjs` is a text for Adrian to paste
   (`outcome.md` → For Adrian to paste), since `.claude/settings.local.json` is his; (d) note 5 (a section with no
   pointer and only `Next` gets the pointer and prints "moved 0 paragraphs"): no change, the path inserts the pointer
   once and loses nothing; (e) note 1: `outcome.md` written.
