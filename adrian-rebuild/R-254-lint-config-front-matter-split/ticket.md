<!-- PL: Ticket R-254 (etap 9, z podziału R-082 przez D-278): konfiguracja Biome przestaje wskazywać usunięty plik
`src/commands/keeper.ts` i nazwisko osoby, a parser front matter Picture zostaje podzielony na nazwane kroki, więc
długi tłumienia (3) i rzutowania w kodzie (1) spadają do zera. Zachowanie parsera bez zmian, co pokazują testy
charakteryzujące. Stan: napisany 17.12 przy `031271bf`, `ready`. -->

# R-254 The lint configuration names no deleted file or person, and Picture's front-matter parser is split into named steps
Vision: V-9

## Problem

- R-082's row (D-269 (1)) holds "the lint configuration, the front-matter parser splits"; D-278 (1) gives both to
  R-254. Notes of `## Tickets` it takes, quoted:
  - (R-064 OP 6 … R-165 OP 1, gate 5.6) "`biome.jsonc`'s one `overrides` entry includes only
    `src/commands/keeper.ts`, which R-165 deleted, so its stricter rules (`noNestedTernary`, cognitive complexity 20)
    bind no file, and the comment on `noExcessiveLinesPerFunction` gives "the keeper command, the sample of the target
    style" as the reason for 70 lines; R-082 … removes or retargets the override and rewrites that reason (T-27: the
    author's limits stay, 70 lines included)."
  - (R-084 `outcome.md` → Open point 2; D-269 (4) (c)) "the comment of `biome.jsonc` on the complexity limit says "the
    25 to 40 range Adam set", a person's name (T-21, T-30 (4)) outside the scans of R-084, which read code; R-082, which
    gives that file's comments new words, names no person there."
- D-269 (4) (c): "`biome.jsonc`'s override goes, since its only file, `src/commands/keeper.ts`, was cut by R-165
  (`54817b8f`) and T-27 keeps the author's own limits (25, 70), which the override does not set; the comments that
  name the keeper get new words". D-269 (5) 9 left to R-082 whether Picture's front-matter parser keeps its own module;
  D-278 (1) settles it: it does, as `src/spec/front-matter.ts` says ("Picture's own grammar with its own parser
  (src/picture/frontmatter.ts, R-080 Decision 1)").
- The code at `031271bf`:
  - `biome.jsonc`: the comment "25 is the low end of the 25 to 40 range Adam set."; "Each function over the limit
    carries a `biome-ignore` with its reason"; "at 60 the rule would also flag the keeper command, the sample of the
    target style."; "Target style for new and rewritten code. Today it binds only the files listed here." above
    `"overrides": [{ "includes": ["src/commands/keeper.ts"], … }]`.
  - `CONTRIBUTING.md` → Formatter and linter: "a function over a limit carries a `biome-ignore` comment with its
    reason. The override in `biome.jsonc` holds the files it lists to the target style (no nested ternary, cognitive
    complexity at most 20)."
  - `src/picture/frontmatter.ts` (399 lines): `parseFrontmatter` (line 37), `parseBlock` (133) and `parseInlineList`
    (326), each under `// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split pending: …`; line 57
    `const lines: LineMap = Object.create(null) as LineMap;`, the one cast the runtime scan counts.
  - `test/structure.test.ts`: `CASTS = { runtime: 1, test: 0 }` and `DEBT_SUPPRESSIONS` with three entries of
    `src/picture/frontmatter.ts`; the names scan reads `NAMED = ["src", "hook", "seat", "bin", "templates"]`, not
    `biome.jsonc`.
  - `test/picture/frontmatter.test.ts` holds two tests of the parser (23 lines).
- T-27 (1): "a `biome-ignore` only with the reason why the rule is wrong at that place"; "zero debt suppressions" is a
  stage 6 condition. T-27 (2): "Only `as const` is free".

## Change

1. **Characterization first.** `test/picture/frontmatter.test.ts` gains tests that pin the parser's behaviour on every
   branch of the three functions: block values, nested lists and maps, inline lists with quotes, commas, nesting and
   comments, quoted scalars, typed scalars, malformed lines and their line numbers, the BOM and CRLF, prototype keys.
   They pass at the start commit and after the change, unchanged.
2. **The split.** `parseFrontmatter`, `parseBlock` and `parseInlineList` become named steps, each within the limits
   of `biome.jsonc` (cognitive complexity ≤ 25, ≤ 70 lines) with no `biome-ignore`; the module stays
   `src/picture/frontmatter.ts`, Picture's own parser. The cast of line 57 goes: the null-prototype line map is built
   with a type that needs no `as` (for example a `Map`, or a helper whose return type states it), with prototype keys
   still ordinary data.
3. **The ratchets.** In `test/structure.test.ts`, `CASTS.runtime` becomes 0 and `DEBT_SUPPRESSIONS` empty, and the
   comments above them say R-254 removed the last sites; these two changes fail at the start commit. R-082 still
   turns the scans into zero assertions (D-278 (1)).
4. **The lint configuration.** `biome.jsonc`'s `overrides` entry and its comment go (D-269 (4) (c)); the comments on
   the two limits name no person and no deleted command: the complexity limit's reason is the reader's (a function
   the reader cannot hold at once is split into named steps), the 70 lines' reason is one screen, and the sentence
   on `biome-ignore` says T-27 (1)'s rule (only where the rule is wrong at that place, with that reason). The names
   scan of `test/structure.test.ts` reads `biome.jsonc` too, so the person's name fails it at the start commit.
5. **`CONTRIBUTING.md`** → Formatter and linter: the sentence on the override goes, and "a function over a limit
   carries a `biome-ignore` comment with its reason" says T-27 (1)'s rule in the same words as `biome.jsonc` (D-269
   (5) 10: a sentence the change makes false changes in its commit).

## Out of scope

- The other ratchets and lists of `test/structure.test.ts` (R-255, R-256, R-082), and turning the two baselines into
  zero assertions (R-082).
- `src/spec/front-matter.ts` (the tickets' front matter) and Picture's callers of the parser.
- Any rule or limit of `biome.jsonc` beyond the override and the comments.

## Acceptance

- AC-1: `node --test test/picture/frontmatter.test.ts test/structure.test.ts` → exit 0.
- AC-2: `git grep -n -F 'biome-ignore' -- src/picture/frontmatter.ts` → exit 1 (no match).
- AC-3: `git grep -n -E 'keeper|Adam|overrides' -- biome.jsonc` → exit 1 (no match).
- AC-4: `git grep -n -F 'The override in' -- CONTRIBUTING.md` → exit 1 (no match).
- AC-5: `node --test test/picture` → exit 0.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src test biome.jsonc` → exit 0.
- AC-8 (judgment): the characterization tests of Change 1 cover each branch of the three functions before the split
  and pass unchanged after it; each new step has a name that says what it parses; no behaviour of the parser changes
  (the errors' lines and messages included).

## Migration

None: no on-disk format, command or hook changes.

## Risk

- The parser reads untrusted map files: a split that changes a branch could accept a line the parser refused or let a
  prototype key reach the prototype. Change 1's tests pin both, and the existing test of prototype keys stays.

## Rollback

`git revert $(git log --format=%H --grep='^R-254:' adrian-rebuild --)`.

## Decisions

1. 2026-12-17 (settled by the night run of D-279 under D-183 and D-186; Adrian's to overturn): the implementer removed
   `.agents/limen/styleguide.md`'s bullet "Files that the `biome.jsonc` override lists follow the target style: no
   nested ternary, and cognitive complexity at most 20 per function", which Change 4 makes false, though `## Change`
   does not name the file. Kept: D-269 (5) 10 ("a sentence the change makes false changes in its commit"), which
   Change 5 already applies to `CONTRIBUTING.md`, predicts it; the file is no reserved path (`compare --git` exit 0).
   Rejected: leaving a false rule in the style guide until R-081.
