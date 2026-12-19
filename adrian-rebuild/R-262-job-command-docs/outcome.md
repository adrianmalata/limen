<!-- PL: Wynik R-262 (19.12, przy dd078b91): dokumenty jobów i poleceń poza sekcjami generowanymi
mówią to, co robi kod w HEAD: poprawki M1–M5, J1–J5, G1, H1–H3, P1 i wymagania notatek N2, N4, N7, N8, N10, N11 są
zrobione, słowa T-18 zastąpione, GIF jest linkiem względnym, a wskaźnik podręcznika grupy nazywa plik pakietu Limena.
Nowy test test/doc-links.test.ts z pomocnikiem test/doc-links.ts sprawdza każdy względny link i kotwicę w docs/ i padał
przed zmianą na zepsutej kotwicy docs/setup.md:558. Runda 2 (decyzja 2 ticketu) poprawia w docs/jobs.md zdanie o
kontynuacji recenzenta, zdanie o TICKET_CHECK_FAILED i „asks you for a decision”; uwaga 4 recenzji jest w otwartych
punktach. Stan: bramka zielona, fails-before exit 0, recenzja PASS w rundzie 2; uwaga o linku wokół obrazka do R-081. -->

# R-262 outcome

## Round 2: the review's findings (Decision 2)

Each fix is in `docs/jobs.md`, outside the generated sections, read again from the code at HEAD (`dd078b91`); no
other file of the ticket's scope changed in this round.

1. **Finding 1 (blocking), Decision 2 (1)**, the Ticket acceptance paragraph: the sentence on a continuation is now two.
   A reviewer's continuation resumes the same review, so it reads no criteria: its record keeps its parent's, Limen's
   fixed judgments among them, with the `met` answers they carry over (`carried`), and it refuses with neither
   `TICKET_NOT_PUBLISHED` nor `ACCEPTANCE_INVALID` (`src/job/continuation.ts` `continuedTicket`, whose reviewer
   branch returns `recordedCriteria(record)` and reads only the title, through `copiedTitle`, which takes the folder's
   slug when the copy holds the ticket in no open lane; `recordedCriteria` in `src/job/criteria.ts`, carried
   judgments included; the header of `src/job/criteria.ts`). Every other role's continuation reads them again from
   the copy, as the sentence said (`continuedCriteria` → `treeCriteria`).
2. **Note 2, Decision 2 (2)**, the same paragraph: "a fault of its front matter refuses with `TICKET_CHECK_FAILED`"
   now names every error the check of one ticket finds on a spawn's text outside the body rules. `copiedCriteria` calls
   `checkTicketText(ticket, text, "unchanged")` with no `held` text, so neither T-22's rules nor
   `ticket.estimate-fixed` and `ticket.estimate-basis` run, and its errors are those of `ticketTextDiagnostics`
   (`src/spec/tickets.ts` `parseTicket`): `ticket.no-front-matter` for an open ticket with none, and
   `ticket.bad-field` for anything the front matter's parser refuses (`src/spec/front-matter.ts`), a bad value of a
   date, `estimate`, `touches`, `milestone` or `wrong`, an incomplete `wrong`/`wrong-on` pair, and a `landed` or
   `dropped` date outside its lane (`readDates`). The sentence links [Ticket front matter](#ticket-front-matter), which
   describes each, and says that the refusal lists them with the refused lines of the ticket's `## Acceptance`
   (`[head, ...findings.errors, ...findings.acceptance]`).
3. **Note 3, Decision 2 (3)**, line 17: "asks you a decision" → "asks you for a decision".
4. **Note 4** is in Open points below (D-092); note 5 needed no action.

Proof, from the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- `node --test test/doc-links.test.ts test/help.test.ts` (AC-1) → exit 0; tests 20, pass 20, fail 0.
- `node --test test/doc-sections.test.ts` → exit 0; tests 18, pass 18, fail 0: no text between a generated
  section's markers changed.
- `npx tsc --noEmit` (AC-4) → exit 0.
- `npx biome check --error-on-warnings test` (AC-5) → exit 0 ("Checked 224 files").
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0 ("Checked 46 files").
- AC-2's tests read neither `docs/jobs.md` nor any other file this round changed, so they were not run again; no test
  of `test/` or `src/` reads `docs/jobs.md` but `test/doc-links.test.ts` and `test/doc-sections.test.ts`
  (`git grep -l -F 'jobs.md' -- test src`: the others name the path only as a fixture string).

## What was done

1. **Change 1, the inventory's fixes** (`evidence/inventories/R-081.md` §1.2), each read again at HEAD:
   - **M1** `docs/commands.md` → Exit codes: the sentence on `limen land`'s confirm question in a terminal goes; land
     asks nothing (`src/job/landing.ts`, and the same file's `### Land and clean up` already says so).
   - **M2 / N2** `docs/commands.md` → Internal commands: the caller list names the GitHub poller's timer and
     `limen group status`, every caller the generated lines name.
   - **M3** T-18's words in `docs/commands.md`: "plant" ×4 (`plant inbox` → the project's summary, the checkout of
     the plant → the project's checkout, a plant → the project's limits file, a plant → a project), "pulse" ×2 →
     activity (the code's own word, `activity === "queued"`, `src/job/listing.ts`), "machine" ×2 → seat.
   - **M4 / N7**: the `## Acceptance` grammar is R-261's generated `acceptance` section; this ticket adds beside it, in
     `docs/jobs.md` → Ticket acceptance, where a worker's spawn, a review, a continuation, `limen group land` and a
     group member's task read the criteria, with `TICKET_NOT_PUBLISHED`, `TICKET_CHECK_FAILED`, `ACCEPTANCE_INVALID`
     and `SEVERAL_TICKETS` (`src/job/criteria.ts` `copiedCriteria`, `treeCriteria`, `taskTicket`,
     `continuedCriteria`; `src/job/spawning.ts` `taskCriteria`); in `docs/jobs.md` → The job record, the fields
     `ticket`, `criteria`, `criteriaCommit`, `carried` and `review` (`src/job/record.ts`, `src/job/verdict.ts`
     `Review`); in `docs/jobs.md` → How a job gets its ticket, the review task's tail (`Candidate commit: <sha>.`,
     the answer form, one line per asked Judgment and per carried `met`; `src/job/spawning.ts` `reviewTail`,
     `src/job/carry-over.ts` `carriedLine`); in `docs/commands.md` → Inspect jobs, the `criteria` and `review`
     blocks of `limen show` (`src/job/listing.ts` `criteriaText`, `reviewText`; `src/job/wake-text.ts`
     `verdictLine`); in `docs/commands.md` → Migrate a project, the `acceptance:` lines and their place in the
     report (`src/job/migration.ts` `acceptanceLines`, `reportLines`; `src/spec/tickets.ts` `untypedTickets`).
   - **M5 / N4** `docs/commands.md` → Inspect jobs: `limen diff` names Hunk as optional, found as `hunk` on PATH,
     with a Herdr tab, this terminal, `--watch` for a running job, the `git diff <base>...<branch>` line without Hunk
     or without Herdr and a terminal, and `HUNK_FAILED` (`src/integrations/hunk.ts` `showJobDiff`, `runHunk`).
   - **J1 / N8** `docs/jobs.md:17`: "or a merge" narrows to an owner-file branch, which lands through the owner
     channel's `land-owner`; the owner's questions come with `limen ask`.
   - **J2 / N8** `docs/jobs.md` → Neither state is approval: "or asks you" reads as the coordinator's own question,
     `limen ask --kind decision`.
   - **J3 / N11** `docs/jobs.md` → Ticket front matter: `ticket.no-touches` warns only while Picture is on and a map
     exists (`src/picture/picture-model.ts` `checkTickets`, called by `src/spec/ticket-check.ts:306` only with a map
     and its places).
   - **J4** T-18's words in `docs/jobs.md`: "plant" ×4, "pulse" ×1 → activity, "machine" ×5 (the seat's CPUs and
     memory, the seat's reading, all the seat's cores).
   - **J5 / Change 5** `docs/jobs.md:7`: the GIF is the relative link `limen.gif`, the tree's `docs/limen.gif`.
   - **G1** `docs/groups.md`: "cabinet" ×11 → the group registry, the code's name for `.limen/groups/<id>/`
     (`src/job/group-registry.ts:1`), and the jobs folder by its plain name.
   - **H1** `docs/herdr-status.md`: `Needs a decision` → `Failed or stopped with unlanded commits`
     (`src/project/summary.ts` `projectStatus`).
   - **H2** `docs/herdr-status.md`: the section "Candidate awaiting the owner is not landed work" becomes "A candidate
     is not landed work": a candidate waits for land's conditions and the coordinator's land, and for the owner only on
     an owner-file branch; an owner's decision is the coordinator's `limen ask --kind decision`.
   - **H3** `docs/herdr-status.md`: "plant" ×2 → project; "state machine" rephrased, so the file holds no "machine".
   - **P1** `docs/picture.md:24`: the project keeps its project node's body as `project.description`
     (`src/picture/picture-model.ts` `projectModel`).
   - **N10** `docs/commands.md` → Research questions: the coordinator settles open divergences itself, asks only a
     true tie with `limen ask --kind decision`, writes the settlement in the ticket that applies it, and Limen keeps no
     other record (the wake's command, `src/project/project-wake.ts` `SETTLE`; `QuestionRecord` of
     `src/research/requests.ts` has no settlement field, and no command records one).
2. **Change 1, ticket Decision 1** (R-261's review note 1): the per-class list after `exit-codes` drops every code the
   `refusals` section lists: the `refused` and `usage` bullets go, and `LOCK_TIMEOUT`, `STATE_CHANGED` and
   `SYSTEM_FAILED` leave the other bullets. What no other sentence said moves to the one place that says it: the
   60-second wait and the message of `LOCK_TIMEOUT` (`src/lock.ts` `WAIT_MS`, `timedOut`) to the paragraph on change
   commands; `SYSTEM_FAILED`'s message to the `code` bullet; `ROLE_UNKNOWN` and `ENGINE_UNKNOWN`
   (`src/runtime/roles.ts:125`, `src/runtime/engine.ts:59`) to Start and continue jobs; `BAD_PORT`
   (`src/picture/picture-serve.ts:31`) to Map check and job activity; `BAD_NONCE` and `BAD_ANSWER`
   (`src/integrations/github-claims.ts:100`, `:196`) to GitHub comments; `GITHUB_BOUND` (`:749`) to GitHub. The
   `failed` row of `docs/jobs.md` → Job states no longer lists every kind: it keeps what the `failure-kinds` section
   does not say (a signal's detail, `engine-error` for a refused Pi event and its precedence, every cause and the
   detail of `launch`, how `read-only-violation` compares, the reset time of `quota`).
3. **Change 2**: no T-18 old word stands in the five files but `keeper` twice in `docs/commands.md`, each an old name
   the code still recognises: the cut roles' prompt copies that the drop of leftovers deletes (`ROLE_COPIES`,
   `src/project/leftovers.ts`) and "an older keeper job"'s branch, the ticket's own example. The registry's generated
   line `Seat: all projects on this machine` stays (below, Open points).
4. **Change 3**: `templates/modules/group/manual.md:8` ends "Details: `docs/groups.md` of the Limen package."
   `node --test test/rewrite-references.ts` rewrote the reference files (124 tests pass) and changed none: no
   reference file holds the group module's text, so `git diff test/runtime/context-message/` is empty; the budget
   test with every module on passes with the four words.
5. **Change 4**: the docs stay a reference, one line per paragraph where they were; no guide is added.
6. **Change 6**: `test/doc-links.test.ts` (new) with its helper `test/doc-links.ts` (new): every relative link and
   `#anchor` of the Markdown files of `docs/` that git knows resolves, a path to a file or folder of the tree, an
   anchor to a heading as GitHub writes it (`headingAnchors`, `src/spec/ticket-rules.ts`); a fixture test names a
   missing file, a missing heading, a path outside the tree and an anchor of a file that is no Markdown, and skips
   fenced code, inline code and URLs. The one broken link, `docs/setup.md:558` (R-263's file), is fixed at its link
   alone: `groups.md#prepare-and-start` → `groups.md#start`.
7. **Beyond the inventory**, in the same files: every sentence that said a removed command or flag "exits 2 and
   names" its replacement now says what the code does since R-085 (an unknown command, `UNKNOWN_COMMAND`, or an
   unknown flag, `BAD_ARGUMENT`, exit 2, `src/main.ts:179`, `:189`; `src/project/removed-names.ts`): `limen jobs`,
   `limen queue`, `limen watch`/`unwatch` and `steer --running`, `limen prune`/`close`, `ticket new --lane`,
   `board --write` and `limen sweep` in `docs/commands.md`; `limen prune` and `limen rule` in `docs/jobs.md`; `group
   start --team` (`REMOVED`, a code the code no longer has) in `docs/groups.md`. `docs/groups.md` no longer names the
   removed `watch` among a member's actions (three places). Checked by running `bin/limen` with `queue`, `jobs x`,
   `board --write`, `steer --running` and `ticket new --lane` in an empty temporary folder: each ends with
   `UNKNOWN_COMMAND` and `limen --help`, or `BAD_ARGUMENT` and `limen <command> --help`.

## Proof

- AC-1 `node --test test/doc-links.test.ts test/help.test.ts` → exit 0; tests 20, pass 20, fail 0.
- AC-2 `node --test test/runtime/context-message.test.ts test/cli/continue.test.ts test/structure.test.ts` → tests 254,
  pass 254, fail 0 (237 s).
- AC-3 `git grep -n -i -F 'overment' -- docs/commands.md docs/jobs.md docs/groups.md docs/picture.md docs/herdr-status.md`
  → exit 1, no match.
- AC-4 `npx tsc --noEmit` → exit 0.
- AC-5 `npx biome check --error-on-warnings test` → exit 0 ("Checked 224 files").
- `node --test test/doc-sections.test.ts test/templates.test.ts` (with AC-1's files: 55 tests) → pass 55, fail 0; no
  text between a `<!-- <name>:begin -->` and its end marker was changed.
- `node --test test/rewrite-references.ts` → tests 124, pass 124; no reference file changed.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The full gate and `fails-before.mjs` are the main session's (D-161 (a)). The main session's gate after round 1:
  `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-262.gate` → exit 0, tests 4635, pass 4635;
  the tools' tests 873, pass 873; after round 2 the same → exit 0, 4635/4635, tools 873/873.
- Review: FAIL in round 1 (one blocking sentence, Decision 2), PASS in round 2 (`review.md`).

## The test that failed before the change

`node --test test/doc-links.test.ts`, with the new test and helper and every doc as at HEAD:

```text
✖ D-282: every relative link and anchor in the Markdown files of docs/ resolves (115.27889ms)
✔ the link check names a missing file, a missing heading and a path outside the tree, and skips code and URLs (1.012938ms)
ℹ tests 2
ℹ pass 1
ℹ fail 1
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + [
  +   'docs/setup.md:558: groups.md#prepare-and-start: #prepare-and-start is no heading of docs/groups.md'
  + ]
  - []
```

It fails for the expected reason: a link of `docs/` names a heading that `docs/groups.md` does not hold. The fixture
test passes at HEAD too, since its checker is the new helper; the failure at the start commit is the real broken link.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-262.fails` → exit 0 at `dd078b91` with this ticket's tests: tests 2, pass 1, fail 1.
"D-282: every relative link and anchor in the Markdown files of docs/ resolves" fails on the start commit's broken link
(`docs/setup.md`: `groups.md#prepare-and-start`); the fixture test of the checker passes at HEAD too, as the
implementer's run shows.

## Deviations from the ticket

1. Item 7 above (removed names, `watch`, `REMOVED`) is beyond the inventory's list; each is a false sentence of these
   files, read against the code at HEAD.
2. Decision 1: the meanings of codes that the `refusals` section lists and no other sentence described moved into the
   section of their command rather than being lost; the examples `TICKET_NOT_AT_BASE`, `BRANCH_LIVE_JOB`,
   `NO_ACTIVE_TICKET`, `BAD_DURATION` and `REVIEW_NEEDS_BRANCH`, which carried no meaning, were dropped.
3. The link check lives in a helper, `test/doc-links.ts`, beside its test, so the test file sits at its subject
   (T-29 (1); `test/structure.test.ts` `placed`, as `test/final-line.ts` and `test/snapshot.ts`); it reads the
   anchors with `headingAnchors` of `src/spec/ticket-rules.ts`, GitHub's rule with fenced code skipped and `-1` for a
   second heading of the same words (T-25), not the shorter `anchor` of `test/bin/limen-group-fixture.test.ts:152`.
   It checks the Markdown files of `docs/` only; R-081 adds the three root files.
4. `docs/herdr-status.md` keeps its hard-wrapped lines, as it has them today (item 10: no rewrapping); its edited
   paragraphs keep that wrapping.

## Fixes the code no longer supports, or that another part made

- M4's "the `## Acceptance` grammar is written only in the ticket template's comment": R-261's generated `acceptance`
  section of `docs/jobs.md` holds it now, so N7's grammar needs no hand copy.
- M3's "keeper" at `:27`, the `REMOVED` bullet: R-085 removed it.
- J4's "plant" in the `### Limits` table (`:225-228` at `f3e37a0c`): no longer there at HEAD; the one left, the
  paragraph label "Plant limits.", is fixed.

## Unmeasured

None needs a `## Measurement` ID: the docs ship in the package and reach the seat with the next deployment, and the
coordinator's group module text grows by four words, inside M-13's budget test, which passes.

## Open points

- Review round 2, note 1: the link pattern of `test/doc-links.ts` skips the outer target of a linked image
  (`[![b](a.gif)](missing.md)` gives only `a.gif`); no file of `docs/` holds one today. R-081, which adds the three
  root files to the check, takes it (its `## Decisions`).

- `src/registry.ts:130` gives the help's seat group the header `Seat: all projects on this machine`, which the
  generated `registry:public` section of `docs/commands.md` holds; T-18 retires "machine" for the seat, but the help
  text is R-065's and R-085's (this ticket's Out of scope) and T-19 quotes the header in those words.
- The inventory's check of these files was a sample (§8 1); this ticket read again the sentences it changed and the
  ones next to them, not every sentence of the five files.
- Review round 1, note 4 (observed; D-092): the fixture test checks four kinds of broken link and three kinds of
  skipped text in one `deepEqual` (`test/doc-links.test.ts:29-52`), so its name does not say which case broke. It
  stays one test: it has one function under test, `brokenLinks` (T-29 (3)), and on a failure the `deepEqual` diff names
  the case that broke by its link and its reason.
