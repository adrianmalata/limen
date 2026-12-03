<!-- PL: Ticket R-148 (A-029, T-42, D-206; R-060 Open point 8): naprawa etapu 5 znaleziona przy wdrożeniu a0.5.1.
Raport „obcej pracy” sweepu wymienia każdy timer użytkownika poza dwoma Limena, także timer dystrybucji
`launchpadlib-cache-clean.timer`, którego konto agentów nie utworzyło, a blok `coordinator` narzędzia kontroli seata
oblałby na nim krok 5.19. Zmiana: raport pomija tylko nietknięty timer roota (plik timera i jednostki, którą uruchamia,
należą do roota i żadna nie ma drop-inu), a kontrola 5.19 sprawdza tę samą regułę na raporcie. Stan: napisany 3.12
przez `limen-rebuild-71`, gotowy do implementacji przez `rebuild-implementer`; razem z R-147 w tagu a0.5.2. -->

# R-148 The foreign-work report leaves out a root's timer no one changed

## Problem

Seen on the seat at a0.5.1 (`plan.md` → `## State` → "`limen-rebuild-71`", D-206): after the agents' account made a
timer by hand (`~/.config/systemd/user/limen-seat-check.timer`, step 5.19), `limen seat sweep --status` printed
"Foreign work (2) found at 2026-12-03T14:23:14.255Z; Limen stops and removes none of it:" with `timer
launchpadlib-cache-clean.timer` and `timer limen-seat-check.timer`. The first is the distribution's user timer, whose
unit file root's package installed; the account made none of it. Every sweep run then prints `found foreign work: …`
for it, and block `coordinator` of `adrian-rebuild/tools/seat-check.mjs` fails step 5.19 on it.

Facts at `85dfb9b`:
1. The report takes every timer unit the user manager has loaded, in any state, transient ones included, but Limen's
   two (`src/runtime/foreign-work.ts:122`, `OWN_TIMERS` `:38`; `src/platform/linux.ts:84`, `TIMER_LISTING`, and
   `:610-616`, `userTimers`; `src/platform/platform.ts:226`); `docs/commands.md:342` says so.
2. R-060 `outcome.md` → Open point 8 (review round 1, note 2) foresaw it: "a user manager may hold timers its
   distribution enables for every user …; if such timers show, a fix ticket reports only transient timers and those
   whose unit file the account owns."
3. Block `coordinator`'s check "every user timer but Limen's two has a unit file the agents' account owns"
   (`adrian-rebuild/tools/seat-check.mjs:2271-2282`, in `foreignWorkFindings` `:2257`) reads the user manager's
   listing itself, not the report, so a fix of the report alone still fails it.
4. A timer whose own file is root's can still run what the account controls: a drop-in the account writes into
   `~/.config/systemd/user/<unit>.d/` for the timer or for the unit it triggers (its `Unit=` property) changes what
   runs; `systemctl --user show -p FragmentPath,DropInPaths,Unit` names those files. A transient timer's fragment lies
   below the account's runtime folder (`/run/user/<uid>/systemd/transient/`), which the account owns.
5. The report is a mistake guard (T-42, z. 14): it stops and removes nothing, and the alerts send only its engines
   (`docs/seat/README.md` → Alerts).

Rules: T-42, A-029, z. 14, T-01, T-02, R-060 Open point 8, D-206.

## Change

1. The rule, in one place (a function of `src/runtime/foreign-work.ts` over what a new platform call reads): a user
   timer is left out of the report only when it is a root's timer no one changed: its unit file and the unit file of
   the unit it triggers are each root's, as a path and at its real path, and neither unit has a drop-in. Any other
   timer but Limen's two is listed, as now: a transient one, one whose file the account owns, one with a drop-in, one
   whose file a reading cannot name. A reading that fails is named in `unread`, as the other listings' failures are,
   and that timer is listed, never dropped (T-01).
2. `src/platform/platform.ts` and `src/platform/linux.ts`: a call that gives, for a user unit, its `FragmentPath`,
   `DropInPaths` and, for a timer, `Unit`, by `systemctl --user show -p … --value` or one `show` of several properties,
   within `SCOPE_CALL_TIMEOUT_MS`; the fake platform of the tests gets it too.
3. `adrian-rebuild/tools/seat-check.mjs`, block `coordinator`, step 5.19: the check becomes "the report lists every user
   timer but Limen's two and the root's timers no one changed, and no other": it applies the same rule to the user
   manager's listing as the agents' account and compares the result with `~/.limen/foreign-work.json`'s `timers`; its
   tests in `adrian-rebuild/tools/test-seat-check.mjs` (a root timer with no drop-in left out and passing, one with a
   drop-in listed, the account's timer listed); the Polish summary follows.
4. Tests first, each failing at `85dfb9b`: in `test/runtime/foreign-work.test.ts`, a root timer
   whose service is root's with no drop-in is left out; one whose service has a drop-in, one whose file the account
   owns, a transient one and one whose reading fails are listed (the last also in `unread`).
5. Docs: `docs/commands.md:342` (Foreign work) and `docs/seat/README.md` where it describes the report say which
   timers are left out and why.

## Out of scope

- Any change to the crontab, `at` or engine parts of the report, or to the timer guard of the hooks (R-060).
- Removing or masking the distribution's timer on the seat.

## Acceptance

- AC-1: `node --test test/runtime/foreign-work.test.ts test/platform/linux.test.ts` → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-148.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-148.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): the report and block `coordinator`'s 5.19 check apply one rule; a timer is left out only when its
  file and its triggered unit's file are root's at path and real path and neither has a drop-in; a reading that fails
  lists the timer and names the failure.

## Migration

No format on disk changes: `~/.limen/foreign-work.json` keeps version 1 and its fields; the next sweep run writes it
anew. On the seat: a0.5.2's deployment; the next sweep's report leaves the distribution's timer out.

## Risk

- A root's timer whose service runs what the account controls through another way than a drop-in (an environment
  file it names in the account's home, a program in the account's home) is left out; the report is a mistake guard,
  not a boundary (T-42), and the hooks still refuse `crontab`, `at` and `systemd-run --on-calendar`.
- `systemctl --user show` of each timer adds calls to every sweep run; the seat holds a handful of timers.

## Rollback

`git revert $(git log --format=%H --grep='^R-148:' adrian-rebuild --)`; on the seat, the deployment of a0.5.1.

## Decisions

- Decision 1 (2026-12-03, settled by the main session under D-183, on the implementer's Open point 1; Adrian may
  overturn it): a drop-in counts by its owner, as the unit files do. A timer is left out when every file systemd reads
  for it and for the unit it triggers — each unit file and each of their drop-ins — is root's at path and real path; a
  drop-in the account owns, or one that does not read, keeps the timer listed. Reason: the danger is a file the account
  can write, not a drop-in as such, and a distribution may ship root's drop-ins for every user service (for example a
  `service.d/*.conf` below `/usr/lib/systemd/user`), which would keep its own timer in the report for good. The report
  and block `coordinator`'s 5.19 check keep one function; AC-6 reads "neither has a drop-in" as "neither has a drop-in
  that is not root's at path and real path". Tests: a root's drop-in on the service leaves the timer out; an account's
  drop-in lists it.
