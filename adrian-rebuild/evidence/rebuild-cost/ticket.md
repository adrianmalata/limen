<!-- PL: Specyfikacja narzędzia `tools/rebuild-cost.mjs`: mierzy koszt pracy przebudowy z transkryptów Claude Code
(sesje główne i ich subagenci, wagi cennika API jako przybliżenie limitu Max), w oknie czasu, z podziałem na role i z
udziałem treści w kontekście implementera. Zastępuje jednorazowe skrypty sesji 79 (`evidence/cost-2026-12-04.md`), żeby
zmierzyć oszczędność D-220 (2) i (3) tą samą metodą przed i po 4.12 21:31. Kształt ticket.md dla recenzji
rebuild-reviewer (forma D-105), bez numeru R-NNN. Stan: napisany 5.12 przez `limen-rebuild-81`. -->

# A tool measures the rebuild's cost from the transcripts, by role and window

## Problem

`state-log.md` → `limen-rebuild-80`, Adrian's "ok" of 2026-12-04 (1): "session 79's measurement scripts (its
scratchpad: the session and subagent cost, the implementer's context shares, the rubric replay) become one tested tool,
`adrian-rebuild/tools/rebuild-cost.mjs`, a `Tools:` change with a review, to measure D-220 (2) and (3)'s saving on the
implementer runs before and after 2026-12-04 21:31 by the same method".

Facts:
1. `adrian-rebuild/evidence/cost-2026-12-04.md` states the method: Claude Code transcripts of this project
   (`~/.claude/projects/<project>/*.jsonl` and each session's `<session>/subagents/`), each API call's `usage` counted
   once per message id; weights input 1, output 5, cache read 0.05, cache write 1.25 (5-minute TTL) or 2 (1-hour TTL),
   read from each call's `cache_creation` split. Its scripts lived in a session scratchpad and are gone from the repo.
2. A main-session transcript line of an API call is `{"type":"assistant","message":{"id",…,"usage":{"input_tokens",
   "output_tokens","cache_read_input_tokens","cache_creation_input_tokens","cache_creation":{"ephemeral_5m_input_tokens",
   "ephemeral_1h_input_tokens"}}},"timestamp",…}`; one message id can appear on several lines (one per content block),
   with the same `usage`. Lines with `"isSidechain": true` in a main transcript are not the main session's.
3. A subagent run is `<session>/subagents/<agent>.jsonl` beside `<agent>.meta.json`, whose `agentType` names the
   definition (`rebuild-implementer`, `rebuild-reviewer`, `general-purpose`, …) and may hold `effort` and
   `description`.
4. A tool result is a `{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id",…,"content"}]}}` line;
   the call it answers is the earlier `tool_use` block of that id (`name`, `input`).
5. D-220 (2) and (3) took effect for runs started after 2026-12-04 21:31 (commit `8095c645`): `## State` keeps the
   newest entry, and the implementer reads `adrian-rebuild/taste-digest.md` instead of `taste.md` whole.

Rules: z. 40 (a change of prose or behaviour is measured before and after), T-29, D-010 (no dependency), D-018 (`--out`
writes atomically), D-220.

## Change

1. `adrian-rebuild/tools/test-rebuild-cost.mjs` (new, first; fails while the tool does not exist): fixture transcripts
   written into a temporary folder, with tests that
   - a message id on several lines counts once, and a sidechain line of a main transcript counts for no one;
   - the weights of fact 1, with a call whose cache write is split between 5-minute and 1-hour TTL;
   - the window: a run counts when its first API call's `timestamp` is at or after `--since` and before `--until`;
   - the roles: the main sessions as `main`, each subagent run under its `agentType` with its `effort` (`-` when none);
   - the implementer's content: each tool result's tokens (bytes / 4) carried as written once at the run's own mean
     write weight and read at 0.05 on each later call of the run, grouped by what produced it (a Read of a file of
     `adrian-rebuild/`, by its path with a ticket folder shown as `R-*`; a Read elsewhere, by its top folder; Bash);
     the shares of the groups sum to 100 %;
   - `--out <file>` writes the report atomically; a missing folder, an unreadable line or a bad flag exits 2 naming it.
2. `adrian-rebuild/tools/rebuild-cost.mjs` (new): `node adrian-rebuild/tools/rebuild-cost.mjs [--dir <folder>]
   [--since <ISO time>] [--until <ISO time>] [--out <file>]`; `--dir` defaults to this project's transcript folder
   (`~/.claude/projects/` and the repository path with each `/` as `-`). It prints:
   - the window and the count of main sessions and of subagent runs in it;
   - the total in million token-equivalents and each role's share, runs, mean cost a run, mean calls and median peak
     context (input + cache read + cache write of a call);
   - for `rebuild-implementer`: its cost split into cache reads, cache writes, input and output, and the content groups
     of 1 (top 15) with each share, tokens, results and mean tokens a result.
   Node only, no dependency; the PL summary block of every tool. The tests run the tool on fixtures only; the
   implementer reads no real transcript, and the main session makes the runs on this project's transcripts (AC-3,
   AC-5).

## Out of scope

- The replays of `evidence/cost-2026-12-04.md` (a handover bound, a cap on the implementer's context): D-220 (5)'s trial
  is designed separately and shown to Adrian first.
- Any money figure: the report is in token-equivalents only.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-rebuild-cost.mjs` over the tree before the tool → exit 1 (recorded in
  `outcome.md` → Fails before).
- AC-3 (the main session's run): `node adrian-rebuild/tools/rebuild-cost.mjs --until 2026-12-04T20:31:00Z --out
  node_modules/.rebuild-review/cost-before.txt` → exit 0, and its `rebuild-implementer` row names at least 20 runs.
- AC-4: `npx biome check --error-on-warnings adrian-rebuild/tools/rebuild-cost.mjs adrian-rebuild/tools/test-rebuild-cost.mjs`
  → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment, the main session's run): on the window of `evidence/cost-2026-12-04.md` (2026-11-30 to 2026-12-04), the tool's shares of the
  main sessions and of `rebuild-implementer` are within 2 points of that file's (26 % and 59 %), or `outcome.md` names
  why they differ.

## Migration

None.

## Risk

- Claude Code's transcript format may change; an unknown line shape is skipped and counted in the report, so a drift
  shows as a growing count rather than a silent zero.

## Rollback

`git revert` of the `Tools:` commit.
