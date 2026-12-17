# Contributing

Mechanism stays small. Judgment stays in templates.

## Before a patch

```bash
npm run check
```

That is typecheck, Biome format and lint check, and the real-Git test suite. Each test has a 30s timeout so a leaked watcher fails instead of hanging. CI runs the same command on Linux.

## What belongs in source

Runtime dependencies must stay empty, and TypeScript basenames stay unique across the tree (`test/structure.test.ts`). Do not add `index.ts`, `types.ts`, `utils.ts`, barrels, enums, or a shared helper bag.

Where code lives:

- `src/main.ts` — CLI entry and the shared wrapper, which prints a command's text when it ends; `src/commands/` — one file per verb, each a thin adapter that reads its values and calls one domain operation; no command imports another
- `src/job/` — the job record: its model, lookup, rendering, and `record.ts`, which owns state files and finalization; the operations on jobs: spawn, continue, stop, steer, watch, land, and the group's rounds
- `src/runtime/` — starting and supervising an engine: launch profiles, stream parsing, the detached runner, stall detection, reaping, recovery, the prune of finished worktrees, and `launcher.ts`, the one module that starts Limen's own CLI and names the systemd user scopes jobs run in
- `src/project/` — the project around jobs: Git and worktrees, the leftover files of cut features, the seat registry
- `src/integrations/` — systems outside files and Git: Herdr, the GitHub doorbell, and the coordinator sessions that Limen wakes and registers
- `hook/` — only the extensions Pi loads by path (`wake`, `communication`, `steering`, `finish`, `group-peer`). The coordinator's start tool and job launches name these paths; do not move them

- Capability — start, wait, stop, observe — belongs in `src/`
- Operating advice belongs in `templates/`
- Behavior incidents should normally change templates, not add guards
- Project context belongs in the package: stable guidance (the glossary of the terms the message uses, capability frame, coordinator manual or role prompt with, for a job, the part every job role shares, the registers of the role's audience, the vision or, for a job, a line that points at it, styleguide) rides the context message that `src/runtime/context-message.ts` builds and the communication hook sends once per session, never Pi's system prompt, which the Claude bridge drops; a short per-turn cue holds only the audience line with the reply's language, the lines that apply, and the capability frame's one-sentence anchor; a tool result carries the text of the rule that applies, and the vision once a planned ticket is created or edited; every Limen text comes from the package, no project file replaces one, and a missing one fails loudly; bound injected text; `limen status` lists a leftover copy once and `limen init --drop-leftovers` removes it

Only impossible mechanics should error. Everything else informs. Migration is the exception where safety requires a complete read-only preflight: any legacy live job, handshake, type mismatch, or old/new path conflict must fail before the first write.

## Registers and cues

The speech register is three package files, one per audience, and `src/runtime/context-message.ts` puts each whole into the context message of the roles it serves, headed by its path: `templates/registers/agent.md` (Shared, Agent) for every role, `templates/registers/specs.md` (Specs) for the coordinator, and `templates/registers/owner.md` (the reply's language and the audience switch, Owner, Closing overview, Decisions) for the coordinator alone. Two more files live beside them: `templates/registers/job.md`, the facts true for every job role, which every job's message holds once after the role's prompt and the parts its modules add to it, and `templates/registers/glossary.md`, one `- <term>: <definition>` line per term, of which a message holds right after its marker only the terms the rest of it uses; a definition names no other term. The message carries each register once per session and whole, with no line bound: `test/runtime/context-message.test.ts` holds a token budget for each role's whole message with every module on, so a text that adds tokens removes as many elsewhere or records a raise of that budget. That file and `test/cli/continue.test.ts` also hold each role's message and the first call of its continuation to a reference file in `test/runtime/context-message/`; after a text change, `node --test test/rewrite-references.ts` rewrites every one of them, and `git diff` shows the new text, and `git status` a new file, before it is committed.

Role prompts are literal: each rule is the rule and its reason in one or two sentences, with no metaphor or slogan, the certainty words proven, observed and guessed, and the words owner, project and seat. Every section of a package text carries one comment line, `<!-- source: <IDs> -->`, right under its heading, or as the first line of the file for the text before its first heading, where each ID resolves in `adrian-rebuild/audit.md`, `taste.md` or `plan.md`, and `removed by R-NNN (<ID>)` names a passage that a later ticket removes with its mechanism. One function, `withoutComments` in `src/runtime/context-message.ts`, strips these comments for the context message, the turn cue's anchor, the reminders and a group's packet. A fact has one copy in the package texts, in the role that acts on it. `test/templates.test.ts` scans the same package texts and fails on a phrase of its list of metaphors and slogans; on the words plausible, unverified, human, plant or machine; on a section without exactly one source comment, or with one that is not the line right under its heading; on a source that does not resolve; on a sentence that stands twice, word for word, in one file or in two; and on a glossary line that is not one term with its definition, a term listed twice, or a definition that names another term. Whether each rule states its reason, and whether a fact has one copy when its sentences differ, is the reviewer's check, because the test sees only exact repeated sentences.

An optional module's text for a part lives in `templates/modules/<module>/<the part's file name>`, for example `templates/modules/group/manual.md` for the coordinator manual or `templates/modules/picture/worker.md` for the worker's role. `src/runtime/context-message.ts` puts that file, headed `<Name> module` and its path, right after its part, for each module the project switches on in the `.agents/limen/limits.json` of its published copy, which the owner changes through the owner channel's `land-owner`, in the order of `src/project/modules.ts`; a module that is off adds nothing. A sentence whose subject is a module's command, data, role or behaviour belongs in that module's file, so that the text it leaves reads whole without it.

The turn cue is a hidden custom message of type `limen-turn-cue` that the communication hook adds to each run, and between its tag pair it holds, one per line, the audience line, which names the reply's language, then the lines that apply (that the last turn failed, a job's ticket, the file the last turn edited or wrote, a board over 120 lines in the coordinator), all written in `hook/communication.ts`, and last the capability frame's one-sentence anchor, the `## Cue` section of `templates/capability.md` without its source comment. After a write or an edit under `spec/`, the hook appends the `## Specs` section of `templates/registers/specs.md` to that tool result, in the sessions whose context message holds the specs register; after an edit of code it appends the styleguide sections that apply, and when a ticket in `spec/features/planned/` is created or edited, the vision. Each section comes once until a compaction or a new session start, such as `/reload`.

## Formatter and linter

Biome formats and lints. The linter runs Biome's recommended rules plus the rules `biome.jsonc` names, each with its reason; `npm run check` passes `--error-on-warnings`, so a warning fails it too. A rule turned off names its reason and only the files it is true for. Fix a diagnostic in the code: a non-null assertion becomes a check, a narrowed type or an early return, not a cast. A `biome-ignore` comment marks a site where the code is right and the rule is wrong, with that reason. Lines are at most 120 columns and every control-flow body has braces. Every function holds cognitive complexity at most 25 and at most 70 lines, blank lines not counted; a function over a limit carries a `biome-ignore` only where the rule is wrong at that place, with that reason. After `biome lint --write --unsafe`, run `npm run typecheck`: an unsafe fix can drop a needed `?.`. `limen init` never overwrites existing project files and refuses leftover Control paths (rename or remove them by hand). Change `templates/` and `hook/` in this package; every project gets them as they are.
