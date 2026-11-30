<!-- PL: Ticket R-118 (A-006, D-110, D-146 (4)): strażnik `main` gubi odrzuconą wysyłkę `deleted`, gdy kolejny
przebieg znów widzi `main` (plik `.deleted` znika), i odrzuconą `unwatched`, gdy przebieg znów dosięga zdalnego repo.
Stan usunięcia albo serii porażek zostaje w folderze stanu, dopóki rejestr wysłanych zdarzeń alertów nie ma klucza tego
wystąpienia; plik `.deleted` niesie też trzymany tip. Stan: napisany 30.11 przy `8b4a2b3`, do realizacji przez
`rebuild-implementer`. -->

# R-118 The `main` watcher keeps a refused `deleted` or `unwatched` send until it is sent

## Problem

D-110 (1): the watcher alerts "the phone on a forced update or a deletion of `main`". D-146 (`plan.md` →
`## Decisions`, gate 5.4, Adrian: "zgodnie z rekomendacjami") (4): "a fix ticket, R-118: a refused `deleted` or
`unwatched` send stays in the watch's state folder until it is sent, which amends R-106 Decision 8 (3) and Decision 9
F1", and (8): R-115–R-119 come first in stage 5. Its source, R-106 `outcome.md` → Open point 8: "a refused `deleted`
send is lost once a run sees `main` again (the `.deleted` file is removed), and a refused `unwatched` once a run reaches
the remote; the run's exit 3 in the journal is then the only trace". R-106 Decision 8 (3): "A refused send rings again
next run: each run raises `forced` for every kept `refs/watch/forced/*` ref and `deleted` and `unwatched` from the
current state, and the alerts' record of what was sent leaves out what was sent". Decision 9 F1: the deletion's start
is "kept in the state folder beside `<project>.failures` and cleared when `main` is seen again"; the keys are
`<project>/main/<deletion start, UTC>/deleted` and (Decision 8 (2)) `<project>/main/<streak start, UTC>/unwatched`.
Question 4 of `evidence/gate-5.4-placement.md`: "a deletion undone before its send went out is still one the phone
never hears of". T-25 (1): one rule for the key of a `main` event; T-28 (4): a test that fails before the change.

Facts at `8b4a2b3`:
1. `watchProject` (`seat/main-watch.ts:314-352`) reads the streak (`<project>.failures`, `readStreak`, `:558`) and the
   deletion's start (`<project>.deleted`, `readDeletion`, `:582`); on a remote out of reach it counts the failure
   (`countFailure`, `:572`) and raises `unwatched` from 15 runs on; on a reached remote it removes `.failures`
   (`:338`); on a gone `main` with a held tip it raises `deleted` with the kept or a new start (`startDeletion`,
   `:595`) and the held tip; on a seen `main` it removes `.deleted` (`:345`). `.deleted` holds the start alone.
2. `alertRun` (`seat/alerts.ts:247-278`) calls `watchMain` (`:273`) before `sendMainEvents` (`:303-309`), which sends
   through `sendNew` (`:280-295`) each event whose key the record of what was sent (`sender.known`, saved in `reported`)
   lacks; `mainAlert` (`:311-327`) builds the key `<project>/main/<at>/<kind>`.
3. Tests: `test/seat/main-watch.test.ts:249-267` and `:269-289` (a refused `forced` and `deleted` line go out at the
   next run while the condition lasts). `docs/seat/README.md:47`: the start of the deletion "is kept in
   `main/<project>.deleted` until a run sees `main` again".

## Change

1. `seat/main-watch.ts`: `WatchInput` gains `sent`, a function that says whether the alerts' record of what was sent
   holds a `main` event; `watchProject` removes `.deleted` when `main` is seen again, and `.failures` when the remote is
   reached, only once `sent` holds the event that state raised (a deletion with a held tip; a streak of 15 runs or more),
   and until then raises that event again in every run, under its kept start and, for `deleted`, its kept tip. A streak
   that never rang is removed as today. `.deleted` holds the start and the held tip at the deletion (`<start> <tip>`); a
   file with the start alone, written before this ticket, reads with the copy's held tip as today. The comments say it
   and cite D-146 (4).
2. `seat/alerts.ts`: `alertRun` passes `sent`, built from `mainAlert`'s key and `sender.known`, so the key has one rule
   (T-25 (1)).
3. `test/seat/main-watch.test.ts`, each failing at `HEAD`: a `deleted` line ntfy refused, then `main` pushed again at
   the held tip, goes out at the next run with the deletion's start and the old tip, and a run after it sends nothing
   and has removed `.deleted`; an `unwatched` line ntfy refused, then the remote reached, goes out at the next run under
   the streak's start, and a run after it sends nothing and has removed `.failures`; a `.deleted` holding a start alone
   reads as before (passes at `HEAD` too).
4. `docs/seat/README.md:47` and the sentence on a failed send (`:29`) say that a deletion's or a streak's state stays
   until its line was sent.

## Out of scope

- `forced`: its kept refs already raise it until it is sent (fact 3).
- The record of what was sent (`reported`) and its format.

## Acceptance

- AC-1: `node --test test/seat/main-watch.test.ts` → exit 0.
- AC-2: `node --test test/seat/alerts.test.ts` → exit 0.
- AC-3: `git grep -q 'D-146 (4)' -- seat/main-watch.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-118.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-118.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): a `deleted` or `unwatched` occurrence is cleared only after its key is in the record of what was
  sent; the key is built in one place; an older `.deleted` file reads; the docs say what the code does.

## Migration

None needed: an older `.deleted` (the start alone) still reads (Change 1, with a test); the next deletion writes the new
form.

## Risk

- A line that ntfy never takes rings at every run until it does, as `forced` does today; the journal names each failed
  send.

## Rollback

`git revert $(git log --format=%H --grep='^R-118:' adrian-rebuild --)`. An older release that reads a `.deleted` in the
new form fails that project's watch with its own message (`readDeletion`, `seat/main-watch.ts:582-592`: "holds no start
of a deletion; remove it, and a deletion still seen rings again"), so a rollback of the seat also removes each
`main/<project>.deleted` of the alerts' state folder (root, by that message).

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-146 (4), not a night default):
1. The watch asks the alerts' record through a function the alerts pass, rather than reading `reported` itself, so the
   key and the record stay the alerts' (T-25 (1)).
2. `.deleted` keeps the tip, since after `main` is seen again the held tip may have moved and the line names the tip
   of the deletion (D-117 (5)).
