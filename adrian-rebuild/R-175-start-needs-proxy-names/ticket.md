<!-- PL: Ticket R-175 (A-106, D-234 (5)): po reboocie Herdr przywraca karty koordynatorów jako zwykłe powłoki, nie
logowania, więc profil konta agentów nie eksportuje siedmiu nazw proxy, a narzędzie startu przekazuje Pi tylko to, co
jest w środowisku panelu; koordynator startuje i potem każdą turę kończy błędem EAI_AGAIN. Zmiana: przy zainstalowanej
regule egress start odmawia panelu bez nazw proxy kodem, którego następny krok to `exec bash -l`; test pada przed
zmianą. Dowód na seacie w kroku 7.8. Stan: napisany 7.12 przez `limen-rebuild-87`, tryb delegated. -->

# R-175 The coordinator's start refuses a pane without the proxy names while the egress rule is installed

## Problem

A-106 (medium), its Decision `fix — R-175 (D-234)`; its Evidence, quoted from `audit.md`: "after 5.11's reboot
(2026-12-07, a0.6.1) Herdr restored the coordinators' tabs as plain shells, not login shells, so `env | grep -i proxy`
printed nothing; the owner started each coordinator there without `exec bash -l`, and each answered every message with
"API Error: Can't reach the API server — check your internet or DNS (EAI_AGAIN)". The start tool passes the proxy names
only from the pane's environment (`docs/seat/README.md` → Egress at HEAD), and the profile sets them only in a login
shell; the runbook's `exec bash -l` was the only guard." Its Direction: "while the egress rule is installed, the start
tool refuses a pane without the proxy names with a code that names `exec bash -l`, or sets the names itself from a
root-owned source; a test of a start without them fails before the change (R-175, D-234)."

`## Deployment` → 7.8, quoted: "A-106's fix (R-175): while the egress rule is installed, a coordinator started in a
Herdr tab that is no login shell exits with the code R-175 names, its next step `exec bash -l`; started after that, it
answers."

Facts at `d41fdfe0`:
1. `seat/coordinator.ts`, `start`: the steps run in order (requirements, the root, the account, git, the published copy,
   Node, the engine, the agent folder, the route, the registration, the tab's name, Pi); a refusal is a `SeatFailure`
   with its code first and a `next` line, and runs nothing. The coordinator's environment is
   `coordinatorEnvironment(input.environment, …)` (`src/config.ts`), which passes the proxy names of the allow-list,
   `PROXY_PASSES`, from the shell; `proxyValues(environment)` gives the names an environment holds, in the list's order.
2. The seven names are `HTTPS_PROXY`, `https_proxy`, `HTTP_PROXY`, `http_proxy`, `NO_PROXY`, `no_proxy` and
   `NODE_USE_ENV_PROXY` (`src/config.ts`, `PROXY_PASSES`); `docs/seat/README.md` → Egress has the profile export all
   seven.
3. The egress rule is installed when root's rules file is there: `EGRESS_RULES_FILE` (`seat/egress.ts`), written by
   `egress.ts install`, root's with mode 0644, so the agents' account can see it; without it the account's network is
   open and the names are not needed.
4. `CoordinatorInput` (`seat/coordinator.ts`) carries what a test replaces (`requirements`, `run`, `uid`); the tests are
   `test/seat/coordinator.test.ts`.

Rules: z. 14 (a start that will fail every turn refuses before it starts), z. 12 (the refusal says what to do), T-02
(one failure class per code, with `next`).

## Change

1. Test first, failing at `d41fdfe0`, in `test/seat/coordinator.test.ts`: with a rules file present (a path the test
   gives through `CoordinatorInput`), a start whose environment lacks any of the seven names refuses with exit 4, its
   first line `PROXY_NAMES_MISSING: …` naming the missing names and the rules file, `next` starting with `exec bash -l`
   then the start command again, before the registration and with nothing run; with all seven it starts as today; with
   no rules file a start without them starts as today.
2. `seat/coordinator.ts`: `CoordinatorInput` gains the path of the egress rules file (`EGRESS_RULES_FILE` at the entry
   point); `start` checks, right after the requirements and before any folder is read, that when that file exists every
   name of `PROXY_PASSES` is in the shell's environment, else `SeatFailure(4, "PROXY_NAMES_MISSING: …", "exec bash -l,
   then <start command>")`; the message says why (the egress rule leaves the account only the proxy, and the names
   come from the login shell's profile). `src/config.ts` exports the list of names if the tool needs it (the one list,
   T-25).
3. `docs/seat/README.md` → the start tool's "When it refuses": the new refusal, its code and its next step.

## Out of scope

- Setting the names from a root-owned source (A-106's other direction): a second place for values the profile holds,
  and the proxy's address would then be in two files.
- Herdr's restore of a tab as a plain shell: Herdr's behaviour, not Limen's.
- Jobs: a job takes the names from its spawner, the coordinator, so a coordinator that holds them passes them on.

## Acceptance

- AC-1: `node --test test/seat/coordinator.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-175.fails
  test/seat/coordinator.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-175.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings seat/coordinator.ts test/seat/coordinator.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): the refusal runs and registers nothing, names every missing name, and its next step is the login
  shell and the start again.

## Migration

None: no on-disk format changes. On the seat the coordinators start as before from a login shell.

## Risk

- A seat whose rules file stays after an `uninstall` that failed half-way refuses starts without the names; the
  refusal names the file, and a login shell starts it.
- The agents' account sees the file only when it may pass through its folder: `writeRules` (`seat/egress.ts`) makes
  `/etc/limen-egress` with `makeDurableFolder` under root's umask; a folder closed to the account would read as no rule
  and let the start through as today. Step 7.8 shows which.

## Rollback

`git revert $(git log --format=%H --grep='^R-175:' adrian-rebuild)`.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, how a decided fix is built): A-106's first direction, the
  refusal, as D-234 (5)'s row and step 7.8 name it; every one of the seven names is required, since each serves one of
  the account's network users (fact 2); exit code 4 (`environment`), since the pane's environment is the cause; the
  rules file's presence is the sign of the rule, as the install writes it first and uninstall removes it.
- 2026-12-07 (the implementer's Open point 1, settled by `limen-rebuild-87` under D-183; docs only, made by the main
  session, D-053 (2)): the two other lists of the start's checks name the new one too: `docs/setup.md` → the start's
  step 1 and `docs/seat/README.md` → "What it does", so no list of the start's checks leaves it out (A-085, one copy
  of each fact per audience).
