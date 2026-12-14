<!-- PL: Ticket R-222 (etap 9, naprawa A-115 według D-268 (1)): fikstura dowodu grupy na seacie
(`bin/limen-group-fixture.mjs`) pisze ticket bez front matter i bez `## Acceptance`, nie ustawia `gateCommand` i kieruje
pierwszy zespół do `openai-codex`, którego seat z samym loginem Max nie uruchomi; przy kroku 8.1 każdą z tych trzech
rzeczy trzeba było naprawiać ręcznie. Po zmianie fikstura pisze ticket, który przechodzi `limen ticket check`, z
typowanym kryterium `npm test`, ustawia `gateCommand` i `maxJobs` o jeden większe niż liczba zespołów (start
grupy z `--workers 1`) i daje każdemu zespołowi trasę workera zapisaną przez `limen
init`. Stan: napisany 14.12 przy `eaf63503`, do pracy delegowanej. -->

# R-222 The group proof fixture runs on the seat as its docs say
Vision: V-9

## Problem

- A-115 (`audit.md`, low), its Direction: "the fixture writes a ticket that `limen ticket check` passes, with a typed
  `## Acceptance` that runs `npm test`, sets `gateCommand`, and gives every team the route that `limen init` wrote for
  the worker, so the seat's own login runs it; a test runs the fixture in a temporary folder and runs the ticket check
  on its ticket (R-222)."
- D-268 (1), quoted from `plan.md`: "A-115 (low) → R-222 (S): the group proof fixture writes a ticket that `limen
  ticket check` passes, with a typed `## Acceptance` that runs `npm test`, sets `gateCommand`, and gives every team the
  route that `limen init` wrote for the worker, so the seat's own login runs it (D-265 (3)'s \"passing by
  `docs/groups.md` → Reproducible proof setup\")."
- D-265 (3), quoted: "8.1 on a disposable repository that `bin/limen-group-fixture.mjs` makes (its module switch and
  team list are the fixture's), a trial group of `draft` and `final` that lands through `limen group land` and its
  review, passing by `docs/groups.md` → Reproducible proof setup".

Facts at `eaf63503`:
1. `bin/limen-group-fixture.mjs` lines 77-78 write `spec/features/active/F001-clamp/ticket.md` as a `# F001 · …`
   heading and one paragraph: no front matter, no `## Outcome`, `## Scope` or `## Acceptance`. A group start reads the
   ticket from the published copy through `copiedCriteria` (`src/job/criteria.ts`), which runs `checkTicketText`
   (`src/spec/ticket-check.ts`) and refuses `TICKET_CHECK_FAILED` on any error; at step 8.1 the coordinator had to fix
   it by `limen ticket commit F001`.
2. Lines 54-58 switch the group module on and set `maxJobs` in `limits.json`, but no `gateCommand` (`src/project/limits.ts`
   line 38: "one command that `sh -c` runs at a job's tip"), so at step 8.1 the land job's review recorded
   `CRITERIA_NOT_RUN` until `npm test` was set by hand.
3. Lines 41-46 give the team list three routes, the first `openai-codex`/`gpt-6.1-sol`, which a seat with the Claude
   Max login alone cannot run (team-1 failed in 3 s at step 8.1); the comment cites D-254 (2), which settled only that
   a group's routes are one `routes.json` key holding a list (`plan.md` D-254 (2)), not the providers.
4. `limen init` writes a route for each role with `pi-claude`/`claude-opus-5-5` (`PROPOSED_MODEL`,
   `src/project/setup.ts` line 37), the worker's included; the fixture runs `initProject` before it writes the team
   list (line 40).
5. A ticket that passes every rule of `checkTicketText` in its strict form (`change` `changed`, the form `limen ticket
   commit` runs): `test/spec/ticket-rules.test.ts`, the test "T-22: a ticket that keeps every rule passes the check
   …" (front matter with `opened:` and `started:`, `## Outcome`, 3–6 `## Scope` bullets, 2–4 `## Out of scope`
   bullets, `## Acceptance` lines of the form `- AC-<n> Check: \`<command>\``, `## Notes`); the ticket template is
   `templates/spec/features/_template/ticket.md`.
6. `docs/groups.md` → Reproducible proof setup says the generator commits "a small ticket and its acceptance test" and
   "`limits.json` with the group module on and `maxJobs` 3, and `routes.json` with a `team` list of three routes".
7. `test/bin/limen-group-fixture.test.ts` runs the fixture in a temporary folder (`fixture(t)`) and reads the files of
   its commit (`committed`).

Rules: z. 41 (an end-to-end proof is a task, an evaluator and its environment), T-22 (the ticket's rules), A-030 (routes
only from the owner file).

## Change

1. `bin/limen-group-fixture.mjs` writes `spec/features/active/F001-clamp/ticket.md` in the form of fact 5, with
   `opened:` and `started:` the day the fixture runs, the same task as today in `## Outcome` and `## Scope`, and an
   `## Acceptance` whose one criterion is `- AC-1 Check: \`npm test\``, so `checkTicketText` returns no error, no
   warning and no acceptance problem for it in the strict form; it then writes the board that `generateBoard`
   (`src/spec/board.ts`) makes from its ticket folders, in the same commit, so `boardDiffers` is false for the fixture's
   repository (Decision 2).
2. It sets `gateCommand` to `npm test` in the `limits.json` it writes, beside the group module, and `maxJobs` to the
   number of teams plus one; the group start it prints adds `--workers 1` (Decision 1).
3. Its team list is three copies of the worker's route that `limen init` wrote (the `provider`, `model` and
   `thinking` of the `worker` entry of the `routes.json` it reads back), so no provider is named in the fixture; its
   comment cites D-268 (1), not D-254 (2).
4. `docs/groups.md` → Reproducible proof setup names what the fixture commits after the change: the ticket with its
   typed acceptance and the board it generates, the gate command, `maxJobs` and the team list of the worker's route
   three times.
5. Tests in `test/bin/limen-group-fixture.test.ts`, written first and failing before the change: (a) the ticket the
   fixture commits passes `checkTicketText` in the strict form with no error, no warning and no acceptance problem, and
   its `## Acceptance` holds the check `npm test`; (b) the committed `limits.json` holds `gateCommand` `npm test` and
   `maxJobs` one more than the team list's length; (c) each entry of the committed team list equals the `provider`,
   `model` and `thinking` of the committed `worker` route; (d) `boardDiffers` (`src/spec/board.ts`) is false for the
   fixture's repository; and the existing test of the printed group start expects `--workers 1`.

## Out of scope

- The group module, the group start's checks and `checkTicketText` themselves.
- The seat: the group proof repository of 8.1 keeps its files; 9.3 changes its route by the owner channel.

## Acceptance

- AC-1: `node --test test/bin/limen-group-fixture.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings bin/limen-group-fixture.mjs test/bin/limen-group-fixture.test.ts` → exit 0.
- AC-4: `git grep -n -e openai-codex -e gpt-6.1-sol -e "D-254 (2)" -- bin/limen-group-fixture.mjs` → exit 1.
- AC-5 (judgment): `docs/groups.md` → Reproducible proof setup says what the fixture commits, the ticket's typed
  acceptance, the gate command and the teams' route, and nothing it no longer commits.

## Migration

None: the fixture makes a new repository each run; no file on disk or command form changes.

## Risk

- Three teams on one route make the proof's teams less diverse than the author's Sol and two Opus; the proof checks
  Limen's group mechanics, not model diversity, and a seat with only the Max login can run no other route (D-268 (1)).

## Rollback

`git revert $(git log --format=%H --grep='^R-222:' adrian-rebuild)`.

## Decisions

1. 2026-12-14, settled by `limen-rebuild-115` under D-183 and D-186, Adrian's to overturn (from the gate 5.8 placement
   draft, `evidence/gate-5.8-placement.md`): seat step 9.2 reads R-207's hold while a team's worker runs, R-213's steer
   to a held team job and R-221's finding of a worker, and each needs a team's worker; at step 8.1 none could start,
   since the fixture sets `maxJobs` to the number of teams (line 57) and the printed start gives no `--workers`
   (`docs/groups.md`: "`--workers N` (default 0): each team may launch N jobs of its own"). So the fixture gives one
   slot more than the teams and prints `--workers 1`. Rejected: leaving it to a hand change on the seat, which 8.1
   needed three times already.
2. 2026-12-14, the implementer's `BLOCKED` (option (a) of three), settled by `limen-rebuild-115` under D-183 and
   D-186, Adrian's to overturn: the fixture runs `initProject` first, which writes the board with no ticket ("## Now"
   "- none"), then commits the active ticket F001 without writing the board again, so `boardDiffers` is true for its
   repository (the implementer's probe at HEAD) and land's validate refuses `BOARD_DIFFERS` (`checkBoard`,
   `src/job/landing.ts` line 450); at step 8.1 the coordinator's `limen ticket commit F001` (`8260090`) rewrote the
   board by chance (`boardEntries`, `src/spec/lanes.ts` line 713). `limen ticket check` begins with the same check
   (`checkBranchTickets`, `src/spec/ticket-check.ts` line 205), so A-115's Direction ("a ticket that `limen ticket
   check` passes") covers it. The fixture writes the generated board in its commit, with test (d), and `docs/groups.md`
   → Reproducible proof setup names the board. Rejected: (b) a finding and ticket of its own, which leaves a new
   fixture refused at its first land; (c) a printed `limen spec fix` step, a hand step again.
