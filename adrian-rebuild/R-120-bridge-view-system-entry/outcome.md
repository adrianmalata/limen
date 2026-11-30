<!-- PL: Wynik R-120 (30.11 przy `d1195ca`, zamknięty): widok bridge'a szuka końcowego ciągu wiadomości
użytkownika tak jak bridge, z wpisem `system` Pi włącznie, więc pierwsza tura z wiadomością kontekstową przed tym
wpisem idzie ścieżką REBUILD: wiadomość kontekstowa jako własny rekord, odpowiedź Claude Code „No response
requested.”, potem prompt. Fake engine dopisuje pusty wpis `system` Pi przed pierwszym przebiegiem sesji. Osiem testów,
nowych i zmienionych, pada przy `HEAD`; po rundzie poprawek 1 (F1, F2: martwy warunek i komentarze widoku) bramka sesji
głównej 1618/1618, recenzja PASS w dwóch rundach. Zgodność z plikiem sesji Claude Code na seacie jest `unmeasured`
(krok 4.1 przy a0.4.1). -->

# R-120 outcome

## Done

- Review round 1 (`review.md` → Round 1, `ticket.md` → Decision 1), in `src/runtime/bridge-view.ts` only, no test
  changed: F1, `rebuiltHistory` drops `&& last.text.length > 0`, which never failed (`storedText` gives every user
  record text, `[empty]` or `[image]` when nothing else is left, and a summary record always has text), so the rule is
  `records.at(-1)?.role === "user"`; the comments of `rebuiltHistory` and `NO_RESPONSE_REQUESTED` state it as "the
  last record is a user record". F2, `restart`'s comment lists what the bridge sends in one sentence and says in a
  sentence of its own that Claude Code's reply stands after the history's records when they end in a user record.
- Change 1, `src/runtime/bridge-view.ts`:
  - `trailingRun` walks back over the messages as Pi hands them, `system` entries included, and stops at the first
    message that is no user turn (`isUserTurn`: `user`, `custom`, `compactionSummary`), so a `system` entry ends the
    run (engine fact 2, `bridge@5.0.3/src/session-persistence.ts#L413-L417`). `history` is every message before the run
    with `system` entries dropped. A first call of `[custom, system, user, custom]` now takes `rebuild` with the custom
    message as its history; `[system, user]` stays `fresh`.
  - A new private `rebuiltHistory` gives the history records and, when the last of them is a user record,
    `{ role: "assistant", text: [NO_RESPONSE_REQUESTED] }` after them. Every user record has text (an empty or
    image-only message stands as `[empty]` or `[image]`), so the role alone decides, and a tool result, a `tool` record,
    is excluded by it (Change 1's "user record with text (not a tool result)", read as Decision 1 says). `rebuild` and
    `restart` use it, so the record stands after the history and before the prompt record (in `restart`, before the
    re-sent request and the notice). A history that ends in an assistant record or a tool result gets none (engine
    fact 3; Out of scope).
  - `NO_RESPONSE_REQUESTED = "No response requested."` is exported; its comment states the rule as "the last record is
    a user record" and cites E-23 and step 4.1.
  - The comments of `serve` (the first-call branch), `fresh`, `rebuild`, `restart`, `trailingRun`, `history` and the new
    `rebuiltHistory` say this and cite D-148 and E-23; `restart`'s comment names only what the bridge sends in its list
    and puts Claude Code's reply in a sentence of its own. The file's opening comment says that the contract compares
    the first user record, not the first prompt.
- Change 2, `test/fake-engine.mjs`: a new `systemEntry()` gives Pi's empty `system` entry (`{ role: "system", content:
  "", timestamp }`) when the session's entries hold none yet, and `execute` puts it ahead of the run's first messages,
  after the custom messages held while the session was busy (`flushPendingCustom`). It is decided when the run starts,
  not when it is prepared, because the fake prepares the task's run at its start, before the runs a hook starts while
  the session waits; otherwise both would get one. A continuation opens the copied session file, which holds the entry,
  so it adds none; a compaction adds none either, since the check reads every entry of the session, not only the
  compacted context (Pi's compaction keeps the entry, `core/session-manager.js:189`, `:894`). The `context` event still
  drops `system` entries (`modelCall`, unchanged). The comment cites `agent-session.js#L1387-L1393`, E-23 and D-148;
  the file's opening comment names the entry.
- Change 3, tests:
  - `test/runtime/bridge-view.test.ts`, after the test at `:114` (unchanged, (d)):
    (a) `:138` "E-23: a first call with a custom message before Pi's system entry rebuilds the session: that message,
    Claude Code's reply, then the prompt": `rebuild`, `[ctx]`, `No response requested.`, `task\n\ncue`.
    (b) `:153` "a rebuilt session whose history ends in an assistant record gets no record of Claude Code's before the
    prompt".
    (c) `:163` "a rebuilt session whose history ends in a tool result gets no record of Claude Code's before the
    prompt".
    (e) `:173` "E-23: a query restarted after a compaction, with a history that ends in a user record, gets Claude
    Code's reply before its request" (Deviation 1).
  - `test/cli/spawn.test.ts:538` (was `:536`): the worker's first view is `rebuild` with three records: the whole
    `context.md`, `No response requested.`, then `${task}\n\n${cue}`. The name now says "as its own record, then Claude
    Code's reply, then its task and the cue as one prompt"; the comment above it cites E-23 and D-148.
  - `test/fake-engine.test.ts`, each expectation that the fake's entry changes:
    - `:128` "a message sent with triggerTurn false while idle is appended at once and starts no run": the whole view
      of the one call, `[context first]`, `No response requested.`, `[say done]`, instead of the last record.
    - `:224` "compact writes the compaction entry, …": the fake's summary counts 3 messages, not 2 (the entry, the
      task, the reply), with a comment.
    - `:251` "compact threshold during the task's run …": 4 messages, not 3 (the entry, the task, the tool call, its
      result), with a comment.
    - `:284` "the context's buildContextEntries gives Pi's compaction-aware entries: …": the last list holds three
      `message` entries, not two (the run after the compaction is the session's first), with a comment.
    - New, `:321` "E-23: Pi's empty system entry enters the transcript once, after a custom message sent before the
      session's first run and before its prompt; a later run and a continued session add none" (Deviation 2).
  - `test/cli/continue.test.ts`: no expectation changed. A continuation's first call takes `rebuild` on a history that
    ends in its parent's assistant message, so no record is added, and its copied session holds the entry already;
    the seven A-051 continuation goldens pass unchanged.
  - No other expectation in the suite changed: the gate's other view tests (`test/s4-steering.test.ts`,
    `test/hook/wake.test.ts`, the other spawn tests) read the last record or count text, which the change keeps.
- Change 4, `docs/`: searched (`git grep -n -i` for "first call", "first prompt", "one prompt", "trailing run",
  "system entry", "bridge" and "context message" under `docs/`); no doc says how the context message and the first
  prompt reach the model under the bridge. `docs/setup.md:185` says the hook sends the message "before its first prompt
  and with no turn of its own", and `:189` that the cue, notices and digest "come last in the run's prompt"; both stay
  true. No doc changed.

## Proof

All from the repository root at `d1195ca`, with the change in the working tree. The first two rows, both Biome rows,
`tsc` and `check.mjs` are the implementer's runs after review round 1's fixes; the gate row is the main session's run
on the final tree (protocol step 4).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/runtime/bridge-view.test.ts` (AC-1) | 0 | 22/22 |
| `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/fake-engine.test.ts`, with AC-1's file in one run (AC-2–AC-4) | 0 | 114/114, fail 0, cancelled 0, skipped 0 |
| `git grep -q 'No response requested' -- src/runtime/bridge-view.ts` (AC-5) | 0 | — |
| `git grep -q 'D-148' -- src/runtime/bridge-view.ts test/fake-engine.mjs` (AC-6) | 0 | — (6 lines and 1 line) |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-120.gate` (AC-8), the main session's run after the fixes | 0 | 1618/1618, fail 0, cancelled 0, skipped 0, 356.2 s |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-120.fails` (AC-7), the main session's run after the fixes | 0 | 4 of 85 fail (`## Fails before`) |
| `npx biome check --error-on-warnings .` (AC-9) | 0 | 311 files |
| `npx tsc --noEmit` | 0 | — |
| `node adrian-rebuild/tools/check.mjs` (AC-9) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 36 files |

Gate runs of the implementer, both with `--out node_modules/.rebuild-review/R-120.gate`:
1. Exit 0: `ℹ tests 1618`, `ℹ pass 1618`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0`, `duration_ms 354180`. After
   it, four comments of `src/runtime/bridge-view.ts` were reworded (the opening comment wrapped at 120 columns, and the
   doc comments of `rebuild`, `restart` and `rebuiltHistory`), so its tree was not the final one.
2. On the tree handed back for review, exit 0: `ℹ tests 1618`, `ℹ pass 1618`, `ℹ fail 0`, `ℹ cancelled 0`,
   `ℹ skipped 0`, `duration_ms 358628`. Review round 1's fixes came after it (one condition and comments of
   `src/runtime/bridge-view.ts`); with them, the four files of AC-1–AC-4 ran again: 114/114.

The main session's gate runs: before review round 1, exit 0, 1618/1618 (358.2 s); after its fixes, on the final tree,
exit 0, 1618/1618 (356.2 s), with `fails-before.mjs --out` again exit 0 and the same four failures.

The suite at `HEAD` holds 1613 tests; the five new ones are (a), (b), (c), (e) and the fake's transcript test. No test
failed in any gate run.

An exploratory plain run of the whole suite (`node --test --test-concurrency=4 … 'test/**/*.test.ts'`, outside the
gate's environment), made with the new fake and the unchanged view to find the expectations the fake's entry changes,
failed 11 tests of `test/cli/github.test.ts` and `test/s10-doorbell.test.ts` with `unsafe owner or permissions on
/tmp`: the GitHub poller refuses a key below the world-writable `/tmp`, which is why the gate sets a private `TMPDIR`
(`adrian-rebuild/tools/gate-env.mjs`). These tests run no code this ticket changes, and both gate runs passed them.

## Fails before

The bridge-view tests were written first and run on the unchanged `src/runtime/bridge-view.ts`:
`node --test test/runtime/bridge-view.test.ts` → exit 1, `tests 22`, `pass 20`, `fail 2`: (a) and (e); (b) and (c)
pass at `HEAD`, since `HEAD` adds no record anywhere (they guard the new rule's limits). (a)'s output, stack left out:

```
✖ E-23: a first call with a custom message before Pi's system entry rebuilds the session: that message, Claude Code's reply, then the prompt (1.386696ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
  +   'fresh',
  -   'rebuild',
      [
        {
          role: 'user',
          text: [
  +         'ctx\n\ntask\n\ncue'
  -         'ctx'
          ]
        },
  -     {
  -       role: 'assistant',
  -       text: [
  -         'No response requested.'
  -       ]
  -     },
  -     {
  -       role: 'user',
  -       text: [
  -         'task\n\ncue'
  -       ]
  -     }
      ]
    ]
```

(e) gave one joined record at `HEAD`, `task\n\ncue\n\n<summary text>\n\nsteer`, then the notice, with no history.

Every changed or new test against the code at `HEAD`, the fake included: `node adrian-rebuild/tools/fails-before.mjs
--out node_modules/.rebuild-review/R-120.fails-true-head test/runtime/bridge-view.test.ts test/cli/spawn.test.ts
test/fake-engine.test.ts` → exit 0. Named paths are the only files it copies over `HEAD`, so `test/fake-engine.mjs`
was `HEAD`'s there. `ℹ tests 85`, `ℹ pass 77`, `ℹ fail 8`; the eight are exactly the new and changed tests above
except (b) and (c):

| Test | At `HEAD` |
|---|---|
| bridge-view (a) | `fresh` with `ctx\n\ntask\n\ncue`, as above |
| bridge-view (e) | one joined record and the notice |
| `spawn.test.ts:538` | `path: 'fresh'`, one record `${context}\n\n${task}\n\n${cue}` |
| `fake-engine.test.ts:128` | one record `context first\n\nsay done` |
| `fake-engine.test.ts:224` | "summary of 2 messages" |
| `fake-engine.test.ts:251` | "summary of 3 messages" |
| `fake-engine.test.ts:284` | `['compaction', 'late', 'message', 'message']` |
| `fake-engine.test.ts:321` | no `system` among the kinds, `system: []` |

The main session's run of protocol step 4 (AC-7), after its own gate (1618/1618, 358.2 s, exit 0): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-120.fails` → exit 0, first line
`fails-before: test/cli/spawn.test.ts, test/fake-engine.test.ts, test/runtime/bridge-view.test.ts fail at HEAD (exit
1)`; `ℹ tests 85`, `ℹ pass 81`, `ℹ fail 4`. With no paths it copies every changed file under `test/`, the new
`test/fake-engine.mjs` included, over `HEAD`, so the new fake runs with the unchanged view. The four that fail there:

| Test | At `HEAD`'s view with the new fake |
|---|---|
| bridge-view (a) | `fresh` with `ctx\n\ntask\n\ncue` |
| bridge-view (e) | one joined record and the notice |
| `spawn.test.ts:538` | `fresh`, one joined record: the unchanged view drops the fake's entry before it finds the run |
| `fake-engine.test.ts:128` | one joined record, for the same reason |

The fake's own four expectations (`fake-engine.test.ts:224`, `:251`, `:284`, `:321`) pass in that mix, because they
check the new fake itself; they fail in the run above, with `HEAD`'s fake. So each of the eight changed or new tests
that should fail at `HEAD` fails in one of the two runs, and (b) and (c) pass in both by design. (The implementer's
draft had the two groups of this mix the other way round; the main session's run corrected it.)

## Deviations from the ticket

1. One test more than Change 3 lists in `test/runtime/bridge-view.test.ts`: (e), for `restart`, since Change 1 puts
   the record after the history of `restart` too and no other test reaches that branch.
2. One test more in `test/fake-engine.test.ts`: the transcript test at `:321`. That file holds a test for each Pi
   behaviour the fake reproduces (its opening comment; T-28 (5)), and AC-10 asks that the fake writes the entry only
   where Pi 1.5.1 would: the test shows it once, after the custom message sent before the first run and before the
   prompt, and not in a later run or a continued session.
3. The fake's entry carries a `timestamp`, as each message the fake makes and Pi's own entry do; the ticket writes it
   as `{ role: "system", content: "" }`.

## Unmeasured

- `unmeasured` (M-02, and seat step 4.1 again on a0.4.1, D-148): that the view of a new session's first call equals
  the Claude Code session file on the seat: the context message alone as the first user record, then `No response
  requested.`, then the prompt. The bridge contract compares only the first user record (R-116 widens it).
- `unmeasured` (Risk 1, no M-NN covers it): engine fact 3 for a REBUILD after the first turn whose history ends in a
  user record; the view declares the record there too.

## Open points

1. `seat/bridge-contract.ts` (out of scope) still says the view's first user record of a new session's first call "is
   its prompt (E-14)" (doc comment of `viewPrompt`, `:68-69`) and that it compares against "the prompt that
   src/runtime/bridge-view.ts declares" (opening comment, `:2-4`). After this change that record is the context message
   alone, as Facts 6 of the ticket says; only the comments are stale, the comparison is right. No test runs the
   contract on the first-turn shape that failed in step 4.1 (a context message, then Pi's `system` entry, then the
   prompt): the synthetic Pi session of `test/seat/bridge-contract.test.ts:27-34` has neither (review round 1, note 3).
   Both go to R-116, which rewrites the contract (`plan.md` → `## Tickets` → the notes; D-092).
2. The fake models Pi's entry only where engine fact 1 names it, before a session's first run. Pi records one whenever
   the system prompt's sections differ from the last ones recorded; whether a Limen session changes them after its
   first run (its tool list, for example) was not checked here (guessed: no), and the fake records none there. Only
   such a second entry lets a `restart` history end in a user record; test (e) stands for it with Pi's entry after the
   compaction summary (`test/runtime/bridge-view.test.ts:177`), where Pi keeps the first entry before the summary, and
   the rule it checks does not depend on where the entry stands (review round 1, note 1).
3. Pi's compacted context puts the kept `system` entry before the summary (`core/session-manager.js:189`); the fake's
   compacted context leaves it out. The view is the same either way, since an entry at the start ends no run and
   converts to no record.
