<!-- PL: Ticket R-081 (etap 9, ostatnia część podziału przez D-282 (5), `pair` z `Run` `night` według D-054 (3)):
README.md otwiera się zdaniem, że to Limen z upstreamu `overment/limen`, zmieniony i rozbudowany w tym repozytorium,
bez banera; SECURITY.md podaje granice (A-050 (1)) i ryzyka zaakceptowane na bramce 2, każde z powodem, z kontaktem
tylko przez prywatne zgłoszenie GitHub; CONTRIBUTING.md, szablon ticketu i package.json mówią to, co kod. Stan: napisany
19.12 przy ec974168, `ready`, po R-262, R-263 i R-267; decyzja 2 z uwagi 4 recenzji R-261, decyzja 3 z uwagi 1 rundy 2
recenzji R-262. -->

# R-081 `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the ticket template and `package.json` from the code; `SECURITY.md` names the boundaries and accepted risks
Vision: V-1

## Problem

- A-050 (medium, `fix`), Decision: "`SECURITY.md` is rewritten from the code at the end of the rebuild in two parts:
  (1) what the boundaries are (accounts B1″ and B2c, domain allow-list, per-job systemd scope, land conditions,
  publication rule); (2) an explicit list of the risks accepted at gate 2, each with one sentence of reason."
- A-084 (low, `fix`), Decision: "Documentation is rewritten from the code at the end of the rebuild (with
  `SECURITY.md`). …" R-261 generates the constants, R-262 and R-263 rewrite `docs/`; this part keeps the root files.
- T-21 (4): "With A-050, `SECURITY.md` offers contact only through a private GitHub report, with no e-mail address.
  `LICENSE` stays unchanged." T-21's Check: "a scan of `src/`, `hook/`, `templates/` and `docs/` finds no person's
  name (list in `tools/`) outside `LICENSE` and an explicit list of attribution exceptions".
- T-39: the pointer "working history of the original author up to 3b5edd7: git history of this branch at that commit,
  and the upstream overment/limen"; Check "the docs hold the pointer" (today `README.md:91`).
- T-02, T-10: facts that are code constants come from the code (R-261's sections); a root file links to them instead of
  copying them.
- D-282 (Adrian, 2026-12-18, to Q-186, Q-187 and Q-189; the sheet `.night/sheets/Q-186.md` version 5, untracked):
  (1) "niech README mówi że to jest limen overmenta, ale to wersja zmodyfikowana i rozbudowywana przeze mnie":
  "`README.md` opens by saying that this is the upstream's Limen, written as T-39's pointer link
  (`` [`overment/limen`](https://github.com/overment/limen) ``, the exact form of the attribution exception), modified and
  extended in this repository; the banner goes", with "(b)'s one labelled line to the author's material", and "the
  fork's owner is named by the repository, not by a person's name in the text". (2) "the docs' reader is an agent, so
  (a): a reference with every fact checked against the code, the generated sections … and `SECURITY.md`'s boundaries
  and accepted risks (item 1); no guides". (3) "the docs name `main` as the branch to clone" (R-267: `seat/deploy.ts`
  deploys commits of `main`). (4) "The sheet's settled list holds …: items 1–12, the former Q-188 (`SECURITY.md`) and
  Q-190 (`package.json`'s `author`) among them; item 3's GitHub step (private vulnerability reporting, off today) goes
  into `## Deployment` with R-081." (5) "R-081 (`pair`, M) keeps `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the
  ticket template and `package.json`, its `Run` `night` once its `ticket.md` → `## Decisions` holds this entry".
- The sheet's settled items for this part (in English):
  - item 1: "one line for each risk accepted at gate 2, since each has its own entry there with a reason: the six items
    of the same-account class (forged markers A-006, another job's `result` A-008, shell start-up files A-025, another
    job's inbox A-028, a cgroup move A-029 and A-061, a forged transcript line A-034), the rest of the class (records) by
    the G2 entry, a token encoded against the research scanner (G2, B2c), the Claude login readable by jobs (A-067) and
    unlanded work only on the seat (H-18). Each line gives the risk by mechanism and place and the reason from gate 2
    (for the class's items the shared G2 reason, since their entries have none of their own) and links its entry in
    `audit.md` (A-050 (2) …; z. 36; §0 item 5: never a recipe); no new claims beyond the description of the boundaries
    of A-050 (1)."
  - item 3: "`SECURITY.md` with no e-mail address, contact through a private GitHub report (T-21 (4)). Today private
    reports are off in the repository (`{"enabled":false}`), so turning them on in the settings is Adrian's step,
    written into `## Deployment`."
  - item 4: "`package.json`: the field `author` goes …; `name` `limen` instead of `@overment/limen` (the author's
    npm scope; T-21) and `"private": true` (nothing in the plan publishes to npm; the seat runs the checkout through
    the link `/usr/local/bin/limen`, not `npm link`), provided `git grep` finds no code that reads the name (the
    ticket checks it, and changes `package-lock.json` by hand in its two `name` fields); `repository` and `bugs`
    point at `adrianmalata/limen`; `homepage` `https://github.com/adrianmalata/limen#readme`; `files` loses
    `docs/assets` when, at Q-186 (a) or (b), the logos that nothing reads go."
  - item 5: "The `ATTRIBUTION` exception for T-39's pointer is the exact link
    `` [`overment/limen`](https://github.com/overment/limen) ``, not `overment/limen` alone, so the scan still counts the
    clone address `github.com/overment/limen.git` and the GIF from `raw.githubusercontent.com/overment/limen/` …; the
    list's comment in `test/structure.test.ts` calls it final, and T-39 requires the pointer to the upstream, so one
    entry with its reason is added."
  - item 6: "The template's sentence on the hand copy (N11, "If you copy it, replace `YYYY-MM-DD` …") goes; "Prefer
    `limen ticket new` …" stays."
  - item 9: the link check and T-18's words in the docs (R-262's link check, which "R-081 adds the three root files to";
    R-085's scan, extended to `docs/` by R-263, whose Out of scope leaves "the root files, their scans' root-file lists
    and T-39's `ATTRIBUTION` token" to R-081).
- The false statements at `f3e37a0c` (`evidence/inventories/R-081.md` §1.2.1–§1.2.3; lines may have moved; the list
  is a floor, §8 1): README R1 (`README.md:16`, `:67` approve merges, against G3 / A-012), R2 (`:30-37`, `:60`
  clone of the upstream and `npm link`), R3 (`:23` Pi installed by the user), R4 (`:46` open `pi` by hand), R5
  (`:72` the same access as your account); SECURITY S1 (`SECURITY.md:9` the escaped-descendant identity check, removed:
  `limen stop` signals the wrapper's process group, and every end of a job ends its systemd scope, `src/job/stopping.ts`,
  `src/job/finalize.ts` `endJobScope`), S2 (`:13` an e-mail address), S3 (`:5` "Review candidate diffs before
  merging"), S4 (`:7` names Windows only), S5 (`:5` "you" and the agents' account are one); CONTRIBUTING C1
  (`CONTRIBUTING.md:11` 30 s, `package.json` `--test-timeout=180000`), C2 (`:24` five hooks), C3 (`:23` the
  coordinator sessions in `src/integrations/`), C4 (`:20` finalization in `record.ts`, a `watch` operation), C5
  (`:17-24` folders left out), C6 (`:28` against T-09's order of repair), C7 (the T-34 test unnamed), C8 (`:23`
  "doorbell", T-18).
- The boundaries and the accepted risks the sources name: the inventory §1.2.2, B1–B13 (with the mistake guards that
  are no boundary, A-029) and K1–K12, each with its source.

## Change

1. **`README.md`**: opens, after `# Limen`, with D-282 (1)'s sentence: the upstream's Limen, written as item 5's
   token, modified and extended in this repository, then one line labelled as the original workflow with its link
   to the author's material; the banner (`:1-5`) and the promotion (`:9-11`) go; no person's name. Then what Limen
   does on one seat for one owner (R1, R5), the requirements
   (R3: root's engine install; links to R-261's generated requirements in `docs/setup.md`), the install as the seat's
   (R2: a clone of this repository's `main` deployed by root, links to `docs/seat/`; no `npm link`), the coordinator's
   start through root's start tool (R4), the work loop with the land conditions in code and the owner's questions (R1),
   the docs table (the file set stays, item 2) and T-39's pointer as today.
2. **`SECURITY.md`**: part 1 names the boundaries B1–B13 by mechanism and place, each with a link to the doc section
   that describes it, and the mistake guards that are no boundary (A-029); part 2 lists the accepted risks by item 1,
   each in one line with its reason and a link to its entry in `adrian-rebuild/audit.md` (or gate 2's entry the audit
   quotes); S1 becomes the job's scope; Linux alone (S4); `## Reporting` offers only a private GitHub report, with no
   e-mail address (T-21 (4)). No seat detail and no recipe (gate-2 §0 item 5).
3. **`CONTRIBUTING.md`**: C1–C8 fixed from the code at HEAD; the order of repair is T-09's (N5); the T-34 test
   (`test/templates.test.ts`, "T-34: …") is named (N5); the hooks are named from R-261's generated section, not listed
   by hand (C2).
4. **`templates/spec/features/_template/ticket.md`**: item 6; the comment under `## Acceptance` stays R-261's
   generated one, with Decision 2's shorter meanings beside `ACCEPTANCE_FORMS` in `src/spec/acceptance.ts`.
5. **`package.json`** by item 4, after `git grep -n -F '@overment/limen'` finds no reader outside `package.json` and
   `package-lock.json` (at `ec974168` none); `package-lock.json`'s two `name` fields by hand; `files` loses
   `docs/assets`.
6. **The logos**: `docs/assets/mega-logo-badge.svg` and `docs/assets/mega-logo.svg` are deleted with `git rm`, since
   only the banner read them (`git grep -n mega-logo` at `ec974168`: `README.md:3` alone).
7. **The scans** in `test/structure.test.ts`: `NAMED_FILES` gets `README.md`, `SECURITY.md` and `CONTRIBUTING.md`;
   `ATTRIBUTION` gets item 5's token with its reason, and the list's comment says why T-39 adds it; R-085's T-18 scan
   reads the three root files; a test fails when `SECURITY.md` holds `mailto:` or an e-mail address. The link check of
   R-262, `test/doc-links.test.ts`, gets the three root files. Each scan's fixture or its run at the start commit shows
   a match in a root file counted.

## Out of scope

- `docs/` (R-262, R-263) and the generated sections (R-261); `LICENSE` (T-21 (4)).
- The fast-forward of `main` and the `pre-push` hook's exception (the closing gate, D-282 (3)); the GitHub setting of
  private vulnerability reporting (Adrian's step in `## Deployment`).
- `package.json`'s `version`, `description`, `scripts` and dependencies.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/doc-links.test.ts` → exit 0.
- AC-2: `git grep -n -i -E 'mailto:|@[a-z0-9-]+[.][a-z]' -- SECURITY.md README.md CONTRIBUTING.md package.json` → exit 1.
- AC-3: `git grep -n -E 'docs/assets|mega-logo' -- README.md package.json` → exit 1 (no match).
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test package.json` → exit 0.
- AC-6 (judgment): `README.md` opens as D-282 (1) says, names no person, and every statement of the three root files
  matches the code or the doc section it cites at HEAD, R1–R5, S1–S5 and C1–C8 among them; `SECURITY.md` names
  B1–B13 by mechanism and place and lists item 1's accepted risks, each with one sentence of reason and a link that
  resolves, with no seat detail and no recipe for abuse; the scans count a root file's match.

## Migration

None: no on-disk format, command or hook changes. A project gets the template's sentence change only from a new
`limen init`, which never overwrites an existing copy (inventory §5).

## Risk

- A link into `adrian-rebuild/audit.md` resolves on GitHub but not in the package, which ships no `adrian-rebuild/`
  (`package.json` `files`): the seat's release is a full clone, so the file is there.
- A renamed package changes nothing that runs: the seat calls `bin/limen` through its link, and no code reads the name.

## Rollback

`git revert $(git log --format=%H --grep='^R-081:' adrian-rebuild --)`.

## Decisions

- 2026-12-18 Decision 1 (Adrian, about 10:55, D-282, to Q-186, Q-187 and Q-189; the sheet `.night/sheets/Q-186.md`
  version 5): (1) the README's opening as quoted in `## Problem`; (2) the docs are a reference for an agent, every
  fact checked against the code, no guides; (3) `main` is the branch to clone; (4) the sheet's settled items 1–12
  hold; (5) this ticket keeps the root files, the template and `package.json`, with `Run` `night` (D-054 (3)).
- 2026-12-19 Decision 2 (R-261's review note 4, D-092; `adrian-rebuild/R-261-doc-sections-generated/review.md`): the
  generated `acceptance` section of `docs/jobs.md` and the template's comment cut a form's meaning across two lines
  (`… a folder ends in /, no` / `glob`), because R-261's layout wraps every line at 100 characters. This ticket
  shortens the meanings beside `ACCEPTANCE_FORMS` so that no line of either wraps, and rewrites both with
  `node --test test/rewrite-doc-sections.ts`; `test/doc-sections.test.ts` keeps them current.
- 2026-12-19 Decision 3 (R-262's review round 2, note 1, D-092; `adrian-rebuild/R-262-job-command-docs/review.md`): the
  link pattern of `test/doc-links.ts` skips the outer target of a linked image (`[![b](a.gif)](missing.md)` gives only
  `a.gif`). Before this ticket adds the three root files to the link check, the pattern reads both targets of such a
  link, with a case in `test/doc-links.test.ts` that fails before the change.
