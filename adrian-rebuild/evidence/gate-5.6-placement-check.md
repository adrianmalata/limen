<!-- PL: Sprawdziłem szkic rozmieszczenia bramki 5.6 wiersz po wierszu, tylko do odczytu, przy `HEAD` `1bceeba4`, wobec
plików `outcome.md`, `review.md` i `ticket.md` 21 ticketów, `plan.md`, `state-log.md` i kodu. Każdy z 55 punktów (a)
inwentarza ma dokładnie jedno miejsce, a cytaty, linie kodu, statusy `planned` dziesięciu ticketów docelowych i
liczniki się zgadzają. Rozbieżności: linie kroków 6.1 i 6.5 porównują z wartością a0.5.0, której żaden plik nie
zapisał; poprawka notatki R-071 dla R-157 OP 1 czeka na odpowiedź Adriana, choć obecny tekst notatki pozwoliłby na land
kodu bez recenzji; powód przy R-065 OP 6 ma błędną datę, do tego dwie drobne pomyłki faktów. Trzem wierszom Doubtful
daję miejsce (R-140 OP 2 bez zmian, R-156 OP 2 notatka R-071, R-068 OP 4 nowy ticket naprawczy R-169), a żaden wiersz
nie wymaga pytania do Adriana. -->

# Check of the gate 5.6 placement draft

I checked the draft read-only at `HEAD` `1bceeba4` (branch `adrian-rebuild`). I did not read the working tree's
`tools/seat-check.mjs`, `tools/test-seat-check.mjs` or `evidence/seat-check-main-guard/`, which hold another agent's
change. I read the committed `evidence/seat-check-main-guard/ticket.md` and the committed tool with
`git show 1bceeba4:<path>`.

Each row was checked against:
- its `outcome.md` → `## Open points` (and `## Unmeasured` where cited), `review.md` and `ticket.md` → `## Decisions`;
- `plan.md` → `## Tickets` (rows and notes), `## Deployment` → After stage 6, `## Decisions` and `## State`;
- `state-log.md`;
- the code, by `git show` and `git grep` at `1bceeba4`.

Rows checked: 57 table rows covering the 55 points:
- 5 placed since the inventory;
- 23 notes;
- 2 seat lines;
- 6 for Adrian;
- 18 no change (17 points, plus the part row R-140 OP 3 (a));
- 3 doubtful.

## Confirmed, with no finding (summary)

- **Gists.** 52 of the 57 rows hold. The gist of each of the 55 points matches its source, except the two small fact
  errors below.
- **Destination tickets.** All ten are `planned`: R-145 `plan.md:3492`, R-071 `:3525`, R-073 `:3527`, R-076 `:3530`,
  R-080 `:3535`, R-081 `:3537`, R-082 `:3538` (Sources `T-27, T-01, T-25, D-196`), R-083 `:3539`, R-084 `:3540`,
  R-085 `:3541`.
- **Notes the draft leans on exist:**
  - R-071: gate 5.5's note `:4155`, Notes of D-224 `:4329`, Notes of R-165 `:4335–4345`.
  - R-073 (D-107, `queueWait`) `:3992`.
  - R-076: `:3998`, and Notes of D-217 `:4309` ("`limen stats`' check results and times (point 34) stay with R-076").
  - R-081: gate 5.5 `:4178`, `SECURITY.md:9` `:3830`.
  - R-082: `:3981` (R-126 Decision 5, `SeatFailure`), `:4186` (R-053 OP 5, `PI_SIGNALLED`), `:4195` (D-196 (3): "a
    module of the name and SHA patterns").
  - R-083: `:3792` (D-115 (3), `waitJob` named), `:3795` (R-108, T-29 (5)).
  - R-084 (R-040 OP 4) `:4129`.
  - R-085 (R-101 OP 5) `:4000`.
  - The decisions cited: D-196 (3) `:2479–2527`, D-204 (1) `:2602–2614`, D-219 (2) `:2810–2826`, D-229 `:2980`.
- **Code facts hold at `1bceeba4`:**
  - `src/spec/tickets.ts:301`.
  - `withDate`'s comment (`src/spec/lanes.ts:824–828`).
  - `closeFailure` (`src/job/landing.ts:516–527`) wrapping `stateChanged`'s "so it wrote nothing; run it again"
    (`src/operation.ts:233`).
  - `ROOT_NODE` (`src/platform/engine-install.ts:79`), and the other `/usr/bin/node` literals in the six files named.
  - `hook/wake.ts:1146`.
  - `refs/heads/main` (`criteria-runs.ts:63`, `main-move.ts:25`, `project-wake.ts:193`).
  - `REVIEW_SHA` (`record.ts:1790`).
  - `criteria-runs.ts:131`, `:511` and `finalize.ts:198`.
  - `src/parser.ts:171`.
  - `migrate`'s summary (`src/registry.ts:763`).
  - The test headers: `spawning.test.ts` has 3 lines, `group.test.ts` has 5.
  - `noRunText`, whose refusal's `next` is `show` (`src/job/criteria.ts:194`, `:209–221`).
  - The header of `retiring.ts`, and `reference.ts:9`.
  - `HANDSHAKE_MS` 10 s (`spawning.ts:132`; R-161 `outcome.md:15` ties it to Decision 2).
  - `quota.ts:8`, `:14` and `sweeping.ts:69`.
  - `biome.jsonc:30`, `:67`.
  - `templates/manual.md:133`, `:143`.
  - `hook-set.ts:33`, `:35`.
  - `copiedText` (`published-copy.ts:380–389`).
- **Reasons the no-change rows quote hold:**
  - R-140 R2 n2 (`review.md:45`), R-142 R1 n1 (`:22`), R-155 R1 n4 (`:24`), R-166 R2 n1 (`review.md:61–67`).
  - R-160 OP 8, 10, 11; R-064 OP 3, 5; R-065 OP 7; R-068 OP 2.
  - R-164 R1 n1 ("no data is lost").
  - R-161 `## Unmeasured` (M-11).
  - "4.9 switches nothing on" (`state-log.md:3619`) supports R-160 OP 8's "off on the seat".
- **For Adrian.**
  - The words: R-156 Decision (2) and `ticket.md:75`; R-157 Change 4 (`ticket.md:62`); R-166 `ticket.md:49`, `:103`
    and OP 1.
  - The confirmations: `state-log.md:7363`, `:7379–7384`, `:7404–7407`, and `## State` → Next 1 and Next 3.
- **Placed since the inventory.**
  - R-165 OP 2–4 are the three items of Notes of R-165.
  - R-156 OP 4 and R-164 OP 3 are Change 2's CHECK and Change 3 of the committed
    `evidence/seat-check-main-guard/ticket.md`.
  - `46efaca6` is the citation commit.
  - One remark: the tool change itself, and step 6.7's text in `plan.md`, are not committed yet. The gate should see
    that `Tools:` commit before it calls these two placed.
- **Counts reconcile.**
  - Points: 5 + 23 + 0 + 0 + 1 + 6 + 17 + 3 = 55.
  - "(a) gate" points: 7 + 6 + 2 = 15.
  - Notes: R-071 2, R-073 2 (R-076 half of one), R-080 1, R-081 2, R-082 6, R-083 3, R-084 4, R-085 1, R-145 2 = 23.
- **Completeness.** Each of section 3's 55 `a` / `a gate` rows has exactly one row in the draft. None is missing and
  none is doubled:
  - R-140 OP 3 is split into its two parts: (b) is a note, (a) is no change.
  - R-152 OP 6 and R-065 OP 4 are each one row with two destinations.
  - R-164 OP 6's (a) part is the no-change row; its (b) part is step 6.4.

## Discrepancies

| Row of the draft | What is wrong | Evidence | The place I would give |
|---|---|---|---|
| Seat steps: R-065 OP 5 → 6.1 and 6.5 | Both lines measure against "block `coordinator`'s 5.10 `LOOK` value of a0.5.0", and no file holds that value. The log keeps only the block's counts at a0.5.2 and a0.5.3, never its `LOOK` values. No run at a0.5.0 is recorded. So "more than a few seconds slower than at a0.5.0" has no baseline to compare with. Neither line names the command that prints the number. | `state-log.md:6265` ("57 pass, 5 fail, 16 look"), `:6394` ("64 pass, 0 fail, 17 look"). `seat-check.mjs` at `1bceeba4`, `startTimes`: 5.10's `LOOK` prints both times with its own bound: "a few seconds of jiti's transpiling with its cache off is expected (R-050 Risk 3, E-4), more is a finding". | One line, in step 6.5. When: the coordinators started in 6.1 and the worker job is running. Line: "as root, `node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator`, read only its 5.10 `LOOK`". Its other lines check a0.5.0's window: 5.3's and 5.4's test hooks and 5.8's `.mcp.json`, removed at a0.5.3 (`state-log.md:6405–6407`). From a0.6.0 every coordinator and job loads the larger `hook/communication.ts` (`src/runtime/hook-set.ts:33`, `:35`). So more than 5.10's few seconds, for a coordinator's start or a job's first turn, is a finding (R-065 OP 5). Counts: 1 point, now 1 line in 1 step (was 2 lines in 2 steps). |
| Notes: R-157 OP 1 → note R-071 ("the amended note follows his answer") | The amendment waits on Adrian's answer to Decision (6). R-071's exception must read what land merges, whatever he answers: Decision (6) grounds the runner's change in "what land merges (A-031 (7) ties a run to what is merged)". The note as it stands reads "change against its base". Built from it, a continuation that adds only `notes.md` to a code branch has a spec-only change against its base, the parent's tip (`src/job/continuation.ts:581`, cited by Decision (6)). Its land would then need no review and no `met` while it merges the parent's code. That is a land outside `spec/` with no review (G4): a silent false success that the current note text plants. | R-157 `ticket.md` → Decision (6); `plan.md:4329` (Notes of D-224, R-071); `audit.md:680` (G4 V2, V3: "land accepts only a PASS on exactly the tip being merged") | Note R-071, amended now, not after the answer. Text: "R-071's spec-only exception reads the same change as the criteria runner (R-157 Decision (6)): what land merges, the branch's change from its merge base with `main`; when no merge base can be read, no exception." If Adrian overturns Decision (6), the runner and this note change together. |
| Notes: R-065 OP 6 → note R-145 (reason) | The reason says the source was "written before R-145 was placed after R-065". That is false. D-204 placed R-145 after R-065 on 2026-12-03 (`f7d4b4b1`). R-065's fix round 2, which wrote OP 6, was committed on 2026-12-04 (`cd560499`). The place holds; only the reason's fact is wrong. | `git log` of `plan.md` (`-S'R-145 \|'`) and of `R-065:`; D-204 (1) `plan.md:2608–2611` | Note R-145. Reason: "the source's 'left as found' (D-092: no ticket rewrites this part) missed R-145, whose D-204 (1) writes 'started' by code, as a time of the ticket's life". |
| Notes: R-157 OP 6 → note R-083 (fact) | "167 characters" is the length at R-157's commit. At `1bceeba4`, line 3 of `test/cli/ticket.test.ts` is 173 characters: R-166 lengthened the header, and it is still six lines. | `git show 1bceeba4:test/cli/ticket.test.ts \| head -6` (line lengths 120, 120, 173, 118, 116, 27) | Same place. Write "173 characters at `1bceeba4`" or "a six-line header", as R-062 OP 6's row does. |
| Notes: R-066 OP 5 → note R-073 (attribution) | The quote "for `limen status` only (T-10 names the help, the board, the footer and `limen status`)" is attributed to R-068 Decision (8) 3. It is the disposition of R-068 `review.md` → Round 1, note 4, which sends the fix to Decisions (8) 3. | R-068 `review.md:28`; `ticket.md:198` | Same place. Cite "R-068 `review.md` → Round 1, note 4 (fixed by Decisions (8) 3)". |

## The three Doubtful rows: the place I would give

The draft leaves these unplaced, so none has one of the gate's places. Each can be settled from the sources (D-186):

| Row | Place | Reason |
|---|---|---|
| R-140 OP 2 | No change | It is no defect of Limen or of a tool. The literal and the escape are the same JS string, and `git grep -c -P '\x{FEFF}' 1bceeba4 -- src test hook seat` finds none: the three `BOM` constants and the tests write `\u{FEFF}`. Its readers act on it: Decision 3 and `state-log.md:6514–6516`. Each line added to `.claude/agents/*.md` so far was Adrian's decision (D-029, D-101, D-130, D-220 (3)), and a working habit of the sessions does not warrant that under D-186. |
| R-156 OP 2 | Note R-071 | The bullet's reason belongs to land: "because a land is an ordinary Git merge" (`templates/manual.md:143`). R-071 rewrites land's decision and merge (`plan.md:4155`) and removes the manual's land passages marked `removed by R-071 (A-012)` (`templates/manual.md:87`; gate 5.4's note of the 47 passages). A separate fix ticket would ship at a0.7.0 like R-071, so it gains no time, and one bullet does not change R-071's size. Text of the note: "R-071 (R-156 OP 2, review note 3; T-34 (4)): `templates/manual.md` → Recovery (line 143 at `1bceeba4`) says to recover from a bad merge with `git log` and `git reflog`, 'because a land is an ordinary Git merge'. R-156's hook refuses a session's reset or hand commit on `main`, and after `git reset --hard` git has already rewritten the files and the index (R-156 OP 1). R-071 rewrites the bullet for a land by conditions: a bad land is undone by a job whose change reverts it, landed as any other, with the budget test of T-09." Nothing is lost beyond git's own reset, and the hook's refusal is loud, so a note is enough. |
| R-068 OP 4 | New fix ticket R-169 (free: no R-169 row or mention at `1bceeba4`): S, `delegated`, `night`, first in stage 7 | In the draft's own words this can give a silent false success of "only a quote that stands on main is evidence of the owner's decision" (`templates/manual.md:130`). That meets the draft's own bar for a fix ticket. Only part of the point is guessed:<br>- `copiedText` reads `readFileSync(join(tree.folder, path))` with no link check (`src/project/published-copy.ts:380–389`).<br>- `sourceOf` and `insideTree` refuse only `..` parts and absolute paths (`src/owner/question-changes.ts:255–257`, `:346–353`), and `quotedCommit` (`:403`) has no further check.<br>- The owner channel writes the copy with `git checkout-index --all`, which keeps a symbolic link as a link (`seat/owner-channel.ts:1123–1124`).<br><br>What stays unproven is a link landed on `main`, which a job can commit. Precedent: gate 5.5 opened R-139, first in stage 6, for a gap in a mistake guard (D-196 (3)). Scope of R-169: `copiedText` refuses a path that a symbolic link leads through (its real path outside the tree), for `limen answer`, `--rule` and the criteria, with a test of a linked file for each. The alternative, a note on R-081, only documents the risk, and only at stage 9. |

If these are adopted, the counts become:
- Notes: 24 (R-071 has 3).
- New fix tickets: 1 (R-169).
- No change: 18.
- Doubtful: 0.
- The total stays 55, and the "(a) gate" count stays 15.

## Points placed as a note or no change that can lose data or work, give a silent false success or break a critical path

- **R-157 OP 1** (note R-071). The note as it stands lets a code branch land with no review; see the discrepancy above.
- **R-068 OP 4** (doubtful). A silent false success of the quote check; see above.
- **None of the rest.** Each of the following either keeps the data or fails loudly:
  - R-153: the registry stays intact, and `limen init` and the sweep register through the same writer with a
    visible failure.
  - R-140 OP 3 (a): exits 4 naming `limen migrate --dry-run`.
  - R-064 OP 3 and OP 5: exit 4, or the job ends `failed` (`internal`).
  - R-161 OP 2: a `launch` failure is loud, and M-11 counts it at 9.1.
  - R-164 OP 6: "no data is lost".
  - R-065 OP 6: the start of such a folder refuses and names the commit.
  - R-165 OP 2 and OP 4 (placed before the draft): refusals with a named fix.

## No-change rows whose reason is not the source's own (check (4))

The source gives no reason, or only defers ("the next change", "a later decision"), in eight rows. The draft supplies
its own reason in each, and every one holds at `1bceeba4`:
- R-061 OP 5: `withDate`'s comment.
- R-140 OP 6: run once at step 6.2.
- R-160 OP 8: "a later decision", settled by the draft as kept (D-186).
- R-161 OP 2: its own `## Unmeasured`, and `outcome.md:15`.
- R-162 OP 2: D-219 (2), and `noRunText`'s `next`.
- R-164 OP 6 (a) and OP 7: step 6.4 runs once per project.
- R-064 OP 4: retire's rule, and `reference.ts:9`.

## Outside section 3

R-151 `outcome.md` → OP 1 sends "whether `cc-plugin-agents-md@builtin` runs under the bridge's settings" to "R-144's
contract test and the seat". R-144's files never mention it, and no `plan.md` line names it (the inventory's R-144
paragraph). It is no (a) row, so the draft rightly does not count it, but no place holds it either.

## D-186 check

- No row of the draft, and none of my proposed places, turns on what only Adrian knows or values.
- The six For Adrian rows are words to list and confirmations already sent; none is a new question.
- The agent-text alternative for R-140 OP 2 would be Adrian's by precedent. That is a reason to settle it as no
  change, not to ask him.
