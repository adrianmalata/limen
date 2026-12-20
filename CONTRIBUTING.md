# Contributing

Limen guards in code what code can check, and keeps its package texts for the rules that need judgment. After an incident, repair in this order: a guarantee in code, then a test or a Check, then a tool, and a sentence in a package text last, only for judgment (T-09).

## Before a patch

```bash
npm run check
```

That is the typecheck (`tsc --noEmit`), Biome's format and lint check with `--error-on-warnings`, and the real-Git test suite, `node --test` over `test/**/*.test.ts`, four files at a time. Each test has a 180 s timeout (`--test-timeout=180000` in `package.json`), so a leaked watcher fails instead of hanging. CI runs `npm ci` and the same command on Linux for each push of any branch and each pull request, with a limit of 120 minutes for the job (`.github/workflows/check.yml`).

Two scripts rewrite files that tests compare with the code. Neither runs in `npm run check`, which runs only `test/**/*.test.ts`. Run each after a change it names, then read what it wrote in `git diff`, and a new file in `git status`, before you commit it:

- `node --test test/rewrite-doc-sections.ts` writes every generated section of the docs and the comment of the ticket template from the code (`src/doc-sections.ts`), after a change of a constant that a section shows; `test/doc-sections.test.ts` fails while a section is stale.
- `node --test test/rewrite-references.ts` writes the reference files of the context messages in `test/runtime/context-message/`, after a change of a package text.

## What belongs in source

Runtime dependencies stay empty, and TypeScript basenames stay unique across the tree (`test/structure.test.ts`). Do not add `index.ts`, `types.ts`, `utils.ts`, barrels, enums, or a shared helper bag (T-25).

Where code lives:

- `bin/limen`: the CLI's entry point, which refuses a Node that is too old before it loads `src/`.
- `src/main.ts`: the shared wrapper, the only code in `src/` that sets the exit code and prints a command's text, and that ends each command with the final JSON line of `src/outcome.ts`. `src/registry.ts` is the one registry of commands, from which `src/help.ts` builds the help and `src/parser.ts` reads every command's words.
- `src/commands/`: one file per command or group of commands, each a thin adapter that calls a domain operation; no command file imports another (`test/structure.test.ts`).
- `src/job/`: the job record (`record.ts`, with `migration.ts` for older records), the end of a job (`finalize.ts`), land's conditions (`land-conditions.ts`), and the operations on jobs: spawn, continue, stop, steer, land, abandon, the filing of reviews and a group's rounds.
- `src/runtime/`: starting and supervising an engine and the seat sweep's steps: the job's wrapper, stream parsing, stall detection, reaping, recovery, and the prune and retire of finished jobs; the context message (`context-message.ts`), the hooks of each kind of session (`hook-set.ts`), the coordinator's registration and session (`coordinator-registration.ts`, `coordinator-session.ts`), and `launcher.ts`, the one module that starts Limen's own CLI or a process in a user scope.
- `src/project/`: the project around jobs: Git, the owner files, the limits, routes and module switches, the published copy, the publication rule's coverage (`coverage-rule.ts`), the seat registry and the files of `limen init`.
- `src/spec/`: the tickets, their front matter, checks and moves, the board, and the grammar of `## Acceptance`.
- `src/owner/`: the questions to the owner and the owner's decisions.
- `src/platform/`: the operating system's primitives and the system requirements: a process's identity, systemd's scopes, the checks of root-owned paths and the paths of root's engine install.
- `src/integrations/`: the systems outside files and Git: Herdr, Hunk and the GitHub module.
- `src/picture/` and `src/research/`: the Picture module and the research module.
- The files directly in `src/`: one module for each guarantee or policy, such as `atomic-write.ts`, `lock.ts`, `config.ts`, `boundary.ts` and `side.ts` (T-25).
- `hook/`: the Pi hooks, each loaded by its entry `hook/entry/<name>-entry.ts`; which kind of session loads which is generated in [Hooks](docs/setup.md#hooks). The coordinator's start tool and a job's launch name these paths, so do not move them.
- `seat/`: root's seat tools, such as the deployment, the engine install, the owner channel, the alerts, the egress proxy and the coordinator's start tool; the npm package does not ship them (`files` in `package.json`).
- `templates/`: the package texts: the role prompts, the coordinator manual, the registers, the module texts, and the files that `limen init` copies into a project.
- `test/`: a test file sits at its subject, `test/<path>.test.ts` for the module `src/<path>.ts` or a file of `hook/`, `seat/` or `bin/` at the same path, and `test/cli/<command>.test.ts` for a command of the registry (T-29).

Capability belongs in `src/`; operating advice for a role belongs in `templates/`. An error on the main path ends the command with its class's exit code, a message and the next command ([Exit codes and the final line](docs/commands.md#exit-codes-and-the-final-line)); a side channel keeps the work going only through `bestEffort` of `src/side.ts` (T-01). A change command decides in `validate`, which gets a read view of the state with no write method, so a refusal writes nothing (`src/operation.ts`, T-38).

## Package texts

Every Limen text that a model gets comes from the package, and no project file replaces one. Which role gets which text, and how each reaches the model, in the context message, the turn cue or a tool result, is in [Hooks](docs/setup.md#hooks). The registers are `templates/registers/agent.md`, `specs.md` and `owner.md`, one per audience; beside them, `job.md` holds the facts true for every job role, and `glossary.md` one `- <term>: <definition>` line per term. An optional module's text for a part lives in `templates/modules/<module>/<the part's file name>`, for example `templates/modules/group/manual.md` for the coordinator manual, and reaches a message only while the project has the module on; a sentence whose subject is a module's command, data, role or behaviour belongs in that module's file.

Write a package text literally: each rule is the rule and its reason in one or two sentences, with no metaphor or slogan, the certainty words proven, observed and guessed, and the words owner, project and seat. Every section carries one comment line, `<!-- source: <IDs> -->`, right under its heading, or as the first line of the file for the text before its first heading; each ID resolves in `adrian-rebuild/audit.md`, `taste.md` or `plan.md`, and `removed by R-NNN (<ID>)` names a passage that a later ticket removes. `withoutComments` in `src/runtime/context-message.ts` strips these comments from the text a model gets. A number of a bound carries the mark of its limit or of a rule of judgment ([Limit registry](docs/setup.md#limit-registry)). A fact has one copy in the package texts, in the role that acts on it.

`test/templates.test.ts` fails on a phrase of its list of the author's metaphors and slogans; on the retired certainty words plausible and unverified; on the owner called human or the seat called machine; on a section without exactly one source comment, or with one that is not the line right under its heading; on a source that does not resolve; on a sentence that stands twice, word for word, in one file or in two; and on a glossary line that is not one term with its definition, a term listed twice, or a definition that names another term. Its test "T-34: the coordinator manual holds the mistake guard's sentence on waiting word for word" keeps that sentence in `templates/manual.md`. `test/structure.test.ts` fails on T-18's old words in the code, the package texts, the docs and these root files. Whether each rule states its reason, and whether a fact has one copy when its sentences differ, is the reviewer's check, because the tests see only exact repeated sentences.

`test/runtime/context-message.test.ts` holds a token budget for each role's whole message with every module on, so a text that adds tokens removes as many elsewhere, or comes with a raise of that budget recorded in `adrian-rebuild/plan.md`. That file and `test/cli/continue.test.ts` also compare each role's message, and the first call of its continuation, with a reference file in `test/runtime/context-message/`, which `node --test test/rewrite-references.ts` rewrites ([Before a patch](#before-a-patch)).

## Formatter and linter

Biome formats and lints. The linter runs Biome's recommended rules plus the rules `biome.jsonc` names, each with its reason; `npm run check` passes `--error-on-warnings`, so a warning fails it too. A rule turned off names its reason and only the files it is true for. Fix a diagnostic in the code: a non-null assertion becomes a check, a narrowed type or an early return, not a cast. A `biome-ignore` comment marks a site where the code is right and the rule is wrong, with that reason. Lines are at most 120 columns, and every control-flow body has braces. Every function holds cognitive complexity at most 25 and at most 70 lines, blank lines not counted; a function over a limit carries a `biome-ignore` only where the rule is wrong at that place, with that reason. After `biome lint --write --unsafe`, run `npm run typecheck`: an unsafe fix can drop a needed `?.`. Change `templates/` and `hook/` in this package; every project gets them as they are.
