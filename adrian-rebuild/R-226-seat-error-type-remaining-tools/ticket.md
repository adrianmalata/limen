<!-- PL: Ticket R-226 (etap 9, trzecia z siedemnastu części R-082 według D-269): pozostałe narzędzia seata (alerty,
egress, instalacja silnika, kanał właściciela, konto badań) rzucają błąd Limena według reguł R-225, a `SeatFailure`
znika razem z gałęzią renderera, która go pokazywała. Zwykłe `Error` seata dostają klasę: dane z pliku innego konta
to błąd środowiska, a niezmiennik kodu to błąd wewnętrzny ze stosem. Narzędzie startu typuje dwa odczyty, które
jeszcze kończyły się wyjściem 5. Stan: napisany 15.12 przy `e2f7d7f3`, zamknięty 16.12 w nocy D-273 po dwóch rundach
recenzji (Decision 2: poprawki rundy 1). -->

# R-226 The other seat tools fail with Limen's error type, and `SeatFailure` goes
Vision: V-7

## Problem

- T-01 (`taste.md`), Rule: "one error type"; T-02: "The exit code is the class; the detail is the last stderr line, a
  JSON object with `class`, `code` and `next`"; "5 internal error: an unexpected exception, with the stack in the log".
- D-269, quoted from `plan.md`: (1) the inventory's R-225–R-239 "with its titles, scopes and dependencies, each also
  on R-240"; (4) (a) "a seat tool fails with Limen's error type, with class, code, message and a `next` that is a
  Limen command or `null` (D-046 (1)); a step that is no Limen command joins the message, as the step of
  `countedRecord` (`src/job/rounds.ts`) does, and the tool's entry prints the message and T-02's final JSON line";
  (5) "The inventory's technical choices §4 1–9 stand as recommended".
- `evidence/inventories/R-082.md` §7, row R-226: scope `seat/alerts.ts`, `egress.ts`, `engine-setup.ts`,
  `owner-channel.ts`, `research-account.ts`, `tool-outcome.ts`, "seat's 15 `throw new Error(`"; note N5 (the rest).
  §4 item 3: "Internal invariants … become `TypeError` or class `internal`, not refusals."
- The notes of `## Tickets` this ticket takes:
  - N5, `plan.md:5134`: "the seat tools fail with their own `SeatFailure` (`seat/tool-outcome.ts`), a second error type
    beside Limen's; R-082 merges it into Limen's error type". R-225 took its first half.
  - R-226's note (R-225 `outcome.md` → Open point 1), `plan.md:5945`: "in the start tool (`seat/coordinator.ts`),
    `namedRoot`'s `realpathSync` and `checkAccount`'s `statSync` let a system error other than a missing path end as an
    internal error (exit 5 …); R-226 … types both reads through `unreadablePath` (`seat/tool-outcome.ts`), with a test
    each that fails before it."
- R-225 (`e2f7d7f3`) set the rules this ticket applies: `adrian-rebuild/R-225-seat-error-type-start-setup-deploy/
  ticket.md` → Decision 1 (one renderer, `failureOutcome` of `seat/tool-outcome.ts`, a `SeatFailure` branch "until
  R-226") and Decision 2 (a site's class from its exit code; its code kept, reused from `src/` for the same failure, or
  named after the failure and shared across the seat files; the message without a code at its start and with the step
  joined after `; `; `next` only a step that is exactly a Limen command, else `null`); its `outcome.md` → Codes and their
  sites lists the codes the seat files use now (`PATH_UNREADABLE`, `ACCOUNT_MISSING`, `STEP_FAILED`, `CHECK_FAILED`,
  `MISSING_TOOL`, `BAD_ARGUMENT`, …).
- At `e2f7d7f3`:
  - `new SeatFailure` stands 128 times: `alerts.ts` 24, `egress.ts` 10, `engine-setup.ts` 25, `owner-channel.ts` 56,
    `research-account.ts` 13; `seat/tool-outcome.ts:15-24` defines the class and `failureOutcome` (`:36-47`) renders it as
    `<message>\nnext: <next>\n`; the five tools' entry points already call `failureOutcome` (`alerts.ts:386`,
    `egress.ts:316`, `engine-setup.ts:184`, `owner-channel.ts:207`, `research-account.ts:165`).
  - Sixteen plain errors stand in `seat/` (`git grep -n 'new Error(' -- seat`), which the renderer ends as `INTERNAL`
    (exit 5): invariants of the tool's own code, `alerts.ts:500`, `:529`, `:668`, `:979`, `:1054` (an event list
    without the event a step needs), `egress.ts:119`, `:156`, `:270` and `units.ts:55`, `:141`, `:297` (a uid or an
    account name that the callers checked before); deploy's wrap of an unexpected failure after the checkout
    (`deploy.ts:411`, `return new Error(…, { cause })`); and data of files another account writes, the research
    spool's, `research-account.ts:535`, `:545`, `:625` (a queued request, a collected run or a hand-off that does not
    read, with the reader's `why`) and `:668` (a queued request without a route for a run).
  - `failureOutcome`'s branch for a `LimenError` prints its message and the final line, with no stack for class
    `internal`; `src/main.ts:38-46` prints the stack of an internal failure's origin before the final line.
  - Tests of the five tools assert the old two lines in `test/seat/egress.test.ts` (7 lines holding `next:`) and
    `test/seat/owner-channel.test.ts` (2); the others assert exit codes and message words.

## Change

1. **The five files throw Limen's error type.** Every `new SeatFailure` of `alerts.ts`, `egress.ts`,
   `engine-setup.ts`, `owner-channel.ts` and `research-account.ts` becomes a `LimenError` by R-225's Decision 2: the
   class from the exit code, a code that names the failure (one R-225 named, or one of `src/`, for the same failure),
   the message without a code at its start and with its step joined after `; `, `next` only a Limen command with its
   values. Where a function of these files tests `instanceof SeatFailure` or rewraps one, it does so for `LimenError`.
2. **`SeatFailure` goes.** `seat/tool-outcome.ts` loses the class and `failureOutcome`'s branch for it; its header
   says that every seat tool fails with Limen's error type. No file of the repository names `SeatFailure`.
3. **The plain errors of `seat/` get a class** (Decision 1):
   - the research spool's four (`research-account.ts:535`, `:545`, `:625`, `:668`) end as `BAD_DATA` (class
     `environment`, the code `src/` gives a file that does not read), naming the file and the reader's `why`, with the
     step that sets the entry aside, joined to the message;
   - the invariants of `alerts.ts`, `egress.ts` and `units.ts`, and deploy's wrap at `deploy.ts:411`, become
     `LimenError`s of class `internal`, code `INTERNAL`, keeping the cause where there is one.
   `failureOutcome` prints, for a Limen error of class `internal`, the stack of its cause when it has one, else its
   own, after the message and before the final line, as `src/main.ts` does. `git grep -n 'new Error(' -- seat` finds
   none afterwards.
4. **The start tool's two reads** (R-226's note): a system error of `namedRoot`'s `realpathSync` other than a missing
   path, and of `checkAccount`'s `statSync`, end with `PATH_UNREADABLE` through `unreadablePath` (exit 4), naming the
   path, with the start's step.
5. **Tests.** Every test of the five tools and of `seat/units.ts` that asserts a failure's exit code reads its final
   line through `test/final-line.ts` and asserts the code, as R-225's tests do; the `next:` lines go. New tests, each
   failing at `e2f7d7f3`:
   - for each of the five tools, one failure of its own ends with the final line whose class matches the exit code
     and whose `code` is the site's;
   - a research spool entry that does not read (a queued request the reader refuses) ends the research tool with exit
     4, `BAD_DATA`, naming the file;
   - the start tool with a project folder whose `realpathSync` fails with `EACCES`, and one whose `statSync` in
     `checkAccount` fails so, each exit 4 with `PATH_UNREADABLE` naming the path;
   - an internal invariant of one tool (an `INTERNAL` Limen error) ends with exit 5, the message, a stack and the
     final line of class `internal`.
6. **Docs.** A line of `docs/seat/README.md` or `docs/setup.md` that states an exit these changes move (the research
   spool's damaged entry from 5 to 4, the start tool's two reads from 5 to 4) says the new one.
7. The ratchets of `test/structure.test.ts` stay equal to their counts: a site this ticket removes lowers its
   baseline in this commit (R-240 Change 1, 2); a site it adds is a defect.

## Out of scope

- The patterns and constants of N10 and N12 in the seat files (R-227) and the walks of root ownership (R-228).
- A final line on a seat tool's success (R-225 → Out of scope).
- `seat/egress-proxy.ts`, which sets its own exit codes as a long-running service and throws no `SeatFailure`.

## Acceptance

- AC-1: `node --test test/seat/alerts.test.ts test/seat/egress.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/seat/research-account.test.ts test/seat/units.test.ts test/seat/coordinator.test.ts test/seat/deploy.test.ts test/seat/accounts.test.ts` → exit 0.
- AC-2: `git grep -n -e SeatFailure -- seat src hook bin test docs` → exit 1.
- AC-3: `git grep -n -e 'new Error(' -- seat` → exit 1.
- AC-4: `node --test test/structure.test.ts test/registry.test.ts test/final-line.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings seat test/seat` → exit 0.
- AC-7 (judgment): every new test of Change 5 fails at `e2f7d7f3` (the main session's `fails-before.mjs` run in
  `outcome.md` → `## Fails before`); every code the five files throw follows R-225's Decision 2 and stands in
  `outcome.md`'s table with its sites; no step that is a Limen command with its values sits in a message, and no prose
  sits in `next`.

## Migration

None: no file on disk changes. The five tools' failure text changes as R-225's did (the `next:` line becomes the step
at the message's end and the final line); the research tool's damaged spool entry and the start tool's two failed
reads move from exit 5 to exit 4.

## Risk

- The owner channel's 56 sites are the most; a step that names the owner's `land-owner` or a root command stays in
  the message, never in `next`.
- A class `internal` error now prints a stack: a message that held the whole explanation keeps it on its first line.

## Rollback

`git revert $(git log --format=%H --grep='^R-226:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-121` under D-183 and D-186, from the inventory's §4 item 3 and T-02): a plain
   error of `seat/` that reports data another account writes (the research spool's entries, written by the agents'
   account and read by root's service) is the environment's failure, `BAD_DATA` as `src/` names a record that does
   not read, so a damaged entry rings as one and names its file; an invariant that the tool's own earlier checks
   guarantee is a bug, class `internal`, with its stack in the output (T-02's class 5). `INTERNAL` as a `LimenError`,
   not a `TypeError`, so the one error type holds the class and the renderer prints the stack for it as `src/main.ts`
   does. Rejected: (a) the plain errors left as they are, which the renderer already ends as `INTERNAL`, but which
   keep a second way to fail in the seat files and end a damaged spool entry as a bug; (b) `TypeError` for the
   invariants, a name that says a wrong type where the code means a broken assumption.
2. 2026-12-16 (night run of D-273; review round 1, `review.md`, findings to fix by protocol step 6): a fresh
   implementer makes these fixes in round 2, each new or changed test failing at `e2f7d7f3` where it checks a changed
   behaviour; no behaviour of round 1 changes but (4)'s message words.
   - (1) Note 3: the doc comment of `refuseVisibleRoots` (`seat/research-account.ts:305`) is wrapped within 120
     columns (T-27).
   - (2) Note 2: a test in `test/seat/deploy.test.ts`: a Limen error of class `internal` thrown after the checkout ends
     the deployment with exit 5 and the final line `INTERNAL`, the checkout's state lines in the message, and the error
     kept as its cause (at `e2f7d7f3` it ends with class environment, exit 4). Through the tool's entry or the fakes the
     deploy tests already use; if no input reaches that branch without a new seam, the smallest seam, recorded as a
     deviation.
   - (3) Note 5 (T-29 (1), (3)): the renderer's part of the `INTERNAL` test, `failureOutcome` of a class `internal`
     Limen error printing the message, the stack (its cause's when it has one, else its own) and the final line with
     exit 5, moves to a new `test/seat/tool-outcome.test.ts`, opening with one line on what it tests (T-29 (5));
     `test/seat/egress.test.ts` keeps only that `egressRules(0)` throws an `INTERNAL` Limen error with the invariant's
     message.
   - (4) Note 4 (T-25 (1)): the placement of the seat's system units, the `systemd-analyze verify` verifier built from
     the tool's runner and the rewrap of `placeUnitFiles`' failure (its code kept, class environment, the failure as
     its cause, the tool's step joined to the message), becomes one function in one module, which the five tools call:
     `seat/alerts.ts`, `seat/egress.ts`, `seat/github-setup.ts`, `seat/owner-channel.ts` and
     `seat/research-account.ts`. The implementer places it by T-25 (1) (the module that owns the seat's units, or
     beside `placeUnitFiles`) and names it; egress's message takes the shared form, its tests the new words. Its test
     sits in the module's mirror, unless the five tools' tests already cover each of its paths.
   - (5) The main session's finding (T-25 (2)): the choice of the worst failure by class, first among equals, in
     `runFailure` (`src/runtime/sweeping.ts`) and `scanFailure` (`seat/research-account.ts`), becomes one function of
     `src/outcome.ts`, beside `failureOf` and `EXIT_CODES`, which both call; no behaviour changes, so no new test is
     required for it beyond the module's own unit test if the implementer adds one.
   - `outcome.md` is updated: What was done, the codes table's line numbers, Deviations and Proof for round 2.
     Unchanged with reasons in `review.md`: note 1, and note 4's `unreadRecord` and `withEngineStep`.
