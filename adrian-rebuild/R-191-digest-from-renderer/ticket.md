<!-- PL: Ticket R-191 (T-37 (3), A-037, D-244 (0), (12)): skrót tablicy dla koordynatora składa dziś hook komunikacji
z sekcji Now i Next opublikowanego `spec/build.md`, poza rendererem części właściciela, a gdy tablica traci obie sekcje,
żaden nowy skrót nie przychodzi i stary zostaje w kontekście do kompakcji. Zmiana: część ticketów (Now i Next, bez
stanu jobów) w rendererze `src/project/owner-view.ts`, z której hook bierze tekst skrótu; po wcześniejszym skrócie
tablica bez obu sekcji daje jedną linię, że ich nie ma; test, że wake w gałęzi sesji nie zeruje okna Done stopki.
Stan: done, tryb pair z `Run` night (D-054 (3)), zrobił `rebuild-implementer`; recenzja PASS w rundzie 1. -->

# R-191 The board digest comes from the status renderer

## Problem

D-244 (0), quoted from `plan.md`: "R-191 (S, `pair`, after R-073): the board digest from the renderer's ticket part
(T-37 (3))"; choice (12) (a), Adrian's ("wszystko zgodnie z rekomendacjami"): "the digest holds Now and Next from the
renderer's ticket part, no job state". The variant as the sheet rendered it (`evidence/inventories/R-073.md` → 73.12
(a)): "Now and Next as today, produced by the status renderer's ticket part, no job state", recommended because "A-037
names the digest "(NOW, NEXT)"; job state changes with every job event, so (b) sends a new digest message each time
(cost; M-04), and the wakes already carry job state." T-37 (3): "domain modules in the process for hooks that need data
(the footer and the board digest come from the same function as `limen status`, T-15)." A-037's Decision: "The board
digest (NOW, NEXT) is not part of it: the hook appends a compact version at the end of the context only when it differs
from the last delivered one."

The notes of `## Tickets` that D-244 and D-092 send here:
- R-073 (R-110 OP 2): "with neither `## NOW` nor `## NEXT`, or no `spec/build.md`, no digest is sent and an earlier
  digest stays in the context until a compaction; R-073 replaces the digest's text (R-110 Decision 16, T-37 (3))."
- Notes of R-073 (review round 1 note 4): "R-191: no hook test puts a wake (a `limen-*` custom message) in the session
  branch to show that it does not reset the footer's Done window (T-16's Check); R-191, which changes the communication
  hook next, adds it."

Facts at `7aac9e3d` (read by the main session with `git grep` and `sed -n`, D-161 (b); the inventory §1.4 at
`f44bf694`, rechecked):
1. `boardDigest` and `digestText` (`hook/communication.ts`) build the digest in the hook: the `## Now` and `## Next`
   sections (`markdownSection`) of the board the published copy holds (`projectText(root, "spec/build.md")`, A-011 (a)),
   under `## Board digest (spec/build.md)` and within the line bound (`boundText`, `src/runtime/context-message.ts`), in
   the `limen-board` tag pair, returned with the run only when the context's last digest has another text; none in a job,
   and none when the text is empty. Its comment: "Its text is today's, until R-191 gives it `limen status`'s function
   (T-37 (3))."
2. The board holds no job state: its generator writes it from the ticket folders and the archive register alone,
   "nothing of `.limen/`" (`src/spec/board.ts`, T-23), with a Now and a Next section in every board it writes (`- none`
   when empty); land refuses a board that differs from the generated one (A-072). The job lines under Now are
   `limen board`'s output only (`src/spec/board-jobs.ts`).
3. The renderer of the owner parts is `src/project/owner-view.ts` (`ownerParts`), which the footer and the head of
   `limen status` both call (R-073); it holds no ticket part.
4. The list of the owner's decisions sends one line once none is active after an earlier list, `Owner decisions: none
   active.` (`NO_DECISIONS`, `decisionList`, R-179 Decision (2)), and nothing when the context holds no earlier list.
5. The footer's Done window starts at the owner's last message by `ownerText` (`src/job/usage.ts`), which takes a
   `custom` message for no owner message; `test/hook/communication.test.ts` has no test with a wake in the branch.

Rules: T-37 (3), T-15, A-037, A-011 (a), T-18, T-25, T-01, D-092.

## Change

1. Tests first, failing at `ead91fd2` (R-189's commit, after which these facts still hold: it changed only the
   imports of `hook/communication.ts` and the unread parts of `ownerParts`):
   - `test/project/owner-view.test.ts`: the ticket part of a project whose published copy holds a board is that board's
     `## Now` and `## Next` sections, as the generator wrote them; a running job adds no line to it; a checkout board
     that differs from the copy's is not read (A-011 (a)); a copy with no board, or one whose board holds neither section,
     gives no line.
   - `test/hook/communication.test.ts`: the digest's text is the ticket part under `## Board digest (spec/build.md)`, in
     its tag pair (the tests of A-037 keep their texts); after a run that got a digest, a board that holds neither section
     makes the next run return one line in the tag pair, `Board digest: none; the published spec/build.md holds no Now or
     Next section.`, once; a context with no earlier digest still gets none (fact 4's form). A footer test: a `limen-*`
     custom message (a wake) in the session branch after the owner's message leaves the footer's Done window at that
     message, so a close between the owner's message and the wake stays in Done (T-16's Check, the note of R-073).
2. `src/project/owner-view.ts`: the ticket part, an exported function of the project root returning the `## Now` and
   `## Next` sections of the board in the published copy (`promptRoot`), read through the one section reader, never
   the checkout's board and nothing of `.limen/` (D-244 (12)); its header names the part.
3. `hook/communication.ts`: `boardDigest` takes its text from the ticket part, under the same heading and bound
   (`boundText`); once the context holds a digest and the ticket part gives no line, it returns the one line of Change 1,
   compared as text like every digest, so it comes once; `digestText` goes and the comment of fact 1 names the part.
4. `docs/` where the digest is described (`git grep -n "board digest" -- docs`): its source is the renderer's ticket
   part, and the one line for a board with neither section.

## Out of scope

- `limen status`'s own output: it does not print the ticket part (Decisions (1)); the owner reads Now and Next with
  `limen board`.
- The digest's line bound (`boundLines`): kept until R-086 sets the budgets (the inventory's §7.12).
- The board's job lines and width: R-189.

## Acceptance

- AC-1: `node --test test/project/owner-view.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts` → exit 0; `node --test test/s4-steering.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-191.fails
  test/project/owner-view.test.ts test/hook/communication.test.ts` → exit 0; its run in `outcome.md` →
  `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-191.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/project/owner-view.ts hook/communication.ts
  test/project/owner-view.test.ts test/hook/communication.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-6 (judgment): the digest's text comes from the renderer module's ticket part, holds Now and Next and no job state,
  and a board that loses both sections replaces an earlier digest.

## Migration

None: the digest is a custom message of the coordinator's session, rebuilt each run; an earlier digest in a session
compares as text with the new one.

## Risk

- The one line is a new model-facing text of a few tokens, sent once per session at most when a board loses both
  sections; the generator writes both into every board, so only a project without a board or with an older hand-written
  one meets it.

## Rollback

`git revert $(git log --format=%H --grep='^R-191:' adrian-rebuild)`.

## Decisions

- 2026-12-08 (Adrian, to `limen-rebuild-94`, about 09:55, "wszystko zgodnie z rekomendacjami", to R-073's variants
  sheet of 15 choices by D-054 (3); `plan.md` → D-244): (12) the digest holds Now and Next from the renderer's ticket
  part, no job state, as today's text.
- 2026-12-09 (settled by `limen-rebuild-97` under D-183 while writing this ticket, Adrian's to overturn): (1) the ticket
  part lives in the renderer module (`src/project/owner-view.ts`) beside the owner parts, and `limen status` does not
  print it: D-244 (6) fixed status's layout as the owner parts then its own parts, the coordinator reads status as a
  tool result (each line costs it tokens, priority 4), and Now and Next are the board's fact, which `limen board` shows
  (A-085: one copy of each fact). (2) The part reads the published board's two sections, not the ticket files: the
  published board is generated and checked against its tickets (fact 2), so its sections are the generator's Now and
  Next, and the hook reads it synchronously as today. (3) A board that loses both sections after an earlier digest gets
  one line in the tag pair, in the form of R-179 Decision (2)'s `Owner decisions: none active.`, so the model does not
  keep a digest that no longer holds (the note of R-110 OP 2); a session that never got a digest gets none, so a project
  without a board pays nothing.
