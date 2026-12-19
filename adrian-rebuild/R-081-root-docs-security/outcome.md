<!-- PL: Wynik R-081 (19.12, przy 787bdcf9): README.md otwiera się zdaniem D-282 (1) z linkiem w formie
wyjątku ATTRIBUTION i jedną podpisaną linią do materiału autora, bez banera i bez nazwiska; SECURITY.md podaje granice
B1–B13 mechanizmem i miejscem z linkami do sekcji dokumentacji, osłony przed pomyłką i ryzyka zaakceptowane na bramce 2
z powodem i linkiem do audit.md, a kontakt tylko przez prywatne zgłoszenie GitHub. CONTRIBUTING.md, szablon ticketu i
package.json mówią to, co kod; skany T-21 i T-18 oraz test linków czytają trzy pliki główne, a nowy test odrzuca adres
e-mail. Stan: bramka zielona, fails-before exit 0, recenzja PASS w rundzie 1. -->

# R-081 outcome

## What was done

Change 1, `README.md`: the banner (`:1-5`) and the promotion (`:9-11`) go. After `# Limen` it opens with D-282 (1)'s
sentence, "This is the Limen of [`overment/limen`](https://github.com/overment/limen), modified and extended in this
repository." (item 5's exact token), then one line labelled as the original workflow with its link to the author's
material; no person's name (the fork's owner is the repository). Then what Limen does on one seat for one owner (R1:
land by conditions in code, nothing asks the owner to approve; R5: jobs run as the agents' account with an allow-list
environment and no push credential), Requirements (R3: root installs the engine, a `pi` on `PATH` does not count, the
tools by link to the generated `docs/setup.md` → Requirements), Install (R2: root clones this repository's `main`, no
`npm install` or `npm link`, links to `docs/setup.md` → Install, `docs/seat/README.md` and Upgrade), Start (R4: the
coordinator only through root's start tool; a Pi started by hand gets no wake), Work (land conditions in code, the
owner's questions with `limen ask`, owner files through `land-owner`), the docs table (the file set stays; two rows for
the existing `docs/seat/` files) and T-39's pointer as before.

Change 2, `SECURITY.md`: rewritten in two parts (A-050). Part 1 names B1–B13 of inventory §1.2.2 by mechanism and place,
each with its code path and a link to the doc section that describes it: job environment (B1), owner channel (B2),
publication rule (B3), egress allow-list (B4), research account (B5), job scope (B6; S1: `limen stop` signals the
process group and the end of the scope stops the rest, no identity check), land conditions (B7; S3), owner files (B8),
registered coordinator (B9), root-owned code (B10), alerts (B11), text from a job or GitHub (B12), the watch of `main`
(B13); then the mistake guards that are no boundary (A-029: the hook on `main`, a group's guards, the sessions' Bash
guards) and G2's condition on a public repository. The accounts are named by role (S5); Linux alone (S4). Part 2 lists
item 1's accepted risks: the same-account class with its shared G2 reason and its seven items (A-006, A-008, A-025,
A-028, A-029 with A-061, A-034, the rest by G2), the token encoded past the research scanner (G2, B2c), the Claude login
readable by jobs (A-067) and unlanded work only on the seat (H-18), each linking its entry in `adrian-rebuild/audit.md`.
`## Reporting` offers only a private GitHub report (S2, T-21 (4)). No host, address, key name, home path or account name.

Change 3, `CONTRIBUTING.md`: C1 180 s (`--test-timeout=180000`); C2 the hooks by link to the generated
`docs/setup.md` → Hooks; C3 the coordinator's registration and session in `src/runtime/`; C4 `record.ts` with
`migration.ts`, the end of a job in `finalize.ts`, no `watch`; C5 every folder of `src/`, `hook/`, `seat/`,
`templates/` and `test/`; C6 T-09's order of repair; C7 the T-34 test of `test/templates.test.ts` named; C8 "the GitHub
module". Other sentences checked against HEAD (see Deviations 4).

Change 4, `templates/spec/features/_template/ticket.md`: item 6's sentence goes ("If you copy it, replace `YYYY-MM-DD` with
today; an unedited date fails `limen ticket check`."); "Prefer `limen ticket new` …" stays. Decision 2: the fourth meaning
beside `ACCEPTANCE_FORMS` (`src/spec/acceptance.ts`) is "judged by the reviewer, again only after a change to those
paths; a folder ends in /, no glob" (93 characters, so 99 with the section's indent), and `node --test
test/rewrite-doc-sections.ts` rewrote both views (`docs/jobs.md` → Ticket acceptance and the template's comment, one line
each in `git diff`, read).

Change 5, `package.json` by item 4: `git grep -n -F '@overment/limen'` found no reader outside `package.json` and
`package-lock.json` (only the ticket and the inventory); `name` `limen`, `"private": true`, `author` gone, `homepage`,
`repository` and `bugs` at `adrianmalata/limen`, `files` without `docs/assets`; `package-lock.json`'s two `name` fields by
hand.

Change 6: `git rm docs/assets/mega-logo-badge.svg docs/assets/mega-logo.svg` (`git grep -n mega-logo` found only
`README.md:3`).

Change 7, the scans: `test/structure.test.ts` gets `ROOT_DOCS` (the three root files); `NAMED_FILES` holds them (T-21's
names scan); `ATTRIBUTION` gets item 5's token with its reason, and the list's comment says why T-39 adds it; R-085's
T-18 scan reads them (`oldWordSources`); a new contact scan fails on `mailto:` or an e-mail address in the root docs and
`package.json`. Each scan's fixture counts a root file's match: the names fixture (`SECURITY.md:3: Adam`), the old-word
fixture (`CONTRIBUTING.md:3`), the contact fixture, and the names unit test, which shows the token skipped while the
upstream's clone address still counts. `test/doc-links.test.ts` checks the three root files; Decision 3: the link pattern
of `test/doc-links.ts` reads a linked image's outer target (`LINK`, beside `IMAGE`), with a case that fails before.

## Proof

All commands from the repository root, after the change:

- `node --test test/structure.test.ts test/doc-links.test.ts` (AC-1) → exit 0; tests 137, pass 137, fail 0.
- `node --test test/doc-sections.test.ts test/templates.test.ts test/spec/acceptance.test.ts test/cli/init.test.ts
  test/cli/ticket.test.ts test/cli/workspace.test.ts` (the other tests that read the template or the grammar) → exit 0;
  tests 228, pass 228, fail 0.
- `git grep -n -i -E 'mailto:|@[a-z0-9-]+[.][a-z]' -- SECURITY.md README.md CONTRIBUTING.md package.json` (AC-2) → exit 1.
- `git grep -n -E 'docs/assets|mega-logo' -- README.md package.json` (AC-3) → exit 1.
- `npx tsc --noEmit` (AC-4) → exit 0.
- `npx biome check --error-on-warnings test package.json` (AC-5) → exit 0, 225 files; `npx biome check
  --error-on-warnings .` → no diagnostics, 531 files.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The implementer did not run the full gate or `fails-before.mjs` (D-161 (a)). The main session's gate: `node
  adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-081.gate` → exit 0, tests 4641, pass 4641; the
  tools' tests 873, pass 873.
- Review: PASS in round 1, four notes, none blocking (`review.md`).

## Failing before the change

With the new tests and the old root files, link pattern and meaning:

`node --test test/doc-links.test.ts test/doc-sections.test.ts` → exit 1; tests 22, pass 20, fail 2:

```text
✖ the link check reads both targets of a linked image
  -   'README.md:3: docs/missing.md: docs/missing.md does not exist',
      'README.md:3: docs/missing.gif: docs/missing.gif does not exist'
✖ A-084: each Acceptance form's meaning stands whole on one line of the grammar section and the template's comment
  +   'docs/jobs.md: judged by the reviewer, and again only when a change touches those paths; a folder ends in /, no glob',
  +   'the ticket template: judged by the reviewer, and again only when a change touches those paths; a folder ends in /, no glob'
```

`node --test test/structure.test.ts` → exit 1; tests 134, pass 131, fail 3 (the scans' run at the start commit counts a
root file's match):

```text
✖ T-18: no code, package text, doc or line of limen --help holds an old word, but the listed holders and phrases
  +     'CONTRIBUTING.md:23: doorbell',
  +     'CONTRIBUTING.md:37: plant'
✖ T-21: no person's name in src/, hook/, seat/, bin/, templates/, docs/, biome.jsonc and the root docs, except the listed ones
  +     'README.md:33: overment',
  +     'SECURITY.md:13: adam', 'SECURITY.md:13: overment', (twice each)
✖ T-21: no root doc and no package.json holds an e-mail address or a mailto: link
  +   'SECURITY.md:13: <the upstream author's address>', 'SECURITY.md:13: mailto:', …,
  +   'package.json:40: <the same address>'
```

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-081.fails` → exit 0 at `787bdcf9` with this ticket's tests: tests 156, pass 152, fail 4:
"A-084: each Acceptance form's meaning stands whole on one line of the grammar section and the template's comment"
(`test/doc-sections.test.ts`), and in `test/structure.test.ts` the T-18 scan, the T-21 names scan and "T-21: no root doc
and no package.json holds an e-mail address or a mailto: link", each on the start commit's root files. "the link check
reads both targets of a linked image" passes in that copy, because `fails-before.mjs` copies the changed helper
`test/doc-links.ts` with its test (D-276 (4)); the implementer's in-tree run above, before the helper changed, is its
proof.

## Deviations

1. The contact test reads the three root docs and `package.json`, not `SECURITY.md` alone: the same files as AC-2, so
   `author`'s address (item 4) fails it too.
2. Decision 2 got a test in `test/doc-sections.test.ts` that fails before (each meaning on one line of both views), beside
   the rewrite and the staleness test the Decision names.
3. The cgroup-move risk links A-029 and names A-061 without a link: A-061's anchor holds "doorbell", which T-18's scan of
   `SECURITY.md` would count, and A-029 holds the same `accepted-risk`.
4. `CONTRIBUTING.md` beyond C1–C8: the runtime mechanics of the context message, the turn cue and the tool results
   (already in `docs/setup.md` → Hooks) became a link, as T-02 and T-10 ask of a root file; "Only impossible mechanics
   should error. Everything else informs." (against T-01, T-02) became T-01's and T-38's rules with their modules; "limen
   init … refuses leftover Control paths" went (no such refusal found at HEAD, and no contributor rule); the two rewrite
   scripts are named under Before a patch.
5. `SECURITY.md` names G2's condition (a public project repository makes publishing `main` a way out) as a condition, not
   a risk, inside part 1's description of the boundaries.

## Unmeasured

- The `## Reporting` path works only once private vulnerability reporting is on in the repository's GitHub settings
  (off today; Adrian's step in `## Deployment`, D-282 (4)); no `## Measurement` metric applies (no M-NN).

## Open points

- The links of `SECURITY.md` into `adrian-rebuild/audit.md` resolve on GitHub and in a full clone, not in the npm
  package, which ships no `adrian-rebuild/` (the ticket's Risk); they name the audit's headings, which the link check
  keeps resolving.
- AC-6: met in the review's round 1.
- Review note 1: `SECURITY.md` names A-061 without a link of its own, since its anchor holds a T-18 old word; the
  A-029 link on the same line holds the same accepted risk.
- Review note 2: `CONTRIBUTING.md` lists `src/integrations/` as Herdr, Hunk and the GitHub module, leaving out
  `coordinator-refusals.ts` (the coordinator session's hook refusals).
