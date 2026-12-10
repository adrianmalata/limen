<!-- PL: Wynik (szkic) ticketu R-080: model Picture trzyma tylko dane z zapisów. Treść miejsc, krawędzi, cech i
podróży idzie jako Markdown (`body`, `project.description`), renderer HTML z `src/picture/markdown.ts` znika, schemat
to `architecture-map-model/4`, a otwarte prośby do właściciela dają przypięcia `requests` i wpisy dnia `requested`.
Ostrzeżenie `ticket.no-touches` daje już tylko `checkTickets` Picture; szablony modułu, kontrakt i `docs/picture.md`
mówią to samo. Runda poprawek 1 dodała test odczytu otwartych próśb przez `limen picture build` (F1), obie reguły
Picture w sekcji kontraktu o front matter (F2) i słowo „place ids” w `docs/picture.md` (F3). Stan: zamknięty; bramka
sesji głównej zielona (3708/3708, narzędzia 800/800), recenzja PASS w rundzie 2. -->

# R-080 outcome

## What was done

Two implementer runs made the change. The first made Changes 1–6 and the code and tests of Change 9, then stopped at
`BLOCKED` before any template edit; the second made Change 7 under `ticket.md` → Decisions 6 and 8, Change 8, the
golden of the worker's context message, and this file. A third run made fix round 1 (`ticket.md` → Decisions 9–11,
from `review.md` → Round 1); see "Fix round 1" at the end of this section.

- Change 1, `src/picture/picture-model.ts`: each `bodyHtml` of a node, an edge, a feature and a journey is `body`, the
  Markdown of the file without its trailing `owner:` line; `project.descriptionHtml` is `project.description`, the
  plant's `body` ("" without a plant). `MODEL_SCHEMA` is `"architecture-map-model/4"`. `buildModel` takes `requests`
  (`PictureRequest`: `ticket`, `asked`, `question`); `pins` is `{ changed, wrong, requests }`, and `datedItems` gives a
  request whose `ticket` is a work item's `code` a pin `{ work, date: asked.slice(0, 10), text: question, scope }`,
  newest first, and a day item of kind `requested`; a request that names no ticket of the model gives nothing.
  `checkTickets` warns `ticket.no-touches` ("active ticket has no touches", the fix text of `HEAD`) for each active
  ticket with no `touches`, at its `touches:` key or line 1 (Decision 5, Decision 7 (3)). Decision 7 (1): `buildModel`
  and `readRecord` are split into named steps (`readRecords`, `checkSources`, `rootPlant`, `checkProjects`,
  `projectModel`, `workItems`, `pinScope`, `datedItems`; `FileReading`, `textField`, `missingField`, `inKindDirectory`,
  `readId`, `commonRecord`, `readBody`, `readKindFields`, `readEdge`, `readOverlay`, `readPlant`), so their four
  `split pending` suppressions go.
- Change 2, `src/picture/picture-build.ts`: `readPicture(dir, root)` with `root` also reads `openQuestions` of the
  primary checkout of the repository at `dir` and passes those of kind `request` that are about a ticket
  (`questionTicket`, Decision 7 (4)) to `buildModel`; without `root`, none. The lookup of the primary checkout is one
  function, `primaryCheckoutOf` in the new `src/picture/primary-checkout.ts`, which `picture serve`'s `primaryJobs`
  now uses too (Decision 7 (5)).
- Change 3, `src/picture/markdown.ts`: `renderMarkdown`, `renderBlocks`, `renderList`, `renderInline`, `isSafeHref` and
  `escapeHtml` are gone, with the heading and code blocks, a list's `start` and a link's `title` that only they read.
  `proseBlocks` stays; `inlineText` builds its plain text directly (`inlineSpan`, `codeSpan`), the link check kept as
  `plainTarget` (Decision 7 (2)), and the `split pending` suppression of `renderInline` goes.
- Change 4: `parseTicket` (`src/spec/tickets.ts`) gives no `ticket.no-touches`; `TicketRecord` gains `touchesLine`, the
  line of the `touches:` key or null, for Picture's warning; the file's comment says `touches:` is optional and Picture
  warns. `src/spec/front-matter.ts`: "until R-080" goes; the comment names the map's front matter as another format
  with its own parser (Decision 1).
- Change 5, `src/picture/activity.ts`: `namedWork` reads the ticket numbers with `ticketNumbersIn`, so a job's `work`
  is `F123`, upper-case, and an F with fewer than three digits names no ticket; `LiveJob.work`'s comment says so.
- Change 6, `src/picture/picture-serve.ts`: the ping's comment names a client of the feed, not a page.
- Change 7 (D-142 V-10 (a)): the three passages marked `removed by R-080 (G1.4)` are replaced.
  - `templates/modules/picture/manual.md`: line 1 is `<!-- source: G1.4, A-048, removed by R-167 (A-045) -->`
    (Decision 6, in place of a second source line); the first paragraph's second sentence is "It never lands on a tip;
    land refuses only a changed ticket whose `touches:` names a place the map lacks."; the rest keeps its words.
  - `templates/modules/picture/specs.md`: `<!-- source: G1.4, A-048, T-21 -->` and the one Front matter line of Change
    7 with "place ids" in place of "module or plant ids" (Decision 8); the Progress line is gone.
  - `templates/modules/picture/worker.md`: line 1 `<!-- source: G1.4, A-048, A-085, D-143 -->`; the first item is
    Change 7's word for word; the other two items stay.
  - `test/runtime/context-message/worker-picture.md`, the golden of the worker's context message with Picture on,
    follows the new first item (Decision 7 (6)).
- Change 8: `templates/picture/CONTRACT.md` → "`limen picture build`": build reads the project's open requests too;
  the model is `architecture-map-model/4`, record data only; `pins` names `changed`, `wrong` and `requests` (from the
  open requests, `limen ask --kind request`, that name the ticket of a work item), `days` names `opened`, `landed`,
  `wrong` and `requested`; each `body` is the file's Markdown without the `owner:` line, `project.description` the
  plant's, and no field holds HTML; the diagnostics list names the `ticket.no-touches` warning. `docs/picture.md`: a
  **Model:** item (record data only, Markdown bodies, no HTML, the work items and the open requests as pins and day
  items, a link to the contract's section); "Add `landed` to done tickets with a known date." is "Limen's commands
  write the dates."; `touches` is optional, and `ticket.no-touches` warns only while Picture is on and a map exists
  (`picture build` for every ticket, `ticket check` and land for the tickets a branch changes), with Picture off only
  the form of `touches` is checked; the open requests come from the repository's primary checkout; `--dir` picks only
  the map, and the switch is read in the project where the command runs (Decision 2).
- Change 9, tests:
  - `test/picture/picture-model.test.ts` (+7): the Markdown bodies and no key naming HTML; the schema `/4`; a request
    naming a ticket gives a `requests` pin and a `requested` day item; one naming no ticket of the model gives none;
    `checkTickets` warns `ticket.no-touches` for active tickets (block list and inline `touches:` lines) and not for a
    planned one; `ticket.unknown-touch` at its list item (moved here from the core reader's test); Decision 7 (1)'s
    golden: the models of the two test datasets equal `HEAD`'s on every field but the bodies, the schema and the
    requests. New fixtures: `test/picture/picture-model/map-dataset.ts` (the datasets and `mapInput`) and
    `test/picture/picture-model/dataset-model.json` (`HEAD`'s models with those keys left out).
  - `test/u1-ticket-diagnostics.test.ts`: the reader's own diagnostics, without Picture's `checkTickets`; a new test
    that the core reader gives no `ticket.no-touches`.
  - `test/u6-frontmatter.test.ts`: the `renderMarkdown` test is gone; `inlineText` keeps its plain text on links,
    code, emphasis, escapes, entities and raw tags.
  - `test/picture/activity.test.ts` (+1): a label naming `f123` links `F123`, and `F45` names no ticket;
    `test/u11-live-activity.test.ts`: the expected `work` ids are upper-case.

### Fix round 1

- F1 (Decision 9, review note 1): `test/cli/picture.test.ts` (+2) covers Change 2 through the real CLI. The project
  holds two open questions of the coordinator about the plant's active ticket F001, as `limen ask` writes their files:
  the request Q-001 and the decision Q-002.
  - "limen picture build: --json pins an open request about a ticket of the model on its work item, and no open
    decision about it": run in the project, `pins.requests` is exactly Q-001's pin `{ work: "f001", date:
    "2026-12-05", text: <its question>, scope: "demo.place" }`.
  - "limen picture build: in a linked worktree with --dir naming the map, --json pins the open requests of the primary
    checkout": a detached linked worktree of the project holds no question; run there with `--dir
    <project>/.limen/picture` and `LIMEN_CONTEXT_ROOT` set to the project, as a job's environment carries it, the model
    holds the same pin. Without that variable the run refuses `NO_PUBLISHED_COPY`, since the module switch is read in
    the project at the working folder (`projectRootAt`, R-044 Decision 17, `ticket.md` → Decision 2), and a linked
    worktree that is not a job's has no published copy.
  - The file's opening line now names both of its subjects, the strict refusal and the pinned requests (T-29 (5)).
- F2 (Decision 10, review note 3): `templates/picture/CONTRACT.md` → "Ticket front matter" says "Picture adds two rules
  while it is on": the unknown place id (`ticket.unknown-touch`, error), and, while a map exists, an active ticket with
  no `touches` (`ticket.no-touches`, warning). The rest of the section keeps its words.
- F3 (Decision 11): `docs/picture.md` says "Only pass `--touches` for place ids you verified in the map's `nodes/`
  files", as `templates/modules/picture/specs.md` does (Decision 8).

## Proof

From the repository root. The implementers did not run the full gate (D-161 (a)); the main session's own run on the
final tree (protocol step 4): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-080.gate` →
exit 0, 3708 tests pass, 0 fail, and the tools' 800 pass, 0 fail. Review PASS in round 2 (`review.md`).

Fix round 1, on the final tree, after F1–F3:

| Command | Exit | Tests |
| --- | --- | --- |
| `node --test test/cli/picture.test.ts` (F1) | 0 | 8 pass, 0 fail (6 earlier tests, 2 new) |
| `node --test test/cli/picture.test.ts test/picture/picture-model.test.ts test/u1-ticket-diagnostics.test.ts test/u6-frontmatter.test.ts test/u11-live-activity.test.ts test/picture/activity.test.ts test/templates.test.ts test/spec/imports.test.ts test/runtime/context-message.test.ts test/structure.test.ts` (AC-1 to AC-7, F1, the context-message golden and budget, the structure scans) | 0 | 186 pass, 0 fail |
| `npx tsc --noEmit` (AC-8) | 0 | — |
| `npx biome check --error-on-warnings src/picture src/spec/tickets.ts src/spec/front-matter.ts test/picture test/cli/picture.test.ts test/u1-ticket-diagnostics.test.ts test/u6-frontmatter.test.ts test/u11-live-activity.test.ts` (AC-9 and the F1 test) | 0 | 22 files |
| `npx biome check --error-on-warnings .` | 0 | 492 files |
| `git grep -n "removed by R-080" -- templates` (AC-12) | 1 | no line |
| `git grep -n "architecture-map-model/3" -- src templates docs` (AC-13) | 1 | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

Round 1, on the tree before the fixes:

| Command | Exit | Tests |
| --- | --- | --- |
| `node --test test/picture/picture-model.test.ts` (AC-1) | 0 | 8 pass, 0 fail |
| `node --test test/u1-ticket-diagnostics.test.ts` (AC-2) | 0 | 3 pass, 0 fail |
| `node --test test/u6-frontmatter.test.ts` (AC-3) | 0 | 3 pass, 0 fail |
| `node --test test/u11-live-activity.test.ts` (AC-4) | 0 | 5 pass, 0 fail |
| `node --test test/picture/activity.test.ts` (AC-5) | 0 | 2 pass, 0 fail |
| `node --test test/templates.test.ts` (AC-6) | 0 | 14 pass, 0 fail |
| `node --test test/spec/imports.test.ts` (AC-7) | 0 | 2 pass, 0 fail |
| `npx tsc --noEmit` (AC-8) | 0 | — |
| `npx biome check --error-on-warnings src/picture src/spec/tickets.ts src/spec/front-matter.ts test/picture test/u1-ticket-diagnostics.test.ts test/u6-frontmatter.test.ts test/u11-live-activity.test.ts` (AC-9) | 0 | 21 files |
| `npx biome check --error-on-warnings .` | 0 | 492 files |
| `git grep -n -e Html -e renderMarkdown -e renderBlocks -e renderList -e renderInline -e escapeHtml -e isSafeHref -- src/picture test/picture test/u6-frontmatter.test.ts` (AC-10), also with `--untracked` | 1 | no line |
| `git grep -n no-touches -- src/spec` (AC-11), also with `--untracked` | 1 | no line |
| `git grep -n "removed by R-080" -- templates` (AC-12) | 1 | no line |
| `git grep -n "architecture-map-model/3" -- src templates docs` (AC-13) | 1 | no line |
| `git grep -n -F "F\d+" -- src/picture/activity.ts` (AC-14) | 1 | no line |
| `git grep -n "until R-080" -- src` (AC-15), also with `--untracked` | 1 | no line |
| `node --test test/runtime/context-message.test.ts test/hook/communication.test.ts` | 0 | 164 pass, 0 fail |
| `node --test test/cli/picture.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/ticket.test.ts` | 0 | 192 pass, 0 fail |
| `node --test test/structure.test.ts test/spec/front-matter.test.ts test/spec/ticket-rules.test.ts test/spec/ticket-migration.test.ts test/spec/board-view.test.ts test/spec/acceptance.test.ts test/spec/ticket-outcome.test.ts test/spec/sections.test.ts test/cli/old-names.test.ts` | 0 | 295 pass, 0 fail |
| `node --test test/structure.test.ts`, again after the last edit (a comment of `src/spec/map-check.ts`) | 0 | 84 pass, 0 fail |
| `node --test test/picture/dataset.test.ts test/picture/serve.test.ts`, run with AC-1 to AC-7 | 0 | in that run's 43 pass, 0 fail |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

The shells of both runs printed no exit code (the fix round's permission list also refuses `echo $?`); a `git grep`
that prints no line and no error exits 1, each test run's exit is read from its `fail 0`, and `tsc`, Biome and
`check.mjs` printed no error.

AC-16 (judgment): the three template passages read as Change 7 gives them, with Decisions 6 and 8. No package text,
`docs/picture.md` or `templates/picture/CONTRACT.md` tells an agent to write `opened` or `landed`: `specs.md`,
`worker.md` and `docs/picture.md` say that Limen's commands write the dates. The contract's example front matter still
holds `opened: 2026-10-06`, as a ticket that `limen ticket new` made holds it; it gives no instruction (see Open
points). F2 and F3 add no date to write: `git grep -n -i "write .opened\|write .landed\|add .landed" -- templates
docs/picture.md` prints no line after them.

## Tests that failed before the change

Reported by the first implementer run, written first and run on the code of `HEAD`:

- `node --test test/picture/picture-model.test.ts`: 5 of 8 failed: `schema` was `architecture-map-model/3`; the bodies
  and `pins.requests` were undefined; `checkTickets` gave no `ticket.no-touches`. The summary test and Decision 7 (1)'s
  golden test passed, the golden showing that `dataset-model.json` equals `HEAD`'s model with the bodies, the schema
  and the requests left out. Its report: `node_modules/.rebuild-review/R-080.head-model.tap`.
- `node --test test/u1-ticket-diagnostics.test.ts`: the new test failed; the core reader gave `ticket.no-touches` for
  F781, F782 and F789.
- `node --test test/picture/activity.test.ts test/u11-live-activity.test.ts`: 3 failed; the work ids were
  `['f123','f45','f0067','f124']` in place of `['F123','F0067','F124']`, and lower-case in the two tests of
  `test/u11-live-activity.test.ts`.
- The new `inlineText` test of `test/u6-frontmatter.test.ts` passed at `HEAD`, as a kept behaviour must. A throwaway
  comparison of the new `inlineText` and `proseBlocks` with copies of `HEAD`'s code matched on 300,000 and 100,000
  random inputs; its four files are `node_modules/.rebuild-review/r080-*`, outside the tree.

The golden `test/runtime/context-message/worker-picture.md` changes with the template (Change 7); it checks no new
mechanism.

### F1's tests before the fix

F1 adds tests and no code: Change 2 was already in the round-1 tree, so both new tests pass there (the first table of
Proof). This run did not run them at HEAD: the permission list of this run refused `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-080.f1.fails test/cli/picture.test.ts`; the
main session runs `fails-before` (protocol step 4). Expected at HEAD: both fail on `pins.requests`, `undefined` in
place of Q-001's pin, since HEAD's model has `pins: { changed: PicturePin[]; wrong: PicturePin[] }` (`git show
HEAD:src/picture/picture-model.ts`, line 136) and HEAD's `src/picture/picture-build.ts` reads no question (`git show
HEAD:src/picture/picture-build.ts | grep -n "openQuestions\|requests"` prints nothing). The main session's
`fails-before.mjs` run after fix round 1 shows both failing at HEAD (`## Fails before`). The main session also
checked that `src/picture/picture-build.ts` holds the round-1 text after the in-place runs: `review-guard.mjs compare`
against the snapshot taken before review round 1 names no change of that file.

So, on the round-1 tree, each test was shown to catch the fault it guards against: `src/picture/picture-build.ts` was
changed in place for one run, then restored to the round-1 text (read back after each restore).

- The requests read from the checkout whose tickets join the map, `openQuestions(root)`, in place of
  `openQuestions(primaryCheckoutOf(dir))`: `node --test --test-name-pattern="open request|open requests"
  test/cli/picture.test.ts` → 1 pass, 1 fail; the worktree test failed with `actual: []`, `expected: [ { work: 'f001',
  date: '2026-12-05', text: 'Do you give a GitHub token?', scope: 'demo.place' } ]`; the test in the project passed.
- Every kind but `escalation` kept, `kind !== "escalation"` in place of `kind === "request"`: the same command → 0
  pass, 2 fail; both with `actual: [ { work: 'f001', date: '2026-12-06', text: 'Export dates in UTC or in local
  time?', scope: 'demo.place' }, { work: 'f001', date: '2026-12-05', text: 'Do you give a GitHub token?', scope:
  'demo.place' } ]`, the decision Q-002 pinned too.

## Fails before

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-080.fails` → exit 0, run again after fix round 1. It ran the six changed test files at
HEAD: 29 tests, 17 pass, 12 fail (before fix round 1: five files, 21 tests, 10 fail). The 12 that fail:

- `test/cli/picture.test.ts` (fix round 1, F1): `limen picture build: --json pins an open request about a ticket of the
  model on its work item, and no open decision about it` and `limen picture build: in a linked worktree with --dir
  naming the map, --json pins the open requests of the primary checkout`;

- `test/picture/picture-model.test.ts`: `a node's, an edge's and the plant's body hold their Markdown, and no key of
  the model names HTML`; `the model's schema is architecture-map-model/4, …`; `each open request that names a ticket
  of the model gives a requests pin, newest first, and a requested day item`; `an open request that names no ticket of
  the model gives no pin and no day item`; `checkTickets warns ticket.no-touches for an active ticket without touches,
  at its touches key or line 1, and not for a planned one`;
- `test/u1-ticket-diagnostics.test.ts`: `each ticket fault is reported at its own file and line with a fix, and the
  valid fields still load` (the core reader's diagnostics without `ticket.no-touches`) and `the core reader gives no
  ticket.no-touches for an active ticket without touches`;
- `test/picture/activity.test.ts`: `a label naming f123 links the ticket F123, and an F with two digits names no
  ticket`;
- `test/u11-live-activity.test.ts`: `a finished job shows its end for an hour, then leaves the page` and `a
  coordinator's workers and a group's teams nest as one tree with their states counted` (`work` ids `f932`, `f780`,
  `f929` at HEAD, upper-case now).

`test/u6-frontmatter.test.ts` passes at HEAD: its change drops the `renderMarkdown` test and keeps `inlineText`'s
plain text, a kept behaviour.

## Deviations from the ticket

1. Change 7's `manual.md` follows Decision 6 (one source comment on line 1 naming A-048 and R-167's marker), and its
   `specs.md` line follows Decision 8 ("place ids").
2. `src/spec/map-check.ts`, outside Change's list: the doc comment of `MapCheck.checkTickets` named only the unknown
   place; it now names the warning for an active ticket with no place too, without the code's name (AC-11).
3. `src/spec/tickets.ts`: `TicketRecord` gains `touchesLine`, so Picture's warning stands at the `touches:` key as the
   core's did (Decision 7 (3)).
4. New files the Decisions call for: `src/picture/primary-checkout.ts` (Decision 7 (5)), and the fixtures
   `test/picture/picture-model/map-dataset.ts` and `dataset-model.json` (Decision 7 (1)).
5. `test/u1-ticket-diagnostics.test.ts`'s first test no longer runs `checkTickets`, so its `ticket.unknown-touch`
   expectation moved to `test/picture/picture-model.test.ts`, the test file of the function.
6. Additions within Change 8: the contract names the `ticket.no-touches` warning among build's diagnostics, and
   `docs/picture.md` says that the open requests come from the repository's primary checkout.
7. Fix round 1 (Decisions 9–11) changes `test/cli/picture.test.ts`, outside Change 9's list of test files, and
   `templates/picture/CONTRACT.md` → "Ticket front matter", outside Change 8's section.

## Open points

- For R-081 (Decision 7 (7), review note 4): `docs/jobs.md:41` still says "An active ticket without `touches` warns
  (`ticket.no-touches`)" without "while Picture is on and a map exists"; the ticket template's note
  (`templates/spec/features/_template/ticket.md:7`) still tells a reader who copies the file to replace `YYYY-MM-DD`
  with today, a date written by hand.
- Review note 5, accepted: a job's `work` in `/activity.json` and `/events` is upper-case since Change 5 (`F932`, was
  `f932`); no reader of the feed exists in the repository and Picture is off on every project. The model's work items
  keep a lower-case `id` (`f001`) beside an upper-case `code` (`F001`), so a future client joins a job to its work item
  by `code`.
- Review note 6, accepted: the test of `src/picture/markdown.ts`'s `inlineText` stays in `test/u6-frontmatter.test.ts`,
  the file that Change 9 and AC-3 name; a name after its subject (T-29 (1), (6)) is R-083's renaming of the test files.
- `templates/picture/CONTRACT.md` → "Ticket front matter" shows `opened: 2026-10-06` in its example, as a ticket that
  `limen ticket new` made holds it; it gives no instruction to write the date.
- `src/project/summary.ts` keeps its own `primaryCheckout`, another contract (Decision 7 (5)).
- `limen picture build` run in a linked worktree that is not a job's, with no `LIMEN_CONTEXT_ROOT`, refuses
  `NO_PUBLISHED_COPY` (F1's second test): the switch is read in the project at the working folder (Decision 2), as
  before this ticket.
- Review round 2, note 2 (D-092): `primaryCheckoutOf` (`src/picture/primary-checkout.ts`) takes the shared Git
  folder's parent as the primary checkout; in a submodule or with a separate Git folder it names no checkout, and the
  model then shows no request pins without a word. `picture serve`'s `primaryJobs` read the same way at HEAD; for the
  ticket that next changes the lookup (`src/project/summary.ts`'s `primaryCheckout` guards it).
- Review round 2, note 3, accepted: the new text of `docs/picture.md` and the contract's build section say "the
  plant's body", naming the dataset's `kind: plant`, while `specs.md` and `docs/picture.md`'s `--touches` sentence say
  "place ids" (Decisions 8, 11).
- The first implementer's throwaway comparison files stay in the ignored `node_modules/.rebuild-review/`
  (`r080-inline-text.test.ts`, `r080-inline-text.test.mjs`, `r080-markdown-head.ts`, `r080-markdown-head.mjs`); the
  sessions cannot remove files, so they are Adrian's to remove.

## Unmeasured

- The size of the Picture parts of the coordinator's and the worker's context messages: `specs.md` and `worker.md` are
  shorter, `manual.md` one clause longer; `unmeasured` here beyond the budget test of `test/runtime/context-message.test.ts`
  (green), measured at the stage close by M-01 and M-13.
- A reader of the model file: none exists in the repository and Picture is off on every project; no metric of
  `plan.md` → `## Measurement` covers it. The new tests count in M-10 (the gate's time).
