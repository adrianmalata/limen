<!-- PL: Wynik zmiany `Tools:` dodającej narzędzie `tools/rebuild-cost.mjs`, które mierzy koszt pracy przebudowy
z transkryptów Claude Code (role, okno czasu, podział kosztu i treść kontekstu implementera) metodą
z `evidence/cost-2026-12-04.md`. Zawiera dowód, że nowy test padał, zanim narzędzie istniało, przebiegi po zmianie
i wybory, których ticket nie rozstrzygał. Stan: zamknięte 5.12 (`limen-rebuild-81`), z przebiegami AC-3 i AC-5 sesji głównej na
prawdziwych transkryptach; recenzja PASS w rundzie 1 (review.md). -->

# Outcome: a tool measures the rebuild's cost from the transcripts, by role and window

## Done

1. `adrian-rebuild/tools/test-rebuild-cost.mjs` (new, written first): 22 tests on fixture transcripts that each test
   writes into its own folder under the operating system's temporary directory; no test reads a real transcript. One
   mechanism a test (T-29): a message id on several lines counts once; one in two transcripts counts once, for the run
   that ends first; a sidechain line of a main transcript counts for no one; the weights; a cache write without its
   TTL split; the window by a run's first API call; the roles with their effort and the role `unknown` without a
   `meta.json`; a role's share, runs, mean cost, mean calls and median peak context; the implementer's cost by class;
   its content groups; the carried cost of a tool result; the groups' shares summing to 100 %; lines of unknown shape;
   the report's header lines and role rows; the class split and the top 15 groups with the rest summed; `--out`; the
   default folder (with `HOME` set to a temporary folder); exit 2 for a missing folder, a line that is not JSON, an
   unknown flag and a `--since` without a zone.
2. `adrian-rebuild/tools/rebuild-cost.mjs` (new): `node adrian-rebuild/tools/rebuild-cost.mjs [--dir <folder>]
   [--since <ISO time>] [--until <ISO time>] [--out <file>]`, Node only, no dependency, with its PL summary. It prints
   the window, the counts of main sessions and subagent runs (with the transcripts read and the lines of unknown shape
   skipped), the weights, the total in M token-equivalents, a row per role and effort (share, runs, M a run, calls a
   run, median peak context), the implementer's cost by class, and its top 15 content groups (share, tokens, results,
   tokens a result) with the other groups summed in one row. `--out` writes the printed report with `writeAtomic`
   (D-018). Exit 0 printed; 2 a bad flag or flag value, a missing folder, a line or a `meta.json` that is not JSON; 4 a
   read or write failure of the file system (T-02).

## Fails before

The new test over the tree without the tool: `node --test adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 1,
tests 1, pass 0, fail 1:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<repo>/adrian-rebuild/tools/rebuild-cost.mjs' imported from <repo>/adrian-rebuild/tools/test-rebuild-cost.mjs
✖ adrian-rebuild/tools/test-rebuild-cost.mjs
ℹ tests 1
ℹ pass 0
ℹ fail 1
```

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0, tests 22, pass 22, fail 0.
- AC-2: the run of `## Fails before`.
- AC-4: `npx biome check --error-on-warnings adrian-rebuild/tools/rebuild-cost.mjs
  adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0 ("Checked 2 files"); `node adrian-rebuild/tools/check.mjs` →
  exit 0, 0 errors.
- The gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/rebuild-cost.gate` → exit 0;
  `npm run check` tests 2937, pass 2937, fail 0; the tools' tests 745, pass 745, fail 0 (the 22 new ones among them).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 44 files").
- AC-3 (the main session, 2026-12-05): `node adrian-rebuild/tools/rebuild-cost.mjs --since 2026-11-30 --until
  2026-12-04T20:31:00Z --out node_modules/.rebuild-review/cost-before.txt` → exit 0; "main sessions 45, subagent runs
  245 (841 transcripts read, 0 lines of unknown shape skipped)", `rebuild-implementer` 95 runs (at least 20). The
  ticket's command had no `--since`; the window of D-220's comparison starts where `evidence/cost-2026-12-04.md` does.
- AC-5 (the main session): `… --since 2026-11-30 --until 2026-12-04T18:38:28Z --out
  node_modules/.rebuild-review/cost-ac5.txt` → exit 0, 44 main sessions and 242 subagent runs, total 517.5 M; main
  sessions 27.5 % (the file's 26 %), `rebuild-implementer` 57.2 % over 95 runs (the file's 59 % over 91), both within
  2 points. The window ends at the commit of `evidence/cost-2026-12-04.md` (`cd560499`, 2026-12-04T19:38:28+01:00),
  a bound that can be checked, since the file names the 40 newest main sessions and no time (review round 1, note
  1); an earlier end, 15:00Z, gives 27.9 % and 57.2 %, and the cost by class 63.0 % reads, 18.5 % writes, 18.5 %
  output (the file's 63, 18, 18). The content groups count tool results only, not the bodies of the implementer's own
  calls (its `Edit` and `Write` inputs), so they compare between runs of this tool, not with that file's "its own
  edits 13 %" (note 2).

## Choices the ticket leaves open

1. Written once, read after: the first call after a tool result writes it to the cache, and each call after that one
   reads it, so a result followed by n calls costs tokens × (mean write weight + 0.05 × (n − 1)); a result no call
   follows reached no call and costs 0. The report's content header states this.
2. A message id counts once over all transcripts, not only within one: a transcript that copies another's calls (a
   resumed session) would otherwise count them twice. The id goes to the run with the earliest first call, then the
   earliest last call, then the path; a run's first API call is its first call of its own, and a run with none is no
   run. Whether Claude Code copies calls between transcripts is not known here (`guessed`); with no copy this changes
   nothing.
3. The groups beyond the ticket's three kinds: any other tool by its name (`Grep`, `Edit`, …), a Read of a file at the
   repository root as `Read ./`, a Read outside the repository as `Read (outside the repository)` (no seat path in the
   report), a result whose call is not found as `(no tool call found)`.
4. A tool result's tokens are the bytes of its text (a string, or the text blocks of a list) / 4; an image block counts
   0, because its base64 bytes are not its tokens.
5. A line of unknown shape is JSON that is no object with a string `type`, an `assistant` line without a message id,
   a usage of counts or a timestamp, or a `user` line without a message. Lines of the other types (`summary`,
   `system`, …) are not counted. The count covers every transcript read, not only the window, so a drift that leaves a
   run with no call still shows (`## Risk`).
6. A cache write without a `cache_creation` split, and the part of a write the split does not name, count at the
   5-minute weight, the API's default TTL; a run with no cache write has no mean write weight, and its content is
   taken as written at 1.25.
7. A subagent run without a `meta.json` is the role `unknown`; a `meta.json` that is not JSON exits 2, as a line does.
8. `--since` and `--until` take a date (midnight UTC) or a date and time with `Z` or an offset; a time without a zone
   exits 2, because it would be read in the local zone of whoever runs it; `--since` not before `--until` exits 2.

## Deviations

None.

## Unmeasured

AC-3 and AC-5 are the main session's runs on this project's transcripts (the implementer reads no real transcript);
no M-NN of `plan.md` → `## Measurement` covers them.
