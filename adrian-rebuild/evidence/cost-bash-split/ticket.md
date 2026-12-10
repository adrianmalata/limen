<!-- PL: Specyfikacja zmiany narzędzia tools/rebuild-cost.mjs, w kształcie ticket.md, dla rebuild-reviewer (narzędzie
przebudowy bez numeru R-NNN, jak evidence/decision-async). Pomiar z 9.12 liczył wyniki Bash jako jedną grupę, więc nie
mówił, które polecenia dają dwie trzecie treści czytanej przez implementera. Po zmianie wynik Bash należy do grupy
swojego polecenia, a odczyt dużego wyniku zapisanego przez Claude Code do pliku liczy się pod grupą wywołania, które
go dało. Stan: zrobione, recenzja PASS w rundzie 3. -->

# The cost tool splits Bash results by command and counts a saved result's read back under its command

## Problem

`evidence/cost-2026-12-09.md` → Reading 2: "The tool counts Bash as one group, so it cannot say which commands produce
that output. […] The next step is a split of Bash results by command (`node --test`, `grep`/`git grep`, `sed`/`cat`,
the tools of `adrian-rebuild/tools/`) in `rebuild-cost.mjs`, before any rule on how an implementer runs its tests is
proposed." `plan.md` → `## State` → Next 2 puts it before R-077 starts, with D-220 (5)'s trial design after it.

Facts at `86bd9061`: `groupOf` (`adrian-rebuild/tools/rebuild-cost.mjs`) returns a tool's name for every tool but
`Read`, so every Bash result is `Bash`; `takeCall` keeps only a call's `name` and `file_path`. Claude Code saves a
large result to a file and puts `saved to: <path>` in the result, and the model reads the file back with `Read`
(`~/.claude/projects/<project>/<session>/tool-results/<id>.txt`), which the tool counts as "Read (outside the
repository)".

## Change

1. `adrian-rebuild/tools/rebuild-cost.mjs`: a Bash result's group is its command's: `Bash node --test`; `Bash
   tools/<name>` for `node adrian-rebuild/tools/<name>`; `Bash grep` for `grep` and `git grep`; `Bash sed/cat/head/tail`
   for those four; `Bash <first> <second>` for `node`, `git`, `npm` and `npx`; else `Bash <first word>`; `Bash (no
   command)` without one. A result whose text holds `saved to: <path>` leaves that path with its group, and a later
   `Read` of the path counts under `<group> (read back)`.
2. `adrian-rebuild/tools/test-rebuild-cost.mjs`: a test of the command groups, a test of the read back, and the two
   tests that named the group `Bash` name its new group.

## Out of scope

The main session's own split (only the implementer's content is grouped, as before); any rule on how the implementer
reads files or runs tests (that is the measurement's reading, then Adrian's question).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools/rebuild-cost.mjs adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment): no Bash result of the implementer is counted twice or lost, and a saved result's read back is
  counted once, under the group of the call that saved it.

## Migration

None.

## Risk

A command the rules do not foresee falls to `Bash <first word>`, which still names it.

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

Settled by `limen-rebuild-103` on 2026-12-10 under D-183: the four file readers form one group, since each prints a
file's lines and the question is how much the implementer reads by shell; `grep` and `git grep` likewise.

Review round 1 (`review.md`), findings to fix, settled by `limen-rebuild-103` on 2026-12-10 under D-183:
2. Notes 1 and 2: the group is the command's, past a leading `cd <dir> &&`, variable assignments and `timeout
   <limit>`; a word that is an absolute path is shown by its last part, so no group, and so no `--out` file in
   `evidence/`, names a home folder or a seat path (the rebuild prompt: no home paths in tracked files).
3. Note 3: the comment names `plan.md` → `## Commands`.

Review round 2 (`review.md`), findings to fix (the last fix round), settled by `limen-rebuild-103` on 2026-12-10:
4. Notes 1, 2, 3 and 6: a group word loses its quotes, and a path from `/` or `~` is shown by its last part
   (`groupWord`, renamed from `shown`, which the renderer's list also named, T-18); the test of round 1 becomes two,
   one per mechanism (T-29 (3)); the comment above `ASSIGNMENT` says what the constant matches.
