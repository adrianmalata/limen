<!-- PL: Specyfikacja zmiany `Tools:` z D-301 (2): `check.mjs`, który biegnie przed każdym commitem, ostrzega na stderr, gdy
kontekst sesji przekroczył 40 albo 50 %, bez wpływu na kod wyjścia. Przy okazji `check.mjs` czyta historię każdej gałęzi
raz, więc trwa ok. 2 s zamiast 30 s, a nagłówek `test-changes-entries.mjs` nazywa test gałęzi hooka. Stan: zrobione,
recenzja w `review.md`. -->

# `check.mjs` warns of the session's context share, and reads each branch's history once

## Problem

- D-301 (2): "The same session passed the handover bound of D-167 (40–50 %) at 63 %, seen by Adrian: it had never read the
  file his status line writes, though it stood at a safe point at least four times. The bound lives only in prose, as the
  setup review found (source B, Friction 3), so `check.mjs`, which runs before every commit, gets a warning from 40 % and a
  stronger one from 50 %, by a `Tools:` change after the release."
- Adrian's status line writes `~/.claude/context/<session id>.json` with `context_used_percentage` (D-033), and Claude Code
  gives its Bash tool the session's id as `CLAUDE_CODE_SESSION_ID`.
- Found on the way: `check.mjs` took 30 s, 28 of them in two or three `git` runs for each of the 276 entries of
  `changes.md` (a CPU profile), so the test of this change, which runs it twice, took a minute, and every commit paid it.
- From `evidence/seat-check-main/review.md`: the header of `test-changes-entries.mjs` does not name its test of the hook's
  branch.

## Change

1. `adrian-rebuild/tools/context-share.mjs` (new): `contextWarning({ session, home })`, the warning's text or undefined.
2. `adrian-rebuild/tools/check.mjs` prints it on stderr after its summary; the exit code and stdout stay.
3. `adrian-rebuild/tools/changes-entries.mjs` reads each branch's history once per check, with the same errors as before.
   `commitsFor` and `expectedRollback`, which no other module imports, are no longer exported.
4. `adrian-rebuild/tools/test-context-share.mjs` (new); the header of `adrian-rebuild/tools/test-changes-entries.mjs`.

## Out of scope

- A refusal to commit or work past the bound: the handover itself needs commits.
- The status line, which is Adrian's.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-context-share.mjs adrian-rebuild/tools/test-changes-entries.mjs` → exit 0.
- AC-2: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-3 (judgment): a share that cannot be read gives a warning, and a run outside a session gives none.
- AC-4 (judgment): `changes-entries.mjs` finds the same errors as at HEAD: the subject's first word as `awk` splits it, a
  `--grep` match on any line of a message, a commit that carries `changes.md`, all on the entry's own branch.

## Migration

None: tools of the process.

## Risk

- The status line does not run in a session with no terminal, as a night run's, so there the warning says that the share is
  unread, at each check.

## Rollback

`git revert` of this `Tools:` commit.

## Decisions
