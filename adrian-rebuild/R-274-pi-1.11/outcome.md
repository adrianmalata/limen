<!-- PL: Wynik R-274 (szkic wykonawcy, 22.12): Limen deklaruje Pi 1.11.0, a narzędzie roota przenosi Pi albo mostek
na zainstalowanym drzewie: gdy lockfile ma inną wersję niż deklaracja, buduje drzewo jak przy pierwszej instalacji i
nazywa pakiet z obiema wersjami. Testy zgodności, atrapa silnika, 153 cytowane miejsca źródeł i dokumentacja opisują
1.11.0. Zachowanie żywego Pi 1.11.0 z mostkiem potwierdziły kroki 10.2 i 10.3 na seacie (22.12). -->

# R-274 outcome

## What was done

1. **The declaration** (`src/platform/engine-install.ts`, Change 1): `PI` is 1.11.0 with the ticket's integrity, which
   equals the SHA-512 of the vendored tarball `earendil-works-pi-coding-agent-1.11.0.tgz` (computed here).
2. **Root's install moves Pi or the bridge** (`seat/engine-setup.ts`, Change 2). `build` calls the new
   `installPackages`, which reads the installed tree's lockfile before npm runs. When it holds Pi or the bridge at
   another version than the declared one, older or newer, the staging tree is built as at a first install (`npm install
   --save-exact` of the two declared versions and the latest Claude Code, no `npm ci`), and the tool prints `moves
   <package> from <version> to <version>` for each that moves. A tree at the declared versions keeps `npm ci`; the
   same version with another integrity still ends in `INTEGRITY_MISMATCH`. The swap, the checks of running jobs, the
   stores of logins and the previous tree are unchanged. An installed lockfile that does not read ends with `BAD_DATA`
   (exit 4) before npm installs, with the step `NPM_PAIR_MISSING` already gave: move the tree aside.
3. **The vendored copy** (Change 3): `test/runtime/pi-contract.test.ts` and `test/seat/engine-setup.test.ts` read
   `adrian-rebuild/input/vendor/pi-1.11.0/`. The contract test also requires the three packages' versions to equal
   `PI.version`, so a new declaration without its vendored types fails there.
4. **The fake engine** (`test/fake-engine.mjs`, Change 4) follows 1.11.0:
   - a second user message of one stretch enters the first one's run by its `deliverAs`, or fails on the extension error
     channel with none (E-21); the model of a second start that failed is gone, since 1.11.0 has none;
   - Pi's `system` entry holds the `model` section, so the first run on another model records one more (E-23);
   - the JSON stream holds the entries and custom messages that `session_start` handlers add, before `agent_start`;
   - a listener of `pi.events` that throws is reported as an extension error.
5. **The comments and the documents** (Change 5): each of the 153 ranges of Pi's sources that a comment cites was
   checked in 1.11.0 and names that version's lines; the comments with a version and no lines were checked too. The
   four documents name 1.11.0, and `docs/seat/README.md` and `docs/seat/agent-setup.md` say when the install moves Pi
   or the bridge and what it prints.

## What changed in Pi between 1.5.1 and 1.11.0 that Limen's comments, fake or code meet

Read in the sources, nothing run but the modules the tests load (D-203).

| From | Change | What it means here |
|---|---|---|
| 1.6.0 | `--mode json` prints the events of `session_start` handlers (`modes/print-mode.js:57-73`) | the wrapper and the research runner get the context message's `message_start` and `message_end` first and read them as activity `think`; `entry_appended` they do not read; no code change |
| 1.6.0 | an abort gives each call that had not started the result `Operation aborted` and runs no handler (`agent-loop.js:479-487`) | no code depends on it; the fake's words abort only between calls, which its comment says |
| 1.6.0 | an event-bus listener's error is an extension error, no longer `Event handler error (<channel>)` (`core/extensions/loader.js:454-471`) | not in the ticket; the fake follows; no code reads either text |
| 1.6.0 | a component's `render()` gives `readonly string[]` | the status line and the entry component build a new array at each render, so they fit; the adapter's comments say so |
| 1.8.0 | a second `prompt()` in one tick is queued into the first run (`core/agent-session.js:1811-1819`, E-21) | the wake hook's one send per sweep stays; its two comments no longer rest on E-21 |
| 1.8.0 | the session folder is made at the first write, not at the start (`core/session-manager.js:829-832`) | not in the ticket; a job that ends before its first turn leaves no `session/`; its three readers (`src/job/continuation.ts`, `src/job/usage.ts`, `src/picture/activity.ts`) already treat a missing one as empty |
| 1.9.1 | the system prompt has a `model` section (`core/system-prompt.js:115-116`, E-23) | besides a model switch, the first run of each session continued from Pi 1.5.1 records one `system` entry, since the old entries name no model |
| 1.11.0 | file tools take a leading `@` and Unicode spaces of a path as written (`core/tools/path-utils.js`) | not in the ticket; Limen's hooks already read the path as written |
| 1.6.0, 1.7.0 | "Could not restore model …" and a `models.json` error are printed on stderr in JSON mode | not in the ticket; `src/runtime/engine-login.ts` reads the first stderr line, and neither can come before it: Limen always gives `--model`, root's agent folders hold no `models.json`, and the other errors that warning can carry (a provider's composition, a failed refresh) have no path on a route that only lacks a login |
| 1.7.0 | `calculateCost` prices image output apart (`dist/models.js:711-735`) | an image model's rate; the comment says so. The catalog's rates of `claude-opus-5-5` are the same |

No behaviour that Limen's code relies on is gone.

## Proof

From the repository root, on Node 26.13.1 (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/seat/engine-setup.test.ts test/platform/engine-install.test.ts` → exit 0; tests 74, pass 74,
  fail 0, skipped 0.
- AC-2 `node --test test/runtime/pi-contract.test.ts test/fake-engine.test.ts` → exit 0; tests 80, pass 80, fail 0,
  skipped 0. The type contract gives no diagnostic on 1.11.0's own types.
- AC-3 `npx tsc --noEmit` → exit 0.
- AC-4 `git grep -n -F '1.5.1' -- src hook seat docs` → exit 1, no match.
- AC-5: "an install over a tree whose lockfile holds Pi at another version …" and the same for the bridge show the
  declared version in the new tree, the older one in `.previous` and no `npm ci`; "a next install runs npm ci …" is the
  unchanged path; "INTEGRITY_MISMATCH: an install over a tree whose lockfile holds Pi at the declared version with
  another integrity runs npm ci …" is the wrong integrity.
- AC-6: no test of the vendored copy skips here (skipped 0 in AC-1 and AC-2); a script outside the repository mapped each
  cited range from 1.5.1 to 1.11.0 by `diff`, and the ranges whose lines changed, and eight that were loose before, were
  read by hand.
- Every test file that can run the fake engine or a changed module, in four parts side by side, before the last
  rewrapping of comments: `test/cli` 1234, `test/hook`, `test/job`, `test/owner` and `test/project` 1082,
  `test/runtime` 554, the rest of `test/` 1794 → each exit 0; 4664 pass, fail 0, skipped 0.
- After it: `test/structure.test.ts`, the reference, link, section and requirement tests → tests 179, pass 179; the
  group-peer, steering, status line, adapter and bridge-view tests → tests 144, pass 144.
- `node adrian-rebuild/tools/check.mjs` → exit 0. `npx biome check --error-on-warnings .` → exit 0 (533 files), and the
  same on `adrian-rebuild` → exit 0.
- `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0 (356 of 356) after the main session's edit of its fixture
  (Change 6); with 1.5.1 in it 23 failed.

## The tests that failed before the change

Both runs came with the new tests written and before any change of the code they test.

`node --test test/seat/engine-setup.test.ts test/platform/engine-install.test.ts` → exit 1; tests 74, pass 69, fail 5:

```text
✖ an install over a tree whose lockfile holds Pi at another version runs npm install of the declared versions and the latest Claude Code, and no npm ci, and keeps that tree as the previous one
  AssertionError [ERR_ASSERTION]: the package-lock.json npm wrote holds @earendil-works/pi-coding-agent 1.4.0 with integrity sha512-rdu4…, and Limen declares 1.5.1 with integrity …
  {"class":"environment","code":"INTEGRITY_MISMATCH","next":null}
  4 !== 0
✖ an install over a tree whose lockfile holds the bridge at another version …            (the same, 4.9.0 against 5.0.3)
✖ an install that moves Pi and the bridge names each with the version it moves from and to, and an install that moves neither names none
✖ BAD_DATA: an installed lockfile that npm did not write ends the install with exit 4 …, before npm installs   (npm ci ran first)
✖ Pi and the bridge are declared with their supported versions and the integrity of those versions' tarballs    ('1.5.1', expected '1.11.0')
```

The first two fail for the ticket's reason: after `npm ci` from the old lockfile the integrity check ends the run.
The new test of another integrity at the declared version passes before and after: it guards the path that stays.

`node --test test/fake-engine.test.ts` → exit 1; tests 38, pass 33, fail 5:

```text
✖ a continuation on another model starts its first run with one more system entry, and one on the same model with none   (no second 'system')
✖ the JSON stream holds the entry and the message a session_start handler adds, before the run's agent_start
    actual: [ 'agent_start', 'message_end' ]
✖ a listener of pi.events that throws is reported on stderr as an extension error, and the run goes on
    errors: 'Event handler error (kendex:rate-limit): boom\n'
✖ E-21: of two sends made in one stretch while the session is idle the first starts the run and the second enters it by its deliverAs
    starts: [ '/race\nsay done', 'first', 'second' ], entered: [ 'first', '/race\nsay done' ]
✖ E-21: a second send of the stretch with no deliverAs enters no run, and Pi reports its error
```

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-274.fails` → exit 0:
the new and changed test files over HEAD's code fail. In `test/seat/engine-setup.test.ts` and
`test/platform/engine-install.test.ts` these five:

```text
✖ BAD_DATA: an installed lockfile that npm did not write ends the install with exit 4 naming the file and the tree to move aside, before npm installs
✖ Pi and the bridge are declared with their supported versions and the integrity of those versions' tarballs
✖ an install over a tree whose lockfile holds Pi at another version runs npm install of the declared versions and the latest Claude Code, and no npm ci, and keeps that tree as the previous one
✖ an install over a tree whose lockfile holds the bridge at another version runs npm install of the declared versions and the latest Claude Code, and no npm ci, and keeps that tree as the previous one
✖ an install that moves Pi and the bridge names each with the version it moves from and to, and an install that moves neither names none
```

The fake engine is a file of `test/`, which the copy takes with the tests, so its five tests pass there; the implementer's
in-tree run above is their proof (D-276 (4)).

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-274.gate` → exit 0: tests 4664, pass 4664;
tool tests 875, pass 875.

## Deviations from the ticket

1. The fake engine also follows a change the ticket does not list, the report of an event-bus listener's error, since
   its comment described Pi 1.5.1's text (Change 5).
2. An installed lockfile that does not read now ends the install before npm runs, with `BAD_DATA`, where npm used to
   fail on it; the tool must read it to know whether something moves.
3. The fake does not model `Operation aborted`: its words abort a run only while it waits for its next answer, so the
   model would be code no test reaches. The comment of `runTools` says so.

## Unmeasured

Measured on the seat, 2026-12-22 (steps 10.2, 10.3): the install moved Pi 1.5.1 → 1.11.0; the bridge contract passes for
the four coordinators and a new job; the trial route F014 landed; M-14 2.5–3.9 s from a coordinator's start to its context
message (`plan.md` → `## State`, `limen-rebuild-138`, or `state-log.md`). At the commit:

- `unmeasured`: Pi 1.11.0 live with the bridge 5.0.3 — the install that moves the seat's tree (step 10.2), then the bridge
  contract on a new coordinator session and a new job, and the trial route (step 10.3). No M-NN measures it.
- `unmeasured`, M-14: the start time of a coordinator and a job on the new engine.

## Open points

1. Closed by the main session: the fixture of `test-seat-check.mjs` (Change 6).
2. The plan's engine facts (E-3, E-16, E-17, E-19 to E-24) cite 1.5.1's lines; E-21 and E-23 changed as the table says.
3. `pi-rpc.mjs`, `fake-pi-rpc.mjs`, `same-task.mjs` and `test-same-task.mjs` in `adrian-rebuild/tools/` describe Pi 1.5.1's
   RPC mode. Read since, 2026-12-22 (`limen-rebuild-138`), in the vendored sources of both versions: `rpc-types.d.ts` and
   `json-event.js` are the same, the event types of `agent-session.d.ts` and pi-agent-core's `types.d.ts` too, and each is in
   `pi-rpc.mjs`'s `MARKS`; a prompt is answered as before. What changed does not reach the runner: the events of
   `session_start` handlers now come on stdout, no assistant message among them, and diagnostics on stderr. So a same-task
   run needs no change of these tools.
   `seat-check.mjs` cites the bash tool's timeout text of 1.5.1, which is the same in 1.11.0 (`core/tools/bash.js:306`).
4. Two comments, from the review: `promptMessage` in `test/fake-engine.mjs` leaves out that Pi's `prompt` also reads a
   running run before the login check, and `PiModelCost` in `src/runtime/pi-api.ts` cites pi-ai's `model-schema.d.ts`
   without its folder `dist/providers/`.
