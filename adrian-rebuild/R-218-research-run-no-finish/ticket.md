<!-- PL: Ticket R-218 (etap 8, naprawa A-114 według D-262 (2)): przebieg badawczy (badacz i sędzia) przestaje dostawać
narzędzie `finish` i jego hook, bo runner nigdy nie czyta jego handoffu, a raport bierze z ostatniego tekstu
asystenta w strumieniu Pi; raport podany w `finish` dziś ginie albo zastępuje go zdanie sprzed wywołania. Role
uruchamiane przez runner dostają narzędzia `read` i `bash`, a zestaw hooków badań to `steering` i `rate-limit`.
Stan: napisany 12.12 przy `c9429335`, gotowy do pracy delegowanej. -->

# R-218 A research run has no `finish`, so its final message is its report
Vision: V-3

## Problem

- A-114 (`audit.md`, high), its Direction: "a research run gets no `finish`, neither the tool nor its hook, so its final
  message is the one way to give its report, as the runner reads it (R-218, D-262 (2))". Decision: fix — R-218 (D-262).
- D-262 (2): "the research roles run with the tools `read` and `bash` and the hooks `steering` and `rate-limit`, so the
  final message, which the runner reads (R-210 Decision 3), is the one way to give a report. Rejected: (b) the runner
  takes `finish`'s handoff from the stream, a second source of one report; (c) a sentence in the prompts (z. 14)."
- R-210 Decision 3 (`R-210-research-runner/ticket.md`): "The report is the stream's last non-empty assistant text, as the
  researcher's prompt and its deadline steer ask ("give your report in your final message now."), never the `finish`
  hook's `result` file, which the engine can write (B8)."
- Today, at `c9429335`: the research set of hooks is `["finish", "steering", "rate-limit"]` (`src/runtime/hook-set.ts`
  line 42; comment lines 10-12); the judge and the researcher take `READS`, `["read", "bash", "finish"]`
  (`src/runtime/roles.ts` lines 48, 68-69); the tool says "End this job. Pass the handoff text; the job is recorded
  done and the session exits." (`hook/finish.ts` line 26), writes the handoff to the job folder's `result` and shuts the
  session down (lines 41-50); the runner reads the report from the stream alone (`src/research/engine-run.ts` lines
  512-516) and ends a run with no assistant text `failed`, kind `exit`, "the engine ended with no report" (lines
  622-624).
- E-5 (`plan.md` → `## Engine facts`): "Pi's `--tools` allowlist (e.g. `read,grep,find,ls`) reaches Claude exactly. …
  Exception: a session with zero Pi tools gets Claude Code's own Bash/Read/Write back, so no role may run with an empty
  tool list." The research list keeps `read` and `bash`, so it is not empty. The run passes the same `--tools` and
  `--extension` arguments as before, with fewer entries; no new engine behaviour is relied on.

## Change

1. `src/runtime/roles.ts`: the roles the research runner starts (`startedBy: "runner"`: `judge`, `researcher`) take a
   tool set of their own, `read` and `bash`, read-only, no skill; `READS` keeps `finish` for the reviewer. The comment of
   the sets says why a research run has no `finish` (A-114, D-262 (2)).
2. `src/runtime/hook-set.ts`: the research set is `["steering", "rate-limit"]`; the file's header comment drops
   `finish` from a research run's hooks and gives the reason.
3. `docs/seat/README.md` (line 168 at `c9429335`): "Pi runs … with the role's tools `read` and `bash`, no skill, the
   hooks `steering` and `rate-limit`", and one clause that the run's final message is its report, since it has no
   `finish`.
4. Tests, each failing before the change: `test/runtime/hook-set.test.ts` (lines 36-45: a research run gets steering
   and rate-limit, each in a job's set too, and nothing else); `test/runtime/roles.test.ts` (lines 28-35: no tool list
   of a role an engine runs is empty; every role a job's engine runs holds `finish`, and no role the research runner
   starts holds it); `test/research/engine-run.test.ts` (lines 136-146: the argv's `--tools` is `read,bash` and its
   extensions are the research set's entries).

## Out of scope

- The prompt texts (R-078), which say that the final message is the report.
- How the runner takes the report (R-210 Decision 3) and the job roles' tools and hooks.

## Acceptance

- AC-1: `node --test test/runtime/hook-set.test.ts test/runtime/roles.test.ts test/research/engine-run.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings src test` → exit 0.
- AC-4: `git grep -n "tools .read. and .bash., no skill, the hooks .steering. and .rate-limit." -- docs/seat/README.md` → exit 0.
- AC-5 (judgment): a research run can give its report only as its final message, and every job role keeps `finish`.

## Migration

None: no file on disk changes form; the runner's argv for a run started after the deployment holds the new lists.

## Risk

- A model that looks for an end tool and finds none ends its turn with its last text, which is the report the runner
  reads; seat step 8.2's trial question shows it with the real engine.

## Rollback

`git revert $(git log --format=%H --grep='^R-218:' adrian-rebuild)`.

## Decisions
