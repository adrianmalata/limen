<!-- PL: Ticket R-263 (etap 9, trzecia część podziału R-081 przez D-282 (5)): dokumenty setupu i seata (`docs/setup.md`,
`docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/remote.md`) poza sekcjami generowanymi mówią to, co robi ostateczny
kod i seat, nazywają `main` gałęzią klonu i nie nazywają osób ani szczegółów seata; skany T-21 (nazwiska) i T-18 (stare
słowa) w `test/structure.test.ts` obejmują `docs/`. Stan: napisany 18.12 przy `6a45e200`, `ready (D-282)`, po R-261,
R-262 i R-267. -->

# R-263 The setup and seat docs say what the final code and the seat do, and name no one
Vision: V-5

## Problem

- D-282 (5) (Adrian, 2026-12-18): R-081 splits into R-261 (generated sections), R-262 (the job and command docs), R-263
  (the setup and seat docs with the name scans) and R-081 (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the ticket
  template, `package.json`), "each `delegated` and `night`, … all three after R-258 and R-264–R-266, R-263 also after
  R-267". D-282 (2) (to Q-187: "ja dokumentacji nie czytam, ale agent powinien wiedzieć na co pozwala ten setup"): the
  docs' reader is an agent, so "a reference with every fact checked against the code, the generated sections … and
  `SECURITY.md`'s boundaries and accepted risks …; no guides"; and "every pointer of `templates/` to Limen's own docs
  names a file of the Limen package, as `templates/picture/CONTRACT.md` does, since `templates/manual.md`'s
  `limen/docs/remote.md` and the group manual's `docs/groups.md` read as a project's own `docs/`; the part that holds
  the file pointed at takes it". D-282 (4): the variants sheet's settled list holds; its items for this part
  (`.night/sheets/Q-186.md`, version 5, untracked; in English): item 9, "a link test: every relative link and
  `#anchor` in `docs/` and the three root files resolves (§4 9), because the parts move text between files; T-18's
  words in the docs, and R-085's scan extended to `docs/` (§4 4)"; item 10, "paragraphs keep one line per paragraph
  as today, with no wrapping at 120 characters: the page looks the same, and wrapping 2425 lines would hide the review
  of the facts".
- A-084 (low, `fix`), Decision: "Documentation is rewritten from the code at the end of the rebuild (with
  `SECURITY.md`). …"; Direction: "Fix each line". D-278 (2) and D-269 (5) 10 had each earlier part change the doc
  sentences its own change made false; the sentences older parts left are listed per file in
  `evidence/inventories/R-081.md` §1.2 (at `f3e37a0c`, lines may have moved), each with the code that refutes it.
- This part's files: `docs/setup.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`, `docs/remote.md`, outside the sections R-261 generates; the T-21 and T-18 scans of `test/structure.test.ts`; and the manual's pointer. Its share of the inventory (§7, the row R-263): 
  the fixes U1–U4 (§1.2.6), W1–W7 (§1.2.10), E1–E5 (§1.2.11) and A1–A6 (§1.2.12); the notes' demands (§2.4) N5 for
  `docs/setup.md` ("`docs/setup.md` lists a job's parts with the module texts; the alert sentences are true; no
  'plant'"), N6 ("the agents' `gh` login is described as read-only; the alert lists match `docs/seat/README.md` →
  Alerts; → The owner channel names the remedy for an owner change dropped for good"), N9 ("`PROJECT_BRANCH` is
  `main`; → On the box drops `npm link`"), N11 ("the seat's Node and Herdr as phase 4 installs them; … Upgrade stops
  and starts `limen-research-run.timer` around `deploy.ts`") and N12 for `docs/` ("T-21's names scan covers
  `docs/`"); and §4 3–5.
- The sheet's item 2 (D-282 (4), in English): "the GitHub steps of `docs/remote.md` (the author's trial on his seat)
  move to `docs/seat/README.md` with placeholders, with no names of persons or hosts (§0 item 5, T-21); the examples
  with the seat's project names become neutral". D-282 (3): "the docs name `main` as the branch to clone" (R-267
  makes `seat/deploy.ts` take commits of `main`).
- T-21 Rule: "The product names a role, never a person"; Check: "a scan of `src/`, `hook/`, `templates/` and `docs/`
  finds no person's name (list in `tools/`) outside `LICENSE` and an explicit list of attribution exceptions". The scan
  today (`test/structure.test.ts`, `NAMED` and `NAMED_FILES`, inventory §4 3) leaves `docs/` out; `docs/remote.md`
  names the author's account 14 times (e.g. `:134`, `usermod -aG limen-github overment`), and `docs/setup.md:23` and
  `docs/seat/agent-setup.md:45` clone `https://github.com/overment/limen.git`. Gate 2 §0 item 5: "keep seat details out (hosts, addresses, key names, home
  paths, account names). Describe security mechanisms by mechanism and place, not as recipes."
- T-18 Rule (terms as in R-262's `ticket.md`); Check: "the T-14 script rejects plant, pulse, cabinet, doorbell, bell and
  keeper in user-facing text". At `fadc3153` these files hold "doorbell" 21 times, "plant" 4, "keeper" 3 and
  "cabinet" 3 (`git grep -i -w`); R-085's scan covers code and texts, not `docs/`, with an exception list of old-word
  constants, each with its reason (inventory §4 4).
- The manual's pointer: `templates/manual.md:9` "`limen/docs/remote.md` describes how to attach"; the context message
  carries that text, so its reference files change with it (`node --test test/rewrite-references.ts`).

## Change

1. Each fix of U1–U4, W1–W7, E1–E5 and A1–A6, and each demand of N5 (setup), N6, N9, N11 and the item 2 move, made in
   these files outside the generated sections, from the code the inventory cites, read again at HEAD; a fix the code
   no longer supports is listed in `outcome.md` with the line that shows it.
2. Every clone of Limen in these files names this repository's branch `main` (D-282 (3)); every example names a
   neutral project, account and host (inventory §4 5); no person's name stands outside the attribution exceptions.
3. T-18's words replaced in these files, except a sentence that names an old name the code still recognises.
4. `templates/manual.md:9` names its file "of the Limen package" (D-282 (2)); the context message's reference files are
   rewritten and their diff read.
5. `test/structure.test.ts`: T-21's names scan covers `docs/` (`NAMED`), and R-085's T-18 scan covers `docs/`, with
   R-085's exception list; each scan's fixture shows a match in `docs/` counted, and fails at the start commit.
6. The docs stay a reference (D-282 (2)), one line per paragraph (item 10); no new guide.

## Out of scope

- The generated sections (R-261), the job and command docs (R-262), the root files, their scans' root-file lists and
  T-39's `ATTRIBUTION` token (R-081).
- Seat steps: none (the docs ship in the package).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/runtime/context-message.test.ts test/cli/continue.test.ts` → exit 0.
- AC-2: `git grep -n -i -F 'overment' -- docs/setup.md docs/seat docs/remote.md` → exit 1 (no match).
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test` → exit 0.
- AC-5 (judgment): each fix and demand of Change 1 is made, or listed with its evidence, and every changed sentence
  matches the code it cites at HEAD; no seat detail (host, address, key name, home path, account name) and no recipe
  for abuse stands in these files; both scans count their fixture's match in `docs/`.

## Migration

None: no on-disk format, command or hook changes; the docs ship in the package. `docs/seat/agent-setup.md`'s
changes apply to the next seat set up from it (inventory §5).

## Risk

- A seat step whose doc changes (N11, the item 2 move) is read by Adrian on the next deployment: the docs say what
  the code does, and `## Deployment` stays the list of his steps.

## Rollback

`git revert $(git log --format=%H --grep='^R-263:' adrian-rebuild --)`.

## Decisions
