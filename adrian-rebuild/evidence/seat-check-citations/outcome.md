<!-- PL: Wynik zmiany narzędzia kontroli seata: komentarze `seat-check.mjs` i `test-seat-check.mjs` cytują inne pliki
repozytorium po nazwie cytowanej rzeczy (stałej, funkcji, frazy), a nie po numerze linii, a nowy test pada na każdym
cytacie po linii i na każdej nazwie, której cytowany plik nie zawiera; zastępuje test F10. Zawiera dowód, że nowy test
padał przed zmianą komentarzy (45 cytatów po linii), i przebiegi po niej. Stan: zamknięte 6.12 przez
`limen-rebuild-84`; bramka sesji głównej zielona, recenzja PASS w rundzie 1 (review.md). -->

# Outcome: the seat check cites other files by name, not by line

## Done

1. `adrian-rebuild/tools/test-seat-check.mjs`, written first: the test "every citation of a repository file names a
   subject that stands in that file, and none cites a line" reads `seat-check.mjs` and `test-seat-check.mjs`. For each
   path that starts with a top folder of the repository (`src/`, `seat/`, `hook/`, `docs/`, `bin/`, `templates/`,
   `test/`, `adrian-rebuild/`) and has no part of a path just before it (so `/opt/limen/seat/…` is no citation), it
   reports `<file>:<line>: <path>:<digits> cites a line` when the path is a file of the repository at the working tree
   and is followed by `:<digits>`, `:<digits>-<digits>` or `:<digits>,<digits>`. When the path is followed by
   `, ` and a backtick, it reports `<path> is no file of the repository`, or `<path> does not hold \`<subject>\`` for
   each backticked subject up to the next `;` or `)` outside backticks that the file does not contain as written.
   The failure names every offending citation with its count. F10 and its mention in the header of round 1's section
   are gone; the file's Polish summary drops "cytowane linie źródeł" and names the new test.
2. `adrian-rebuild/tools/seat-check.mjs` (43 citations) and `adrian-rebuild/tools/test-seat-check.mjs` (2): every
   citation of a repository file by line now has the form `<path>, \`<subject>\``. Each subject was looked up in
   the cited file at the working tree. Where the comment cites a declaration, the subject is its name, for example
   `seat/owner-channel.ts, \`REFUSING_SHELLS\``, `src/job/record.ts, \`JOB_STATES\``, `src/job/record.ts,
   \`GUARDED_FLAGS\``, `hook/wake.ts, \`WAKE_TYPE\``, `hook/communication.ts, \`CONTEXT_TYPE\`, \`NOTICE_TYPE\`,
   \`BOARD_TYPE\``, `seat/owner-channel.ts, \`requireOwnAccount\`` and `src/project/check-records.ts,
   \`checksStatePath\``. Elsewhere it is a literal the file holds, for example `src/platform/systemd-units.ts,
   \`["OnUnitActiveSec", "2min"]\``, or the owner channel's default ACL entry
   `` `${user}:rX,d:${user}:rX` `` for `:1379-1387` and the test's `:1373-1381`. For the README it is a phrase, for
   example `docs/seat/README.md, \`find the proxy by seven names\``. The two vendored citations (bridge 5.0.3's
   `src/session-persistence.ts:20,301`, pi-coding-agent's `dist/core/tools/bash.js:297-299`) are unchanged. The
   comments' wording is otherwise unchanged, apart from rewrapping at the width of 120.
3. `seat-check.mjs`'s Polish summary: the sentences on the line numbers that R-160, R-156, R-066 and R-166 moved give
   way to one sentence: comments cite other files of the repository by the name of what they cite, not by line
   number, and a test in `test-seat-check.mjs` checks that each name stands in its file.

## Fails before

The implementer's run (`fails-before.mjs` takes only files under `test/`; the reviewer matched the count of 45 by a
read-only grep of `HEAD`): the test file with Change 1 over the tool of `d25e82bd` (`seat-check.mjs` is the same at `5b0317d3`; no comment
changed yet): `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 300, pass 299, fail 1. The one
failing test is the new one:

```
✖ every citation of a repository file names a subject that stands in that file, and none cites a line
  AssertionError [ERR_ASSERTION]: 45 offending citations:
  seat-check.mjs:133: seat/deploy.ts:98 cites a line
  seat-check.mjs:136: src/platform/root-owned.ts:27 cites a line
  seat-check.mjs:138: src/job/record.ts:55 cites a line
  …
  seat-check.mjs:1454: seat/owner-channel.ts:1379-1387 cites a line
  test-seat-check.mjs:419: seat/owner-channel.ts:1373-1381 cites a line
  test-seat-check.mjs:880: src/project/check-records.ts:114 cites a line
```

The 45 citations are 43 in `seat-check.mjs` on 38 lines and the two of `test-seat-check.mjs`. Fact 1 counts 36 lines,
because its grep includes the vendored `:202` (which the test correctly leaves alone) and misses the three
`docs/seat/README.md:` citations at `:154`, `:176` and `:642`. `[a-z]\.` does not match the capital `E` before
`.md`. 36 − 1 + 3 = 38.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 300, pass 300, fail 0.
- AC-2: the run of `## Fails before`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0 ("Checked 2 files").
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.
- `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 44 files").
- The test's reach, by a mutation run, reverted afterwards byte for byte (`cmp`): four comment lines appended to
  the test file gave exactly four reports. They were `seat/deploy.ts:98 cites a line`, `seat/nothing.ts is no file of
  the repository`, `seat/deploy.ts does not hold \`NO_SUCH_SUBJECT\``, and the same for a citation wrapped after its
  comma. A vendored `src/session-persistence.ts:20` on the same line passed.
- AC-5 is the reviewer's. After the change the test reads 52 subject citations: the 45, the bare `(:223-274)` and the
  six that were already in that form.
- The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/seat-check-citations.gate`
  → exit 0 (3130/3130; the tools' tests 745/745).
- Unmeasured: none. Comments and a test change, and no check of the tool behaves differently.

## Deviations

1. The test also reads a citation whose comma ends a comment line, with the backtick after the next line's comment
   mark (`*` or `//`), as `<path>, \`<subject>\``. With the literal form alone, the test read 41 citations after
   Change 2 and passed, and the eleven wrapped at the width of 120 went unread without a word.
   A subject must stay on one line: the first run after Change 2 failed on three subjects split across two lines,
   and those were rewrapped.
2. Converted beyond fact 1's list, as Change 2's "every citation" asks: the three `docs/seat/README.md:` citations
   (`:154`, `:176`, `:642`), and the two bare continuations `(:223-274)` and `:579-582` that cite a line of the file
   named just before them. `(:223-274)` is now `hook/steering.ts, \`steered: ${preview(text)}\`` and `:579-582` is
   `src/runtime/pruning.ts, … \`unregisteredReason\``.
3. `EXIT_4` cites `seat/alerts.ts, \`endRun\``, not the refusal of `stateLines` that R-156's `:669` names (and
   `:643` named when the citation was written at `13ea5a50`). The comment says the alerts "end a run with 4 when they
   cannot read a folder". The check that reads `EXIT_4` (5.12) carries the comment "R-132: the alerts read every
   job's notify folders by their modes, and since F4 an unreadable one ends a run with 4". In `seat/alerts.ts`, such a
   read goes to `problems`, which `endRun` ends with exit 4 ("Exits 4 when something could not be read").
   `stateLines` exits 4 only for the alerts' own state file. This answers R-160 Open point 7's question on which
   refusal is meant.

## Open points

1. Choices the reviewer may weigh (AC-5):
   - `FORCED_COMMAND` cites `seat/owner-channel.ts, \`the forced command of the account's key\``. The old `:16` was
     the usage line of the `command` action in the module's head comment. No code there holds the key line's text,
     which only `docs/seat/README.md` holds (cited by its install step 5, `Give the account's key the forced command
     with its options`).
   - `TOOLCHAIN` cites `docs/seat/README.md, \`each project's toolchain must resolve to a root-owned path\``. The old
     `:94` was never that sentence (at `13ea5a50` it was the report of foreign work).
   - `ROOT_NODE` cites `seat/units.ts, \`/usr/bin/node\``, a literal in every seat unit's run line, since the old `:31`
     named no declaration.
2. Some subjects are common in their file and pass easily there (`SESSIONS`, `NAT64`, `bootId`), as the ticket's
   Risk says. Each is the cited declaration's name.
3. The test reads neither a path mentioned with no line and no subject (`(seat/registries.ts)`,
   `(src/job/session-commands.ts)`, …) nor a bare `(:<digits>)` with no path. Every such path in the two files exists
   at the working tree, and no bare line number is left. By the ticket, a `<path>:<digits>` whose path is no file of
   the repository passes, for the vendored citations; a line citation of a repository file that a later change
   removes would pass too.
4. Citations of `plan.md` steps (`plan.md step 5.6`, …) start with no top folder and stay outside the test, as
   Change 1 defines it.
