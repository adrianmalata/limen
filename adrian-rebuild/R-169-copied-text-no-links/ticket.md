<!-- PL: Ticket R-169 (A-011, D-092, D-230 (2)): `copiedText` czyta plik opublikowanej kopii `main` przez
`readFileSync`, który idzie za dowiązaniem symbolicznym, a kanał właściciela zostawia w kopii wylądowane dowiązanie
jako dowiązanie; kryteria ticketu, cytat `limen answer` i `--rule` mogłyby więc przeczytać tekst, którego żadna
recenzja nie widziała. Zmiana: odczyt odmawia (BAD_DATA) ścieżki, przez którą prowadzi dowiązanie, ścieżki wychodzącej
z drzewa i pliku innego rodzaju niż zwykły; testy na poziomie modułu, spawnu i `answer` padają przed zmianą. Stan:
napisany 7.12 przez `limen-rebuild-87`, tryb delegated. -->

# R-169 `copiedText` refuses a path that a symbolic link leads through

## Problem

D-230 (2), quoted: "A fix ticket R-169 (S, `delegated`, `night`, first in stage 7): `copiedText`
(`src/project/published-copy.ts`) follows a symbolic link, and the owner channel's `checkout-index --all` keeps a
landed link as a link, so a ticket's criteria, `limen answer`'s quote or `--rule` could read text no review saw, a
silent false success once stage 7's land runs on the criteria (R-068 Open point 4, review round 1 finding 5, guessed;
its first test shows whether it holds); R-139 is the precedent."

A-011's Decision, quoted: "fix — (a) Files that feed prompts (vision, styleguide, `.agents/limen/**`, board sections,
test-line cap) are read from the published copy, maintained by the owner channel after each publication in a directory
the agents can only read." The copy is the guarantee that what a role reads is what `main` published; a link in the
copy breaks it, because the text it leads to is not in the published tree.

Facts at `d5a3fc20`:
1. `src/project/published-copy.ts`, `copiedText(tree, path)`: `readFileSync(join(tree.folder, path), "utf8")`, with a
   missing path (`missingPath`) read as undefined and any other failure thrown. `readFileSync` follows a link at any
   component of the path, the last included, and `join` lets a `..` part or an absolute `path` leave `tree.folder`.
2. Its callers: `src/job/criteria.ts`, `copiedCriteria` (the ticket's text at a spawn; its acceptance becomes the job's
   criteria) and `continuedCriteria` (a continuation's ticket, also `movedTicket`'s path); `src/owner/question-changes.ts`,
   `checkRule` (`limen ask --rule path#anchor`, guarded by `insideTree`) and the quote check of `limen answer` (the
   `--source path:line`, guarded by `sourceOf`'s `insideTree`). A ticket path of `continuedCriteria` comes from the
   parent job's record, not from a guarded argument.
3. A link is any Git tree entry of mode `120000`; a job branch that adds one under `docs/` or a ticket folder lands
   like any file (`docs/setup.md` → Owner files: "`docs/` and `spec/build.md` are no owner files; a branch that changes
   them lands"), and the copy keeps it as a link (D-230 (2)). Its target may be absolute, or `..` out of the tree.
4. The precedent of the read rule: `src/job/record.ts` refuses a link with `refusedValue(path, { field: "", expected:
   "a regular file with one name", got: "a symbolic link" })` (`openFailure`, `refuseFile`), class `environment`, code
   `BAD_DATA` (`src/boundary.ts`, `badData`); `folderThere` refuses a link or another kind of file in place of a
   folder the same way.
5. No test of `copiedText` exists (`git grep -n copiedText -- test` is empty); the callers are tested in
   `test/cli/spawn.test.ts` (`TICKET_NOT_PUBLISHED`, `TICKET_CHECK_FAILED`), `test/cli/continue.test.ts` and
   `test/cli/answer.test.ts` (`SOURCE_NOT_FOUND`, `RULE_NOT_FOUND`).

Rules: z. 14 (a guarantee that a path around it breaks is no guarantee), z. 1 (no silent false success), T-01 (no
failure read as success), T-25 (one read rule, one place: the callers keep calling `copiedText`).

## Change

1. Tests first, each failing at `d5a3fc20`:
   - `test/project/published-copy.test.ts`: `copiedText` over a real tree in a temporary folder (a `CopiedTree` of
     `{ commit, folder }`): a regular file reads; a missing file reads as undefined; a file that is a link (to a file
     inside the tree, and to one outside it) is BAD_DATA naming the path given and the link; a file under a folder that
     is a link (inside and outside the tree) is BAD_DATA naming that folder's part of the path; a path with a `..` part
     or an absolute path is BAD_DATA naming it; a folder or a FIFO at the path is BAD_DATA ("a regular file").
   - `test/cli/spawn.test.ts`: a spawn whose ticket's `ticket.md` in the published copy is a link to a file with a
     valid ticket refuses with BAD_DATA (its class's exit code, as the module names it), and no job folder is made.
   - `test/cli/answer.test.ts`: a `limen answer` whose `--source` names a file of the copy reached through a linked
     folder, whose target holds the quoted line, refuses with BAD_DATA and closes no question.
2. `src/project/published-copy.ts`, `copiedText`: the path is taken only relative and with no `..` part (else
   BAD_DATA); each part from `tree.folder` down is looked at with `lstat` without following: a missing part reads as
   undefined, as today; a link at any part is BAD_DATA (`refusedValue`, the field empty, expected "a path of the
   published copy that no symbolic link leads through", got "a symbolic link at <the path up to that part>"); a last
   part that is no regular file is BAD_DATA ("a regular file"); then the file is read. Its comment says why: the copy
   keeps a landed link as a link, and a text read through it is no text the review saw (D-230 (2)). `tree.folder` itself
   is the real folder `copiedTree` resolved, so only the parts of `path` are looked at.
3. The callers change in nothing but what reaches them: the refusal is BAD_DATA from `copiedText`, so a spawn, a
   continuation, an `ask --rule` and an `answer` stop with it before they write anything (fact 2's order); a test
   shows it for a spawn and an answer (Change 1).

## Out of scope

- The other readers of the copy (the context message's vision, styleguide, `AGENTS.md` and `CLAUDE.md`, the limits
  and routes files, the board digest): they read owner files, which change only through `land-owner`, whose record the
  owner judges, so no job lands a link there.
- `movedTicket`'s listing of the lanes (`readdir` of the copy's `planned/` and `active/`): the path it finds is read
  through `copiedText`, which refuses a link on it.
- Refusing links in the copy at publication (the owner channel's write of the tree): a change of the seat tool, with no
  finding that asks for it.

## Acceptance

- AC-1: `node --test test/project/published-copy.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/cli/answer.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-169.fails
  test/project/published-copy.test.ts test/cli/spawn.test.ts test/cli/answer.test.ts` → exit 0 (the new tests fail at
  `HEAD` before the change); its run in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-169.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/project/published-copy.ts test/project/published-copy.test.ts
  test/cli/spawn.test.ts test/cli/answer.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): every caller of `copiedText` gets the refusal before it writes anything, and no read of the copy
  inside `copiedText` follows a link at any part of the path.

## Migration

None: no on-disk format changes. A project whose `main` already holds a link under a ticket or a quoted file gets
BAD_DATA naming it where it read the link's target before; no project of the seat is known to hold one.

## Risk

- A ticket folder or a doc that a project keeps as a link on purpose stops its spawn or its quote; the refusal names
  the link, and the fix is a commit that replaces it with the file.
- One `lstat` per part of the path per read: a ticket path has about five parts, read once per spawn.

## Rollback

`git revert $(git log --format=%H --grep='^R-169:' adrian-rebuild)`; no data to restore.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, how a decided fix is built): the refusal is BAD_DATA by
  `refusedValue`, as the job folder's read rule refuses a link (fact 4), not a new code: a link in the published copy is
  damaged data of the project, not the caller's mistake. A link that points inside the tree is refused too, since
  telling a safe target from an unsafe one would need the target resolved, and the reviewed text is the link, not what
  it names. `copiedText` also refuses a `..` part and an absolute path itself, since a continuation's ticket path comes
  from a record, not through the callers' `insideTree`.
