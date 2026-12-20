<!-- PL: Notatki robocze czytelnika pomiarów do raportu z przeglądu przebudowy (D-294): rozmiar, CLI, zależności,
kontekst stały na rolę (M-01), czas bramki (M-10) i liczba testów przy rebuild-base i a1.0.1, każda liczba z poleceniem.
Napisał je świeży subagent tylko do odczytu; polecenia biegną z katalogu głównego repozytorium. Stan: notatki robocze
czytelnika dla report.md, niezmienione poza ścieżkami bezwzględnymi, zastąpionymi opisem; poprawki kontroli próbki i
cold readu są w report.md. -->

# Limen before and after the rebuild: measured numbers

Before = tag `rebuild-base` (`3b5edd7c`, 2026-11-16, the code the audit read). After = tag `a1.0.1` (`658fa45a`,
2026-12-20). Read-only: every number below comes from `git ls-tree`, `git show`, `git cat-file`, `git diff`,
`git grep` on the two tags, from `adrian-rebuild/evidence/*` (unchanged between `a1.0.1` and HEAD `a6dbb7e5`; only
`evidence/rebuild-review/` was added since), or from importing `src/registry.ts` / running `bin/limen --help` in the
working tree, whose `src bin templates test hook seat package.json` equal `a1.0.1`'s
(`git diff --stat a1.0.1 HEAD -- src bin package.json templates test` is empty).
All commands run from the repository root. Helper scripts are in the last section.

## Table

| Metric | rebuild-base | a1.0.1 | Change | Source (command or file) |
|---|---|---|---|---|
| **1. Size** (text files; lines = `wc -l`) | | | | |
| `src/` files / lines | 90 / 21,740 | 220 / 71,047 | +130 files, ×3.27 lines | `count.sh <ref> src` |
| `src/` bytes | 813,106 | 3,308,766 | ×4.07 | `count.sh <ref> src` |
| `src/` code lines (not blank, not comment-only; .ts/.mjs/.js) | 20,135 (5 % comment-only) | 49,794 (25 % comment-only) | ×2.47 | comment split, see Commands (c) |
| `test/` files / lines | 27 / 3,499 | 235 / 108,938 | +208 files, ×31.1 lines | `count.sh <ref> test` |
| `test/` bytes | 190,499 | 5,132,403 | ×26.9 | `count.sh <ref> test` |
| test lines per src line | 0.16 | 1.53 | ×9.5 | derived |
| `templates/` files / lines / bytes | 36 / 1,123 / 130,930 | 33 / 512 / 60,593 | −3 files, −54.4 % lines, −53.7 % bytes | `count.sh <ref> templates` |
| `bin/` files / lines | 3 / 288 | 2 / 207 | −1 file (`tony-finish-ping.sh` gone), −81 lines | `count.sh <ref> bin` |
| `seat/` files / lines / bytes | absent (0) | 19 / 10,670 / 494,220 | new | `count.sh <ref> seat` |
| `hook/` files / lines | 6 / 2,741 | 18 / 4,897 | +12 files, +78.7 % | `count.sh <ref> hook` |
| `docs/` files / lines / bytes (excl. `docs/limen.gif`) | 27 / 4,185 / 472,863 | 9 / 2,826 / 646,803 | −18 files, −32.5 % lines, +36.8 % bytes | `count.sh <ref> docs` |
| `picture/` (viewer JS/CSS) files / lines | 7 / 5,150 | absent (0) | removed | `count.sh <ref> picture` |
| Repository total (excl. `adrian-rebuild/`, `spec/`, `node_modules/`, the one binary) files / lines | 210 / 39,480 | 549 / 199,917 | +339 files, ×5.06 lines | `count.sh <ref> .`; cross-check `git diff --numstat <empty-tree> <ref>` gives 39,480 / 199,927 |
| same, bytes | 1,909,251 | 9,917,211 | ×5.19 | `count.sh <ref> .` |
| Product diff rebuild-base→a1.0.1 (same exclusions) | | | 659 files changed: 455 added, 116 deleted, 88 modified; +193,556 / −33,109 lines; 7 files byte-identical; no rename ≥50 % similar | `git diff --shortstat` / `--name-status -M50%` |
| Commits rebuild-base..a1.0.1 (all / touching product paths) | | 835 / 286 | | `git rev-list --count` |
| **2. CLI** | | | | |
| Top-level `limen` command words | 30 | 31 (29 public + 2 internal) | +1 | rb: `COMMANDS` in `src/main.ts`; a1.0.1: `REGISTRY` in `src/registry.ts` |
| Registered command entries (command + subcommand) | no registry; ≈54 usage forms in `HELP` | 55 entries: 46 public, 9 internal | ≈same count, now one typed registry | rb: `HELP` lines; a1.0.1: `REGISTRY.length` |
| Top-level names kept | | 15: board continue diff github group init land open picture spawn status steer stop ticket workspace | | `comm` of the two lists |
| Top-level names removed | 15: close highlight jobs keeper linear planning prune queue rule sweep ticket-author unwatch wait watch webhook | | | `comm -23` |
| Top-level names added | | 16: abandon answer ask decide escalate forecast handoff migrate replay research seat show spec stats; internal: criteria file-review | | `comm -13` |
| **3. package.json** | | | | |
| `dependencies` | 0 (`{}`) | 0 (`{}`) | none | `git show <ref>:package.json` |
| `devDependencies` | 3: `@biomejs/biome ^2.5.8`, `@types/node ^24.0.0`, `typescript ^5.9.0` | same 3, same ranges | none | same |
| `engines` | `node >=24` | `node >=24` | none | same |
| `os` | darwin, linux | linux | darwin dropped | same |
| name / private | `@overment/limen` / – | `limen` / `private: true` | renamed, unpublishable | same |
| `package-lock.json` | 218 lines | 218 lines | 2 lines (name) | `git diff --stat rebuild-base a1.0.1 -- package-lock.json` |
| **4. Fixed context per role (M-01)**, comparison A: rebuild-base "fixed per request" → a1.0.1 context message (different measures, see note 1) | | | | |
| coordinator | 63,570 B ≈15,893 tok | 24,492 B ≈6,123 tok | −61.5 % | `evidence/context-size-rebuild-base.md`, `context-size-a1.0.1.md` |
| worker | 23,415 B | 9,568 B (9,827 B with the 259 B `finish` schema) | −59.1 % (−58.0 %) | same |
| reviewer | 18,827 B | 8,615 B | −54.2 % | same |
| judge | 16,754 B | 5,916 B | −64.7 % | same |
| quality | 16,678 B | 6,199 B | −62.8 % | same |
| researcher | 16,761 B | 5,921 B | −64.7 % | same |
| group team (`coordinator.md` → `team.md`) | 17,497 B | 6,100 B | −65.1 % | same |
| keeper / scout / picture roles | 19,183 / 17,447 / 18,740 B | roles removed | – | same |
| per-prompt cue: coordinator / jobs | 882 B (wake 1,046) / 947 B + 1,588 B once per session | 192 B (wake 192) / 165 B | −78 % / −83 % | same |
| **4b. M-01**, comparison B: official baseline a0.4.1 (D-196 (1)) → a0.8.0 → a1.0.1, same measure (context message) | a0.4.1 / a0.8.0 | a1.0.1 | a0.4.1→a1.0.1 | |
| coordinator | 39,239 / 24,477 B | 24,492 B | −37.6 % | `context-size-a0.4.1.md`, `-a0.8.0.md`, `-a1.0.1.md` |
| worker | 10,538 / 9,921 B | 9,568 B | −9.2 % | same |
| reviewer | 8,618 / 8,615 B | 8,615 B | −0.03 % | same |
| judge | 5,805 / 5,916 B | 5,916 B | +1.9 % | same |
| quality | 6,204 / 6,199 B | 6,199 B | −0.1 % | same |
| researcher | 5,872 / 5,921 B | 5,921 B | +0.8 % | same |
| team | 6,185 / 6,100 B | 6,100 B | −1.4 % | same |
| keeper | 10,106 B / removed | removed | – | same |
| cue coordinator / jobs | 192 / 192 B; 215 / 165 B | 192 B; 165 B | 0 %; −23.3 % | same |
| **5. Gate (M-10) and tests** | | | | |
| Gate command (`npm run check`) | `tsc --noEmit && biome check --error-on-warnings . && node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/*.test.ts` | same, but `'test/**/*.test.ts'` (recursive) and no `--test-force-exit` | glob widened, force-exit removed | `git show <ref>:package.json` |
| Rebuild gate wrapper | `sh adrian-rebuild/tools/gate.sh` (check + private TMPDIR + git `-z` shim) | `node adrian-rebuild/tools/gate.mjs` (same env; from D-213 also runs `adrian-rebuild/tools/test-*.mjs`) | tool tests added to the timed run from a0.6.0 | `evidence/baseline.md`; header of `adrian-rebuild/tools/gate.mjs` |
| Gate wall time, laptop | 79 s and 88 s (runs 5–6); bare `npm run check` 553 s, exit 1 | 1,753.0 s (29 min 13 s), exit 0 | ×22.2 (vs 79 s) / ×19.9 (vs 88 s) | `evidence/baseline.md`; `evidence/gate-time-a1.0.1.md` |
| Tests reported by the gate | 83 pass / 0 fail (bare check: 37 pass, 34 fail, 3 cancelled of 74) | 4,655 pass / 0 fail, + 874 tool tests | ×56.1 | same |
| Seconds per product test | 0.95 | 0.377 (0.317 counting tool tests) | −60 % | derived |
| **6. Test files and cases** | | | | |
| Test files the gate runs | 25 (`test/*.test.ts`) | 201 (`test/**/*.test.ts`) | ×8.0 | `git ls-tree` + grep, Commands (d) |
| All files under `test/` | 27 | 235 (221 .ts, 10 .md fixtures, 2 .mjs, 1 .json, 1 extensionless fixture) | +208 | same |
| Static `test(`/`it(` call sites | 82 (all at line start) | 4,469 at line start; 4,505 anywhere (+27 `t.test(` subtests, 6 `describe(`) | ×54.5 | `git grep`, Commands (d) |
| **7. Role prompts** (`templates/`) | | | | |
| All `templates/**/*.md` | 31 files, 130,040 B | 29 files, 60,593 B | −53.4 % | `git ls-tree -r -l <ref> -- templates` |
| Top-level `templates/*.md` | 15 files, 97,897 B, 681 lines | 11 files, 34,121 B, 242 lines | −65.1 % bytes | same |
| Prompt text (md excl. `spec/` scaffold, `.history/`, `picture/CONTRACT.md`) | 15 files, 97,897 B | 25 files, 50,079 B (top-level 11 + `registers/` 5 + `modules/` 9) | −48.8 % | same |
| Role preamble files | 10 files, 27,632 B | 7 files, 16,243 B | −41.2 % | per-file sizes, note 6 |
| Coordinator shared text | `agents.md` 47,359 + `communication.md` 15,504 = 62,863 B | `manual.md` 15,757 + `registers/*` 9,182 = 24,939 B | −60.3 % | same |
| `.history/` prompt archives | 10 files, 15,808 B | 0 | removed | same |

## M-10 series: gate time at every tag (laptop, `evidence/gate-time-*.md`)

Each file's HEAD has the same product tree as its tag (checked:
`git diff --name-only <HEAD> '<tag>^{commit}' -- . ':(exclude)adrian-rebuild'` is empty for all 16).

| Tag | Run time | Product tests | Tool tests | Tree clean |
|---|---|---|---|---|
| rebuild-base (baseline, `gate.sh`) | 79 s / 88 s | 83 | – | yes |
| a0.1.0 | 77.1 s | 244 | – | yes |
| a0.1.1 | 82.2 s | 253 | – | yes |
| a0.2.0 | 150.8 s | 733 | – | yes |
| a0.3.0 | 317.2 s | 1,237 | – | yes |
| a0.4.0 | 388.4 s | 1,613 | – | yes |
| a0.4.1 | 364.6 s | 1,618 | – | yes |
| a0.5.0 | 524.2 s | 2,487 | – | yes |
| a0.5.1 | 543.6 s | 2,556 | – | yes |
| a0.5.2 | 553.4 s | 2,572 | – | yes |
| a0.5.3 | 557.9 s | 2,589 | – | yes |
| a0.6.0 | 911.3 s | 3,130 | 773 | no |
| a0.6.1 | 860.7 s | 3,135 | 773 | no |
| a0.7.0 | 1,418.0 s | 3,616 | 800 | yes |
| a0.8.0 | 1,437.5 s | 4,174 | 872 | yes |
| a1.0.0 | 1,713.4 s | 4,651 | 874 | yes |
| a1.0.1 | 1,753.0 s | 4,655 | 874 | yes |

## Notes and caveats

1. **M-01 compares two different measures across the rebuild.** rebuild-base's figure is "Fixed per request =
   preamble + Limen block + `finish` tool schema": system-prompt text Limen wrote into every request, which on the
   seat's bridge was dropped and never reached the model (`plan.md` → `## Measurement`, row M-01: "system-prompt text
   the bridge drops, plus the cue that reaches the model"). From a0.4.x the measure is the hidden `limen-context`
   message sent once at session start (and again after compaction) plus the per-prompt cue; the `finish` schema
   (259 B, unchanged) is listed apart. So comparison A (−54 % to −65 %) is Limen's own text per role, old system
   prompt versus new context message, not "what the model saw". D-196 (1) (`plan.md` line 2130) made **a0.4.1 the M-01
   baseline** (its table equals a0.4.0's); comparison B is the like-for-like one: coordinator −37.6 %, worker −9.2 %,
   the other job roles within ±2 %. Nearly all of B's change happened by a0.8.0 (coordinator 24,477 B); a0.8.0→a1.0.1
   is +15 B coordinator, −353 B worker. The a1.0.1 context-size file was generated at `dd1645f6`, whose product tree
   equals `a1.0.1`'s. Tokens are bytes/4 in every file.
2. **Gate time is not like-for-like either.** The baseline 79–88 s is `gate.sh` (check with the two platform
   workarounds) on 83 tests; from a0.6.0 the timed run also includes the rebuild's own tool tests (773–874), and
   a1.0.1 drops `--test-force-exit` and globs `test/**`. The bare `npm run check` at rebuild-base was red on the laptop
   (553 s, exit 1: git 2.34 without `worktree list -z`, and `/tmp` mode 1777; `evidence/baseline.md`). Per test the
   gate got faster (0.95 → 0.38 s), the total grew ×20–22 with ×56 tests. Biggest jumps: a0.5.3→a0.6.0 (+353 s, tool
   tests enter) and a0.6.1→a0.7.0 (+557 s, +481 tests).
3. **Gate test count vs static count.** node's reported count (83; 4,655) counts tests made at run time (loops,
   subtests); the static `test(`/`it(` call sites are 82 and ≈4,469–4,505.
4. **Lines and bytes.** `docs/limen.gif` (same blob at both refs, 2.1 MB) is excluded; counted by `wc -l` it adds
   ≈11.7k "lines" to `docs/` (raw totals with it: 211 / 51,158 and 550 / 211,595). `biome.jsonc` keeps tabs and
   `lineWidth` 120 at both refs, so lines compare; but a1.0.1's `src/` is 25 % comment-only lines (doc comments
   citing decisions) against 5 % before, so code lines grow ×2.47, not ×3.27. `docs/` lines fall while bytes rise:
   a1.0.1's docs are long-paragraph lines, and `docs/commands.md` (197,816 B) is generated from the registry.
   `context-size.mjs`'s own module table (35,826 / 186,272 lines) covers a narrower set (no `seat/`, no root files),
   so its totals differ from the repository totals here; its per-module rows match these counts.
5. **What moved where.** `src/commands/` shrank 7,039 → 805 lines (33 thin adapters over the registry, T-26) while
   domain code grew in `src/job` (2,883 → 21,557), `src/runtime` (3,523 → 10,498), `src/project` (1,772 → 8,308), and new
   `src/spec` (6,290), `src/research` (3,097), `src/platform` (2,472), `src/owner` (1,932), plus 18 top-level modules
   (7,596; `registry.ts`, `parser.ts`, `outcome.ts`, `help.ts` …). `docs/seat/` scripts and systemd units (13 files,
   1,185 lines) became the root programs of `seat/` (19 files, 10,670 lines) and `hook/statusline.ts`/`hook/handoff.ts`;
   `docs/seat/` keeps only README.md and agent-setup.md. Removed outright: `picture/viewer/` (5,150 lines),
   `bin/tony-finish-ping.sh`, the Linear and finish-webhook integrations (`templates/linear.md`,
   `docs/finish-webhooks.md`, `src/integrations/{finish-webhook,webhook-queue}.ts`), the keeper and scout roles,
   `templates/.history/`, and `spec/` (865 files at rebuild-base, 0 at a1.0.1; excluded from all counts above).
   CLI: `queue` and `sweep` became `seat queue` / `seat sweep` (whose help now covers prune and retire); the other
   removed names are not traced here. a1.0.1's help groups commands by object, marks five modules `[off]`
   (github, group, picture, workspace, research), and ends every command with a JSON final line and exit classes 0–5;
   rebuild-base had a hand-written `HELP` string and exit 1 for every failure.
6. **Role preambles, bytes** (`git ls-tree -r -l <ref> -- templates`): worker 7,908 → 4,915; reviewer 3,320 → 3,818;
   judge 1,247 → 1,271; researcher 1,254 → 1,294; quality 1,171 → 1,438; group team `coordinator.md` 1,990 →
   `team.md` 1,324; group-member 1,893 → 2,183; keeper 3,676, scout 1,940, picture 3,233 → removed (a1.0.1 has
   `modules/picture/{manual,specs,worker}.md`, 1,729 B). New at a1.0.1: `synthesis.md` 1,021 B, `modules/*` 9 files
   6,776 B, `registers/*` 5 files 9,182 B. `picture/CONTRACT.md` 13,172 → 8,165 B.
7. **Unverified here:** the rebuild-base CLI "≈54 forms" counts `HELP` usage lines as (command, subcommand) pairs,
   expanding `github connect|disconnect|status|doctor` (4) and `group stop|close` (2) but counting mode arguments
   (`linear on|off|status`, `highlight on|off`, `planning committed|private`, `sweep --install|--uninstall`) once; it
   is an approximation, not a registry count. Biome's checked-file count at a1.0.1 was not measured (162 at rebuild-base).

## Commands

Helper scripts (written to the reader's scratch folder, which is not kept; their text is below):

```bash
# count.sh <ref> <path...> -> "files lines bytes"; text only: drops adrian-rebuild/, spec/, node_modules/, docs/limen.gif
ref=$1; shift
git ls-tree -r --name-only "$ref" -- "$@" \
 | grep -v -E '^(adrian-rebuild|spec|node_modules)/' | grep -v -x 'docs/limen.gif' \
 | { f=0; l=0; b=0; while IFS= read -r p; do n=$(git show "$ref:$p" | wc -l); s=$(git cat-file -s "$ref:$p");
     f=$((f+1)); l=$((l+n)); b=$((b+s)); done; echo "$f $l $b"; }

# bydir.sh <ref> <top> -> files, lines, bytes per <top>/<subdir>
ref=$1; top=$2
git ls-tree -r --name-only "$ref" -- "$top" | while IFS= read -r p; do
  rest=${p#"$top"/}; case $rest in */*) k="$top/${rest%%/*}";; *) k="$top/(top)";; esac
  printf '%s\t%s\t%s\n' "$k" "$(git show "$ref:$p" | wc -l)" "$(git cat-file -s "$ref:$p")"
done | awk -F'\t' '{f[$1]++; l[$1]+=$2; b[$1]+=$3} END{for(k in f) printf "%-22s %4d files %7d lines %9d B\n", k, f[k], l[k], b[k]}' | sort
```

(a) Sizes: `for r in rebuild-base a1.0.1; do for p in src test templates bin seat docs hook picture .; do echo "$r $p $(count.sh $r $p)"; done; done`

(b) Cross-check and binaries: `git diff --numstat 4b825dc642cb6eb9a060e54bf8d69288fbee4904 <ref> -- . ':(exclude)adrian-rebuild' ':(exclude)spec' ':(exclude)node_modules' | awk '$1=="-"{b++;next}{t++;s+=$1}END{print t,s,b}'`

(c) Comment split: `git ls-tree -r --name-only <ref> -- src | grep -E '\.(ts|mjs|js)$' | while read p; do git show "<ref>:$p"; done | awk '/^[[:space:]]*$/{b++;next} /^[[:space:]]*(\/\/|\/\*|\*)/{c++;next} {code++} END{print b,c,code}'`

(d) Tests: `git ls-tree --name-only rebuild-base -- test/ | grep -c -E '^test/[^/]+\.test\.ts$'`;
`git ls-tree -r --name-only a1.0.1 -- test/ | grep -c -E '^test/.*\.test\.ts$'`;
`git grep -h -E '^\s*(test|it)\(' <ref> -- 'test/*.test.ts' 'test/**/*.test.ts' | wc -l`;
`git grep -h -o -E '(^|[^A-Za-z0-9_.])(test|it)\(|\bt\.test\(' <ref> -- 'test/*.test.ts' 'test/**/*.test.ts' | wc -l`

(e) CLI, rebuild-base: `git show rebuild-base:src/main.ts | awk '/^const COMMANDS = \{/{on=1;next} on&&/^\}/{exit} on' | sed -E 's/^\s*"?([a-z-]+)"?:.*/\1/' | sort`;
usage forms: `git show rebuild-base:src/main.ts | awk '/^const HELP = /{on=1} on&&/^  limen /{print} /^Pass a short/{on=0}' | awk '{s=$3; if (s ~ /^[a-z][a-z-]*(\|[a-z|-]+)?$/) print $2, s; else print $2}' | sort -u`

(f) CLI, a1.0.1: `node --no-warnings --input-type=module -e 'const m=await import(process.cwd() + "/src/registry.ts"); for (const e of m.REGISTRY) console.log(e.visibility, e.object, e.name)'`;
help: `node <repository>/bin/limen --help`, run from a folder outside any project

(g) Product diff: `git diff --shortstat rebuild-base a1.0.1 -- . ':(exclude)adrian-rebuild' ':(exclude)spec'`;
`git -c diff.renameLimit=20000 diff -M50% --name-status rebuild-base a1.0.1 | grep -v -E '	(adrian-rebuild|spec)/' | cut -c1 | sort | uniq -c`;
`git rev-list --count rebuild-base..a1.0.1 [-- . ':(exclude)adrian-rebuild' ':(exclude)spec']`

(h) Templates: `git ls-tree -r -l <ref> -- templates | awk '{print $4, $5}'`

(i) Gate series: `for f in adrian-rebuild/evidence/gate-time-*.md; do echo "$f $(grep -E 'Tree clean:|Tests:|Tool tests:|Run time:' $f | tr '\n' ' ')"; done`;
tree check: `for f in adrian-rebuild/evidence/gate-time-a*.md; do t=${f##*gate-time-}; t=${t%.md}; h=$(grep -o '[0-9a-f]\{40\}' $f | head -1); echo "$t $(git diff --name-only $h "$t^{commit}" -- . ':(exclude)adrian-rebuild' | wc -l)"; done` (run from the repository root)

(j) M-01: the `## Context per role` tables of `adrian-rebuild/evidence/context-size-{rebuild-base,a0.4.1,a0.8.0,a1.0.1}.md`; `sed -n '2130,2135p' adrian-rebuild/plan.md` (D-196 (1)); `sed -n '6845,6870p' adrian-rebuild/plan.md` (M-01, M-10 rows).
