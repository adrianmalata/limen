<!-- PL: Ticket R-080 (G1.4, A-048): model Picture ma trzymać tylko dane z zapisów, a nie HTML. Treść miejsc
idzie jako Markdown, renderer HTML w `src/picture/markdown.ts` znika, schemat dostaje numer
`architecture-map-model/4`, a otwarte prośby do właściciela wracają jako przypięcia z rekordów pytań. Ostrzeżenie
`ticket.no-touches` przechodzi z rdzenia do Picture, więc przy wyłączonym Picture brak `touches:` niczego nie zgłasza.
Decyzje techniczne 1–5 rozstrzygnięte przez sesję według D-183; 6–11 (dwa BLOCKED i poprawki z recenzji) to domyślne
decyzje nocy do potwierdzenia. Stan: zamknięty (done) w nocy 9/10.12. -->

# R-080 Picture serves record data only; `touches:` is optional

## Problem

G1.4 (gate 2, `audit.md` → G1): "cut the UI (viewer, `/`, `map.html`); keep `/activity.json`, `/events` and the data
model for a future UI of mine; module (G1.10)". A-048's Decision: "fix — Tickets and board become their own core
[…] Picture is an optional module: model, activity, `serve` with `/activity.json` and `/events`; `picture build`
validates the map and generates no HTML. `touches:` is optional; validated and maintained only with Picture on;
ignored otherwise. A test asserts that with Picture off no core file imports from `src/picture/`."

What earlier tickets left to this one, quoted:
- R-007 cut the viewer; its `ticket.md` (Out of scope): "serving only record data is R-080".
- R-075 `ticket.md`: "`src/picture/picture-model.ts`: the `needs-adam` pins and day items go (Picture's record data
  is R-080's)" and "Picture's pins of open requests from the records: R-080 (G1.4: Picture serves record data only)".
  The note of R-075 in `## Tickets`: "the Picture model lost `work[].needsAdam`, `pins.needs` and the day kind
  `needs-adam` in R-075 while its schema id stays `architecture-map-model/3` (`MODEL_SCHEMA`,
  `src/picture/picture-model.ts`); R-080, which makes Picture serve record data (open requests among them), sets the
  schema id for the new shape."
- R-061 OP 3, the note in `## Tickets`: "the warning `ticket.no-touches` ("active ticket has no touches") stays in the
  core reader (`parseTicket`, `src/spec/tickets.ts`, at `1bceeba4`), so it is given with Picture off as well; R-080,
  whose row makes `touches:` optional (A-048), moves it to Picture, so a project with Picture off gets no warning for a
  missing `touches:`."
- R-061 review note 5: hand-written ticket-number patterns remain, "Picture's to R-080"; R-061 Decision 12 (T-25 (1)):
  every reader of a ticket number builds on `TICKET_FORM` (`src/spec/ticket-number.ts`).
- R-061 Decision 1: "Picture keeps `frontmatter.ts` for its map until R-080 […] Cost: two front-matter parsers until
  R-080 (T-25), each in its own module." R-061 Out of scope: "Picture's map grammar, `outcome`/`purpose` beyond moving
  their computation, `touches:` made optional in Picture's docs: R-080."
- R-044 OP 3, the note in `## Tickets`: "`limen picture build --dir <project>` run from a folder outside every project
  refuses `MODULE_OFF` unless that folder switches picture on; R-080 decides whether `--dir` names the project as
  `root` does, which changes R-044 Decision 17."
- D-142 V-10 (a) and the note of R-114 OP 4: a passage kept in its words whose source comment says `removed by R-NNN
  (<ID>)` is removed by that ticket, which "keeps the budget test of T-09 green or records a raise".

Facts at `154e9d4b`:
1. The model carries rendered HTML: `bodyHtml` on every node, edge, feature and journey and `project.descriptionHtml`
   (`src/picture/picture-model.ts`, the interfaces and `rec.bodyHtml = renderMarkdown(body.markdown)`), from a
   Markdown-to-HTML renderer (`src/picture/markdown.ts`: `renderMarkdown`, `renderBlocks`, `renderList`,
   `renderInline`, `isSafeHref`, `escapeHtml`). Only the cut viewer drew that HTML. `inlineText`, which `withOutcome`
   uses, strips the tags `renderInline` writes.
2. `MODEL_SCHEMA = "architecture-map-model/3"`; `templates/picture/CONTRACT.md` names it in "`limen picture build`".
   The model is written only by `limen picture build --json F`, and the contract calls the `map.json` dump
   "Disposable".
3. The model's pins are `{ changed, wrong }`, from the tickets' `landed` and `wrong` keys; no open question reaches it.
   Questions are records: `openQuestions(root)` (`src/owner/questions.ts`) returns each open one, a job's or the
   coordinator's, with `question.kind` (`decision`, `request`, `escalation`), `question.ticket`, `question.asked` and
   `question.question` (`src/job/record.ts`, `Question`).
4. `parseTicket` (`src/spec/tickets.ts`) warns `ticket.no-touches` for every active ticket without `touches`, Picture
   on or off; `test/u1-ticket-diagnostics.test.ts` expects three such warnings. Picture's `checkTickets`
   (`src/picture/picture-model.ts`) is what `picture build` and, through `src/spec/map-check.ts`, `limen ticket check`
   and land run while Picture is on and a map exists; land prints its warnings and refuses only on its errors
   (`src/spec/ticket-check.ts`).
5. `namedWork` (`src/picture/activity.ts`) reads ticket numbers with its own pattern, `/\bF\d+\b/gi`, lower-cased.
6. `templates/modules/picture/manual.md`, `specs.md` and `worker.md` carry `removed by R-080 (G1.4)`. `specs.md` and
   `worker.md` still tell an agent to write `opened` and `landed`, which Limen's commands write since R-065
   (`src/spec/front-matter.ts`, `TICKET_KEYS`' comment); `manual.md` says the map "gates no merge or spawn", while land
   refuses a changed ticket whose `touches:` names a place the map lacks (fact 4).
7. `docs/picture.md` still says "Add `landed` to done tickets with a known date" and that a missing `touches` list
   warns, without "while Picture is on"; `src/picture/picture-serve.ts` says of the ping "the page sees it".
8. `test/spec/imports.test.ts` already asserts A-048's import rule; this ticket keeps it green.

## Change

1. `src/picture/picture-model.ts`: the model holds record data only.
   - Each `bodyHtml` field becomes `body`, the Markdown body as the file holds it after the `owner:` line is split off;
     `project.descriptionHtml` becomes `project.description`, the plant's `body` (empty without a plant). Nothing in
     the model is HTML.
   - `MODEL_SCHEMA` becomes `"architecture-map-model/4"`.
   - `buildModel` takes `requests`, the open questions of kind `request` (Decision 3). `pins` becomes `{ changed,
     wrong, requests }`: one `requests` pin per request whose `ticket` is the `code` of a work item, `{ work: <the work
     item's id>, date: <the first 10 characters of asked>, text: <question>, scope: <the work item's scope, as for
     the other pins> }`, newest first like the others; each also adds a day item of kind `requested` with the same
     text. A request that names no ticket of the model gives no pin.
   - `checkTickets` also gives the warning `ticket.no-touches` ("active ticket has no touches", with today's fix
     text) for an active ticket with no `touches`, at the line of its `touches` key or line 1 (Decision 5).
2. `src/picture/picture-build.ts`: `readPicture(dir, root)` also reads the open requests of the project that holds
   the map, the primary checkout of the repository at `dir` (as `picture serve` reads that checkout's jobs), with
   `openQuestions`, and passes those of kind `request` to `buildModel`; without `root`, none, as today for the land's
   and `ticket new`'s reads of the map. A question record that does not read is the refusal `openQuestions` already
   makes.
3. `src/picture/markdown.ts`: `renderMarkdown`, `renderBlocks`, `renderList`, `renderInline`, `isSafeHref` and
   `escapeHtml` go, with whatever only they use; `proseBlocks` and `inlineText` stay, and `inlineText` returns the same
   plain text as today without building HTML.
4. `src/spec/tickets.ts`: `parseTicket` gives no `ticket.no-touches`. `src/spec/front-matter.ts`: the comment's
   "until R-080" goes; the map's front matter is Picture's own grammar of another format (Decision 1).
5. `src/picture/activity.ts`: `namedWork` reads the ticket numbers with `ticketNumbersIn`
   (`src/spec/ticket-number.ts`), so a feature link is upper-case `F123` and needs three digits, as `TICKET_FORM` does.
6. `src/picture/picture-serve.ts`: the ping's comment says a client tells a stalled feed from a quiet one; no page.
7. Templates (D-142 V-10 (a)): the three passages marked `removed by R-080 (G1.4)` go, and in their place:
   - `templates/modules/picture/manual.md`: line 1 becomes `<!-- source: G1.4, A-048 -->`; the first paragraph's
     second sentence becomes "It never lands on a tip; land refuses only a changed ticket whose `touches:` names a
     place the map lacks."; the rest of the paragraph stays. The second paragraph keeps its words and gets its own
     source line before it, `<!-- source: G1.4, removed by R-167 (A-045) -->`, since R-167 rewrites the map's
     sources on a move.
   - `templates/modules/picture/specs.md`: `<!-- source: G1.4, A-048, T-21 -->` and the one line "- **Front matter.**
     With Picture on, a ticket may name the map places its work crosses in `touches:`, module or plant ids from the
     map's `nodes/` files; omit it when no place is known. Limen's commands write the dates; a known problem is the
     pair `wrong`/`wrong-on`, removed when it is fixed. A question for the owner is no field: `limen ask --kind
     request`."; the "Progress" line goes.
   - `templates/modules/picture/worker.md`: line 1 becomes `<!-- source: G1.4, A-048, A-085, D-143 -->`; the first
     item becomes "- Front matter: optional `touches` ids, paired `wrong`/`wrong-on`; Limen's commands write the dates
     (source: `templates/picture/CONTRACT.md#ticket-front-matter`)."; the other two items stay.
8. `templates/picture/CONTRACT.md` → "`limen picture build`": the model `architecture-map-model/4`, its bodies as
   Markdown (`body`, `project.description`), `pins` with `requests` from the open requests, and `days` with
   `requested`. `docs/picture.md`: no HTML in the model; the open requests in it; `ticket.no-touches` only while
   Picture is on and a map exists; the "Add `landed` …" sentence gives way to "Limen's commands write the dates";
   `--dir` picks the map, while the switch read is the project's where the command runs (Decision 2).
9. Tests, failing at `HEAD` where they check new behaviour (T-28 (4)):
   - `test/picture/picture-model.test.ts`: a node's, an edge's and the plant's `body` hold their Markdown and the model
     holds no `bodyHtml` or `descriptionHtml` key; `schema` is `architecture-map-model/4`; an open request naming a
     ticket gives a `requests` pin and a `requested` day item, one naming no ticket of the model gives none;
     `checkTickets` warns `ticket.no-touches` for an active ticket without `touches` and not for a planned one.
   - `test/u1-ticket-diagnostics.test.ts`: the core reader's diagnostics hold no `ticket.no-touches`.
   - `test/u6-frontmatter.test.ts`: the tests of `renderMarkdown` go; `inlineText` keeps its plain text on the same
     inputs (links, code, emphasis).
   - `test/u11-live-activity.test.ts` or `test/picture/activity.test.ts`: a label naming `f123` links `F123`.

## Out of scope

- Narrowing the map's grammar to the ticket grammar, and a migration of map datasets (Decision 1).
- Rewriting map sources on a move, refusing a gone source, Picture's board read: R-167.
- Picture's activity feed and `serve` beyond the comment of Change 6.
- `docs/` beyond `docs/picture.md`, and the generated docs: R-081.

## Acceptance

- AC-1: `node --test test/picture/picture-model.test.ts` → exit 0.
- AC-2: `node --test test/u1-ticket-diagnostics.test.ts` → exit 0.
- AC-3: `node --test test/u6-frontmatter.test.ts` → exit 0.
- AC-4: `node --test test/u11-live-activity.test.ts` → exit 0.
- AC-5: `node --test test/picture/activity.test.ts` → exit 0.
- AC-6: `node --test test/templates.test.ts` → exit 0.
- AC-7: `node --test test/spec/imports.test.ts` → exit 0.
- AC-8: `npx tsc --noEmit` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/picture src/spec/tickets.ts src/spec/front-matter.ts test/picture test/u1-ticket-diagnostics.test.ts test/u6-frontmatter.test.ts test/u11-live-activity.test.ts` → exit 0.
- AC-10: `git grep -n -e Html -e renderMarkdown -e renderBlocks -e renderList -e renderInline -e escapeHtml -e isSafeHref -- src/picture test/picture test/u6-frontmatter.test.ts` → exit 1.
- AC-11: `git grep -n no-touches -- src/spec` → exit 1.
- AC-12: `git grep -n "removed by R-080" -- templates` → exit 1.
- AC-13: `git grep -n "architecture-map-model/3" -- src templates docs` → exit 1.
- AC-14: `git grep -n -F "F\d+" -- src/picture/activity.ts` → exit 1.
- AC-15: `git grep -n "until R-080" -- src` → exit 1.
- AC-16 (judgment): the three template passages read as Change 7 gives them, and no template, `docs/picture.md` or
  `templates/picture/CONTRACT.md` tells an agent to write `opened` or `landed` by hand.

## Migration

None (Decision 1): no file on disk, command form or hook changes. The model is written only by `picture build --json`
and its dump is disposable (`templates/picture/CONTRACT.md`); a reader of `/3` sees the new schema id. The map's
dataset keeps its grammar.

## Risk

- A future reader of the model's `bodyHtml` finds none: no reader exists in the repository, the viewer is cut (R-007)
  and Picture is off on every project; the schema id changes with the shape.
- Question text, written by a model, now reaches the model file: it is data, never rendered, since the model holds no
  HTML.
- A project with Picture on and no map loses the `ticket.no-touches` warning: `touches:` is checked only against a map
  (A-048: "validated and maintained only with Picture on").

## Rollback

`git revert $(git log --format=%H --grep='^R-080:' adrian-rebuild)`.

## Decisions

Settled on 2026-12-09 by `limen-rebuild-101` while writing this ticket, under D-183, each Adrian's to overturn:
1. The map keeps its own front-matter parser (`src/picture/frontmatter.ts`): it reads another format
   (`architecture-map/1`, with lists of maps and inline lists) that the ticket grammar refuses by T-12 (1), so each
   format has one parser in one module (T-25 (1)); narrowing the map's grammar would need a migration of datasets
   outside Git, for a module off on every project. So the row's `Mig.` is `—`.
2. `--dir` keeps R-044 Decision 17: it picks the map, and the switch read is the project's where the command runs.
   The worker's check runs from its job worktree, whose project is the map's; no caller runs it from outside a
   project.
3. The pins of open questions take kind `request` only, the kind R-075 turned `needs-adam` into; decisions and
   escalations stay in `limen status`.
4. The Markdown fields are named `body` and `project.description`, the words the dataset's own files use.
5. `ticket.no-touches` lives in `checkTickets`, so `picture build`, `limen ticket check` and land give it with Picture
   on and a map, and the core never does.

Settled on 2026-12-10 by the night run under D-183 and D-186, from the first implementer's `BLOCKED` (before any edit)
and the readings it listed; night defaults for Adrian to confirm:
6. `templates/modules/picture/manual.md` stays one section with one source comment, line 1 `<!-- source: G1.4, A-048,
   removed by R-167 (A-045) -->`, in place of Change 7's second source line before the second paragraph, which
   `test/templates.test.ts` (T-09: one source comment per section, right under its heading) refuses in a file with no
   heading. A `removed by R-NNN (<ID>)` marker names the passage that `<ID>` sourced, not the whole section:
   `templates/judge.md:2` carries two such markers for parts of one section, and this file's line 1 at HEAD marks
   R-080's passage while R-080 rewrites one sentence and keeps the rest. So R-167 still finds its passage (the lane
   move's map sources, A-045), and no heading, a new name in a role text, is added. Rejected: a heading before the
   second paragraph (a new name and a line in the coordinator's context while Picture is on); dropping the R-167
   marker.
7. The readings the first implementer listed stand: (1) T-27 (1) ("a ticket that changes a function with a debt
   suppression removes it in the same ticket"): `buildModel` and `readRecord` are split so their `split pending`
   suppressions go, and a test compares the model built from a test dataset with HEAD's on every field but the bodies
   and the new pins; (2) `inlineText` keeps today's plain text, the check of a link's target kept under a plain name;
   (3) `checkTickets` warns `ticket.no-touches` for every active ticket without `touches`, at the line of its
   `touches:` key or line 1; (4) a request's ticket is `questionTicket(entry)`; (5) `readPicture` and `picture serve`
   share one lookup of the primary checkout in `src/picture/` (serve's `primaryJobs` builds on it), not a second copy
   (T-25 (1)); `src/project/summary.ts`'s own `primaryCheckout`, another contract, stays, an open point; (6) the
   golden `test/runtime/context-message/worker-picture.md` follows the new `worker.md`; (7) `docs/jobs.md`'s sentence
   that an active ticket without `touches` warns, and the ticket template's hand-copy sentence, are `outcome.md` →
   Open points for R-081.
8. (2026-12-10, the night run under D-183, from the second implementer's `BLOCKED` after Changes 1–6 and 9's code; a
   night default) Change 7's `specs.md` line says "place ids" in place of "module or plant ids": "… in `touches:`, place
   ids from the map's `nodes/` files; omit it when no place is known. …", the rest word for word. The test "T-18: no
   package text names the owner human, the project plant or the seat machine" (`test/templates.test.ts`) refuses
   "plant" in a package text, and the module's own texts already name them places (`templates/modules/picture/
   worker.md`: "Place ids: the `id:` lines of the files in …/nodes/"; `templates/picture/CONTRACT.md`: "Places: the
   plant root and its modules"). Rejected: "module or project ids" (read as the `project:` field); an exception in the
   T-18 test.

Settled on 2026-12-10 by the night run, from review round 1 (`review.md`), under D-183; night defaults for Adrian to
confirm:
9. F1 (note 1): Change 2 gets its test (T-28 (4)), in `test/cli/picture.test.ts`: in a project with Picture on and a
   map, `limen picture build --json <file>` puts into `pins.requests` an open request record about a ticket of the
   model, and no open question of another kind about the same ticket (a `decision`); run from a linked worktree of
   that project with `--dir` naming the map, it reads the primary checkout's open requests the same way.
10. F2 (note 3): `templates/picture/CONTRACT.md` → "Ticket front matter": "Picture adds one rule while it is on" names
    both of Picture's rules, the unknown place id (`ticket.unknown-touch`, error) and an active ticket with no
    `touches` while a map exists (`ticket.no-touches`, warning), in the section's own words otherwise.
11. F3 (Decision 8's word in the docs): `docs/picture.md`'s "Only pass `--touches` for module or plant ids you
    verified in the map's `nodes/` files" says "place ids", as `specs.md` does.
