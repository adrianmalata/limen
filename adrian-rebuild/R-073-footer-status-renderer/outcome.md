<!-- PL: Wynik R-073 (T-15, T-16, T-10; D-244), szkic implementera z 8.12. Nowy `src/project/owner-view.ts` renderuje
części właściciela (Done z publikacją `main`, In progress, Waiting for you) z rekordów, Gita, plików pytań i linku kopii,
bez sond Herdr i systemd; tę samą funkcję wołają nagłówek `limen status` (okno `status-days`, `Project <root>`) i hook
komunikacji, który po każdym `agent_end` koordynatora dopisuje wpisy czatu `limen-question` (bloki pytań) i
`limen-footer` (stopka), tylko gdy tekst różni się od najnowszego wpisu w gałęzi sesji. `limen ask` i `limen escalate`
drukują koordynatorowi jedną linię, a rejestr właściciela traci `## Closing overview`. Po nieudanej bramce sesji głównej
atrapa API silnika w `adrian-rebuild/tools/role-context.mjs` dostała `registerEntryRenderer` (zmiana 9), a
`test-context-size.mjs` przechodzi. Stan: zamknięty 8.12: bramka 3502/3502 (narzędzia 800/800), `fails-before.mjs` 6 z 30 na HEAD, recenzja PASS w rundzie 1 (uwagi do R-189, R-191, R-085 albo przyjęte). -->

# R-073 outcome: The footer and `limen status` share one renderer; question blocks are chat entries

Drafted by the implementer on 2026-12-08 under D-161 (a): the tests of the ticket's scope and of the files whose code
the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-7), the `fails-before.mjs` run (AC-6)
and the review are the main session's. `ticket.md` → Decisions (D-244 (1)–(9), (14), (15) and the four technical points)
are followed as written; the points that needed an engineering choice are under Deviations and Open points.

## Done

1. **One renderer (Change 2, T-25).** New `src/project/owner-view.ts`, `ownerParts(root, { since, now? })`:
   - `Done`, oldest first: each commit of local `refs/heads/main` since the window's start whose one `Limen-Command:`
     trailer is `land <id>`, `ticket done …` or `ticket drop …`, by each `spec/features/{done,dropped}/<month>/FNNN-slug/
     outcome.md` it adds (`git log --no-renames --diff-filter=A --name-only --since`), as `<title> (FNNN): landed|done|
     dropped` with the `outcome.md` path indented below; the title from that commit's `ticket.md` (`ticketTitle`). A land
     counts by the `landed.at` of the record its trailer names (jobs, then the archive), a `ticket done` or a drop by its
     commit's time (D-244 (16)). The label is `Done (published <sha12>, local main has <n> more commits):` from
     `copiedCommit` against local `main` (`commitsNotIn`), `0` included, and `Done` alone with no copy, a damaged link
     (status names it on its copy line) or a root with no Git `main`.
   - `In progress`: each record that `shownState` calls running, `FNNN <role> · running <time> · <activity>` (activity
     = the pulse of `renderJobDirectory`, the same as status's running line), or `FNNN <role> · queued <time>, <n>
     ahead` from the record's `queued` while the pulse is `queued`.
   - `Waiting for you`: `openQuestions`, each `waiting for owner since <date>: <question> (Q-NNN, FNNN)` with the ticket
     from `questionTicket` (left out for none), an escalation's `Owner channel: …` line below it (T-05 3a).
   - Each label on its own line, items indented, `<label>: nothing` for an empty part (D-244 (1), (4)); every line
     through `wrapped(…, OWNER_WIDTH)` (the registry's `line-width`, now an `enforcedAt` place of it; `docs/setup.md`'s
     generated table follows). It reads no Herdr or systemd probe and writes nothing (T-04).
2. **`limen status` (Change 3).** `src/project/summary.ts` opens with `Project <root>`, then `ownerParts` over
   `status-days` (`since: scan.now - RECENT_MS`), then its own parts unchanged; "not proof of an idle project", and the
   local variable `plant` of that function renamed `project`.
3. **The hook (Change 4).** `hook/communication.ts`, coordinator sessions only (`LIMEN_JOB` ≠ 1): `registerEntryRenderer`
   for `limen-question` and `limen-footer`, drawing the entry's `data.text`, each line wrapped to Pi's width 4 spaces
   deeper (`textComponent`); an `agent_end` handler that reads the whole branch (`piSessionEntries`), takes the Done
   window from the newest owner message (`ownerText`), else the branch's first entry, else now, appends each block
   (`ownerBlocks`) whose text differs from the newest `limen-question` entry of its Q-NNN, then the footer when it differs
   from the newest `limen-footer` entry. No state in the hook. A failure of the appends or of the render is a side
   channel (`FOOTER`, field `pi.appendEntry`, event `agent_end`) kept in the coordinator's refusal file; a guard's
   refusal of the branch goes through `recorded` (T-32 (4)). The side-channel helpers became `SideChannel` /
   `ChannelFailure` / `channelFailure`, and `keepFailures` takes the event it names.
4. **The blocks (D-244 (8)).** `src/owner/questions.ts`: `ownerBlocks(root, since)` gives every open question's
   `questionBlock` (an escalation's with `ownerChannelLine`) and every question answered at `since` or later with the
   `limen show` line, now one function `questionState`, which `src/job/listing.ts` uses too (T-25 (2)). `wrapped` takes a
   width and is exported; `waitingLine` builds the T-21 (2) line for both status's open questions (no ticket, as
   before) and the footer (with it); `recordedLine` is the one line of D-244 (7).
5. **The adapter (Change 4, T-32).** `src/runtime/pi-api.ts`: `PiApi.registerEntryRenderer`, `PiEntryRenderer`,
   `PiComponent`, `PiCustomEntry`, `PiEntryData`, `PiSessionEntry`, the place `entry <type>`, and the guards
   `piSessionEntries` (time and type of each entry, a message entry's message, a custom entry's custom type) and
   `piEntryData` (`data.text`, optional `data.id`). The contract (`test/runtime/pi-contract.ts`) checks the renderer's
   entry and every branch entry against Pi (`rendererEntryFields`/`Fits`, `sessionEntryFields`/`Fits`); `PiComponent`,
   like `PiFooter`, is pi-tui's `Component`, which the vendor copy lacks (seat step 7.2 is its check).
6. **`ask` and `escalate` (Change 5).** A coordinator's question prints `Question Q-NNN is recorded; the owner sees its
   block after your reply, so do not write it again.`; a job's line is unchanged; the question is recorded as before.
7. **The word (Change 6).** "status line" for Pi's bar in `templates/manual.md` step 3, `hook/wake.ts`'s log line (and the
   comment of `notify`), the comments of `src/runtime/pi-api.ts` and `hook/statusline.ts`; type names and the place value
   `footer statusline` stay (`hook-set.ts` already said "status line").
8. **The register (Change 7).** `templates/registers/owner.md` loses `## Closing overview` and its marker; the reference
   `test/runtime/context-message/owner-facing-coordinator.md` was rewritten with `node --test test/rewrite-references.ts`
   (116/116) and read in `git diff` (the section gone, step 3's word): 25,347 → 24,882 bytes; budgets unchanged.
9. **Docs (Change 8).** `docs/commands.md`: `limen status`'s head, `ask`'s and `escalate`'s one line; `docs/jobs.md`: a
   section "The footer and question blocks". `plan.md` → step 7.2 is the main session's edit.
10. **Test support.** `test/fake-engine.mjs` gives `registerEntryRenderer` and `getBranch`; the fake `pi` of
    `test/runtime/hook-set.test.ts` and `test/runtime/pi-api.test.ts` gives `registerEntryRenderer`; the E-13 tests of
    `test/hook/communication.test.ts` fire every `agent_end` handler (`fireEach`), since a coordinator's hook now has two.
11. **The measuring tool (Change 9, `ticket.md` → Decisions (5)).** The main session's gate after the first `DONE` failed
    on five tests of `adrian-rebuild/tools/test-context-size.mjs` (`TypeError: pi.registerEntryRenderer is not a
    function` at `ownerEntries`, from `install` in `adrian-rebuild/tools/role-context.mjs`). The stub engine API of
    `install` now gives `registerEntryRenderer: () => undefined`, as the test fakes do, so `context-size.mjs` measures a
    ref with or without the hook's entry renderers; the file's `PL:` summary says so. Nothing else in the tool changed.

## Tests

- `test/project/owner-view.test.ts` (new, 7): the golden of D-244 (1)–(5), (14) on a fixture (a land, a `ticket done`,
  a drop, a running and a queued job, a worker's decision, an answered one, a request, an escalation, a copy 2 commits
  behind); empty parts say `nothing` with no parenthesis without a copy; `0 more commits`; the Waiting ids equal
  `openQuestions`; a window after a land's `landed.at` leaves it out though its commit is later; no line over 100; no
  Herdr or systemd probe (fake `herdr` and `systemctl` that leave markers; `projectStatus` as the control).
- `test/cli/status.test.ts`: status opens with `Project <root>`, then exactly `ownerParts` over `status-days`, then
  `Running (0):`; "none found (not proof of an idle project)" with a Herdr that lists no agent; the `--all` test's header.
- `test/hook/communication.test.ts`: the footer appended with `ownerParts`' text since the owner's message; none when
  the newest footer holds it, one when only an older does; blocks of a new coordinator question, a worker's, an answered
  one's with its answer line, before the footer, none for a block the branch holds; both renderers draw the text wrapped
  to the width; BAD_DATA of a renderer's entry and of a branch footer with no text; a failed `appendEntry` kept in the
  refusal file; a job registers no renderer and appends nothing.
- `test/cli/ask.test.ts`, `test/cli/escalate.test.ts`: the one line, the file as before.
- `test/runtime/pi-contract.test.ts`: a fixture API without `registerEntryRenderer` and a custom entry without `data`
  are named; the real Pi 1.5.1 vendor copy passes.
- `test/runtime/context-message.test.ts`: the coordinator's message asks for no closing overview.

## Proof

| Command | Exit | Tests |
|---|---|---|
| `node --test test/project/owner-view.test.ts` | 0 | 7/7 |
| `node --test test/cli/status.test.ts` (concurrency 4) | 0 | 58/58 |
| `node --test test/hook/communication.test.ts` | 0 | 91/91 |
| `node --test test/cli/ask.test.ts` | 0 | 21/21 |
| `node --test test/cli/escalate.test.ts` | 0 | 6/6 |
| `node --test test/runtime/pi-contract.test.ts` | 0 | 38/38 (vendor test run, 0 skipped) |
| `node --test test/runtime/context-message.test.ts` | 0 | 57/57 |
| `node --test test/rewrite-references.ts` | 0 | 116/116 |
| `node --test test/runtime/pi-api.test.ts` | 0 | 55/55 |
| `node --test test/runtime/hook-set.test.ts` | 0 | 4/4 |
| `node --test test/limit-registry.test.ts` | 0 | 10/10 |
| `node --test test/templates.test.ts` | 0 | 14/14 |
| `node --test test/references.test.ts` | 0 | 4/4 |
| `node --test test/structure.test.ts` | 0 | 84/84 |
| `node --test test/job/listing.test.ts` | 0 | 3/3 |
| `node --test test/job/usage.test.ts` | 0 | 15/15 |
| `node --test test/fake-engine.test.ts` | 0 | 28/28 |
| `node --test test/s3-finish-wake.test.ts` | 0 | 9/9 |
| `node --test test/s4-steering.test.ts` | 0 | 9/9 |
| `node --test test/hook/wake.test.ts` | 0 | 54/54 |
| `node --test test/cli/decide.test.ts` | 0 | 39/39 |
| `node --test test/cli/show.test.ts` | 0 | 22/22 |
| `node --test test/hook/statusline.test.ts` | 0 | 9/9 |
| `node --test adrian-rebuild/tools/test-context-size.mjs` (after Change 9) | 0 | 6/6 |
| `npx tsc --noEmit` (after Change 9) | 0 | — |
| `node adrian-rebuild/tools/check.mjs` (after Change 9) | 0 | 0 errors |
| `npx biome check --error-on-warnings` on every changed file | 0 | — |
| `npx biome check --error-on-warnings adrian-rebuild/tools/role-context.mjs` (Change 9) | 0 | — |

The main session's gate after the first `DONE` (`ticket.md` → Decisions (5)): exit 1, the product's tests 3502/3502, the
tools' tests 795/800, the five failures all of `adrian-rebuild/tools/test-context-size.mjs` with `TypeError:
pi.registerEntryRenderer is not a function`; after Change 9 that file passes 6/6. The gate itself (AC-7) is the main
session's to run again.

## Fails before

AC-6, the main session's run on 2026-12-08: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-073.fails test/project/owner-view.test.ts test/cli/status.test.ts
test/hook/communication.test.ts test/cli/ask.test.ts test/cli/escalate.test.ts` → exit 0 (all five files "fail at HEAD
(exit 1)"); at `5f02304b` with the new tests, 30 tests, 24 pass, 6 fail: `test/project/owner-view.test.ts`,
`test/cli/status.test.ts` and `test/hook/communication.test.ts` at load (they import `src/project/owner-view.ts`, which
HEAD lacks), and these three by name:

- T-15: the coordinator's decision with a rule of the published copy is a file of its own that keeps every part, and
  its output is the one line
- limen ask: the coordinator's request is Q-001, and its output is the one line that the owner sees its block
- limen escalate: the escalation of a ticket at its round limit is Q-001 of kind escalation with the ticket and the
  four parts, and prints the one line that the owner sees its block

The implementer's run, which names the tests of the three files that fail at load one by one only through their
mechanism, against the code before the change (the working tree with only the tests written):

- `node --test test/project/owner-view.test.ts` → exit 1, `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '…/src/project/owner-view.ts' imported from …/test/project/owner-view.test.ts` (tests 1, fail 1); the same for
  `test/cli/status.test.ts` and `test/hook/communication.test.ts`, which import the renderer.
- `node --test --test-name-pattern="one line" test/cli/ask.test.ts` → fail 2: the output was the block
  (`'Q-001 (request)\nI need: a GitHub token with read access\n…'`), not the one line.
- `node --test --test-name-pattern="one line" test/cli/escalate.test.ts` → fail 1: the output was the block, the owner
  channel line and "Only the owner closes Q-001, …".
- `node --test --test-name-pattern="registerEntryRenderer|lacks its data" test/runtime/pi-contract.test.ts` → fail 2:
  no diagnostic named `ExtensionAPI.registerEntryRenderer` or the entry's `data`, since the adapter declared neither.
- `node --test --test-name-pattern="closing overview" test/runtime/context-message.test.ts` → fail 1: the message held
  "Closing overview".

## Deviations

1. **Where the closes come from.** The Done part takes the closes from Git (the closing commit's trailer and the
   `outcome.md` it adds), and the record only for a land's time; a land whose record is gone from the jobs and the
   archive counts by its closing commit's time (seconds after its merge). A ticket kept open by `land --keep-open` is
   no close, since no `outcome.md` is added.
2. **Small forms the decisions leave open** (engineering, D-183): a queued job whose queue has not decided its place
   yet (`ahead` null) shows `queued <time>` with no `, <n> ahead`; a running job whose spawner still sets it up (no
   `startedAt`) shows no `running <time>`; a job of no ticket is named by its role alone; an unreadable job folder's
   activity is `unknown`. A resolved escalation gets no block entry (the owner channel's action was the owner's own),
   and an open question's block entry holds no `Asked at …; open.` line (T-15's "rendered block").
3. **Files outside the ticket's list:** `src/job/listing.ts` (one `questionState`), `docs/setup.md` (the generated
   limits table), the three test fakes and the E-13 tests of item 10, `hook/statusline.ts`'s and `test/runtime/
   pi-contract.ts`'s comments.

## Unmeasured

- `unmeasured`, M-12 (seat step 7.2): a footer or block entry does not reach the model under the bridge, and Pi draws
  both in the seat's TUI (one screenshot).
- `unmeasured`, M-05: the share of model replies with their own Done / In progress / Waiting for you lines, now that the
  owner register asks for none.

## Open points

1. The owner parts at status's head are unfiltered by `--ticket` and keep the 7-day window with `--all` (they are the
   footer's view); `docs/commands.md` says so. R-189 takes it (`plan.md` → Notes of R-073).
2. Status's own `Open questions` part keeps today's waiting line without the ticket ("its own parts as today"), so a
   question with a ticket shows `(Q-NNN, FNNN)` at the head and `(Q-NNN)` below. R-189 takes it (`plan.md` → Notes of
   R-073).
3. `hook/statusline.ts`'s place value `footer statusline` (refusal text "Pi footer statusline") and the type names
   `PiFooter*` keep Pi's word `setFooter`; R-085 renames them with T-18's words (`plan.md` → Notes of R-073).
4. The footer is appended at every `agent_end`, so a run that continues with a follow-up in a new agent loop can get a
   footer after each loop when the text changed between them.
5. An entry renderer's BAD_DATA is drawn by Pi in the entry's place; the refusal reaches `limen status` through the
   branch guard at the next `agent_end`, which refuses the same entry.
