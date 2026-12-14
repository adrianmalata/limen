<!-- PL: Ticket R-223 (etap 9, naprawa A-116 według D-268 (1)): job, którego trasa wskazuje dostawcę bez loginu na
seacie, kończy się po kilku sekundach jako „worker exited with code 1”, rodzaj `exit`, a przyczyna („No API key found
for openai-codex”) stoi tylko w logu. Po zmianie wrapper joba i runner badań rozpoznają oba komunikaty Pi o braku
loginu w pierwszej linii stderr silnika i kończą przebieg rodzajem `launch` ze szczegółem, który nazywa dostawcę z
trasy rekordu i linię Pi. Stan: napisany 14.12 przy `eaf63503`, do pracy delegowanej. -->

# R-223 A job whose route's provider has no login fails with a cause that names the provider
Vision: V-3

## Problem

- A-116 (`audit.md`, medium), its Direction: "a job whose route names a provider with no login ends with a failure
  that names the provider and the route, or the start refuses it before it takes a slot; a check of the routes'
  providers at the start is the candidate (R-223)."
- D-268 (1), quoted from `plan.md`: "A-116 (medium) → R-223 (M, API `pi`, seat step 9.3): a job whose route names a
  provider with no login ends with a failure that names the provider and the route, or the start refuses it before it
  takes a slot, not as \"worker exited with code 1\" (V-3)."
- V-3, quoted: "No work is lost: nothing that is not landed or abandoned is deleted, every failure has a recorded
  kind, and a limit, a timeout or a restart ends in an automatic resume or a visible alert".

Facts at `eaf63503`:
1. At a0.8.0's step 8.1 the group proof's team-1 job, routed to `openai-codex` on a seat whose engine has only the
   Claude Max login, ended in 3 s recorded as "worker exited with code 1", kind `exit`; "No API key found for
   openai-codex" stood only in the job's log.
2. A job's engine runs Pi in print mode with `--mode json` (`src/runtime/engine.ts` line 177) and `--provider` from
   the job's route (line 205). Pi 1.5.1's print mode catches an error of its prompt, writes its message to stderr and
   returns 1 (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/modes/print-mode.js` lines 141-143: `catch
   (error) { console.error(error instanceof Error ? error.message : String(error)); return 1; }`). The prompt throws,
   before any model call, when the model's provider has no configured auth
   (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js` lines 1766-1775): `Authentication
   failed for "<provider>". Credentials may have expired or network is unavailable. Run '/login <provider>' to
   re-authenticate.` for an OAuth provider, else `formatNoApiKeyFoundMessage(provider)`, which is `No API key found for
   ${providerDisplay}.\n\n${getProviderLoginHelp()}` (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/auth-guidance.js`
   lines 17-20). The same two messages end a request whose auth fails later (`agent-session.js` lines 246-273).
3. The wrapper appends the engine's stderr to the job's `log` as it comes (`src/runtime/wrapper.ts` lines 361-364) and
   reads nothing of it; `engineEnding` (lines 483-495) gives any non-zero exit with no failed stop reason the end
   `{ kind: "exit", detail: "worker exited with code <n>" }`.
4. The research runner ends a run whose engine exited non-zero with no failed stop reason `{ kind: "exit", detail:
   "the engine exited with code <n>" }` (`ending`, `src/research/engine-run.ts` lines 632-633), and reads the engine's
   stderr nowhere either.
5. `launch` is D-095's kind for an end where the job's engine did not start (`FAILURE_KINDS`, `src/job/record.ts`
   lines 172-191); the wrapper already ends a job `launch` for a spawn error, a missing worktree or a missing context
   message. A job's record holds its route, with `provider` (`Route`, `src/job/record.ts` lines 358-361).
6. The fake engine (`test/fake-engine.mjs`) runs its task's words as a script; it has `fail <code>` (exit with a code)
   and no word that prints Pi's no-login message.

Rules: z. 12 (an error returns as an actionable message), V-3, T-25 (1) (one definition shared by the two readers),
A-016 (1) (one detector per failure kind).

## Change

1. One module (for example `src/runtime/engine-login.ts`) holds the one reading of Pi's no-login end: given the first
   line of the engine's stderr, the provider it names when the line is `No API key found for <provider>.` or
   `Authentication failed for "<provider>". …`, else none. It cuts the line it keeps to a bound of the limit registry
   (T-10), since stderr is the engine's text.
2. `src/runtime/wrapper.ts`: the wrapper keeps the engine's first stderr line, bounded, beside the log it appends.
   `engineEnding`, for a non-zero exit with no failed stop reason whose first stderr line that module reads as a
   no-login end, gives `{ state: "failed", failure: { kind: "launch", detail } }` with the detail `the route's provider
   <provider of the job's route> has no login for the engine: <the line>`; every other end stays as today. A hook's
   refusal in the record keeps its precedence as today.
3. `src/research/engine-run.ts`: `ending` reads the run's engine stderr the same way, through the same module, and
   gives the same kind and detail with the run's route provider.
4. `test/fake-engine.mjs`: a word `no-login`, which writes Pi's `No API key found for <the --provider value>.` and its
   login help to stderr and exits 1 before any model call, as Pi's print mode does (fact 2); its line in the word list
   at the top names fact 2's source.
5. Tests, written first and failing before the change: in the wrapper's tests (`test/runtime/wrapper.test.ts`) a job
   whose engine runs `no-login` ends `failed`, kind `launch`, its detail naming the route's provider and Pi's line;
   a job whose engine runs `fail 1` still ends kind `exit`, "worker exited with code 1"; in the research runner's tests
   (`test/research/engine-run.test.ts`) a run whose engine ends with the no-login line ends kind `launch` with the same
   detail; the module's own test reads both Pi forms, refuses a line of neither, and bounds a long line.

Why `launch` and a reading at the end, not a check at the start: Pi alone decides whether a provider has a login (its
model registry reads its store of logins, the environment and the providers an extension registers, as the bridge
registers `pi-claude`), so a start check in Limen would copy that rule and drift from it; reading Pi's own words keeps
one decider. `launch` already means that the job's engine did not get to work, and the owner's fix is the same, a login
or another route, so no new kind enters the record, its validator and the migration.

## Out of scope

- A start check of the routes' providers, and any change of the routes' validation.
- The coordinator's own session (`src/runtime/coordinator-session.ts`), which runs interactively, not in print mode.
- The alerts' reading of failure kinds.

## Acceptance

- AC-1: `node --test test/runtime/wrapper.test.ts` → exit 0.
- AC-2: `node --test test/research/engine-run.test.ts` → exit 0.
- AC-3: `node --test test/fake-engine.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/runtime/wrapper.ts src/research/engine-run.ts test/fake-engine.mjs test/runtime/wrapper.test.ts test/research/engine-run.test.ts` → exit 0.
- AC-6 (judgment): the two Pi forms are read in one place, from the first stderr line only, and the detail holds the
  route's provider from the record and Pi's line cut to its bound, nothing else of stderr (z. 15, T-25 (1)).

## Migration

None: `launch` is an existing kind; records written before keep their `exit`.

## Risk

- Pi 1.5.1's wording is an engine contract: a later Pi that words the message differently falls back to `exit`, as
  today, so nothing breaks; seat step 9.3 reads the real end.

## Rollback

`git revert $(git log --format=%H --grep='^R-223:' adrian-rebuild)`.

## Decisions

1. 2026-12-14, settled by `limen-rebuild-115` under D-183 (the implementer's open point: `## Deployment` → 9.3 says
   its commands come from this ticket, which named none). Seat step 9.3, in the group proof repository of 8.1, whose
   published `routes.json` still routes `team-1` to `openai-codex` and whose F001 has landed: (a) its coordinator,
   started by the start tool as at 8.1, writes a small ticket F002 of R-222's fixture form with `limen ticket new` and
   commits it with `limen ticket commit F002`, and the owner channel publishes it; (b) it runs `limen group start
   <F002's folder> --detached --timeout 30m --rounds draft,final`; (c) `limen show <team-1's job id>` prints `failed`,
   kind `launch`, and the detail `the route's provider openai-codex has no login for the engine: No API key found for
   openai-codex.`, which passes; `worker exited with code 1` fails the step; (d) `limen group stop <group id>` and
   `limen group close <group id>`; (e) the owner channel's `land-owner` gives `team-1` the worker's route and sets
   `maxJobs` 4, as R-222's fixture writes them, for 9.2's group on F002. The deployment's runbook at gate 5.9 writes
   these as paste-ready commands.
