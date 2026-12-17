<!-- PL: Ticket R-082 (etap 9, ostatnia część po podziałach D-269, D-275 i D-278): koniec kodu `UNTYPED` (błąd
systemowy Node dostaje klasę środowiska i własny kod, inny zwykły błąd jest wewnętrzny), usunięcie nieosiągalnego
`BAD_PRIORITY`, każdy skan zapisany jako asercja zera albo ostateczna lista wyjątków, komentarze „until R-082” i nagłówek
`src/system-error.ts` przepisane. Stan: napisany 17.12, sprawdzony przy `ae60fadf`; `ready (D-278)`, po R-255 i R-256. -->

# R-082 Every ratchet reaches zero: the lint configuration, the front-matter parser splits and the end of `UNTYPED`
Vision: V-1

## Problem

- R-082's row: "Every ratchet reaches zero: the lint configuration, the front-matter parser splits and the end of
  `UNTYPED`". D-269 (1): "R-082 (M) keeps the last part (the lint configuration, the front-matter parser splits, the
  end of `UNTYPED` and every ratchet at zero), so the comments that say "until R-082" end in the ticket they name".
  D-278 (1) moves the lint configuration and the parser to R-254, the exception lists' counts to R-255 and the tests'
  JSON reads to R-256, and leaves R-082 "the end of `UNTYPED` (a Node system error gets the environment class, D-269
  (5)'s choice 3, its code named in R-082's `ticket.md`), the unreachable `BAD_PRIORITY`, every scan asserting zero or
  its final exception list, the comments that say "until R-082" and `src/system-error.ts`'s header".
- Notes of `## Tickets` it takes, quoted:
  - (R-239 `outcome.md` → "Codes no command reaches") "R-239 leaves `BAD_PRIORITY` in `UNREACHED` of
    `test/registry.test.ts`, since the parser refuses every `--priority` but 1, 2 and 3 with `BAD_ARGUMENT` before
    `parsePriority` (`src/runtime/start-queue.ts`) reads it and no other caller passes a priority; R-082, which asserts
    zero, removes the unreachable check or keeps the entry with its reason where T-27 allows one."
  - (R-238 `outcome.md` → Open points 2 and 7) "`src/system-error.ts`'s header still says the platform adapter cannot
    import `src/outcome.ts` (`src/platform/linux.ts` does since R-238, `systemd-units.ts` did before) and that R-082
    moves "the listed lines" onto `hasCode`, though R-238 removed `ERRNO_TYPED`; R-082 rewrites it."
- The code at `a1d69592`:
  - `failureOf` (`src/outcome.ts`): a `LimenError` as it is; "a plain `Error` (the author's untyped refusals) a refusal
    `UNTYPED`, which keeps exit code 1; anything else an internal error". `UNTYPED` is a constant there, a member of
    `SHARED_CODES` (`src/operation.ts`), and named in `docs/commands.md` ("A failure that has no class of its own exits 1
    with the code `UNTYPED`", and three more lines).
  - The test "UNTYPED: a failure that carries no type of its own exits 1 with code UNTYPED" (`test/outcome.test.ts`):
    `limen status` on a job whose recorded Herdr tab is a folder ends `EISDIR` → `refused`, `UNTYPED`, exit 1. A Node
    system error therefore still exits 1 as a refusal, against T-02's classes.
  - `throw new Error(` in `src/` and `hook/`: none (R-240's `UNTYPED_THROWS` at 0). A plain `Error` that reaches
    `failureOf` now comes from Node or a child process: a system error (`isSystemError`, `src/system-error.ts`: it has a
    `syscall`, or a code that is no `ERR_` code) or another plain `Error` (for example `execFileSync`'s error for a
    non-zero exit, which has `status` and no `syscall`).
  - `parsePriority` (`src/runtime/start-queue.ts`) throws `usageError("BAD_PRIORITY", …)`; `src/registry.ts` declares
    `BAD_PRIORITY` for two commands; the parser's choices 1, 2 and 3 refuse every other value first.
  - Since R-254 (`107de210`) `CASTS.runtime` is 0 and `DEBT_SUPPRESSIONS` empty; R-255 and R-256 finish the other lists.
  - Comments that say "until R-082" or speak of R-082 in the future: `src/boundary.ts` (line 4), `src/operation.ts`
    (lines 10, 27), `src/outcome.ts` (line 41), `src/system-error.ts` (line 2), `test/outcome.test.ts`,
    `test/registry.test.ts` and `test/structure.test.ts` (about nine).
- D-269 (5), the inventory's choice §4 (b) 3: a system error maps to the class `environment` (exit 4), any other plain
  `Error` to `INTERNAL` (exit 5); its open point 7: the session names the code. T-01: no error vanishes; T-02: the exit
  code is the failure's class.

## Change

1. **Survey first.** Every path by which a plain `Error` that is no system error can reach `failureOf` (the callers of
   `execFileSync`, `execSync` and `spawnSync` in `src/`, `hook/`, `seat/` and `bin/` whose failure is not wrapped,
   and the handlers that rethrow a caught value as it is) is listed in `outcome.md` with its file and line. Each such
   path that a failure of the environment (a tool that exits non-zero) can take gets its caller's named failure, as
   `requireGit` gives `GIT_FAILED`; a path only a defect can take stays, and becomes `INTERNAL`.
2. **The end of `UNTYPED`.** `failureOf` maps a system error (`isSystemError`) to class `environment` with the code
   `SYSTEM_FAILED` (settled in `## Decisions` 1), its message Node's, `next` null, the error its cause; every other value
   that is no `LimenError` to `INTERNAL`. `UNTYPED` leaves `src/outcome.ts`, `SHARED_CODES` (where `SYSTEM_FAILED`
   joins) and every comment that names it in `src/`. The test of `UNTYPED` becomes the `CODE:` test of `SYSTEM_FAILED`:
   the same `EISDIR` ends `environment`, `SYSTEM_FAILED`, exit 4; a test of `failureOf` shows a plain `Error` with no
   `syscall` and an `ERR_` code ending `INTERNAL`. Both fail at the start commit.
3. **`BAD_PRIORITY`.** The unreachable check leaves `parsePriority` (it reads a value the parser checked, typed as the
   choice), the code leaves the two registry entries, and `UNREACHED` of `test/registry.test.ts` is empty and asserted
   empty.
4. **Every scan asserts zero.** Each ratchet of `test/structure.test.ts` whose count is zero becomes an assertion of zero
   whose message lists the sites found, with no baseline constant; each exception list (`HANDLER_EXCEPTIONS` as R-255
   leaves it, `CAST_EXCEPTIONS`, the others) is asserted as it stands, its comment saying it is final and each entry
   holding its reason. The comments above them speak of what holds, not of R-082.
5. **Comments and docs.** Every comment that says "until R-082" or speaks of R-082 in the future is rewritten to say what
   holds; `src/system-error.ts`'s header says what the module holds and why it imports nothing, without the false claim
   about `src/platform/` and without "the listed lines that R-082 moves". `docs/commands.md` says what Change 2 makes
   true: the class-4 row names `SYSTEM_FAILED`, the sentence on `UNTYPED` goes, "never `UNTYPED`" names
   `CHECK_FAILED` alone, the `code` and `next` bullets lose `UNTYPED`, and "The other change commands move to this shape
   in later tickets", false since R-230 emptied `OUTSIDE_RUNNER`, goes (D-269 (5) 10).

## Out of scope

- The lint configuration and the front-matter parser (R-254), the exception lists' counts (R-255), the tests' JSON reads
  (R-256), the waits of R-257 and R-258.
- Historical comments in `test/` that say a code was `UNTYPED` before a named ticket: they describe the past.
- A `check.mjs` line for T-27's stage 6 condition (`## Decisions` 2).

## Acceptance

- AC-1: `node --test test/outcome.test.ts test/registry.test.ts test/structure.test.ts test/operation.test.ts` → exit 0.
- AC-2: `git grep -n -w UNTYPED -- src hook seat bin docs test/outcome.test.ts` → exit 1 (no match).
- AC-3: `git grep -n -i "until R-082" -- src hook seat bin test` → exit 1 (no match).
- AC-4: `git grep -n -w BAD_PRIORITY -- src test docs` → exit 1 (no match).
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src hook seat bin test` → exit 0.
- AC-7 (judgment): `outcome.md`'s survey lists every path of Change 1, and each one an environment can take ends with a
  named failure, not `INTERNAL`; no comment or doc line speaks of R-082 in the future; every scan of
  `test/structure.test.ts` asserts zero or its final list.

## Migration

None: no on-disk format, command or hook changes. A caller that read `UNTYPED` from a final line reads
`SYSTEM_FAILED` or `INTERNAL`; no Limen code reads it (`readOutcome` takes any code).

## Risk

- A failure that exited 1 as `UNTYPED` now exits 4 or 5: a timer or a script that treats exit 1 as "refused, try
  later" sees another class. No unit of the seat reads exit 1 that way (`docs/seat/`, `seat/units.ts`), which
  `outcome.md` confirms with a grep.

## Rollback

`git revert $(git log --format=%H --grep='^R-082:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, settled by `limen-rebuild-127` under D-183 and D-186, as D-269 (5) 7 leaves the code's name to the
   session; Adrian's to overturn) The code of a Node system error is `SYSTEM_FAILED`, class `environment`: the codes of
   class 4 already name what failed with `_FAILED` (`GIT_FAILED`, `CHECK_FAILED`, `STEP_FAILED`,
   `SCOPE_START_FAILED`), and Node's message names the call and the path.
2. (2026-12-17, settled as 1) T-27's Check names "a `check.mjs` condition for stage 6: zero debt suppressions"; the
   inventory's choice §4 (b) 9, adopted by D-269 (5), keeps that scan in `test/structure.test.ts`, which the gate runs on
   every ticket and which Change 4 makes an assertion of zero, so no `check.mjs` line is added (a second copy of one
   check).
