<!-- PL: Ticket R-249 (etap 9, część R-082 wydzielona z R-238 przez D-275): narzędzia seata nazywają swoje błędy. Każdy
handler w `seat/`, który może skończyć się bez rzutu (51 w 14 plikach przy `88d88f0d`), dostaje formę z R-236: rzut
dalej, jawny warunek albo kanał poboczny `bestEffort`; baza `THROWLESS_HANDLERS` traci wpisy `seat/`. Bierze też
uwagę R-226: odczyt `namedRoot` w narzędziu startowym typowany przez `unreadablePath` i los klasy `ChannelFailure`.
Stan: napisany 16.12 przy `92767a73`; 17.12 w nocy Decyzja 1 (poprawki rundy 2 po recenzji), zamknięty. -->

# R-249 The seat tools name their failures: no handler of `seat/` ends without a throw
Vision: V-3

## Problem

- T-01 (`taste.md`, with D-269 (2)'s dated form): no error vanishes; the scan counts "every catch clause and every
  rejection handler (`.catch(h)`, `.then(_, h)`) that can end without a throw, outside `bestEffort` and outside an
  explicit absence check; a catch that rethrows or wraps the error stays where it is". T-02: a failure has a class and
  a code. D-269 (4) (a): "a seat tool fails with Limen's error type, with class, code, message and a `next` that is a
  Limen command or `null` (D-046 (1))".
- D-269, quoted from `plan.md`: (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (5)
  open points "7 the session names the codes, as earlier tickets did", "10 the part that removes a code changes
  `docs/commands.md` in its commit", "11 is T-01's intent (a permission error no longer passes silently), listed in
  that part's `outcome.md`".
- D-275 (1): "R-249 (M, `delegated`, `night`) every site of `seat/`"; (2) "R-226's (`seat/`) to R-249".
- The note this ticket takes (R-226 `outcome.md` → Open points 1 and 2; D-092; T-01): "in the start tool
  (`seat/coordinator.ts`), `namedRoot`'s `statSync` of the real path, after a `realpathSync` that passed, still lets
  a system error end as `INTERNAL` (exit 5), which only a race reaches; and `seat/owner-channel.ts` keeps
  `ChannelFailure`, a private error class that marks one project's failed publication for `publishProject`'s
  `RUN_INCOMPLETE` line and never reaches the renderer. R-238, which takes the remaining sites, types the read through
  `unreadablePath` with a test that fails before it, and ends `ChannelFailure` in Limen's error type or keeps it with a
  reason in its `outcome.md`." (D-275 (2) moves it here.)
- R-236's forms for a handler (R-237 Change 5): "(a) a rethrow, (b) an explicit condition (`missingPath`, `EEXIST`, the
  pair `EEXIST`/`ENOTEMPTY`, a read that returns the condition as a value), or (c) a side channel through
  `bestEffort` with a sink of R-234 Decision 1".
- At `88d88f0d`, `THROWLESS_HANDLERS` (`test/structure.test.ts`) for `seat/`: `seat/alerts.ts` 12,
  `seat/owner-channel.ts` 10, `seat/research-account.ts` 5, `seat/usage-poll.ts` 4, `seat/egress-proxy.ts` 3,
  `seat/egress.ts` 3, `seat/main-watch.ts` 3, `seat/registries.ts` 3, `seat/deploy.ts` 2, `seat/engine-setup.ts` 2,
  `seat/bridge-contract.ts` 1, `seat/coordinator.ts` 1, `seat/github-setup.ts` 1, `seat/sweep-units.ts` 1 (51). No
  `throw new Error(`, `JSON.parse` or cast of `seat/` is counted. `seat/registries.ts` and `seat/sweep-units.ts` have no
  test file of their own; their callers' tests cover them.

## Change

1. **Handlers.** Each counted handler of `seat/` takes one of R-236's forms; `outcome.md` gives each its form and
   reason, and names every failure that no longer passes silently (D-269 (5) open point 11). A side channel of a seat
   tool (an alert's delivery, a log line) goes through `bestEffort` or `bestEffortSync`; a failure on the tool's own
   path ends in Limen's error type and the tool's final line (D-269 (4) (a)).
2. **The start tool's read (R-226's note).** `namedRoot`'s read of the real path fails through `unreadablePath`
   (exit 4, naming the path), with a test that fails before it.
3. **`ChannelFailure` (R-226's note).** It becomes Limen's error type, or stays with its reason in `outcome.md`.
4. **Codes.** A new code gets its class by T-02, its `CODE:` test and its line in `docs/commands.md` (open points 7
   and 10).
5. **Ratchet.** `THROWLESS_HANDLERS` loses every `seat/` entry; no baseline rises.
6. **Tests**, each failing at the commit this ticket starts from, for every changed mechanism.

## Out of scope

- The sites outside `seat/` (R-238, R-250, R-251, R-082); what each seat tool does when its reads succeed.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-2: `node --test test/seat/alerts.test.ts test/seat/owner-channel.test.ts test/seat/research-account.test.ts test/seat/usage-poll.test.ts test/seat/egress-proxy.test.ts test/seat/egress.test.ts test/seat/main-watch.test.ts` → exit 0.
- AC-3: `node --test test/seat/deploy.test.ts test/seat/engine-setup.test.ts test/seat/bridge-contract.test.ts test/seat/coordinator.test.ts test/seat/github-setup.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat test` → exit 0.
- AC-6 (judgment): each handler's form and reason in `outcome.md` follows R-236's forms; no failure of a seat tool's
  own path ends as `INTERNAL` where its cause is the environment's; `ChannelFailure`'s end or reason is recorded.

## Migration

None: no on-disk format changes.

## Risk

- A seat tool that went on past a failed read now stops on it; `outcome.md` names each such read, and the seat steps
  of 9.2 run the tools.

## Rollback

`git revert $(git log --format=%H --grep='^R-249:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, the main session, review round 1, `review.md`) The findings to fix in round 2: (1) `asProblem`
   (`seat/main-watch.ts`) and `publishProject` (`seat/owner-channel.ts`) give no sorting sink to `bestEffort` (R-234
   Decision 5: "never a sorter of a main path's errors"): a project's `WatchFailure` or `ChannelFailure` becomes a
   value by the form `researchRoutes` has (one marker as a value, every other error thrown on, listed in
   `HANDLER_EXCEPTIONS` with its reason by R-240 Decision 1), or the work returns the marker as a value with no
   handler; (2) the owner channel's `unentered` and its install's `grantsOf` name an unreadable registry and an
   unreadable registry line on a line of their output, so the reason of `readRegistry`'s and `rootLine`'s exception is
   true, and `outcome.md`'s claim and Open point 1 follow; (3) `orFailure` (`seat/usage-poll.ts`) is no generic
   catch-to-value helper exempted whole: its exemption covers only the request and the login read its reason names;
   (4) the egress proxy's `STEP_FAILED` branch (a listen failure other than `EADDRINUSE`) gets its test of exit 4 and
   the code (T-02); (5) the `UNITS_INVALID` test of `test/seat/deploy.test.ts` checks one mechanism under a name that
   says one (T-29 (3)). Each fix of a mechanism has a test that fails before it, in the working tree.
