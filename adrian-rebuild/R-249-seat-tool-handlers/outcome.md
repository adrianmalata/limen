<!-- PL: Wynik R-249 (17.12, przy 9635aa49, szkic implementera po rundzie 2): 51 handlerów `seat/` z czternastu plików
zniknęło z THROWLESS_HANDLERS. Dziesięć zakończeń narzędzi przeszło na jedno wspólne zakończenie `toolOutcome`, a
dziewięć handlerów, w których błąd rzucony da się odczytać tylko handlerem (trzy odczyty rejestrów, prośba i odczyt
loginu sondy, rozwiązanie nazwy proxy, ROUTE_MISSING badań, znaczniki `WatchFailure` i `ChannelFailure`), stoi w
funkcjach z listy wyjątków skanu z powodem; reszta przyjęła formy R-236, w tym `bestEffort` z ujściem listy problemów
biegu. Odczyt `namedRoot` kończy się `PATH_UNREADABLE`, kontrola jednostek i start proxy dostały typ błędu Limena i
linię końcową, a `ChannelFailure` zostaje z powodem. Runda 2 zastąpiła ujścia sortujące błędy handlerami z listy,
rozbiła `orFailure` na dwie funkcje, kazała kanałowi właściciela i jego instalacji nazywać nieczytelny rejestr i
wiersz rejestru, dodała test STEP_FAILED proxy i rozdzieliła test UNITS_INVALID. Stan: zamknięty po rundzie 2
recenzji (PASS); bramka i `fails-before` sesji głównej zielone po obu rundach. -->

# R-249 outcome

## What was done

1. **Handlers** (Change 1, AC-6). The 51 counted handlers of the fourteen files leave `THROWLESS_HANDLERS`: 32 take
   R-236's forms, ten seat tools' endings move into one shared function, and nine stay in functions listed as
   exceptions of the scan (R-240 Decision 1). The table below gives each its form and reason.
2. **One ending of every seat tool.** `seat/tool-outcome.ts` gains `toolOutcome(work, failed)`, the one handler of a
   seat tool's own failure (T-02: one shared wrapper turns a thrown value into the exit code and the final line): it
   gives the outcome of `work`, or the outcome `failed` makes of `failureOutcome`'s exit code and stderr. The entry
   functions of the alerts, the bridge contract, the start tool, deploy, egress, the engine's install, the GitHub
   setup, the owner channel, the research account and the usage poll call it; each keeps what it says before a failure
   (`failed` builds its stdout, and the alerts and the poll hide their secret in both streams, as before). The sweep
   units' check and the egress proxy's start, which had no Limen ending, call it too (items 5 and 6).
3. **The run's problem sink.** `problemSink(lines)` (`seat/tool-outcome.ts`) adds each failure as `<channel>: <reason>`
   to a run's list of problems, the lines a run names once every other item is done (z. 10) and ends with
   (RUN_INCOMPLETE of the alerts and the owner channel, the scan's failure). Every `(c)` site that kept such a line by
   hand uses it, so each line keeps its words; four sites with other words build their sink inline.
4. **The start tool's read** (Change 2, R-226's note). `namedRoot` (`seat/coordinator.ts`) reads the real path's kind
   in a handler that throws `unreadableRoot`: a `statSync` that fails after the `realpathSync` passed ends with
   `PATH_UNREADABLE` (exit 4), naming the folder, with the start again as its step, where it ended as `INTERNAL`.
   `docs/setup.md` (step 2) and `docs/seat/README.md` (Coordinator, When it refuses) say "real path, kind or owner".
5. **The sweep units' check** (`seat/sweep-units.ts`, its handler `:57`). Its failures are Limen's error type with the
   final line: units `systemd-analyze` refuses are `UNITS_INVALID` (the code `placeUnitFiles` gives a refused
   verification), with the step `fix the units of src/platform/systemd-units.ts in a new commit, then deploy that
   commit`; a Limen error of the renderer keeps its own class and code; any other failure is `STEP_FAILED` with the
   failure as its cause. A temporary folder it cannot make, which ended the process as an unhandled rejection (exit 1,
   no final line), is now `STEP_FAILED` (exit 4). `docs/seat/README.md` (Sweep) names both codes.
6. **The egress proxy's start** (`seat/egress-proxy.ts`, its handler `:417`). The new `startProxy(args, port, listen)`
   ends through `toolOutcome`: words other than `run` are `BAD_ARGUMENT` (exit 2, the usage line as before), and a
   listen that fails is `PORT_IN_USE` for `EADDRINUSE`, as `picture serve` names it, else `STEP_FAILED` (exit 4 each,
   naming the port, with the failure as its cause), each with the final line; the line of what it tunnels is its
   stdout, as before. `listenProxy` is unchanged. `docs/seat/README.md` (Egress, The log) names the codes.
7. **`ChannelFailure`** (Change 3) stays, with its reason in its doc comment and below; `publicationFailure`, a listed
   function, gives it back to `publishProject` as a value and throws any other value on (round 2).
8. **Ratchets** (Change 5): see "Ratchets".
9. **Tests** (Change 6): see "Tests written first".

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other failure rethrown, or a value with no handler; (c) side channel
through `bestEffort`/`bestEffortSync` with a sink; (x) listed exception of `HANDLER_EXCEPTIONS`. Lines are those of
`9635aa49`, which match `88d88f0d` (no file of `seat/` changed between them).

| Handler | Form | Reason |
| --- | --- | --- |
| `seat/alerts.ts:392` `runAlerts` | (x) | The tool's ending, now `toolOutcome` (item 2). |
| `seat/alerts.ts:606` `workAfter`, a registration | (c) | `problemSink` of the login run's problems: one project's registration that does not read is a line of RUN_INCOMPLETE, and the other projects are still weighed (z. 10), as before. |
| `seat/alerts.ts:625` `copyAlerts`, the folder of the copies | (c) | As `:606`: the line, and no state file is read. |
| `seat/alerts.ts:632` `copyAlerts`, a state file | (c) | As `:606`: the line, and the other state files still alert. |
| `seat/alerts.ts:911` `projectAlerts`, the job folders | (c) | `problemSink` of the scan's problems: the project's line, and the next project is read. |
| `seat/alerts.ts:928` `projectAlerts`, a record | (c) | As `:911`, the record's line. |
| `seat/alerts.ts:955` `projectAlerts`, the wakes with no coordinator | (c) | As `:911`. |
| `seat/alerts.ts:960` `projectAlerts`, the questions to the owner | (c) | As `:911`. |
| `seat/alerts.ts:965` `projectAlerts`, the research questions | (c) | As `:911`, through `bestEffortSync`. |
| `seat/alerts.ts:1039` `checkAlerts`, a check record | (c) | As `:911`, `bestEffortSync` inside the checks' own. |
| `seat/alerts.ts:1044` `checkAlerts`, the checks | (c) | As `:911`, `bestEffortSync` around the record loop and the state, so a failed listing reads no state, as before. |
| `seat/alerts.ts:1120` `send` | (c) | An alert's delivery, the ticket's own example of a side channel: `post` throws, and the sink of `sendNew` writes `not sent: <line> (<reason>)` into `unsent`, which ends the run as ALERT_UNSENT (exit 3); a status that is no 2xx is the same line, `ntfy answered <status>`, as before. |
| `seat/bridge-contract.ts:54` `runBridgeContract` | (x) | `toolOutcome`. |
| `seat/coordinator.ts:101` `runCoordinator` | (x) | `toolOutcome`. |
| `seat/deploy.ts:125` `outcomeOf` | (x) | `toolOutcome`. |
| `seat/deploy.ts:442` `unitsBack` | (c) | The previous version's units step after a failed deployment is a side channel of that failure, which is thrown whatever it gives: `bestEffortSync` whose sink keeps the step's failure as the same `second error: …` line of the message. A failure that is no Limen error, which no step gives, is now that line too, where it replaced the deployment's own failure. |
| `seat/egress-proxy.ts:60` `egressProxy`, a connection | (c) | One connection's unexpected failure is a side channel of the proxy, which serves on: its sink writes the connection's one line, `refused -: the proxy failed: <reason>`, and closes it, as before (`void bestEffort`). |
| `seat/egress-proxy.ts:93` `serveConnection`, the resolve | (x) | `resolution`: the resolver reports a name it cannot resolve only by rejecting, and the proxy's answer is a value, the connection's refusal (403) with its reason on its line. |
| `seat/egress-proxy.ts:417` the entry's listen | (a) | `startProxy` wraps the rejection into `PORT_IN_USE` or `STEP_FAILED` and throws it to `toolOutcome` (item 6). |
| `seat/egress.ts:318` `runEgress` | (x) | `toolOutcome`. |
| `seat/egress.ts:695` `withTemporaryFile`, the folder | (a) | The handler was `unwritten(temporary)`, a function the scan cannot read; it is now a block that throws the same STEP_FAILED. |
| `seat/egress.ts:698` `withTemporaryFile`, the file | (a) | As `:695`. |
| `seat/engine-setup.ts:175` `runEngine` | (x) | `toolOutcome`. |
| `seat/engine-setup.ts:804` `swapFailure`, the return of the tree before | (a) | The handler throws its SWAP_FAILED, where it returned it; the caller's `throw await swapFailure(…)` ends the same. |
| `seat/github-setup.ts:136` `runGithubSetup` | (x) | `toolOutcome`. |
| `seat/main-watch.ts:119` `watchMain`, the credentials' listing | (c) | `problemSink` of the watch's problems, which end the alerts' run as RUN_INCOMPLETE, as before. |
| `seat/main-watch.ts:154` `asProblem` | (x) | `orWatchFailure` (round 2): the watch marks one project's failure only by throwing its `WatchFailure` from any depth of its steps; the listed function gives that class back as a value, which `asProblem`, with no handler now, names among the watch's problems (RUN_INCOMPLETE of the alerts, as before), and throws any other value on, so a bug of the watch ends the run as itself (T-02), as the handler did. |
| `seat/main-watch.ts:301` `copiesFolder` | (c) | As `:119`. |
| `seat/owner-channel.ts:205` `runOwnerChannel` | (x) | `toolOutcome`. |
| `seat/owner-channel.ts:350` `projectState`, a state file | (c) | The search's read of each state file: the sink keeps `<path> (<reason>)` for the refusal of a project no file names, as before; a gone file is `(gone)`, as before. |
| `seat/owner-channel.ts:689` `escalationAction`, the record's write | (b) | `EEXIST`, a record another action wrote first, is the one explicit condition; anything else, and an `EEXIST` with no record found, throws STEP_FAILED, as before. |
| `seat/owner-channel.ts:941` `runEntryLine` | (b), (c) | `missingPath` is `<path> is missing`; any other failure is `cannot read <path>: <reason>` through `problemSink` into the project's `wrong` list, which names its run's problem, as before. |
| `seat/owner-channel.ts:1009` `keepRepositoryFile`, the read | (b), (c) | `repositoryFileOrDamage` (`src/project/published-copy.ts`) gives BAD_DATA as a value, which the write mends; any other failure is the run's problem through `problemSink`, as before. |
| `seat/owner-channel.ts:1020` `keepRepositoryFile`, the write | (c) | As `:1009`. |
| `seat/owner-channel.ts:1038` `publishProject`, the state's read | (c) | The project's problem with its step `remove <state>, and its state starts again`, as before; the next project is still published. |
| `seat/owner-channel.ts:1047` `publishProject`, the publication | (x) | `publicationFailure` (round 2): the publication marks a failure of the project's run only by throwing its `ChannelFailure` from any depth of its steps; the listed function holds the publication and its state's write, gives that class back as a value and throws any other value on, as the handler did; `countedFailure` counts the failed run and names the problem (RUN_INCOMPLETE, as before). |
| `seat/owner-channel.ts:1059` the count's write (`.then(_, h)`) | (c) | A side channel of the problem, named at its end (`; the count could not be written to <path>: <reason>`), as before. |
| `seat/owner-channel.ts:1208` `makeClone`, the clone's `lstat` | (b) | `missingPath` is no clone, in a block the scan reads; any other failure throws, as before. |
| `seat/registries.ts:57` `readRegistry` | (x) | A read reports a home closed to the account and a registry it cannot read only by throwing; the one registry module gives each back as a kind of its read with the error, which each caller names, refuses or skips as not its own; the owner channel's run and install name theirs since round 2 (Open point 1). |
| `seat/registries.ts:74` `closedTo` | (x) | stat(2) says a folder of the path is closed to the account only by `EACCES`, a code that is no absence. |
| `seat/registries.ts:96` `rootLine` | (x) | As `:57`, an unreadable line with its error, which each caller names or refuses, but for a root the owner channel's entries name, whose publication reads that root itself. |
| `seat/research-account.ts:174` `runResearch` | (x) | `toolOutcome`. |
| `seat/research-account.ts:461` `scan`, a spool file | (c) | The scan's sink keeps the line and the thrown value, whose worst the scan ends with (`scanFailure`); the file stays for the next run, as before. |
| `seat/research-account.ts:471` `scan`, a queued question | (c) | As `:461`; the line is the failure's words alone, which name the question, as before. |
| `seat/research-account.ts:478` `scan`, the prune | (c) | As `:461`, `the prune of old results: <reason>`. |
| `seat/research-account.ts:874` `checkedRequest`, ROUTE_MISSING | (x) | `researchRoutes`: the routes reader throws ROUTE_MISSING from any depth of its validators, and the scan's answer is a value, the request's refusal; any other failure goes on, as before. |
| `seat/sweep-units.ts:57` `verifySweepUnits` | (a) | Wraps any failure that is no Limen error into STEP_FAILED and throws it to `toolOutcome` (item 5). |
| `seat/usage-poll.ts:114` `runUsagePoll` | (x) | `toolOutcome`. |
| `seat/usage-poll.ts:191` `renewal`, the package.json | (c) | A side channel of the login's failure, which the run throws whatever it gives: the step names the read's reason (`its path is unknown: <reason>`), as before. |
| `seat/usage-poll.ts:233` `pollOnce`, the request | (x) | `usageAnswer` (round 2), which holds this request alone: fetch reports a request with no answer only by rejecting, and the poll records it (ENDPOINT_UNREACHABLE) in `usage.json` before the run ends with it. |
| `seat/usage-poll.ts:280` `loginToken`, the login file | (x) | `loginText` (round 2), which holds this read alone, as `:233`: `ENOENT` is NO_CREDENTIALS and any other failure CREDENTIALS_UNREADABLE, each recorded for the alerts. |

No main-path failure moved onto a side channel without ending its tool: every `(c)` site of a run names its failure in
the run's own failure (RUN_INCOMPLETE, ALERT_UNSENT, the scan's worst), and the others are a log line of a connection,
a second error of a failure thrown anyway, or a word of a failure's step.

### Why ten functions keep a handler, as listed exceptions

R-240 Decision 1 lets a part keep a handler on a code that is no absence, or one that gives its error back as a value,
with its reason. Each listed function holds that one handler and nothing else of note:

- `seat/tool-outcome.ts` `toolOutcome`: the shared ending; the tool's failure becomes its outcome, which its entry point
  prints. One entry replaces ten handlers, one per tool.
- `seat/registries.ts` `readRegistry`, `closedTo`, `rootLine`: the module's contract is a value per registry and per
  line (`RegistryRead`, `RegistryLine`), which its five callers read; no fs call reports `EACCES` but by throwing.
- `seat/usage-poll.ts` `usageAnswer` and `loginText` (round 2, in place of round 1's `orFailure`): `usage.json` must
  record the failed request and the unreadable login before the run ends with them, since the alerts ring `seat login
  <code>` from that file (R-192); a rethrow would lose the record. Each holds its one call, the request or the login
  file's read, and takes no work as a parameter, so no later call can turn a failure into a value through it.
- `seat/egress-proxy.ts` `resolution`: a name that does not resolve is the connection's refusal, whose line step 5.16
  reads; a rethrow would make it `refused -: the proxy failed`, with no host.
- `seat/research-account.ts` `researchRoutes`: ROUTE_MISSING is thrown by the routes module's validators at any depth
  (`src/project/routes.ts`), and the scan answers it with a refusal written for the agents' side.
- `seat/main-watch.ts` `orWatchFailure` and `seat/owner-channel.ts` `publicationFailure` (round 2): each module marks
  one project's failure by a private class thrown from any depth of its steps (`WatchFailure`, `ChannelFailure`), and
  the run names that project's problem and goes on with the next one (z. 10); the listed function gives the class back
  as a value, by `researchRoutes`'s form, and throws any other value on, so a bug ends the run as itself (T-02).
  `orWatchFailure` takes the watch's step as `work`, since three steps share it, but can give back no value other than
  the module's own `WatchFailure`, which its type makes the caller read.

`bestEffort` would have read each of them too, but R-234 Decision 5 keeps it for side channels, "never a sorter of a
main path's errors", and none of these is one: each is the tool's own answer. Round 1 gave `asProblem` and
`publishProject` such sorters, sinks that threw every value but their marker (review round 1, finding 1).

## `namedRoot`'s read (R-226's note)

`namedRoot` reads the kind of the real path with `statSync` in its own handler, which throws `unreadableRoot` for any
failure (form (a)), so a race that removes or closes the folder between `realpathSync` and `statSync` ends with
`PATH_UNREADABLE`, exit 4, naming the real path, with `make <folder> readable for this account, then run <start>` as
its step. The test makes `node:fs`' `statSync` fail with `EACCES` on its first call for the folder, the folder check's,
as R-226's tests do for the account check's (Deviation 8 there).

## `ChannelFailure`'s end (R-226's note)

It stays, with this reason, which its doc comment holds: it marks which failures are one project's publication's, the
ones `publicationFailure` gives back as a value (round 2) and `publishProject` counts in that project's state file (the
alerts ring `publish:failed` from the count) and names among the run's problems, from any other value, which ends the
run as itself (T-02 class 5 for a bug). It never leaves the module: the run ends with RUN_INCOMPLETE, whose message holds its words, so no renderer, caller or final line reads
a class or a code of it, and a code of its own would be one no final line carries. As a `LimenError` of class
environment it would share its class with the Limen errors of `src/` thrown inside the publication, such as a record's
BAD_DATA, so `fileStep` could no longer tell its own wrap from theirs, and such a failure would lose the words of the
step it failed in (`cannot read the land-owner records beside …:`). `seat/main-watch.ts`'s `WatchFailure` is the same
kind of marker; the ticket does not name it, and it stays with the same reason (Open point 2).

## New codes and their sites

None. The new sites reuse existing codes of the same meaning and class, so `docs/commands.md` gains no line and no
`CODE:` test is owed for a new code; the new tests name the reused codes at their new sites.

| Site | Code | Class | Why this code |
| --- | --- | --- | --- |
| `seat/coordinator.ts` `namedRoot`, the kind | `PATH_UNREADABLE` (R-225) | environment, exit 4 | the folder's other two reads give it (R-226) |
| `seat/sweep-units.ts` `verified` | `UNITS_INVALID` (src) | environment, exit 4 | the code a refused `systemd-analyze verify` has in `placeUnitFiles` |
| `seat/sweep-units.ts` `unverified` | `STEP_FAILED` (src) | environment, exit 4 | a step of the check that failed in the file system |
| `seat/egress-proxy.ts` `unlistened`, `EADDRINUSE` | `PORT_IN_USE` (R-238) | environment, exit 4 | another process holds the port, as for `picture serve` |
| `seat/egress-proxy.ts` `unlistened`, any other | `STEP_FAILED` (src) | environment, exit 4 | the listen step failed |
| `seat/egress-proxy.ts` `startProxy`, other words | `BAD_ARGUMENT` (src) | usage, exit 2 | the seat tools' usage error |

## Ratchets

| Ratchet | Before | After |
| --- | --- | --- |
| `THROWLESS_HANDLERS` | 14 entries of `seat/`, 51 handlers | none of `seat/` |
| `HANDLER_EXCEPTIONS` | 3 entries | 13 entries (the ten functions above, each with its reason) |

No baseline rose: `src/project/published-copy.ts` moves `readRepositoryFile`'s handler, an absence check, into
`repositoryFileOrDamage` and counts none, as before. `UNTYPED_THROWS`, `JSON_PARSE`, `CASTS`, `DEBT_SUPPRESSIONS` and the
registry's lists are untouched; `git grep -n 'new Error(' -- seat` still finds none.

## Failures that now surface (open point 11)

Of the 51 handlers, every one but two named its failure somewhere: `readRegistry`'s and `rootLine`'s give theirs back
as a value with the error, and two callers of the owner channel dropped that value with no word (review round 1,
finding 2), the run's `unentered` an unreadable registry and an unreadable registry line, and the install's `grantsOf`
an unreadable registry and an unreadable registry line (corrected by the main session, review round 2 note 3). Since
round 2 each names it (below), so no failure of the 51 passes with no word. What changes:

- The owner channel's run (round 2): a registry it cannot read, and a registered root with no entry whose `.limen` it
  cannot read, are a line of its output each, with the path and the read's words, where they were dropped; a registry
  in a home closed to its account stays skipped, as not its own to read, as the alerts' run skips one.
- The owner channel's install (round 2): a registry it cannot read, or one closed to root, is a line of its output with
  the read's words, and gets no right, as before; so is a line of a read registry whose root's `.limen` it cannot read.
- The start tool: a folder whose kind cannot be read after its real path passed ended as `INTERNAL` (exit 5), now
  `PATH_UNREADABLE` (exit 4) naming it.
- The sweep units' check: a temporary folder it cannot make ended Node with an unhandled rejection (exit 1, no class of
  T-02); every failure of the check now has its class, its code and the final line.
- The egress proxy: a port it cannot take, and other words than `run`, now end with their class, code and final line.
- The deployment: a units step of the previous version that fails with a value that is no Limen error no longer
  replaces the deployment's own failure; it is the second error's line.

No seat tool that went on past a failed read stops on it now (the ticket's Risk): every per-item failure still goes to
its run's list and the run goes on.

## Tests written first

Each was written and run at `9635aa49`'s code before the change, with plain `node --test` and the default `TMPDIR`:

- `node --test --test-name-pattern="PATH_UNREADABLE" test/seat/coordinator.test.ts` → exit 1, 3 tests, 1 fail: "PATH_UNREADABLE: a project folder whose kind the folder check cannot read after its real path passed exits 4 naming the folder, with the start again as its step, and runs nothing": actual `[5, { class: 'internal', code: 'INTERNAL', next: null }, false, false, []]`, stderr `internal error: Error: EACCES: permission denied, stat '<tmp>/project'`.
- `node --test test/seat/tool-outcome.test.ts` → exit 1, 3 tests, 1 fail: "a seat tool's run that throws ends with the outcome its failure gives, and a run that returns ends with its own": `TypeError: tools.toolOutcome is not a function` (a new function; the test checks the one ending).
- `node --test --test-name-pattern="PORT_IN_USE|other words than run" test/seat/egress-proxy.test.ts` → exit 1, 2 fail: `TypeError: proxyTool.startProxy is not a function` for "PORT_IN_USE: a proxy whose port another server holds exits 4 naming the port, with the final line" and "the proxy's start with other words than run exits 2 with its usage and the final line, and listens nowhere" (the entry's code ran only as a process, which listens on the fixed port 3128).
- `node --test --test-name-pattern="UNITS_INVALID: a sweep|STEP_FAILED: a sweep|R-032" test/seat/deploy.test.ts` → exit 1, 4 tests, 2 fail: "UNITS_INVALID: a sweep units' check that systemd-analyze fails exits 4 with what it said and its final line, and leaves no folder behind" (round 2 split it, `## Round 2`): `the final line on stderr: expected JSON, got "limen-sweep.service: Unknown key name 'Foo'"`; "STEP_FAILED: a sweep units' check whose temporary folder is not there exits 4 naming it, with its final line": `the final line on stderr: expected JSON, got "Node.js v26.13.1"` (Node's uncaught rejection).
- `node --test --test-name-pattern="T-01: the handlers in src" test/structure.test.ts`, with the `seat/` entries removed first → exit 1: the 51 handlers file by file, `seat/alerts.ts: count 12, baseline 0, handlers at seat/alerts.ts:392, …` through `seat/usage-poll.ts: count 4, …`.

The implementer's run of `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-249-implementer.fails test/seat/coordinator.test.ts test/seat/tool-outcome.test.ts
test/seat/egress-proxy.test.ts test/seat/deploy.test.ts test/structure.test.ts` → exit 0 (the files fail at HEAD):
tests 234, pass 226, fail 8; the six tests above, "R-240 Decision 1: each listed handler exception names a function of
its file that holds a handler the scan would count" (`toolOutcome`, `orFailure`, `resolution` and `researchRoutes` do
not exist there) and "T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by
file, the baseline's".

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-249.fails`
→ exit 0: the new and changed test files run against `9635aa49`'s code (under the gate's private `TMPDIR`), and
`test/seat/coordinator.test.ts`, `test/seat/deploy.test.ts`, `test/seat/egress-proxy.test.ts`,
`test/seat/tool-outcome.test.ts` and `test/structure.test.ts` fail there (tests 234, pass 226, fail 8). The failing
tests:

```
✖ PATH_UNREADABLE: a project folder whose kind the folder check cannot read after its real path passed exits 4 naming the folder, with the start again as its step, and runs nothing
✖ PORT_IN_USE: a proxy whose port another server holds exits 4 naming the port, with the final line
✖ STEP_FAILED: a sweep units' check whose temporary folder is not there exits 4 naming it, with its final line
✖ UNITS_INVALID: a sweep units' check that systemd-analyze fails exits 4 with what it said and its final line, and leaves no folder behind
✖ a seat tool's run that throws ends with the outcome its failure gives, and a run that returns ends with its own
✖ the proxy's start with other words than run exits 2 with its usage and the final line, and listens nowhere
✖ R-240 Decision 1: each listed handler exception names a function of its file that holds a handler the scan would count
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's
```

The implementer also ran the tool itself (`R-249-implementer.fails`, the same 8 of 234), a main-session command of
`plan.md` → `## Commands`; this run is the one that counts.

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-249.gate` → exit 0:
tests 4532, pass 4532; tools 872, pass 872.

After round 2's fixes, the main session's runs again: the gate → exit 0, tests 4540, pass 4540; tools 872, pass 872;
`fails-before.mjs --out node_modules/.rebuild-review/R-249.fails` → exit 0, `test/seat/main-watch.test.ts` and
`test/seat/owner-channel.test.ts` now among the files that fail at HEAD (tests 346, pass 333, fail 13): the eight
above, with the `UNITS_INVALID` test under its round-2 name ("… exits 4 with what it said, its step and its final
line"), and these five:

```
✖ STEP_FAILED: a proxy whose listen fails for another reason than a port another process holds exits 4 naming the port, with the final line
✖ a registered root whose .limen the owner channel's run cannot read is named in its output with the read's reason
✖ a registry the owner channel's run cannot read is named in its output with the read's reason
✖ install names a registered root whose .limen it cannot read in its output with the read's reason
✖ install names a registry it cannot read in its output with the read's reason
```

## Proof

Round 1's runs, from the repository root, by D-161 (a) without the full gate, with plain `node --test` and the default
`TMPDIR`; none of these tests needed a private one. Round 2's runs are in `## Round 2`.

| Command | Exit | Counts |
| --- | --- | --- |
| AC-1: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 151 / 151 pass |
| AC-2: `node --test test/seat/alerts.test.ts test/seat/owner-channel.test.ts test/seat/research-account.test.ts test/seat/usage-poll.test.ts test/seat/egress-proxy.test.ts test/seat/egress.test.ts test/seat/main-watch.test.ts` | 0 | 339 / 339 pass |
| AC-3: `node --test test/seat/deploy.test.ts test/seat/engine-setup.test.ts test/seat/bridge-contract.test.ts test/seat/coordinator.test.ts test/seat/github-setup.test.ts` | 0 | 203 / 203 pass, 0 skipped |
| AC-4: `npx tsc --noEmit` | 0 | |
| AC-5: `npx biome check --error-on-warnings seat test src/project/published-copy.ts` | 0 | 237 files |
| The nearest users: `node --test test/seat/tool-outcome.test.ts test/seat/units.test.ts test/seat/accounts.test.ts test/project/published-copy.test.ts test/project/project-wake.test.ts test/final-line.test.ts test/side.test.ts test/outcome.test.ts` | 0 | 197 / 197 pass |
| `node --test test/runtime/checks-step.test.ts` (reads `readRepositoryFile`) | 0 | 20 / 20 pass |
| The other test files that import a seat module: `node --test test/cli/github.test.ts test/cli/replay.test.ts test/cli/status.test.ts test/config.test.ts test/job/usage.test.ts test/platform/systemd-units.test.ts test/research/engine-run.test.ts test/runtime/coordinator-registration.test.ts` | 0 | 294 / 294 pass |
| The tests that read the changed docs: `node --test test/limit-registry.test.ts test/project/owner-files.test.ts test/project/routes.test.ts test/research/fetch.test.ts test/research/sources.test.ts` | 0 | 109 / 109 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

The first Biome run of the change exited 1 with two formatting differences of its own lines
(`seat/owner-channel.ts` `countedFailure`, `seat/usage-poll.ts` `loginToken`'s signature); both are fixed, and the
run above is the one after.

`test/integrations/github-doctor.test.ts` imports `seat/units.ts`, which this change does not touch, and needs the
gate's private `TMPDIR` under plain `node --test` (R-226 → Open points); it was not run.

## Round 2

Review round 1 failed on findings 1 and 2; `ticket.md` → Decision 1 chose five fixes, the notes 4, 7 and 9 among them.
Round 2 makes those five and nothing else, in the working tree on `9635aa49`.

### What changed

1. **No sink sorts errors** (fix (1), finding 1). `seat/main-watch.ts`: `asProblem` passes no sink to `bestEffort`;
   `orWatchFailure(work)` gives a `WatchFailure` back as a value and throws any other value on, and `asProblem` names
   the value among the watch's problems. `seat/owner-channel.ts`: `publicationFailure(entry, layout, before, run,
   now)` holds the publication and its state's write, gives a `ChannelFailure` back as a value and throws any other
   value on, and `publishProject` counts it (`countedFailure`). Both are listed in `HANDLER_EXCEPTIONS` with their
   reasons, by `researchRoutes`'s form (Deviation 4). The runs end as before: a project's failure is a line of the
   problems, which end the alerts' run and the owner channel's run with RUN_INCOMPLETE, and a bug ends the run as an
   internal error, exit 5 (two guard tests).
2. **The owner channel names what it cannot read of the registries** (fix (2), finding 2). `unentered` gives `cannot
   read the registry <path>: <reason>; a project of it with no entry is not named` and `main of <root>: registered
   with no entry, but cannot read <root>/.limen, so whether it is a project is unknown: <reason>`; the install's
   registry part, now `registryGrants`, gives `cannot read the registry <path>: <reason>; the account gets no read
   right on it` and `cannot read <root>/.limen of <root>, which the registry <path> names: <reason>`. Each is a line of
   the run's or the install's output; neither changes an exit code. `rootLine`'s reason in `test/structure.test.ts`
   names the one root the run skips, one its entries name; `readRegistry`'s reason holds as it was; the header of
   `seat/registries.ts` names the owner channel among the callers (Open point 1).
3. **No generic catch-to-value helper** (fix (3), note 4). `orFailure` is gone: `usageAnswer(input, token)` holds the
   request and `loginText(path)` the login file's read, each its one call with its one handler, listed with the reason
   of that call alone; neither takes work as a parameter.
4. **The proxy's `STEP_FAILED` branch has its test** (fix (4), note 7): "STEP_FAILED: a proxy whose listen fails for
   another reason than a port another process holds exits 4 naming the port, with the final line"
   (`test/seat/egress-proxy.test.ts`), with a listen that rejects with `EACCES`: exit 4, the message, and the final
   line of class environment, code STEP_FAILED.
5. **The `UNITS_INVALID` test checks one mechanism** (fix (5), note 9): "UNITS_INVALID: a sweep units' check that
   systemd-analyze fails exits 4 with what it said, its step and its final line" keeps the failure's class, code and
   words, and "R-032: a sweep units' check that systemd-analyze fails removes the folder it verified the units in"
   takes the folder's removal, checking only that the check failed, so a change of the class alone does not fail it
   (`test/seat/deploy.test.ts`).

### Failing before

Each run in the working tree before its fix, with plain `node --test` and the default `TMPDIR`; the output went
through `tail` or `grep` for reading, so the shell's own exit code was theirs, and `node --test` exits 1 on any failing
test.

- Fixes (1) and (3): `node --test --test-name-pattern="R-240 Decision 1: each listed|T-01: the handlers in src"
  test/structure.test.ts`, with `usageAnswer`, `loginText`, `orWatchFailure` and `publicationFailure` listed and
  `orFailure` taken out of `HANDLER_EXCEPTIONS` first → 2 fail: "R-240 Decision 1: each listed handler exception names
  a function of its file that holds a handler the scan would count", actual `[ 'seat/usage-poll.ts: usageAnswer',
  'seat/usage-poll.ts: loginText', 'seat/main-watch.ts: orWatchFailure', 'seat/owner-channel.ts: publicationFailure'
  ]`; "T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the
  baseline's", actual `[ 'seat/usage-poll.ts: count 1, baseline 0, handlers at seat/usage-poll.ts:262' ]`, the
  handler of `orFailure`, unlisted.
- Fix (2): `node --test --test-name-pattern="owner channel's run cannot read|install names a reg|INTERNAL: an error of
  a project's publication" test/seat/owner-channel.test.ts` → tests 5, pass 1, fail 4: "a registry the owner
  channel's run cannot read is named in its output with the read's reason" and "install names a registry it cannot
  read in its output with the read's reason", actual `[ 0, [] ]`; "a registered root whose .limen the owner
  channel's run cannot read is named in its output with the read's reason" and "install names a registered root whose
  .limen it cannot read in its output with the read's reason", actual `[ 0, undefined, [] ]`: exit 0 and no line. The
  fifth is a guard (below). The registry tests' expected lines first lacked the quoted path Node's `EISDIR` message
  holds: the first scope run after the fix failed on those two alone, whose actual lines held it, and the expected
  strings were corrected; before the fix the actual was no line at all.
- Fix (4): the test passes on round 1's code, which holds the branch, and fails at `9635aa49`, where `startProxy` does
  not exist (`TypeError: proxyTool.startProxy is not a function`, as round 1's proxy tests). That it checks the branch:
  with `unlistened` giving PORT_IN_USE for every error (a temporary edit of `seat/egress-proxy.ts`, undone), `node
  --test --test-name-pattern="STEP_FAILED: a proxy|PORT_IN_USE: a proxy" test/seat/egress-proxy.test.ts` → tests 2,
  pass 1, fail 1: the new test, `code: 'PORT_IN_USE'` where `'STEP_FAILED'` was expected.
- Fix (5): `node --test --test-name-pattern="UNITS_INVALID: a sweep|R-032: a sweep units' check that systemd-analyze
  fails" test/seat/deploy.test.ts`, with two temporary edits of `seat/sweep-units.ts`, each undone: the folder's
  removal pointed at another path → tests 2, pass 1, fail 1, "R-032: … removes the folder it verified the units in";
  the code `UNITS_INVALID` renamed → tests 2, pass 1, fail 1, "UNITS_INVALID: … its step and its final line". At
  `9635aa49` the `UNITS_INVALID` half fails as round 1's test did (no final line), and the `R-032` half passes, since
  that commit removed the folder too: it is the half of round 1's test that `9635aa49`'s own test checked.
- Guards, which pass before and after, since round 1's sinks threw a bug on too: "INTERNAL: an error of a project's
  watch that is no watch failure, a bug, ends the alerts' run as an internal error, exit 5"
  (`test/seat/main-watch.test.ts`) and "INTERNAL: an error of a project's publication that is no failure of its run,
  a bug, ends the run as an internal error, exit 5" (`test/seat/owner-channel.test.ts`), each a runner that throws a
  `TypeError` in the project's step. `test/seat/main-watch.test.ts` changes in nothing else, so it passes at
  `9635aa49` on its own; `fails-before.mjs` judges it with the other changed test files.

### Proof

| Command | Exit | Counts |
| --- | --- | --- |
| `node --test test/seat/main-watch.test.ts test/seat/owner-channel.test.ts test/seat/usage-poll.test.ts test/seat/egress-proxy.test.ts test/seat/deploy.test.ts test/seat/alerts.test.ts test/structure.test.ts test/registry.test.ts` (spec report written by `--test-reporter-destination` to `node_modules/.rebuild-review/R-249-r2-scope.spec`) | 0 | 460 / 460 pass, 0 skipped |
| `npx tsc --noEmit` | 0 | |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings seat src test adrian-rebuild` | 0 | 500 files |

The first Biome run of round 2 exited 1: `grantsOf`'s cognitive complexity was 30 (limit 25) with the lines it names,
and three formatting differences of the new lines; the registry part moved into `registryGrants`, `npx biome format
--write` formatted the two files, and the run above is the one after. The first run of the scope's tests had 2 fails,
the two expected strings above. The full gate and `fails-before.mjs` are the main session's.

Ratchets: `THROWLESS_HANDLERS` holds no `seat/` entry and no baseline changed; `HANDLER_EXCEPTIONS` goes from 10 to 13
entries; the T-31 (4) scan of real waiting in `test/` passes, and no new test waits.

## Deviations

1. **Ten listed functions** (R-240 Decision 1), the shared ending and nine that keep a former handler, where Change 1
   asks each handler for one of R-236's forms: no form reads a thrown value into the tool's own answer without a
   handler (above).
2. **Files outside `seat/`**: `src/project/published-copy.ts` (`repositoryFileOrDamage`, the BAD_DATA of a repository
   file as a value, which the owner channel's run needs; `readRepositoryFile` throws it as before); `docs/setup.md` and
   `docs/seat/README.md` (the changed failures); the tests.
3. **Two tools gain an ending they lacked.** The sweep units' check and the egress proxy printed their failures with an
   exit code and no class, code or final line; their handlers' form is a wrap thrown to `toolOutcome`, so their usage
   and verification failures, which had no handler, end the same way (Change 1: "a failure on the tool's own path ends
   in Limen's error type and the tool's final line"). Deploy shows the check's tail, which now ends with that line.
4. **The two markers are read by listed functions** (round 2, `ticket.md` → Decision 1 (1)). Round 1 passed
   `bestEffort` a sink that threw any value that is no `WatchFailure` or `ChannelFailure`, a sorter of a main path's
   errors, which R-234 Decision 5 forbids (review round 1, finding 1). `orWatchFailure` (`seat/main-watch.ts`) and
   `publicationFailure` (`seat/owner-channel.ts`) now give the marker back as a value by `researchRoutes`'s form and
   throw any other value on; `asProblem` and `publishProject` hold no handler and no sink of their own for it. The
   other choice, steps that return the marker as a value with no handler, would change every step that throws one (16
   sites in `seat/main-watch.ts`, 4 in `seat/owner-channel.ts` and each caller between them), beyond the fix.
5. **Deploy's second error names any failure**, a value that is no Limen error included (above).
6. **Signatures**: `keepRepositoryFile(entry, run, problems)` and `publishProject(entry, run, problems)` push the run's
   problems instead of returning them; `runEntryLine(credentials, project, kind, wrong)` pushes what is wrong;
   `verifySweepUnits` keeps its signature; `startProxy` is new and exported, for its tests. Round 2: `orFailure` is
   gone; `usageAnswer(input, token)`, `loginText(path)`, `orWatchFailure(work)`,
   `publicationFailure(entry, layout, before, run, now)` and `registryGrants(passwd, said, traverse, files)`, the
   registry part of `grantsOf`, which the lines it names took over Biome's complexity limit, are new and private.

## Unmeasured

- How often the changed failures surface on the seat: unmeasured; no metric of `plan.md` → `## Measurement` counts
  them.

## Open points

1. Round 1 left two callers that skipped an unreadable registry with no word, the owner channel's `unentered` and its
   install's `grantsOf`, and `unentered` an unreadable registry line too; round 2 names each on a line of their output
   (`ticket.md` → Decision 1 (2)), and `grantsOf` an unreadable line too, which it read and dropped. Two skips stay, by
   the exception's reason: the run skips a registry in a home closed to its account, as not its own to read, as the
   alerts' run does, and the line of a root its entries name, whose publication reads that root itself (a failure there
   is the project's `ChannelFailure`). The install, which runs as root, names a closed registry with an unreadable one,
   since root enters every home, as the deployment, the alerts' install and the research install refuse both.
2. `WatchFailure` (`seat/main-watch.ts`) is a private marker like `ChannelFailure`; the ticket names only the latter.
   It stays with the same reason, now in its doc comment.
3. `HANDLER_EXCEPTIONS` exempts every handler of a listed function (R-238 → Open point 7); each of the ten new
   functions holds exactly one handler, and none but `toolOutcome` and `orWatchFailure` takes work as a parameter:
   `toolOutcome` is the tools' ending, and `orWatchFailure` gives back no value but its module's `WatchFailure`
   (review round 1, note 4's concern). R-082 pins the counts.
4. The research scan's queued question passes `the queued question <name>` as its channel, which its line does not
   show, since the failure's words name the question, as they did.

The main session added these from the reviews (D-092; the rounds are spent, and no ticket of the plan rewrites these
comments):

5. Round 1 note 5: the sweep units' check and the proxy's start wrap every error that is not Limen's as environment
   `STEP_FAILED` (exit 4), a defect of the tool's own code included, which T-02 classes internal; the sweep check's old
   code gave exit 4 too. R-082, which ends `UNTYPED` and maps system errors to their class, splits a system error from
   a defect for every tool.
6. Round 2 note 1: `orWatchFailure`'s doc comment says its type makes a caller read the returned `WatchFailure`; the
   type does not force it, so a later caller that drops the value would pass tsc and Biome. Its one caller,
   `asProblem`, reads it, and only the module's private class comes back as a value.
7. Round 2 note 2: `seat/registries.ts`' header says the owner channel names what its run cannot read, but the run
   skips a registry closed to its account, as Open point 1 says; a change of that header says so.
