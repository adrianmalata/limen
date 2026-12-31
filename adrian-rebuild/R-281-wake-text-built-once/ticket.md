<!-- PL: Ticket R-281 (etap 11, a1.1.2, znalezisko A-128, D-315): hak koordynatora układa tekst czekającego powiadomienia
od nowa co pół sekundy i czyta przy tym rekordy wszystkich jobów, więc kilka czekających powiadomień zapycha Pi. Po
zmianie tekst powstaje raz, dla zajętego powiadomienia. Stan: napisany 31.12 przez `limen-rebuild-140`, gotowy. -->

# R-281 A wake's text is built once, for the claim that sends it
Vision: V-3

## Problem

- A-128 (high, `audit.md`; Decision: "fix — R-281 (D-315)"): synchronizer's coordinator used about 95 % of a core with no job
  running and did not answer its owner, on a1.1.0 and on a1.1.1; after `/limen off` the share was 1 %.
- The cause: `sendCompletion` (`hook/wake.ts`) calls `statedLand` and `completionWake` before `claimDelivery` asks whether
  the wake may go. Both read the record of every job of the project (`branchLandSync`, `src/job/land-conditions.ts`;
  `ticketRoundsSync`, `src/job/rounds.ts`, the archive too). A wake that was sent is still owed (`completionOwed`) until its
  turn settles, so each sweep, every 500 ms and after each event, builds the text of every wake in flight again and
  throws it away.
- A wake that a sweep holds back is built and thrown away too: `injectWake` sends one wake per sweep of an idle session
  (`injectedThisSweep`) and answers `false` for the others only after their text was built.
- `sendProjectWake` already asks `hook.pendingDeliveries.has(…)` before it builds its header.
- Measured on the laptop, 500 small job records, a busy session: 0 waiting wakes 2 % of a core and 35 reads a second, 1 wake
  11 % and 2,210, 3 wakes 22 % and 6,755, 15 wakes 79 % and 29,021 with blocks of 0.6 s.
- D-315 (settled by the session under D-183 and D-186): fixed in stage 11 as a1.1.2.

## Change

1. `hook/wake.ts`: the text of a finished job's completion wake, and the land it states, are built only for a wake that this
   sweep sends: not while its claim is in flight in this session, not while another session's claim holds it, and not
   while the sweep holds it back (`injectedThisSweep`). A sweep in which nothing new is sent reads, for a waiting wake, only
   that job's own files. What is sent, when, the claims, the attempts, the toasts and the Herdr notification stay as they
   are; a text that comes out empty still sends nothing, spends no attempt and leaves no claim.
2. The same rule for the other wakes of a job that this file sends (a start notice, an advisory), if one of them builds its
   text from other jobs' records before its claim; if none does, `outcome.md` says so with the place.
3. Tests written first that fail before the change, with no wait for time as the proof and no CPU or time threshold
   (T-31), for example by a `git` or a file the test controls that shows each build of the land's statement: with a completion
   wake sent and its turn not settled, further sweeps build no text again; with two owed wakes in an idle session, the one
   held back is built only when it is sent; the wake still says the land and the round as they are when it is sent.

## Out of scope

- The reads of one build (three passes over the records), the refresh of the settled jobs and of the status line, and the
  sweep's pace: RM-03's to weigh.
- What wakes say, and the summary of a start with more than three owed wakes.

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/job/wake-delivery.test.ts test/job/wake-text.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings hook src test` → exit 0.
- AC-5 (judgment): the new tests fail before the change for the reason of A-128 alone and cannot hang when they fail; no path
  of a sweep reads another job's record for a wake that this sweep does not send; no wake is lost, sent twice, or sent with an
  empty text, and the attempts and the claims of a wake are counted as before.

## Migration

None: no format changes.

## Risk

- A text built after the claim that fails or comes out empty must release the claim with no attempt spent, else a wake is
  counted as heard or as tried.

## Rollback

`git revert $(git log --format=%H --grep='^R-281:' limen-a1.1.0 --)`.

## Decisions

1. (2026-12-31, `limen-rebuild-141`, review round 1, blocking 2) The text is built in the delivery's `send`, after
   `claimDelivery`'s last check of the attempts, not in `eligible`: `send` first answers `false` while the sweep holds the
   wake back (`injectedThisSweep`), then builds the text, and answers `false` for one that fails or is empty. `claimDelivery`
   releases a claim whose `send` answers `false` with no attempt spent (`src/job/wake-delivery.ts`). The pending delivery,
   registered before `send`, must hold the text that is sent before Pi can emit the message's `message_start`.
2. (2026-12-31, `limen-rebuild-141`, review round 1, blocking 1) A completion's text reads the job's own files (its record,
   progress and result) before it reads any other job's record for the round and the land, so an own file that does not
   read fails the text with no read of another job. The bytes of the text stay as they are.
3. (2026-12-31, `limen-rebuild-141`, review round 1, note 1) A test for each of the two paths counts the builds and fails
   before the ticket's change: a job whose `result` does not read gets no build of the land's statement over further sweeps
   beyond the Herdr notification's one; and with the stale accepted claim of a dead session and that attempt's recovery, the
   land's statement is built only for the wake that is sent. A fixture that needs a file the account cannot read is
   skipped for root as the existing EACCES test is.
4. (2026-12-31, `limen-rebuild-141`, from the second implementer's open point) AC-5's "no path" does not cover a wake whose
   text fails on another job's file or folder that does not read (an `EACCES`, not a damaged record, which the reads already
   pass over): that failure is found only by reading it, it was so before the ticket, and it is named once for its owner to
   repair. It stays open point 2 of `outcome.md`.
