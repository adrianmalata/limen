<!-- PL: Ticket R-124 (A-006, D-110, D-146 (4), D-168): po R-118 obserwator `main` gubi alert drugiego usunięcia
`main` (albo drugiej serii nieudanych przebiegów), gdy pierwsze ma linię wysłaną z opóźnieniem, a `main` znika znowu
przed następnym przebiegiem. Stan, którego linia czeka na wysłanie, dostaje przy powrocie `main` znacznik `ended`, a
późniejsze usunięcie zaczyna własne wystąpienie. Wystąpienie, które zaczyna się i kończy, zanim ntfy przyjmie tę
linię, łączy się z nią (D-171), a seria porażek liczy przebiegi dopiero po jej wysłaniu (D-172). Stan:
zaimplementowany 1.12; AC-5, `## Risk` i Change 1 poprawione po rundzie 1 recenzji. -->

# R-124 A watcher state that a run saw end starts a new occurrence when `main` goes again

## Problem

A-006 (`audit.md`), Decision `fix`; D-110 (`plan.md` → `## Decisions`) (1): Adrian's phone rings on a forced update or a
deletion of `main`. D-146 (4) and R-118: a refused `deleted` or `unwatched` send stays in the watch's state folder until
it is sent. D-168 (2026-12-01, Adrian: "zgodnie z rekomendacjami", Q-122 option 1): R-118's Open point 1 gets this fix
ticket. Gate 2's A-066: the bell is the only escalation path.

R-118 `outcome.md` → Open point 1, quoted: "Until a kept state's line was sent, `main` gone again, or the remote out of
reach again, counts as the same occurrence. A gone `main` raises the kept deletion (`seat/main-watch.ts:356-357`). A
failed run adds to the kept count (`:347`, `countFailure`). Only a run that sees `main` or reaches the remote calls
`endState` (`:353`, `:362`). So a narrow sequence still loses one line: 1. A deletion's line is refused. 2. `main` comes
back, and that run sends the line late. 3. `main` is deleted again before the next run. The second deletion then raises
the first one's key. That key is already in `reported`, so nothing is sent until a run sees `main` again. A run of
failures that starts right after a late `unwatched` send behaves the same way". The reviewer confirmed it (R-118
`review.md`, round 1, note 1).

T-01: a failure is named; T-25 (1): one module for a policy; T-28 (4): a change of mechanism starts with a test that
fails before it; T-29: one reason per test.

Facts at `40638dc` (`seat/main-watch.ts`):
1. `watchProject` (`:334-368`) reads the two states (`readStreak(copy.failures)`, `readDeletion(copy.deleted)`), then:
   an unreachable remote counts a failure and raises the kept deletion (`:346-351`); otherwise `endState` ends the
   failure count (`:353`), and a gone `main` raises the kept deletion or starts a new one (`:354-360`), while a seen
   `main` ends the deletion (`:362`).
2. `endState` (`:397-412`) removes a state once `sent` holds its event, else keeps it and returns its unsent event.
3. `.failures` holds `<runs> <ISO time of the first>` (`readStreak`, `:618-630`; `countFailure`, `:632-636`);
   `.deleted` holds `<ISO start> <tip>`, or the start alone as an older release wrote it (`readDeletion`, `:643-659`);
   both readers refuse any further word.
4. A deletion's event is keyed by its start (R-106 Decision 9), so a second deletion that reuses the first's state
   raises the first's key.

## Change

1. `seat/main-watch.ts`: a run that sees `main` (for `.deleted`) or reaches the remote (for `.failures`) while the
   kept state's event is unsent writes that state back with a third word `ended`; it stays and raises its event until
   it is sent, as at `HEAD`. A run in which `main` is gone (for `.deleted`) or the remote cannot be reached (for
   `.failures`) with an ended state: when its event is sent, the state is removed and a new occurrence starts in this
   run (a deletion with this run's time and the held tip; a count of one failed run since now) and raises its own
   event; when it is still unsent, the ended state raises it again, and the new occurrence starts on the first such
   run after it is sent (its start is then that run's time; D-172: a run of failures counts only its failed runs after that line was sent). A state without the third word, in
   either older form, reads as not ended. The doc comments of `watchProject`, `endState` and the two readers name the
   new form.
2. `test/seat/main-watch.test.ts`: (a) the sequence of R-118's Open point 1 for a deletion: a refused `deleted` line,
   a run that sees `main` and sends it late, `main` gone again before the next run, so that run sends a second
   `deleted` line with its own start; (b) the same for a run of failures and `unwatched`; (c) an ended state whose
   line is still unsent when `main` goes again raises its own event and starts no second one until it is sent; (d)
   a `.deleted` and a `.failures` in the older forms read as not ended. (a) and (b) fail at `HEAD`.
3. `docs/` where the watcher's states are described (if a page names `.deleted` or `.failures`): the third word.

## Out of scope

- The forced-update events and the copy's held tips.
- The alerts' record of what was sent (`input.sent`).

## Acceptance

- AC-1: `node --test test/seat/main-watch.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-124.fails
  test/seat/main-watch.test.ts` → exit 0, its run in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-124.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): as amended by D-171 and D-172, every occurrence gets its own line unless it is folded into the line
  of the ended occurrence before it: a deletion folds when no run after that line was sent sees `main` gone; a run of
  failures counts only its failed runs after that line was sent, so it folds when fewer than 15 follow; a state's
  event is raised until it is sent; the older forms read as not ended.

## Migration

The readers take the older forms (two words, and `.deleted`'s start alone) as not ended, tested by Change 2 (d) on
fixture files; no script, since a state ends by itself at the next run that sees `main` or reaches the remote.

## Risk

- When an ended state's line is refused again while `main` is gone again, the new deletion's start is the first run
  after that line is sent, later than the deletion itself; its line goes out when `main` is still gone at that run,
  and otherwise the deletion folds (next bullet).
- A deletion (or run of failures) that no run after the ended state's line was sent sees has no line of its own: that
  line stands for it (D-171, D-172). This covers one that both starts and ends while the line is refused, and a
  deletion seen gone only up to the run that sends the line; the first line still reaches the phone.
- A run of failures that starts while the ended count's line is refused counts only its failed runs after that line
  was sent, so with fewer than 15 of them it has no line of its own (D-172). When that line goes out in a failed run, it
  reaches the phone while this run of failures is on.

## Rollback

`git revert $(git log --format=%H --grep='^R-124:' adrian-rebuild --)`; a state written with `ended` is then refused by
the older reader with its line ("remove it, and a deletion still seen rings again"), so remove such files by hand
after a rollback.

## Decisions

Settled when the ticket was written (2026-12-01, by day; the main session's reading of D-168, not a night default):
1. One state per file, with a third word `ended`, instead of a line per occurrence or a second file: a new occurrence
   waits until the ended one's line is sent, so the file never has to hold two, and the readers change by one word.

2. 2026-12-01, D-171 (Adrian: "zgodnie z rekomendacją", Q-125 option 1), after review round 1's blocking finding (a
   reply `review-verdict.mjs` rejected for its form; `review.md`): AC-5 promised more than Decision 1 gives. An
   occurrence that both starts and ends while the line of the ended state before it is still refused is folded into
   that line, which then means "`main` gone at least once since the last line that reached the phone"; AC-5 and
   `## Risk` say so, and `docs/seat/README.md` names it. No code change; the review runs again on this ticket.
3. 2026-12-01, D-172 (Adrian: "zgodnie z rekomendacją", Q-126 option 1), after the run-again review's blocking finding
   (a run of failures that starts while the ended count's line is refused and outlasts the send loses its runs before
   it; `review.md`): a run of failures counts only its failed runs after that line was sent, and a deletion lasts until
   the send when a run after it sees `main` gone; a shorter occurrence is folded into the line, which reaches the phone
   while it is on. AC-5, `## Risk`, Change 1 and `docs/seat/README.md` say so; no code change.
