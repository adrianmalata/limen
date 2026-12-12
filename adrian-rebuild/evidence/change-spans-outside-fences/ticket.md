<!-- PL: Zlecenie zmiany narzędzi przebudowy według D-264, poza listą ticketów: skan spanów `## Change` w
ticket-rules.mjs (D-099 (2)) i odczyt ścieżek strażnika review-guard.mjs (`changePaths`) pomijają bloki kodu, bo
cytowany w nich tekst przesuwa parowanie backticków i nazywa ścieżki dla swojego czytelnika. Stan: napisane 12.12
po R-078, z testami, które padały przed zmianą. -->

# Tools: the spans of `## Change` are read outside its fenced blocks
Vision: V-9

## Problem

- D-264: `review-guard.mjs compare --git` voided R-078's implementer run because `## Change` 8 named four deletions in
  one span `git rm <path> …`; `check.mjs` should have refused that span (D-099 (2), `changeFormErrors`,
  `tools/ticket-rules.mjs`), but the fenced texts of Change 1–4 shifted its pairing of backticks: the scan of R-078's
  `ticket.md` at `6844313e` finds no span with `git rm`, and the same scan with the fences removed finds it (observed
  by the main session, 2026-12-12).
- `changePaths` (`tools/review-guard.mjs`) takes every backticked path of `## Change` as one the ticket may delete or
  move, the paths that a fenced template text names for its own reader included (R-077's T5 names `docs/groups.md`
  and `.agents/limen/routes.json` inside a fence).

## Change

1. `tools/review-guard.mjs`: `withoutFences(text)`, exported: the text without its fenced blocks, indented ones
   included; a fence opens on a line that starts with three or more backticks and holds no other backtick (a fence's
   info string holds none, CommonMark; review round 1, note 3), or with three or more tildes, and closes on a line that
   holds only the same mark, at least as long. `changePaths` reads `## Change` through it.
2. `tools/ticket-rules.mjs`: `changeFormErrors` reads `## Change` through `withoutFences`.
3. Tests that fail before: `tools/test-ticket-rules.mjs` "D-264: a git rm span after a fenced text of ## Change is
   found"; `tools/test-review-guard.mjs` "D-264: a path that only a fenced text of ## Change holds is no path ## Change
   names" and, from review round 1, "D-264: a line that starts with an inline span of three backticks opens no
   fence".
4. Each changed file's `PL:` summary says it.

## Out of scope

- `section()` of `tools/ticket-rules.mjs`, which already skips a `## ` line inside an unindented fence.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-ticket-rules.mjs` → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-review-guard.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0 (R-077 `ready`, whose `## Change` holds fenced texts, still
  passes).
- AC-4: `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

## Migration

None: the tools read tickets; no file changes form.

## Risk

A path that a ticket deletes or moves and names only inside a fence is no longer named, and a test file or a `git grep`
pathspec that a criterion names and `## Change` names only inside a fence is no longer a file the ticket creates
(D-105, `namedFileErrors` reads `changePaths`); every `ready` or `active` ticket names such paths in its prose, which
AC-3 checks for R-077.

## Rollback

`git revert` of the commit `Tools: …` that carries this folder.

## Decisions

- 2026-12-12 D-264 (the plan): the change and its test, reviewed by `rebuild-reviewer` (D-054 (1)).
