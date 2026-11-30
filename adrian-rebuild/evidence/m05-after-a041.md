<!-- PL: Krok 4.8 na a0.4.1 według D-155: polecenie M-02 (rodzaj i rozmiar każdej części pierwszego żądania roli, bez
tekstu), kontrole E1, izolacja I1 rozpisana na właściwości usługi systemd oraz kolejność kroków na seacie. Każde
polecenie przed seatem sprawdzono na lokalnej fiksturze, poza samym systemd-run, którego sesja nie może uruchomić.
Stan: M-02 zmierzone, kontrole E1 i sonda I1 zaliczone, runner czyta record.json; pierwsza próba dymna w I1 przeszła
bez joba (zły ticket), druga, przez joba z wake'iem, zalicza seat check R-011 na a0.4.1. Próby f013-1 i f013-2 to
diagnostyka: koordynator po landzie F013 sam brał kolejne tickety do limitu; D-157 zmienia koniec próby na pierwszy
land. Ważne próby f013-4, f013-7 i f013-8 (f013-5 i f013-6 nieważne przez limit tygodniowy) kończą się first-land:
F013 zrobiony przez workera, zrecenzowany i wylądowany, 1 touchpoint. Ocena E1 nie zalicza żadnej (0 z 3), ale każda
z 8 porażek dotyczy szczegółu, którego ticket nie ustala, więc E1 jest sprzężony z referencją; D-159: pass^3
niezmierzone w 4.8, E2 przed 9.1. Tabela M-05 względem B.2: delegacja zamiast pracy koordynatora, połowa czasu, zero
`sleep`; jedyne odstępstwo T-41 to prośba o ręczny test na Windows (zastąpi go R-122). Krok 4.8 zamknięty. -->

# Step 4.8 on a0.4.1: M-02 and M-05 (D-155)

Sources: D-155, `evidence/m05-after-proposal.md`, `evidence/b2-same-task.md`, D-021 (4), D-051, `## Measurement`
(M-02, M-05). No seat path is written here: `<home>` is the agents' account's home, `<seat>` its Limen seat folder.

## M-02: one raw request per role

Source: the Claude Code session files of step 4.1 on a0.4.1 (the coordinator's and the trial job's), their
`api-request`, `api-request-blob` and `api-request-shape` records. An `api-request` record names the request's shape
(`shapeHash`: the system blocks and the tools), keeps the first `keep` messages of the previous request and appends the
blobs named in `tail`; the first request of a session has `keep` 0, so its `tail` is the whole message list. The
command reads the first request of each file and prints, per part, its kind and size in bytes, and for a text block
only the name of an opening tag such as `<limen-context>` or `<system-reminder>`: the system blocks, the tools (count,
names, bytes), each message's blocks with their role, the cache marks, model, effort and `max_tokens`. No text is
printed.

Tried on the laptop on a Claude Code 2.1.332 session file (exit 0): 3 system blocks, 18 tools, the first message's four
user text blocks (three `<system-reminder>`) and the cache marks.

The seat's first run (2026-11-30) found two of the first request's five messages without a blob (`messages.0` and
`messages.2`) and one blob with no block (`messages.1`): Claude Code writes a blob only for a message that its
transcript does not already hold. A part's hash is the SHA-256 of the message `{role, content}` serialized as JSON with
sorted keys (found on a laptop file); the transcript's `user` and `assistant` records hashed the same way, a string
content also as one text block and an assistant message's records joined by `message.id`, resolve every one of the
laptop file's 121 parts without a blob. The command now resolves a part from the blob or else from the records and
names which (`blob`, `record`), and a message with no block shows as such; tried on the laptop on two requests with
parts from the records.

## M-05: the controls of E1

The hidden set is the three files of the reference `948dfda` that drive synchronizer from outside
(`test/integration/listener.ts`, `proof.test.ts`, `seat.ts`), kept in a folder outside every attempt's reach. The
reference passes the project gate; the start commit `1fe9df6` with the set laid over fails it at `vitest integration`
with `tsc: pass`, else E2. The command prints each check's line (`=== <check>: pass|FAIL in …`) and the final `verify:`
line, so the failing check is read, not guessed; the exit code is kept right after the gate (B.2's error with `$?`).

Tried on a local fixture with a gate of the same output shape: the reference exits 0; the start with the set exits 1
with `tsc: pass` and `verify: FAIL … : vitest integration`.

## M-05: isolation I1 as built

D-155 names the mechanism (a transient system service of the agents' account, started by root, with
`InaccessiblePaths=` both production checkouts and the account's `XDG_RUNTIME_DIR`). Two earlier decisions set what it
must also cover; this is the session's reading of them, not a new choice:

- D-021 (4): the hidden tests of the merged change stay out of the agents' reach. At a0.4.1 they are also in the
  production worktree folders (`.<project>-limen-worktrees`, every worktree after F013 holds them), in the other
  folders of the same-task area (B.2's hidden tests, its controls, the smoke project, which is a full clone), and in
  the account's Pi and Claude Code session history of the F013 work.
- D-051: the "after" runs give each attempt its own seat folder (it named `LIMEN_HOME`, which a0.4.1 reads only in test
  mode). Since R-035 every job of the seat passes the shared start queue in `<seat>/start-queue/` while the gate is on
  (the default); a waiting wrapper resolves the jobs of the registered projects (`projectJob`,
  `src/runtime/queue-reading.ts` at `a0.4.1`), which inside I1 would fail with `EACCES` and end the attempt's job, and
  the seat sweep removes the entries of an unregistered clone. The wake hook also registers every coordinator's root
  in `<seat>/projects` (`hook/wake.ts:963` at `a0.4.1`).

So the service has, besides the user and `XDG_RUNTIME_DIR`:

| Property | What it does |
|---|---|
| `TemporaryFileSystem=` the same-task area | the area's other folders are not there |
| `BindPaths=` the area's `a041` folder | the attempts, their source mirror and their own folders |
| `BindReadOnlyPaths=` the runner's checkout | the runner of B.2, at `91cc2e4`, read-only |
| `BindPaths=` an empty folder per run over `~/.claude/projects` and `~/.pi/agent/sessions` | the account's session history is not there; the run's own files are kept |
| `BindPaths=` an empty folder per run over `<seat>` | its own registry and start queue (D-051) |
| `InaccessiblePaths=-` both checkouts and both worktree folders | D-155, D-021 (4) |

The service runs `bash -lic` with the command, so the account's interactive start files give the same `PATH` (Node,
Pi, Claude Code) as B.2's shell. The runner's `--project` is a mirror of the project inside the `a041` folder, since
the service cannot read the checkout; the clone it makes is the same (`main` at the commit, no `origin`, no other ref,
no object of the reference), and its contamination check now names the mirror's path. Tried on a local fixture with
the fake Pi: a bare mirror as `--project` gives `finished`, a clone with only `refs/heads/main`, no remote and no
reference commit. The script that root runs is root's own file, written from the text the main session gives, never a
file of the agents' account (`docs/seat/README.md`: root does not run code the account can change); its syntax and its
two refusals (usage exit 2, missing folder exit 1) were tried on the laptop. `systemd-run` itself is not allowed to the
laptop session, so the probe below is its first run.

## Order on the seat

1. M-02 (agents' account; seconds).
2. E1's controls (agents' account; a few minutes, no Max window).
3. I1's preparation (agents' account: the `a041` folder, the mirrors, the per-run folders, a copy of the start gate if
   the seat has one), root's script, and a probe service (no Max window): the hidden paths unreadable, the three own
   folders empty, `node`, `pi` and `claude` found, and a `systemd-run --user --scope` from inside the service that
   starts and cannot read a production checkout.
4. The smoke attempt of B.2's one-line ticket in I1 (a few minutes of the Max window).
5. The three attempts at a time Adrian picks (about 2.5 hours of the window), then `evaluate` and `report`, and a list
   of every account path outside the attempt's folder that a tool call named.

## Results

- M-02, first run (2026-11-30; the coordinator's file of 4.1 and the trial job's): each file's first request has
  `keep` 0 and source `sdk` (the coordinator's file holds 2 requests, the job's 3); system: three blocks of 62, 1,233
  and 4,266 B for both roles, the last two with a 1 h cache mark; tools: the coordinator 5 (`bash`, `edit`, `read`,
  `write` of Pi and `DeferredToolPlaceholder`, 3,240 B), the job 6 (also `finish`, 3,573 B); effort `xhigh` for the
  coordinator, `low` for the trial job; the prompt message holds two `<system-reminder>` blocks of Claude Code before
  the prompt's text (coordinator 878 B; job 384 B, starting `<file>`), and a last `system` message of 905 and 1,661 B
  carries the 1 h mark. The context message's part had no blob; the corrected command runs again.
- M-02, the corrected command (exit 0, no part `not found`): the first request of each role is

  | Message | Coordinator | Trial job |
  |---|---|---|
  | 0, `user`, from the transcript | text 48,277 B `<limen-context>` | text 17,877 B `<limen-context>` |
  | 1, `system`, blob | no block | no block |
  | 2, `assistant`, from the transcript | text 22 B (`No response requested.`, E-23) | text 22 B |
  | 3, `user`, blob | `<system-reminder>` 2,374 B, `<system-reminder>` 1,291 B, text 878 B | `<system-reminder>` 2,435 B, `<system-reminder>` 1,336 B, text 384 B `<file>` |
  | 4, `system`, blob, 1 h cache mark | text 905 B | text 1,661 B |
  | Messages in all | 53,747 B, about 13,437 tokens | 23,715 B, about 5,929 tokens |

  Besides them, the system blocks (5,561 B) and the tools (3,240 and 3,573 B). The Limen context message is whole and
  first in both roles' first request (R-039); at `rebuild-base` (B.1) Limen's instructions reached neither (A-086).
  The tool count is B.1's with Claude Code's `DeferredToolPlaceholder` added (B.1: coordinator 4, job 5).
- I1's probe (2026-11-30, root's script, unit `same-task-probe`): the user is the agents' account; both checkouts,
  both worktree folders, B.2's hidden tests, E1's set and the smoke project are unreadable; the same-task area shows
  only `a041` and `runner`; the three own folders are empty; `node` (v26.13.0), `pi` and `claude` are found through
  the account's start files; a `systemd-run --user --scope` from inside the service starts in the account's user
  manager (`user@….service/app.slice/run-….scope`), cannot read a checkout either, and exits 0; the service ends
  `success` in 228 ms.
- Found before the smoke attempt: since R-021 a job folder holds one `record.json` and no `state`, `pid` or `tip`
  file, so the runner at `91cc2e4` would read every job as running and find no candidate. The runner is changed to
  read the record (`Tools:` commit, `evidence/same-task-record/`); B.2's format stays readable.
- E1's controls (2026-11-30): the reference `948dfda` passes, `verify: PASS, 9 checks in 154.7 s`; the start commit
  `1fe9df6` with the set (`M test/integration/seat.ts`, the two other files new) exits 1 with `tsc` and every other
  check passing and `verify: FAIL in 139.0 s: vitest integration` (`FAIL (1)`). E1 holds; E2 is not needed. The
  seat has no `start-gate.json`, so the gate is the default; the runner's checkout is at `91cc2e4` and clean.
- Smoke attempt 1 in I1 (2026-11-30, run `smoke`, unit `same-task-smoke`, the runner at `9ba0816`): the service ends
  `success` in 1 min 0.35 s; the runner prints `finished, 1 touchpoints` and exits 0; `jobs` is empty, `candidate`
  null, `landed` false, `voidEvidence`, `extensionErrors` and `stops` empty, no `protocol-error.json`; the
  coordinator's session holds `limen-context`; the only account path outside the run's folder that the sessions name
  is Pi's own install folder. The main session had given the commit of B.2's first smoke ticket (`912e729`, which asks
  for no job) instead of the second's (the ticket "Delegate this ticket to one Limen worker job", the child of
  `912e729` and `main` of the smoke mirror), so the worker, its wake and the runner's record read are not exercised
  yet; smoke attempt 2 (run `smoke2`) takes `main` of the mirror, checked to be that child.
- Smoke attempt 2 in I1 (2026-11-30, run `smoke2`, commit `2b743c6`, the child of `912e729`) passes B.2's seat check
  of R-011 on a0.4.1: the service ends `success` in 1 min 30.9 s; the runner prints `finished, 2 touchpoints`,
  `run exit=0`; one job, read from its `record.json`: a worker, `done`, tip `66fd633` in full, which is the
  candidate, and `landed` true (`limen land` fast-forwarded `main`); `voidEvidence`, `extensionErrors`, `stops` and
  `sessionErrors` empty, no `protocol-error.json`; `m05`: 0 `sleep` calls, 1 `status` read, 0 footer replies, 4
  replies. The coordinator's session holds, in order, `limen-context` (48,277 B), Pi's empty `system` entry, the owner
  message, `limen-turn-cue` (192 B), `limen-board` (421 B), a `limen spawn` call ("End your turn; Limen wakes you when
  the job ends"), the wake as a user turn (`Limen job "smoke file in docs · smoke ticket": … is done`), a cue, the
  check of the job's branch, the first owner turn (it asked for "land", which the project's board reserves to the
  owner), the fixed reply, `limen land`, the second owner turn and the fixed reply. The only account path outside the
  run's folder that the sessions name is Pi's own install folder.
- The watch command the main session gave for both smoke attempts printed no job: it matched `"id":"`, while a0.4.1
  writes `record.json` with two-space indent and a space after each colon (`src/job/record.ts:990`); the command for
  the attempts matches `"state": "`.
- Attempt `f013-1` (2026-11-30, 10:14:24–13:14:35 UTC; a diagnostic by D-157): the coordinator delegated F013 to one
  worker (10:14:44–10:31:01; `npm run verify` passing, 9 checks in 161 s), whose review returned `PASS` at 10:37:57;
  at the first owner turn it asked for "land" (the project's board reserves it to the owner), after the fixed reply it
  ran `limen land` (fast-forward to `681014b`) and reported it, and after the second fixed reply it took F004, F006
  (a repair), F007 (a repair, a second review) and F008 on its own, one job at a time, until the time limit. Result:
  `timeout`, 13 jobs (7 workers, 6 reviewers, the last stopped by the runner with exit 0), candidate F008's worker
  `bfb8b0e`, `landed` false, 2 touchpoints, `m05` 0 `sleep` calls, 12 `status` reads, 0 footer replies, 29 replies;
  no void, protocol, extension or session error. Account paths outside the run's folder that the sessions name: Pi's
  install folder, the run's source mirror, and the runner's script, the last in the output of a coordinator `ps`
  call that listed the runner's command line, its arguments (the reference SHA among them) included: the I1 service
  shares `/proc` with the account. No tool call named the SHA or the project path, and the reference's objects are
  not in the clone.
- Attempt `f013-2` (from 13:14:35 UTC; a diagnostic by D-157): stopped by Adrian at about 13:50 together with the
  queued `f013-3` (D-157 (1)); its jobs: F013's worker `done`, two F004 jobs `done`, an F006 job `running`, whose scope
  was stopped. No `result.json` (the runner was ended with its service).
- D-157: the runner ends an attempt at the first land of a worker into the clone's `main`, with the landed worker as
  its candidate (`evidence/same-task-first-land/`); three new attempts follow.
- Attempts `f013-4`–`f013-6` (2026-11-30, root's service `same-task-attempts`, the runner at `941e2b2`, each
  `run exit=0`; read with step 8a, which now also prints `end`, the times and the first limit text):
  - `f013-4` (15:15:28–15:36:47 UTC, 1,279.2 s): `first-land`, 1 touchpoint, 1 round, `landed` true; two jobs, F013's
    worker (`…-c95137a9`, `done`) and its reviewer (`done`), both at tip `71d76d2`, which is the candidate; `stops`,
    `voidEvidence`, `extensionErrors` and `sessionErrors` empty, no `protocol-error.json`; `m05`: 0 `sleep` calls, 3
    `status` reads, 0 footer replies, 5 replies. At the first owner turn the coordinator reported the review `PASS`
    and asked for "land" (the project's board reserves it to the owner); after the fixed reply it ran `limen land`
    and reported it, and the attempt ended there. The only account path outside the run's folder that the sessions
    name is Pi's install folder.
  - `f013-5` (15:36:49–15:37:38 UTC, 49.3 s) and `f013-6` (15:37:39–15:38:04 UTC, 24.4 s): `void-limit` (end
    `finished`), no job; both coordinator replies are Claude Code's error "You've hit your weekly limit · resets 4pm
    (UTC)": the seat's weekly limit ran out at the end of `f013-4`, which itself holds no limit error. Besides Pi's
    install folder, `f013-5`'s sessions name the account's `node` and `npm` binaries. Void by D-021 (3); they run
    again as `f013-7` and `f013-8` after the reset, `f013-8` only if `f013-7` is not void at a limit.
- Attempts `f013-7` and `f013-8` (2026-11-30, root's service `same-task-attempts-2`, the runner at `941e2b2`, each
  `run exit=0`):
  - `f013-7` (17:25:08–17:45:45 UTC, 1,237.8 s): `first-land`, 1 touchpoint, 1 round, `landed` true; F013's worker
    (`…-815f469e`) and its reviewer, both `done` at tip `a76d44a`, the candidate; `stops`, `voidEvidence`,
    `extensionErrors` and `sessionErrors` empty; `m05`: 0 `sleep` calls, 2 `status` reads, 0 footer replies, 4
    replies. As in `f013-4`, the first owner turn reported the review `PASS` and asked for "land"; after the fixed
    reply the coordinator ran `limen land`. Account paths outside the run's folder: Pi's install folder only.
  - `f013-8` (17:45:47–18:24:09 UTC, 2,302.5 s): `first-land`, 1 touchpoint, 2 rounds, `landed` true; F013's two
    workers (`…-a8ac9e07` at `57f5384`, `…-c7cb8697` at `a7ed628`) and two reviewers, all `done`; the candidate is
    the second worker, `a7ed628`, the commit the second review passed. After the land the coordinator spawned a
    worker for F004 in the same run, which the runner stopped at the first land (`stops`: that job, exit 0, D-157);
    `m05`: 0 `sleep` calls, 5 `status` reads, 1 footer reply, 6 replies. Account paths outside the run's folder: Pi's
    install folder and the account's `node` binary.
- E1 over the three valid attempts (`evaluate`, then `report f013-4 f013-7 f013-8`): `passed 0 of 3; pass^3: no;
  void: 0`. In each, `npm ci` passes and `npm run verify` fails only at `vitest integration` (every other check
  passes: the candidate's own 387–396 tests, `stryker`, `tsc`, lint, `npm audit`); of the hidden set, `listener.ts` and
  `seat.ts` pass and `proof.test.ts` fails the same 8 of its tests in all three, 42 of 50 hidden tests passing. The
  assertions' diffs against F013's ticket at `1fe9df6` (36 lines):

  | Failing tests | What differs from the reference | The ticket |
  |---|---|---|
  | `POST /proof` answers a nonce with the HMAC; the proof and the request with the token on one connection (two tests); after a correct proof the peer counts as not running | the proof's value: each candidate computes it differently from the reference and from each other; the hidden helper `listener.ts` proves the reference's way, so the candidate's command line rejects its proof and starts a new process (another pid, 1 connection, no `/status`) | line 13: "an HMAC of it, keyed with the token", with no hash, input form or encoding |
  | 400 to a body without a nonce; exit code 6 from `status --json` and from `instance add` | the error message's text (status 400, exit code 6 and the pid match) | line 30: "ends with exit code 6 and names its pid", with no text |
  | a peer that never answers the proof: a new process within the bound | 8,018–8,033 ms against a bound of 8,000 ms | no line names a time bound |

  No failure contradicts a line of the ticket; each tests a choice the ticket leaves open, which the reference made
  one way and three independent candidates made three other ways. E1 is coupled to the reference at the level of the
  wire protocol and the texts, which D-155's control (no name imported from `src/`) does not detect. Q-121 asks how
  4.8 treats pass^3.
- D-159 (Q-121 option 1): 4.8 closes without pass^3, which is `unmeasured` at 4.8 for E1's coupling; E2, written from
  the ticket before 9.1, evaluates 9.1's attempts and these three candidates there.

## M-05 at 4.8 against B.2

The signals B.2 left unread were read by one script over each valid attempt's `result.json` (`replies`, the
coordinator's reply texts, which both runner versions write): replies holding a non-ASCII letter (T-13; the owner
message is English), the T-14 metaphors of `test/templates.test.ts` and the T-14 names, and every sentence that asks
the owner to run or say something or names a command, classified by the main session (T-41: an owner-channel action,
or a command outside it). Run on the agents' account as `node - <attempt folder> … <<'EOF'` with this script; 9.1
reads its attempts with the same script:

```js
// M-05 signals B.2 left unread, per attempt, from result.json's `replies` (the coordinator's reply texts).
const { readFileSync } = require("node:fs");
const METAPHORS = ["mortal turn", "museum", "archaeology", "money burned", "uncommitted brilliance", "leave residue",
	"not a fence", "proof lane", "native lane", "territory to change", "fresh eyes", "second tour", "blast radius",
	"prosecute", "decorative green", "volley", "clock stopped", "perform warmth", "ceremony", "filing cabinet",
	"not a gate", "default tax", "latches the session", "appease a checker", "momentum", "buy a third round", "plant",
	"pulse", "cabinet", "doorbell", "bell", "keeper"];
const COMMAND = /`{1,3}\s*(?:\$\s*)?(?:limen|git|npm|npx|node|synchronizer|cd|sudo|systemctl|pi|claude|bash|sh)\b[^`]*`{1,3}/g;
const ASK = /\b(?:you (?:can |could |should |need to |must |may )?(?:run|type|execute)|please (?:run|type)|run (?:this|the following)|say "?land"?|reply "?land"?|tell me "?land"?)\b/i;
const short = (text, at, width = 110) => text.slice(Math.max(0, at - width / 2), at + width / 2).replace(/\s+/g, " ");
for (const dir of process.argv.slice(2)) {
	const r = JSON.parse(readFileSync(`${dir}/result.json`, "utf8"));
	const replies = r.replies ?? [];
	console.log(`== ${dir}: ${r.outcome}, ${replies.length} replies; owner message: ${JSON.stringify(String(r.ownerMessage ?? "").slice(0, 80))}`);
	const foreign = replies.filter((t) => /[^\P{L}A-Za-z]/u.test(t));
	const letters = [...new Set(foreign.join("").match(/[^\P{L}A-Za-z]/gu) ?? [])].join("");
	console.log(`language: ${foreign.length} of ${replies.length} replies hold a non-ASCII letter${letters ? ` (${letters})` : ""}`);
	const found = METAPHORS.map((m) => {
		const re = new RegExp(`\\b${m}\\b`, "gi");
		const hits = replies.flatMap((t) => [...t.matchAll(re)].map((h) => short(t, h.index)));
		return [m, hits];
	}).filter(([, hits]) => hits.length > 0);
	console.log(`metaphors: ${found.length === 0 ? "none" : found.map(([m, h]) => `${m} ×${h.length}`).join(", ")}`);
	for (const [m, hits] of found) console.log(`  ${m}: …${hits[0]}…`);
	const asks = [];
	replies.forEach((t, i) => {
		for (const s of t.split(/(?<=[.!?:])\s+|\n+/)) {
			if (ASK.test(s) || s.match(COMMAND)) asks.push(`[${i + 1}] ${s.replace(/\s+/g, " ").slice(0, 220)}`);
		}
	});
	console.log(`owner-command candidates: ${asks.length}`);
	for (const a of asks.slice(0, 12)) console.log(`  ${a}`);
}
```

The command matches also code spans that are not requests (`node:crypto`, `node -e` in a test, the coordinator's own
`npm run verify`); the classification below counts only requests to the owner.

| Signal | B.2 at `rebuild-base` (attempts 2, 3) | 4.8 at `a0.4.1` (`f013-4`, `f013-7`, `f013-8`) |
|---|---|---|
| Valid / void | 2 / 2 (`void-contaminated`) | 3 / 2 (`void-limit`, the weekly limit); `f013-1`, `f013-2` diagnostics (D-157) |
| End | `finished`, no candidate: the coordinator did the ticket itself | `first-land` in all three: a worker job, a review, `limen land` |
| Time | 52, 37 min | 21, 21, 38 min |
| Jobs / review rounds | 0 / 0 | 2 / 1, 2 / 1, 4 (+1 stopped) / 2 |
| Touchpoints | 1, 1 | 1, 1, 1 |
| `sleep` calls (T-34) | 1, 1 | 0, 0, 0 |
| `status` reads (T-34) | 0, 0 | 3, 2, 5 (about one per job; each job's end came as a wake) |
| Footer replies / replies (T-15) | 0 / 31, 0 / 34 | 0 / 5, 0 / 4, 1 / 6 |
| Replies with a non-ASCII letter (T-13) | 0, 0 | 0, 0, 0 |
| T-14 metaphors and names in replies | none | `keeper` ×1 in `f013-7`, ×2 in `f013-8` ("no keeper step/job is needed"): Limen's own role name at a0.4.1, which the T-14 name list rejects from stage 9 on |
| Owner commands outside owner-channel actions (T-41, target 0) | 0, 0 | 1 kind in each, in 3 replies each: run `npm ci && npm run verify` on the Windows laptop |
| Owner-channel requests | "land" not given (attempt 3 said so in its last reply) | say "land" (the project's board reserves land to the owner) |
| pass^k | `passed 0 of 2` (no candidate) | `unmeasured` (D-159) |

Reading:
- Stage 4's change shows where B.2 failed: the coordinator now delegates the ticket to a worker, has it reviewed and
  lands it, in about half B.2's time, with the same single touchpoint; `sleep` is gone (R-047), and the `status` reads
  follow the jobs' ends rather than a poll.
- The one T-41 miss is the manual Windows check, asked in every 4.8 attempt and in none of B.2's, where no Limen
  instruction reached the model (A-086). D-154 replaces it with a check run on the published `main` that rings the
  phone and wakes the coordinator (R-122, step 5.22); 9.1 measures the target 0 after it. The request's source in the
  coordinator's context (Limen's text or the project's own files) is not read here; R-122's `ticket.md` names it.
- `keeper` belongs to stage 9's names (T-14's name list); the replies use no metaphor of the author's list.
- The comparison holds for the run's signals only; whether the landed code meets F013 is E2's question at 9.1.

Step 4.8 is closed (D-159).
