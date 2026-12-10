<!-- PL: Ticket R-200 (etap 8, druga część podziału R-078 według D-251 (1)): `limen research submit "<pytanie>"`
kolejkuje pytanie badawcze w folderze spool poza katalogami domowymi, gdy moduł research jest włączony i pyta
zarejestrowany koordynator. Czysty moduł skanera odmawia pytania za długiego, z sekretem (formy z `secret-scan.ts`,
także tokeny OAuth, i ciągi o wysokiej entropii) albo bez nazwanego źródła; pytanie zajmuje slot joba projektu.
Usługa konta research, która skanuje ponownie i uruchamia pytanie, to R-201. Stan: napisany 10.12, gotowy na noc. -->

# R-200 `limen research submit` queues a question, and a scanner refuses one that holds a secret or names no source

## Problem

- B2c (gate 2): "A separate research account has an open network and its own Claude login, no access to the repos or
  the agents' home, and writes results to a results directory. Agents only queue a research request; a service outside
  the agents' account scans it (length limit; refusal on known token formats such as `github_pat_`, `sk-ant-`, OAuth
  tokens, and on high-entropy strings; the refusal goes to the coordinator with a reason) and starts the research job.
  No approval by me." G1.11: research is a module, off by default.
- T-18 names the command `limen research submit "<question>"`. T-10: "Code enforces every checkable limit where the
  artefact is created or accepted […]. One registry of limits in code (value, place of enforcement, reason)".
- D-251 (plan, settled under D-183), quoted: (1) "R-200 (M, `delegated`, `night`, after R-044): `limen research
  submit` and the scanner as a pure module." (3) "Always `spec/research/<YYYY-MM-DD>-<slug>/`, the slug built by code
  from the question's words (ASCII, lower case, hyphens, cut at a word boundary) […]; a ticket names the folder in its
  text". (4) "A question names its sources (URLs, or a repository's URL at a revision), and the scanner refuses one that
  names none". (6) "The help line of `research submit`: "queue a question whose sources it names; Limen files two
  reports and a judgment in spec/research/" (a usage criterion, T-18 Check)." (7) "A spool folder outside every home,
  written by the agents' account. A scanner service on the research account (outside the agents' account, G2 B2c)
  refuses a request or moves it out of the spool." (10) "Only the registered coordinator submits (gate 2, T-41). A
  question holds one job slot of its project from `research submit` to its judgment's filing […]; a submit over the
  limit refuses and names the slot's holder, as a spawn does." (11) "Its length limit in the registry of limits (T-10);
  every form of `SECRET_FORMS` […] and the OAuth forms in that one module (T-25), which revises R-058 Decision 1 and
  D-184 (6) ("another thing") for the list of forms only; the high-entropy rule's values set by fixture tests in R-200,
  with URLs and hexadecimal ids excluded by form before it."
- D-121: a text says only what is true at its commit.
- Facts at `d1cbdc93`:
  1. `src/project/modules.ts`: "`research` has no command yet (R-078)"; `requireModule` refuses `MODULE_OFF`.
  2. `src/registry.ts` `GROUPS` has module groups `github`, `group`, `picture` and `workspace`, none for research;
     `COORDINATOR_ONLY = ["NOT_COORDINATOR"]` is what every coordinator-only command refuses (`registeredCoordinator`,
     `src/runtime/coordinator-registration.ts`).
  3. `src/integrations/secret-scan.ts`: `SECRET_FORMS` holds GitHub tokens, Anthropic keys and Claude tokens, a PEM
     private key, AWS key ids and a home path; its comment says "The research queue's scanner of B2c is another thing
     and comes with that module (R-058 Decision 1)." Its one caller is `src/integrations/github-outbound.ts`.
  4. `src/job/job-slots.ts` `holdJobSlots`: every start (spawn, continue, group start) counts the project's job
     records that are not terminal against `maxJobs` and refuses `MAX_JOBS`, naming each holder, `next` `limen status`.
  5. `src/project/published-copy.ts`: a seat folder is a constant (`COPY_FOLDER = "/var/lib/limen/published"`) with a
     test knob in `src/config.ts` (`LIMEN_COPY_ROOT`, kind `test`).
  6. `src/spec/ticket-folders.ts` `writeNewTicket` builds a ticket folder's slug inline: lower case, NFKD, every run of
     other characters a `-`, no `-` at either end.
  7. R-199's `namedSources` (`src/research/sources.ts`) finds the sources a question names (D-251 (4)).

## Change

1. **Scanner** (`src/research/scanner.ts`, new, pure, no I/O): `scanQuestion(question)` gives the first refusal or
   none, in this order:
   - `RESEARCH_TOO_LONG` when the question has more characters than the registry's `research-question-characters`
     (2,000), naming both numbers;
   - `RESEARCH_SECRET` when `secretIn` finds a form, naming the form, or when a word of the question, its URLs and
     words of only hexadecimal digits taken out first (D-251 (11)), is at least `research-random-characters` long and
     its Shannon entropy per character is at least `research-random-bits`, naming the word's place (its number among
     the words), never the word; the two values are set by fixture tests (Decision 3);
   - `RESEARCH_NO_SOURCE` when `namedSources` finds none, naming the two forms a source takes.
   Each refusal is exit 1 with a null `next`, since only a rewritten question passes and the message says what to
   take out (T-37: no placeholder). No message holds the question's text (A-008).
2. **Secret forms** (`src/integrations/secret-scan.ts`): `SECRET_FORMS` gains the OAuth forms of Decision 4, so the
   GitHub module's outbound scan and the research scanner take one list (D-251 (11)); the comment's sentence on "another
   thing" says what is true now.
3. **Limits** (`src/limit-registry.ts`): `research-question-characters`, `research-random-characters`,
   `research-random-bits` and `research-slug-characters` (40), each with its place of enforcement, reason and source.
4. **Command** (`src/registry.ts`, a `research` module group whose summary is "questions answered from the sources
   they name", and `src/commands/research.ts`, new): `limen research submit "<question>"`, `public`, a change, its help
   line "queue a question whose sources it names, for the research account" (Decision 6). Its checks, before any write (T-38): the registered coordinator (`NOT_COORDINATOR`), the
   module on (`MODULE_OFF`), the scanner (Change 1), a free job slot (`MAX_JOBS`, Change 6), the spool folder there
   (`RESEARCH_NO_SPOOL`, exit 4, naming the folder). Then, under the job slots' lock, it writes the question's record
   (Change 5) and its request in the spool, and prints `queued <folder>` with the question's first line cut at a word
   (`src/word-cut.ts`) as the final line's text.
5. **Request** (`src/research/requests.ts`, new, the one module of a question's files, T-25): a question's folder name
   `<YYYY-MM-DD>-<slug>` (D-251 (3)): the submit's local date, and the slug of the question's words with its URLs taken
   out, cut at a word boundary to `research-slug-characters`; when a project's question or `spec/research/` already
   holds that name, `-2`, `-3`, … is added. The record of the agents' side, `.limen/research/<folder>.json` in the
   project, holds the version, the folder, the question, the time and the coordinator's session, and the state
   `queued`; the spool's request, `<spool>/<project id>.<folder>.json`, holds the version, the project's id and root,
   the folder and the question. Both are written through the atomic-write module. The spool folder is the constant
   `/var/spool/limen-research`, with a test knob `LIMEN_RESEARCH_SPOOL` of kind `test` in `src/config.ts`.
6. **Slots** (`src/job/job-slots.ts`): a question in state `queued` holds a slot of its project (D-251 (10)), so
   `holdJobSlots` counts it beside the jobs for every start, a submit included, and `MAX_JOBS` names it as a holder
   `<folder> (research question)`.
7. **Slug** (T-25 (2)): the slug's transform of `writeNewTicket` becomes one function that the ticket folder and the
   question's folder both call; a ticket's slug does not change.
8. **Docs**: `docs/commands.md` (the generated command list and a section for the research module's command, its
   refusals and the spool), `docs/setup.md` (the modules paragraph: the research module's command), and the module
   comment of `src/project/modules.ts`, each saying what is true at this commit (D-121): the question is queued; nothing
   runs it yet.
9. Tests first, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/research/scanner.test.ts` (each
   refusal, a 40-digit commit id and a URL that pass, fixtures of random keys that refuse and of long words, identifiers
   and paths that pass); `test/cli/research.test.ts` (a queued question's two files; each refusal with a snapshot that
   nothing changed, T-38; `MAX_JOBS` with a queued question, and a spawn refused while a question holds the last slot);
   `test/integrations/secret-scan.test.ts` for the new forms; the help and registry tests for the new entry.

## Out of scope

- The research account, its units, the spool's owner and modes, the scanner service that scans each request again and
  the run (R-201); the wake of the service's refusal (D-251 (6)), the question's states after `queued` that free its
  slot, `limen status`'s line for a question, the filing and the help line of D-251 (6) (R-202).
- `limen spawn researcher|judge` (R-202) and the prompts (R-078).

## Acceptance

- AC-1: `node --test test/research/scanner.test.ts` → exit 0.
- AC-2: `node --test test/cli/research.test.ts` → exit 0.
- AC-3: `node --test test/integrations/secret-scan.test.ts test/limit-registry.test.ts test/registry.test.ts test/help.test.ts` → exit 0.
- AC-4: `node --test test/cli/spawn.test.ts test/cli/ticket.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/research src/commands/research.ts src/integrations/secret-scan.ts src/job/job-slots.ts src/limit-registry.ts src/registry.ts test/research test/cli/research.test.ts` → exit 0.
- AC-7: `git grep -n "another thing" -- src/integrations/secret-scan.ts` → exit 1.
- AC-8: `git grep -n "no command yet" -- src/project/modules.ts` → exit 1.
- AC-9 (judgment): no refusal of `research submit` writes a file; no message, record or spool request carries a secret
  the scanner found; a queued question holds one slot of its project for every start.

## Migration

None: new files in new folders; a project's `.limen/research/` exists only after its first submit; the record's and the
request's versions start at 1.

## Risk

- A high-entropy rule refuses an honest question (a long identifier): its values come from fixtures of both kinds, and
  the message names the word's place, so the coordinator rewrites it.
- A job of the agents' account writes a request into the spool directly, past the command: the service of R-201 scans
  every request again (B2c), and B2c's `accepted-risk` covers a token deliberately encoded.
- A queued question holds a slot until R-202 frees it: research is off by default and installed at step 8.2, after
  R-202.

## Rollback

`git revert $(git log --format=%H --grep='^R-200:' adrian-rebuild)`; a project's `.limen/research/` and the spool's
files are then unread data.

## Decisions

Settled by `limen-rebuild-103` on 2026-12-10 under D-183, from the code at `d1cbdc93`, each Adrian's to overturn:
1. The submit runs the scanner too, besides R-201's service: T-10 enforces a limit "where the artefact is created or
   accepted", and the coordinator learns of a refusal at once, with exit 1, rather than by a later wake. One pure module
   serves both (T-25); the service's scan stays the guarantee B2c asks for, since a job of the agents' account can write
   the spool.
2. R-200 depends on R-199 (`namedSources`): one reader of a source's form (T-25), added to the row's `Depends`.
3. The entropy rule's two values are set in this ticket by fixtures (D-251 (11)): random keys of 20 or more characters
   in base64, base62 and hexadecimal-with-letters forms refuse; English words, `camelCase` and `snake_case` identifiers,
   paths, versions, 40-digit commit ids and URLs pass; the values go to the registry.
4. The OAuth forms: a JSON Web Token (`eyJ…`, three dot-separated parts), Google's access and refresh tokens (`ya29.`,
   `1//0`), Slack's tokens (`xox?-`) and a bearer value (`Bearer <token>`); GitHub's (`gho_`) and Claude's
   (`sk-ant-oat…`) are in the list already.
5. Three refusal codes with the module's prefix, as the GitHub and group modules name theirs, so a refusal names its
   rule; `RESEARCH_NO_SPOOL` is exit 4, a seat without the research install (T-02: the file system).
6. The help line says what is true at this commit (D-121); R-202 sets D-251 (6)'s line once Limen files the reports.
7. The question's folder is named at the submit, so the coordinator can write it into a ticket (D-251 (3)); a URL in the
   question gives no slug words, since a slug of `https-github-com-…` says nothing.
8. The record on the agents' side holds the slot, since the spool's request leaves the spool when the service takes it
   (D-251 (7)); the spool's file names the project's id first, so two projects' questions of one name never collide.

Settled by `limen-rebuild-104` on 2026-12-10 under D-183 and D-186, on the first implementer's `BLOCKED`, each Adrian's
to overturn:
9. **The entropy rule** (amends Change 1 and fills Decision 3). The implementer measured 4,000 random keys per form and
   length (base62, base64, `tok_` + hex; 20, 24, 32 and 40 characters) and 28 honest words of 20 or more characters:
   entropy alone does not separate them (random 20-character base62 keys 3.48–4.32 bits a character, honest words
   3.1–4.3, e.g. `getOwnPropertyDescriptors` 3.70, `java.util.concurrent.ConcurrentHashMap` 4.01). The rule: a word
   refuses when it holds both a digit and a letter, is at least `research-random-characters` (20) long and its
   Shannon entropy per character is at least `research-random-bits` (3.5); no third registry value, the condition is
   named in the registry's reason. Measured: base62 and base64 keys refuse at 97 % (20 characters) to 99–100 % (32 and
   more), hex-with-letters keys at 88 %, 96 % and 100 %; 5 of the 28 honest words refuse, each holding a digit
   (`CanvasRenderingContext2D`, `@biomejs/biome@2.5.8`), and identifiers and paths without a digit pass at any length.
   Weighed: 20 characters and 3.5 bits alone refuse 23 of the 28 honest words, so Decision 3's "identifiers and paths
   pass" would hold only below 20 characters; 3.9 bits alone refuse hex-with-letters keys of 20 characters at 9 %, so
   its "keys refuse" would fail where the rebuild prompt ranks security first; the condition keeps both halves for most
   inputs, and a false refusal names the word's place, so the coordinator rewrites it (`## Risk`). The fixtures of
   `test/research/scanner.test.ts` hold keys of each form that refuse and honest words, with and without a digit, that
   show both sides of the rule.
10. The first implementer's open points stand: (1) the record holds the coordinator's newest Pi session from its
    registration (`sessions.at(-1)`), or `null`; (2) a question with no slug words takes `<date>-question`, then `-2`,
    `-3`; (3) the operation's `again` is `null`, so a `STATE_CHANGED` refusal has a null `next`; (4) the submit's
    operation lives in `src/research/submission.ts`, since `requests.ts` would make an import cycle with
    `job-slots.ts`; (5) `src/research/sources.ts` exports `withoutUrls`, used by the scanner and the slug (T-25); (6)
    the slug transform moves to `src/word-cut.ts`, called by both the ticket folder and the question's folder, with
    the ticket folder's behaviour unchanged; (7) `MODULE_OFF` comes from the shared step in `src/main.ts`, before
    `NOT_COORDINATOR`; (8) `RESEARCH_NO_SPOOL` (exit 4) is not declared in the entry's `refuses`, a test covers it;
    (9) the record is written first, then the spool's request, and a failed request write removes the record
    (`cleanedUp`), so no failed submit holds a slot; (10) a `MAX_JOBS` refusal names a queued question as
    `<folder> (research question)` and says "until the owner raises maxJobs" when only questions hold the slots; (11)
    edits beyond `## Change`'s files: `test/config.test.ts` (`LIMEN_RESEARCH_SPOOL` in its list of names),
    `test/registry.test.ts` (`research` in its list of command objects), `docs/commands.md` (nineteen change
    commands) and a `bits` unit in `src/limit-registry.ts`.
11. Review round 1, notes 3 and 4 (`review.md`), fixed by a fresh implementer (D-220 (4)) under D-121 ("only what is
    true at its commit"): (a) the header of `src/research/scanner.ts` (lines 3-5) says what is true now: the submit
    runs the scanner, and the second scan of every spool request by the research account's service is R-201's (D-251
    (7)), in the form `src/research/requests.ts` already uses ("its owner, modes and service are R-201's"); (b) the
    research group's line of `limen --help` (`src/registry.ts` line 139) reads "questions for the research account,
    each naming its sources", which holds now, in place of Change 4's "questions answered from the sources they name";
    R-202 sets the module's summary of D-251 (6) once Limen files the reports. The help goldens and the docs'
    generated list follow.
