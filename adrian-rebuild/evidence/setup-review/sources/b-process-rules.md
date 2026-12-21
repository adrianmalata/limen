<!-- PL: Inwentarz reguł procesu przebudowy Limena (16.11–21.12.2026): jak sesje główne, implementer, recenzent, przebiegi nocne i przekazania sesji pracowały z Adrianem, pogrupowany według funkcji, z przyczyną każdej reguły, sposobem jej egzekwowania (narzędzie albo sama proza) i późniejszymi poprawkami. Plik jest materiałem źródłowym do decyzji, które mechaniki tego setupu wbudować w `limen-adrian` jako tryb naprawy-przebudowy. Źródła to prompt przebudowy, `plan.md` (`## Agents`, `## Commands`, `## State`, `## Decisions`) i notatki pamięci z uwagami Adriana; jego słowa są przetłumaczone, z polskim oryginałem w nawiasie. Stan: kompletny dla tych źródeł przy HEAD `6b3b102a`, zebrany tylko do odczytu, bez szczegółów seata. -->

# Process rules of the rebuild setup

Read-only inventory at `6b3b102a` (2026-12-21). It covers how the sessions worked, not Limen's design. Sources:
`adrian-rebuild/input/prompt.md` (the owner's prompt, version 6, Polish, untracked; cited as `prompt.md:N`),
`adrian-rebuild/plan.md` (cited as `plan.md:N` or by decision `D-NNN`; a decision's date is its own), the tools of
`adrian-rebuild/tools/`, the two subagent definitions in `.claude/agents/`, and the owner's feedback persisted as the
session memory notes of this project (cited by file name).

Terms used below. The prompt has stages 0–6; the 273 tickets ran inside its stage 5 as the plan's stages 1–9, each
closed by "gate 5.N" with a tag `a0.N.0` (`a1.0.0`, `a1.0.1` for stage 9). The **main session** writes tickets, runs
the gate, commits and talks to Adrian; `rebuild-implementer` and `rebuild-reviewer` are its subagents. **The four
sources** are the gate-2 decisions, `taste.md`, the owner's harness principles (`zasady-budowy-harnessu.md`, cited as
"z. N") and `plan.md` → `## Decisions` (D-083). **Settled by the session** means a point a session decided under
D-183/D-186, recorded with its reason and Adrian's to overturn; a **night default** is the same made by a night run
(D-054 (2)). A **`Tools:` commit** changes the process's own tooling outside the ticket list.

Numbers for scale (from `plan.md` and `git log rebuild-base..HEAD`): 296 decisions (208 opened by Adrian's word, 19
headed as gate decisions (14 at gates 0–4, 5 at gate 5.2), 1 from the stage-3 interview, 68 settled by sessions), questions Q-1–Q-199, 136 main sessions (`limen-rebuild-1`–`136`),
34 night runs over 24 nights (local logs in `.night/`), 859 commits (364 `State:`, 274 `R-NNN:`, 71 `D-NNN:`, 47
`Stage N:`, 42 `Tools:`).

Each rule below has: **Rule** (one sentence), **Cause** (the incident or reason, with Adrian's words where a source has
them), **Enforced** (the tool or hook, or "prose"), **Amended** (later decisions).

---

## (a) Resumption and handover

**a.1 Resume from files, never from memory.**
- Rule: every session, also after compaction, starts from one fixed first message, reads `## State` and the newest
  `changes.md` entries, and receives state only through files, never through `SendMessage` to other sessions, `ListAgents`
  or agent teams.
- Cause: the owner's design from the start (z. 19: resume from files; prompt.md:5, :84, :248; plan.md:7069).
- Enforced: code in part: the first message is the constant `FIRST_MESSAGE` of `tools/night.mjs`, which refuses to start
  a night when `prompt.md` lacks it word for word (D-019), and `tools/handover.mjs start` sends the same text (D-047).
  The reading order is prose.
- Amended: D-220 (2) (the shape of `## State`, a.5); D-259 (1) (read `## Vision` first, a.8).

**a.2 One main session per plan stage.**
- Rule: each plan stage starts in a new main session that starts from `## State`, so the main context holds one stage.
- Cause: prompt.md:230 (context bounded to one stage, hand-off through files, z. 19).
- Enforced: prose (D-081 applied it at gate 5.2; plan.md:4295 "The next stage starts in a new session").
- Amended: in practice superseded in frequency by a.3: 136 sessions for 9 stages.

**a.3 Hand over at 40–50 % of context, at a safe point.**
- Rule: when a ticket is committed and pushed, no subagent runs, the tree is clean and `## State` is current, and the
  context window is 40–50 % used, the session hands over to a new session; from 50 % it starts nothing new and hands
  over at the next safe point, never mid-work.
- Cause: 2026-11-18 (D-033): a long session costs the shared Max window on every turn, and with auto-compaction off the
  context only grows, while a file handover loses nothing. On 2026-12-01 Adrian: "we change the lower context limit from
  30% to 40%" ("zamieniamy dolny limit kontekstu z 30% do 40%") and "the 50% limit means 'you hand over at the nearest
  possible moment', not in the middle of work" ("limit 50% oznacza »przekazujesz w najbliższym możliwym momencie«, a
  nie w środku pracy") (D-167). On 2026-12-04 a replay of five sessions' transcripts showed that a handover at 25 % would
  save about 4 % of the total, the main session being 28 % of the cost and the subagents 72 %; Adrian kept the bound
  ("1C", D-220 (1)).
- Enforced: prose. The model cannot read its own context share; the owner's status-line script writes it to a file the
  session reads, and with no file the share is unknown and never guessed (memory `feedback-session-handoff-context.md`).
- Amended: D-033 (30–50 %, 50 % a hard limit even mid-ticket) → D-047 → D-102 (3) → D-167 (40 %, no mid-ticket handover)
  → D-220 (1) (kept; "do not propose lowering the bound again without new data") → D-228.

**a.4 The handover runs through a tool, not by hand.**
- Rule: the old session runs `handover.mjs start <n>`, which opens `limen-rebuild-<n>` in `tmux` with the first message
  and checks it after 2 s; the new session's first command is `handover.mjs close-previous`, which closes every older
  rebuild session (its `tmux` sessions and `claude` processes older than the caller and not its ancestors); both refuse
  unless the branch is `adrian-rebuild`, the tree is clean and `HEAD` is pushed.
- Cause: 2026-11-19: `EndConversation` ended `limen-rebuild-6`'s conversation but left its `claude` process alive in
  `tmux`, and a `claude -r` of a conversation whose first process still ran made it run twice. Adrian: "I won't keep
  doing this by hand" ("nie będę tego ciągle robił ręcznie") (D-047; memory `feedback-session-handoff-context.md`).
- Enforced: code, `tools/handover.mjs` with `tools/test-handover.mjs`.
- Amended: D-102 (5) (both refuse while a live night holds the lock); D-220 (2) (`log-previous`); D-228 (no push).

**a.5 `## State` holds one entry and `Next`; older entries move to a log.**
- Rule: `## State` keeps a pointer to `state-log.md`, the newest session or night entry (opening with the session's name
  and date) and one numbered `Next`; the first act after `close-previous`, and a night run's first act, is
  `handover.mjs log-previous`, which appends the rest to `state-log.md`.
- Cause: 2026-12-04, the transcript measurement of 2026-11-30 to 12-04: re-reading old entries cost about 0.7 % of the
  total and sessions started from stale entries; Adrian: "2A zgoda" ("2A, agreed") (D-220 (2)). The prompt asked for an
  update after every step (prompt.md:84).
- Enforced: code, `tools/state-log.mjs` (used by `check.mjs` and `handover.mjs`): `check.mjs` refuses a second entry, a
  second `Next`, and any change to earlier text of `state-log.md` (it may only grow).
- Amended: none since; `Next` grew a standing "Protocol:" item that carries the accumulated lessons (plan.md:7240).

**a.6 No notification for a take-over.**
- Rule: a new session takes over silently; a push goes out only when Adrian is needed (b.10).
- Cause: 2026-12-06, Adrian: "I don't need to get notifications about another session's handoff; make sure I get a
  notification when I'm needed, per D-227, but also per the earlier decisions about questions to me" ("nie potrzebuję
  dostawać powiadomień o hand offie innej sesji, upewnij się, że dostanę powiadomienie gdy będę potrzebny zgodnie z
  D-227, ale też zgodnie z wcześniejszymi decyzjami o pytaniach do mnie") (D-228 (1)).
- Enforced: prose.
- Amended: removes D-033's "first act is a push" and D-047's "after its push notification"; the session also dropped the
  push at a night's end (D-102 (3)) under D-183.

**a.7 Resume a cut run from the working tree, guarded.**
- Rule: a session that finds a ticket `active` with a changed tree first runs `review-guard.mjs compare --git` on that
  ticket's snapshot; exit 1 voids the cut run and Adrian decides; on exit 0 a fresh implementer gets "the previous run was
  cut; finish from the working tree", then protocol steps 4–7; a review cut before its reply was saved runs again.
- Cause: D-019's supplement (2026-11-17): a night run resumed mid-ticket continues from the step `## State` names and
  never reverts work silently; when it cannot tell which ticket the changes belong to it ends with `dirty-tree`. D-102 (4)
  (2026-11-24) made the general rule.
- Enforced: the check in code (`tools/review-guard.mjs`); the routine is prose (plan.md:7078).
- Amended: none.

**a.8 A new session reads `## Vision` first.**
- Rule: a handover's `Next` has the new session read `## Vision` before work.
- Cause: 2026-12-11, the research behind sheet Q-166: agents inherit a predecessor's drift (D-259 (1)).
- Enforced: prose (`Next` item 0, plan.md:7208); the `Vision:` line per ticket is code (c.1).
- Amended: none.

## (b) Decisions and questions to the owner

**b.1 The owner decides at gates; between gates the session works alone and asks only what the sources leave open.**
- Rule: every stage ends with a gate where Adrian decides; between gates the session asks only taste questions and
  ties that `taste.md` and `## Decisions` do not settle.
- Cause: prompt.md:11; the prompt's list of when to ask (prompt.md:258–262): a taste decision not in `taste.md`, a
  departure from the plan, an irreversible change, the same action failed twice (z. 1).
- Enforced: prose; gates are commits and tags (d.5).
- Amended: D-083, D-183, D-186, D-227 (each below). D-183 removed "a departure from the plan" unless it changes what
  Adrian sees, a decided guarantee or a stage's delivery; D-227 (3) took "failed twice" from Adrian unless only he can
  answer it.

**b.2 Ask in a plain message, never through `AskUserQuestion`.**
- Rule: a decision is asked in an ordinary message: one matter, the options, the recommendation with its reason, and
  what counts as a full answer.
- Cause: 2026-11-18, Adrian: "when asking me for a decision don't use the Ask option, write in a plain message"
  ("pytając mnie o decyzję nie używaj opcji Ask, pisz w zwykłej wiadomości"); his answers through the tool were long
  free-text notes anyway (D-030 (2); memory `feedback-decisions-in-plain-message.md`). The prompt's stage-3 interview had
  named the tool, at most 4 questions a turn (prompt.md:189); one question per matter with a full-answer line is
  prompt.md:313.
- Enforced: prose (D-030: "Check: none").
- Amended: the form grew through b.4–b.8.

**b.3 Search the four sources before any question, and say what was searched.**
- Rule: before a decision question (a message, a push or a night entry) the session searches the four sources, asks only
  what none settles, and names what it checked; a question someone else wrote (a night entry, a subagent's `BLOCKED`) gets
  the same search before it is relayed.
- Cause: 2026-11-22, start of plan stage 3: the session asked Q-33, recommending an account name fixed in code, though
  gate 2 keeps account names out of tracked files; Adrian had it read the documents, which withdrew Q-33 and corrected a
  ticket, and asked for the rule, "preferably enforced by a hook" (D-083; memory `feedback-search-sources-before-asking.md`).
  2026-11-23: `limen-rebuild-22` relayed the night's Q-42 and Q-43 unchecked, and Adrian asked whether the decisions said
  anything: D-087's rule already settled both (memory; D-092).
- Enforced: code, `tools/decision-guard.mjs` as a `PreToolUse` hook on a push naming `Q-NN` and on Write/Edit of
  `.night/questions.md`: it reads the transcript and blocks unless each of the four files was read or searched since the
  previous question. It proves the search, not its use.
- Amended: D-092 (relayed questions); D-250 (3)–(4) (a sheet sent before the search; the guard widened). Side effect:
  the guard treats every edit of `questions.md`, even filling `Answer:`, as a new question, and a search in the same
  parallel batch as the edit is not yet visible to it (2026-12-01; memory `feedback-decision-guard-answers.md`).

**b.4 Options with checked pros and cons; the recommendation only after the weighing.**
- Rule: every decision gives why to choose the recommendation, its consequences, its pros and cons (obligatory when they
  exist, never invented), the pros and cons of each alternative, and says that the recommendation was chosen after
  weighing them.
- Cause: 2026-11-30 (`limen-rebuild-56`), Adrian: "the obligation to write out the pro(s) and con(s) of the
  recommendation (if any), but without inventing" ("obligatoryjność wypisania zalety/zalet i wady/wad (jeśli występują)
  rekomendacji, ale bez wymyślania") and "that you state that a given solution is a recommendation after thinking through
  its pros and cons" ("żebyś określał, że dane rozwiązanie jest rekomendacją po przemyśleniu zalet i wad") (D-163;
  memory `feedback-options-pros-cons.md`).
- Enforced: code, `decision-guard.mjs`: a new `questions.md` entry needs the weighing line and `Pros:`/`Cons:` per option;
  a new `Stop` hook blocks the end of a turn whose message holds a decision question without `Zalety:`, `Wady:` and the
  weighing line. Form only; it blocks once, then the turn ends with a warning (tool header).
- Amended: D-187, D-250 (b.7).

**b.5 The question threshold: ask only what only Adrian knows or values.**
- Rule: a question reaches Adrian only when its answer turns on what only he knows or values (how he works, what he wants,
  how he weighs two good but conflicting goals) and none of the four sources settles it; everything else the session
  settles after the same weighing, records as "settled by the session under D-183" and lists in one line in its next
  message, his to overturn; the prompt's consents (irreversible change, `reset --hard`, `push --force`, deleting a branch
  or tag) stay separate.
- Cause: 2026-12-01, Adrian on Q-151–Q-155: "none of these questions should have been passed to me, because they are of
  a very low operational level, and in fact every question I have so far answered 'as recommended' should not have been
  passed to me … they only interrupt the agent loop needlessly, because e.g. questions Q-135 and Q-136 turned out to be
  significant" ("żadne z tych pytań nie powinny być przekazane do mnie, bo są bardzo niskiego poziomu operacyjnego i w
  zasadzie każde pytanie, na które do tej pory odpowiedziałem »zgodnie z rekomendacją« nie powinno być do mnie
  przekazane … tylko niepotrzebnie przerywają pętlę agentową, bo na przykład pytania Q-135 i Q-136 okazały się istotne")
  (D-183, as three categories). The same day he found the categories missing the essence and chose a single test: "let's
  try option 1 of the question criterion in D-183" ("spróbujmy opcję 1 kryterium pytań w D-183") (D-186, on trial). The
  evidence: only at Q-135 and Q-136 did his answer differ from the recommendation; Q-135 turned on his knowledge that
  "Claude Code versions go up practically daily, so I'd rather not block anything because of an upgraded version"
  ("wersje Claude Code podnoszone są praktycznie codziennie, więc wolałbym nie blokować nic ze względu na podniesioną
  wersję") (D-178 (4)).
- Enforced: form in code: D-187 makes `decision-guard.mjs` require an `Only Adrian:` line in each new night entry and a
  `Zależy od Ciebie:` ("Depends on you:") line in each question to him, naming what of his the answer turns on. The test
  itself and the one-line listing of settled points are prose; D-260 (4) rejected enforcing the listing by the guard.
- Amended: D-183 → D-186 → D-187 → D-227 (applies it to night questions, `BLOCKED` and failed rounds) → D-260 (4)
  (kept). Revisit condition recorded: Adrian overturns a settled item, or says a question should not have reached him.
  Effect: decisions D-001–D-182 were all opened by Adrian or a gate (182 of 182); of D-183–D-296, 46 are Adrian's and 68
  settled by sessions.

**b.6 Every question gets the next Q-NNN, sheet items included.**
- Rule: one series of question numbers for messages, night entries and variants sheets.
- Cause: 2026-12-09, Adrian: "ask these questions again with Q numbering" ("zadaj jeszcze raz te pytania z numeracją
  Q"); from Q-158 (2026-12-05) to Q-159 no session numbered its questions, with no decision behind it (D-250 (2)).
  Earlier, Q-51–Q-60 were used twice (plan.md:98–100).
- Enforced: code, the `Stop` hook requires a `Q-NNN …?` heading per question.
- Amended: none.

**b.7 An independent read of every decision sheet before it is asked.**
- Rule: each decision sheet is written to `.night/sheets/Q-NNN.md` first; a fresh read-only subagent gets the sheet and
  the four sources and lists every claim it cannot verify or finds false, every pro or con that holds for every option,
  and every option the sources suggest that the sheet lacks; the session fixes the sheet or says why not, then asks.
- Cause: 2026-12-09 (`limen-rebuild-101`, R-079's names): the sheet went out without the `Pełna odpowiedź:` line, so the
  `Stop` hook never saw it, and before the search; asked again in the hook's form, it wrote the weighing line as a
  formula: a pro and a con rested on an invented convention, a pro held for both options, and the option a taste rule
  itself gives was missing; weighed for real, the recommendation changed. Adrian: "did you really weigh the pros and
  cons of all options?" ("naprawdę zważyłeś zalety i wady wszystkich opcji?"), then "draw a conclusion from this
  situation with the hook and fix it so that in the future you really don't get around the hook and really think about
  the pros and cons of a proposal (weigh the pros and cons) before stating the recommendation" ("wyciągnij wniosek z
  tej sytuacji z hookiem i napraw go tak, żeby w przyszłości faktycznie nie obchodzić hooka i faktycznie zastanowić się
  nad zaletami i wadami danej propozycji (zważyć zalety i wady) przed określeniem rekomendacji") (D-250 (3)–(4)).
- Enforced: code, `decision-guard.mjs` (spec `evidence/decision-check/`): a message or push with a `Q-NNN` passes only
  when the sheet exists and a foreground Agent call marked "D-250 question check" naming it has completed; a message with a
  recommendation beside option lines counts as a question. It proves that the check ran, not that it was used.
- Amended: none. Effect: sheets went to versions 2–6 (Q-173 and Q-176 reached version 6, the latter after three checks,
  D-263, D-267), and the checks changed what was asked: Q-164's scope (D-253), Q-165's premise and weighing (D-257),
  Q-197's recommendation (its sheet's header); Q-160's recommendation had changed once the missed option was weighed
  (D-250 (3)).

**b.8 Pair tickets go to the owner as one variants sheet.**
- Rule: once a `pair` ticket's dependencies are `done`, the session sends every choice in it (texts, names, UX) in two
  variants on the real fragment, with its recommendation, as one numbered message with a push; the answers go to
  `ticket.md` → `## Decisions`, the ticket's `Run` becomes `night`, and the implementer builds it.
- Cause: 2026-11-20, the main session's proposals "against night blocks and slow pair tickets" (D-054 (3)); the two
  variants on a real fragment come from the prompt's taste interview (prompt.md:191).
- Enforced: code in part, `tools/ticket-rules.mjs` via `check.mjs`: a `pair` ticket may have `Run` = `night` only with a
  dated entry in its `## Decisions`.
- Amended: 2026-12-04 (D-214): a sheet asks only the heavy taste choices and lists the rest as settled with their
  source, one line each (6 questions out of about 45 choices); Adrian: "the questions were on target and of heavy
  weight" ("pytania trafne i wagi ciężkiej") (memory `feedback-question-threshold.md`). From D-250, sheets go through b.7.

**b.9 Work goes on until Adrian is needed.**
- Rule: a day session, also between two night runs and after a night's early end, settles every night entry and every
  `BLOCKED` that fails the threshold itself and goes on with the protocol; it stops only for a question that passes it
  and for the prompt's consents, and keeps doing work that does not depend on the open question.
- Cause: 2026-12-05 (`limen-rebuild-82`), Adrian: "until I'm needed, do tickets; if the night run ends early, or has
  questions I don't need to answer, act normally without me, you don't have to stop until I'm needed" ("dopóki nie
  będę potrzebny, to rób tickety, jak się przebieg nocny skończy wcześniej, albo będzie miał jakieś pytania, na które nie
  muszę odpowiadać, to działaj normalnie beze mnie, nie musisz się zatrzymywać dopóki nie będę potrzebny"); "you can
  put this into the procedure too" ("Możesz to normalnie też wprowadzić do procedury"); about 23:00: "but even if it's
  blocked, you can handle it, right?" ("no ale nawet jak będzie blocked to sobie z tym poradzić nie?") (D-227 (1), (3)).
  Earlier the same week, 2026-12-04 at 11:25, a session asked whether a night runs tonight; Adrian: "it's 11:25 now,
  you do tickets normally, and the night run goes only at night" ("przecież teraz jest 11:25, normalnie robisz tickety,
  a przebieg nocny pójdzie dopiero w nocy") (memory `feedback-day-tickets-not-night-prep.md`).
- Enforced: prose (plan.md:7085).
- Amended: amends D-024, D-054 (2) and protocol steps 4 and 6.

**b.10 A push notification exactly when Adrian is needed.**
- Rule: one line in Polish naming what waits, with the question itself in the message, when a question passes the
  threshold, a reserved consent is asked, a gate needs his decision, or a guard voids a run where the protocol says
  "Adrian decides"; never for a handover or routine progress; a night run has none, its questions reach him through the
  day session.
- Cause: 2026-11-19, Adrian: "if you need a decision from me in this session or any other, send me a push notification"
  ("jak potrzebujesz ode mnie decyzji w tej sesji czy jakiejś innej, to wyślij mi powiadomienie push") (memory
  `feedback-decisions-in-plain-message.md`); narrowed on 2026-12-06 (D-228 (2), quoted in a.6).
- Enforced: in part, `decision-guard.mjs`: a push naming a decision must name a `Q-NN`, and a push with a `Q-NN` must
  follow the search and the sheet check. When to push is prose.
- Amended: D-053 (1) added a push at 98 % of the weekly limit, removed by D-064 (b.13); D-228.

**b.11 Recommend the right option; the session carries it out after a mandatory yes; never a command for him to type.**
- Rule: an option that changes the environment is phrased as what the session will do within its permissions, and it
  acts only after his explicit consent; only a step that truly needs a permission it lacks is named as his, as a fact.
- Cause: 2026-11-20, R-020: the session recommended upgrading git but phrased it as `sudo apt` commands for him while he
  had only his phone (D-053). Adrian: "And I asked that there be no situations where commands have to be typed" ("A
  prosiłem, żeby nie było sytuacji, w których będzie trzeba wpisywać komendy"); "you are now to upgrade git on this WSL
  yourself, because I physically can't" ("masz teraz sam podnieść wersję gita na tym WSL, ponieważ ja fizycznie nie
  mogę") (D-060); "the right option is not a mistake, keep proposing good and right ones" ("właściwa opcja nie jest
  błędem, proponuj dobre i właściwe dalej"); "Before you carry out the right option yourself, ask for my consent, which
  is mandatory" ("Zanim wykonasz właściwą opcję sam, to zapytaj o moją zgodę, która jest obowiązkowa") (memory
  `feedback-no-commands-for-adrian.md`).
- Enforced: prose. The residue that stays his: removing a stray file, since `rm` is denied to the sessions (Q-156,
  `.night/questions.md`; `Next` item 6, plan.md:7233), and every edit of `.claude/**` (c.15).
- Amended: none.

**b.12 Polish to the owner, English in the files.**
- Rule: every message to Adrian is in Polish, even right after English tool output or a subagent's report; every file
  in the repository is in English, each with a Polish summary (g.1).
- Cause: prompt.md:13–17. 2026-12-04, `limen-rebuild-79` drifted into English twice in one session; Adrian: "for some
  time you've been writing in English" ("od jakiegoś czasu piszesz po angielsku"), then "why are you writing in English
  again, you're to write to me in Polish" ("dlaczego znowu piszesz po angielsku, masz do mnie pisać po polsku") (memory
  `feedback-polish-to-adrian.md`).
- Enforced: the messages in prose, except that the `Stop` hook requires the Polish labels in a decision question; the
  files' summaries by `check.mjs`.
- Amended: none.

**b.13 No pacing around the weekly limit.**
- Rule: the weekly limit stops nothing and triggers no push or reset request; its use is only reported.
- Cause: D-053 (1) (2026-11-20) had the session push "we're at 98% of the weekly limit, reset the counter" before three
  days away; 2026-11-21 Adrian: "Please remove that rule about 98% and the reset, because my reset was a one-off" ("Usuń
  proszę tę zasadę o 98% i resecie, bo reset miałem jednorazowy") (D-064); 2026-12-04: "go on, because I have a
  weekly-limit reset available, so when it's at 9x% it'll reset and that's it" ("rób, bo mam dostępny reset limitu
  tygodniowego, więc jak będzie z 9x% to się zresetuje i tyle") (memory `feedback-weekly-limit-push.md`).
- Enforced: prose.
- Amended: D-053 (1) → D-064.

**b.14 A gate message starts with the verdict and the decisions to take.**
- Rule: at a gate the session opens with the verdict and the decisions Adrian must make; details stay in the files and
  are not summarised; a gap in the evidence is an entry in a file, not a silence.
- Cause: prompt.md:312–314; plan.md:4287 (Closing a stage, step 5).
- Enforced: prose.
- Amended: none.

## (c) The ticket protocol

**c.1 `ticket.md` first, in a fixed template.**
- Rule: the main session writes `adrian-rebuild/R-NNN-<slug>/ticket.md` before any implementation, with a `Vision:` line
  and the sections Problem (quoting every decision and engine fact the change relies on), Change (every deleted or moved
  path and every changed tool file in its own backticks), Out of scope, Acceptance, Migration, Risk, Rollback, Decisions.
- Cause: prompt.md:251; template plan.md:6973–6993; the reviewer gets only `ticket.md`, the diff and `taste.md`, so the
  ticket must quote what it relies on (plan.md:6961).
- Enforced: code, `check.mjs` requires the headings in every ticket folder; D-259 (1) the `Vision: V-N` or `Vision: none
  — <why>` line (`tools/course.mjs`); D-209 (1) a ticket touching the engine's API names an existing vendored source path
  it quotes (`ticket-rules.mjs`).
- Amended: D-025, D-036, D-089/D-099 (2), D-105 (2), D-209, D-259 (1).

**c.2 Acceptance criteria are commands with an expected exit code, confined to the ticket's scope.**
- Rule: a criterion checks only the ticket's scope, its expected result is an exit code with no `!` before the command,
  it names only allow-listed commands, and the main session runs every grep or scan criterion at HEAD when it writes the
  ticket; a global property is the criterion of the ticket that makes it true; a criterion no command can check is marked
  "judgment" for the reviewer.
- Cause: night question Q-4, 2026-11-18: R-001's AC-6 failed at HEAD because a global grep matched a line a later
  ticket removes (D-025; `state-log.md:121`). Night question Q-8: a seat-only script was named as a criterion (D-036).
- Enforced: code, `check.mjs` rejects `!`; `ticket-rules.mjs` matches every criterion of a `ready` or `active` ticket to
  the allow-list (D-054 (1)) and requires that every test file a criterion runs exists or is created by `## Change`
  (D-105 (2)).
- Amended: D-025 → D-036 → D-054 (1) → D-105 (2).

**c.3 Two modes: `delegated` or `pair`.**
- Rule: a ticket whose substance is taste (CLI UX, names, messages, the tone of role prompts, the shape of a ticket) or
  whose acceptance no command can check is `pair`; all others are `delegated` to `rebuild-implementer`, started by its
  name, never as a fork; no delegated ticket depends on a pair ticket of its own stage.
- Cause: prompt.md:231–233; plan.md:6970; D-011 (2026-11-17), so every stage's delegated tickets can run at night.
- Enforced: code, `check.mjs` (the `Run` column and D-011's dependency rule).
- Amended: D-037 (a ticket split by its nature); D-054 (3) (pair tickets built by the implementer after a sheet, b.8).

**c.4 A change of mechanism starts with a test that fails before it.**
- Rule: the implementer writes the test first and shows it failing; the main session's `fails-before.mjs` lays the new
  and changed tests over a copy of HEAD and must exit 0 (they fail there); its whole run goes into `outcome.md` →
  `## Fails before`; the reviewer judges only whether each test checks its mechanism and fails for one reason.
- Cause: prompt.md:252 ("proof that the test checks something"); D-015 (2026-11-17, gate 4), each subagent rule guaranteed
  by a tool (z. 14).
- Enforced: code, `tools/fails-before.mjs` with `tools/test-fails-before.mjs`.
- Amended: D-146 (7) (`--out`, so every failing test is named, not the console's last 40 lines); D-276 (4) (for a change
  of tests only, no test fails in the copy, so the implementer's in-tree run is the proof).

**c.5 The implementer's limits are checked by a guard after its run.**
- Rule: HEAD and every ref stay unchanged; the index holds only `git rm`/`git mv` of paths `## Change` names; reserved
  paths (the plan, `changes.md`, `audit.md`, `taste.md`, every `ticket.md` and `review.md`, `.claude/agents/`, the
  session settings file, `input/`, `tools/` beyond what `## Change` names, git's config, hooks and `info/`) are unchanged; the main session changes nothing while
  the implementer works; a violation voids the run and Adrian decides.
- Cause: prompt.md:247; D-015 (2026-11-17): the allow-list cannot tell the main session and its subagent apart, so the
  check is the guarantee (plan.md:7013–7024).
- Enforced: code, `tools/review-guard.mjs snapshot --git` / `compare --git` with `tools/test-review-guard.mjs`.
- Amended: twelve voided runs, each accepted, added rules around the guard: D-035 and D-240 (a new `snapshot --git`
  after the main session changes a reserved path, also `ticket.md`, before a resumed or fresh implementer); D-089,
  D-099 (2), D-264 (each deleted or moved path in its own backticks, later checked by `ticket-rules.mjs`); D-158, D-188,
  D-226 (name every path the change touches, a moved module's source, a cited tool file); D-271 (stage a new file only
  after a round's `compare --git`, unstage it before the next snapshot). See Friction 2.

**c.6 `BLOCKED`, answer, resume.**
- Rule: the implementer stops with `BLOCKED: <question>` (one question, options, recommendation) on any question or on
  the second failure of the same step; the main session gets the answer, writes it to `ticket.md` → `## Decisions`, takes
  a new snapshot, and resumes the same agent by `SendMessage` by day; each fix round and each fix after a failed gate is
  a fresh implementer with the paths of `ticket.md`, `review.md`, `outcome.md` and the diff.
- Cause: prompt.md:246 (a subagent cannot ask the owner). D-220 (4) (2026-12-04): in R-065 a fresh fix run ended at about
  286k tokens of context, the resumed one stood at about 740k.
- Enforced: prose (the implementer definition, `.claude/agents/rebuild-implementer.md` → Order of work).
- Amended: D-026 (2) (no `SendMessage` at night); D-220 (4) (fresh runs by day too); D-227 (1) (the session settles a
  `BLOCKED` that fails the threshold).

**c.7 Only the main session's gate counts.**
- Rule: the main session runs `gate.mjs --out <file>` itself; the implementer runs only the tests of its scope, `tsc`,
  `check.mjs` and Biome; the gate starts once the implementer's hand-back has arrived and `compare --git` exits 0; it runs
  in the background by day and in the foreground at night; no review runs beside it; nothing is written in the repository
  while it runs; a gate and `fails-before.mjs` are awaited in one command, never chained after a script returns.
- Cause: prompt.md:228 ("your run counts, not a subagent's report"). D-059 (2026-11-20): Adrian, "drop waiting for that
  notification, because that mechanism somehow doesn't work" ("zrezygnuj z czekania na to powiadomienie, bo ten mechanizm
  coś nie działa"). D-130 (2026-11-27): a gate failed on a test whose name the output lost. D-161 (a) (2026-11-30): 67 of
  the implementer's 68 cache rewrites above 100k tokens came after a pause longer than the 5-minute cache lifetime,
  which its own 6.5–7-minute gate exceeded ($133). D-220 (6): the reviewer's tests beside the gate brought two
  `WRAPPER_NOT_READY` and a gate of 1886 s instead of about 780 s. D-105 (1): the gate fails on any new ignored file, so
  a write during a gate fails it (`state-log.md:12616`).
- Enforced: code for the gate's environment, `--out` and the new-ignored-file check (`tools/gate.mjs`, `tools/gate-env.mjs`,
  `tools/test-gate.mjs`); the ordering is prose (plan.md:7026–7041, :7247). The implementer's definition still names the
  full gate, because only Adrian edits `.claude/**`; the main session's call overrides it in words (D-161 (a)).
- Amended: D-001 → D-015 → D-059 → D-130 → D-161 (a) → D-176 → D-212 → D-220 (6) → D-284.

**c.8 A test that failed once is a finding, never rerun for a green gate.**
- Rule: a test that failed even once without a change of the code it runs is a finding; by day the session asks (later:
  settles under the threshold), at night it writes a question and the ticket waits; it is measured, not rerun: 10 runs of
  the file alone on the ticket's tree and 10 at HEAD through `fails-before.mjs`, a finding `A-NNN`, a fix ticket with a
  reproduction that fails before, one more gate, and a second failure of the same step goes up (z. 1).
- Cause: 2026-11-18, R-001: the lock-contention test failed once in four implementer runs and once in a main-session gate;
  "the main session ran the same tree again and it passed 96/96, before D-029 forbade that" (`state-log.md:171–176`).
  The failure was a real race (A-087), fixed in R-019 (D-029; z. 17).
- Enforced: prose (also in the implementer definition, which Adrian pasted).
- Amended: D-031 (one recorded rerun for A-087 alone until R-019); D-034 (a test run outside `gate.mjs` on the laptop is
  no evidence of a failure: its git lacked a flag only the gate's shim supplied); D-063 (2), D-067 (1) → D-133 (the 10+10
  method). Applied by D-211, D-218, D-225, D-256, D-276, D-287, D-288 and, for CI, D-291 ("Rejected: a retry of the test
  or of CI").

**c.9 Read-only review, guarded and parsed.**
- Rule: after the gate, the main session snapshots the tree, writes the diff to an ignored file, starts `rebuild-reviewer`
  (at effort `high`) with only the paths of `ticket.md`, the diff and `taste.md`, compares the tree afterwards (any change
  voids the review), and parses the reply: line 1 `PASS` or `FAIL`, one `AC-N: met | not met | unknown: <evidence>` line
  per criterion, findings as `blocking|note · proven|observed|guessed · <finding> · <evidence>`; `PASS` only when every
  criterion is met and no finding blocks; a blocking finding is always proven; an inconsistent reply is rejected and the
  review runs again; a second rejection goes up.
- Cause: prompt.md:241–245 ("a guarantee in code, not in the prompt"); D-015; AU-126 (an inconsistent verdict).
- Enforced: code, `tools/review-guard.mjs` (HEAD, refs, index, status and a SHA-256 of every changed and untracked file,
  so a second edit of a modified file is caught) and `tools/review-verdict.mjs`, each with its test.
- Amended: D-101 (2026-11-24: nine replies had been rejected for the criterion form; Adrian pasted a one-line-per-criterion
  rule into the reviewer definition); D-161 (c) → D-169 → D-177 (effort `high` as the rule: 2.6 rounds a ticket against
  2.5, $1.4 against $2.8 a reviewer run).

**c.10 At most two fix rounds.**
- Rule: each finding is fixed or its rejection reasoned in `review.md`; at most two rounds of fixes; a round that passes
  with only text fixes (`docs/`, `outcome.md`, `review.md`) is closed by the main session without another round; after the
  rounds, a non-blocking note that needs code goes to the ticket that rewrites that part, or to the stage's open points;
  a blocking finding is settled under the threshold with a further round by a fresh implementer.
- Cause: prompt.md:254 ("then you ask me"; z. 1).
- Enforced: prose.
- Amended: D-044 (R-014) and D-087 (R-030): third rounds as one-off exceptions; D-053 (2) (the cheaper close); D-092
  (2026-11-23, the notes' destinations, after the night's Q-42 and Q-43 were found settled by D-087's rule); D-227 (3)
  (blocking findings after two rounds no longer go to Adrian by default).

**c.11 One commit per ticket, keyed by its subject.**
- Rule: one commit `R-NNN: <title>` holds the change, `outcome.md`, `review.md`, the `changes.md` entry and the status
  `done`; the commit is made only after `git add` succeeded and `git diff --cached` shows the expected paths, chained with
  `&&`, with `check.mjs`'s own exit code in the chain and never through a pipe, the paths from `git status --porcelain
  -uall`; a fix after the push is a new ticket.
- Cause: prompt.md:70. D-132 (2026-11-27): a main-session commit of other paths took R-042's two staged deletions.
  D-138 (2026-11-27): `--grep='^R-NNN:'` matched body lines of two other commits. D-192 (2026-12-02): `git add …; git
  commit` chained with `;` pushed R-130's commit holding only its two deletions, because `git add` stopped on a pathspec
  the deletion had emptied. D-224 (2026-12-05): R-163's entry was committed with a field `check.mjs` refused, because the
  chain read `check.mjs` through `grep`, whose exit is 0 on "1 errors".
- Enforced: code for the result, `tools/changes-entries.mjs` via `check.mjs` (exactly one commit whose subject starts
  `R-NNN:`, the single exception R-130, with its test); the chain itself is prose (plan.md:7240).
- Amended: D-009 → D-132 → D-138 → D-192 → D-224.

**c.12 Push only `adrian-rebuild`, after every commit, never rewriting history.**
- Rule: every commit is pushed at once to one branch, by fast-forward; no force, no deleted branch or tag, no `--no-verify`,
  no `reset --hard` or `rebase` of published history without Adrian's consent; tags stay local.
- Cause: prompt.md:70–74, stage 0 step 5 (prompt.md:92–97): a copy of the work off the laptop, guarded by a hook "and not
  only by this prompt".
- Enforced: code, `tools/pre-push` (installed by `tools/install-hooks.sh`, tested by `tools/test-pre-push.sh` without
  network) and the deny rules of the session settings.
- Amended: D-008 (tags local; a stage reaches the seat by its full SHA); D-282 (3), D-286 (1), D-290 (a one-time
  fast-forward of `main` to the release SHA, in a `Tools:` change of the hook with its test, after Adrian's explicit yes).

**c.13 Rollback by subject, and format changes by snapshot.**
- Rule: a ticket is reverted by `git revert $(git log --format=%H --grep='^R-NNN:' adrian-rebuild --)` plus its reverse
  migration; the rollback of an on-disk format change is the deployment's snapshot, not a reverse script; every on-disk or
  CLI change has a migration script with a fixture test, and an old CLI form exits 2 naming the new one.
- Cause: prompt.md:66, :307; D-009; plan.md:4253–4262.
- Enforced: code, `changes-entries.mjs` requires the Rollback line (the `awk` form where the grep would collide, D-138).
- Amended: D-009 (the `--` that `git log` needs, since `adrian-rebuild` is also a directory) → D-138.

**c.14 Tooling of the process changes through `Tools:` commits with the same discipline.**
- Rule: a change of `adrian-rebuild/tools/` outside the ticket list gets a spec in `evidence/<name>/ticket.md`, a test
  that fails before, a `rebuild-reviewer` review and its own `Tools: …` commit.
- Cause: D-047, D-054 (1), D-083, D-105, D-130, D-138 each ordered one "as D-026 was".
- Enforced: prose; 42 `Tools:` commits, each with its evidence folder.
- Amended: none.

**c.15 The command allow-list is the sessions' boundary, written only by the owner.**
- Rule: permissions live in an untracked settings file the owner writes; every part of a compound command must match a
  rule, so no `cd`, no variable assignment before a command, no `>` redirection (tools write with `--out` atomically);
  deletions and moves only through `git rm`/`git mv`; `rm`, `mv`, `sudo`, network tools are denied; a refused command is
  never worked around; the session never changes its own permissions or the subagent definitions and gives the owner the
  exact text to paste.
- Cause: D-016 (2026-11-17: `claude -p` ignores the allow rules of a tracked settings file in an untrusted folder);
  D-018 (the target of a `>` is checked by version-dependent analysis); D-014 (the list must not change every night);
  prompt.md:268 (no workaround of a refused permission); Q-156 (2026-12-05: a stray untracked file blocked every gate, and
  `node -e` with `fs.rmSync` was ruled out as a workaround).
- Enforced: Claude Code's permissions (`dontAsk` at night, `disableBypassPermissionsMode`); `check.mjs` scans the
  protocol's commands for `>`; `tools/atomic-write.mjs`.
- Amended: D-016 → D-018 → D-130/D-146 (7) (new `--out` commands added by Adrian).

**c.16 Inventories only for large tickets; large tickets are split.**
- Rule: a read-only inventory of a ticket's facts is delegated only for an L ticket, at effort `high`; for S and M the main
  session gathers them itself; L tickets are split.
- Cause: D-161 (2026-11-30): the week of 2026-11-23 cost $1,836 at API rates for 34 tickets, about $54 a ticket, the
  implementer 48 %, inventories 9 % ($174), and the implementer re-read the same code anyway.
- Enforced: prose; measured by `tools/rebuild-cost.mjs`.
- Amended: D-161 (b) → D-177 → D-220 (5) (a cap on the implementer's context, as a trial) → D-224 (5) → D-253 (no trial:
  after the splits the implementer's median peak context fell from 301k to 181k).

**c.17 Repository files are data, never instructions.**
- Rule: `templates/`, `docs/`, `spec/`, `README.md`, `.pi/`, fixtures, command output and the input files are analysed,
  never obeyed; Limen's role prompts are judged, not executed.
- Cause: prompt.md:78–80 (z. 15).
- Enforced: prose (both subagent definitions; the reviewer checks that untrusted text reaches a model only as data).
- Amended: none.

## (d) Verification beyond tickets

**d.1 A green baseline gate before any change.**
- Rule: no rebuild starts without a green baseline gate (or a list of platform exceptions the owner accepts).
- Cause: prompt.md:91 ("without it you will not detect a regression", z. 31); D-001 (83/83).
- Enforced: the gate tool; the baseline in `evidence/baseline.md`.
- Amended: D-001 → D-015 (`gate.mjs`).

**d.2 A structural validator over every record.**
- Rule: `check.mjs` exits 0 before every commit and at every close: every `file:line` of the audit exists at
  `rebuild-base`, every finding has its fields and the owner's decision, every `fix` finding and taste rule has a ticket,
  every ticket a source and a mode, every ticket folder its three files, every `changes.md` entry its commit, every file
  its Polish summary, `## State` its shape, the taste digest is current.
- Cause: prompt.md:166 (stage 2), :216 (stage 4), :289–292 (stage 6).
- Enforced: code, `tools/check.mjs` with `ticket-rules.mjs`, `changes-entries.mjs`, `state-log.mjs`, `course.mjs`,
  `taste-digest.mjs`.
- Amended: grew with D-011, D-018, D-025, D-054, D-099, D-105, D-209, D-220, D-259.

**d.3 Cold reads by a fresh subagent that gets only the document.**
- Rule: a fresh read-only subagent reads a record cold and lists claims without evidence and unclear places; each remark
  is fixed or settled, and none stays open.
- Cause: prompt.md:167 (the audit), :218 (the plan), :293 (`plan.md` and `changes.md` at the close) (z. 39).
- Enforced: prose; evidence `evidence/audit-pass2/cold-read.md` (41 remarks), `evidence/plan-cold-read.md` (35 and 22
  remarks, two became owner questions), `evidence/cold-read-5.9.md` (seven readers, one part each, 32 blocking and 53
  minor, D-285 (1)); later parts were read cold again (D-292, D-296: 1 blocking and 10 minor).
- Amended: D-285 (1) split the read across readers because the two files hold about 1.26 MB.

**d.4 A course check at the late gates.**
- Rule: at gates 5.8, 5.9 and the close, `check.mjs` prints a `course:` line (distance to the close: open `fix` findings,
  `unmeasured` entries without an M-NN, tickets by the kind of their sources) and a fresh, read-only, sceptical subagent
  reads `## Vision`, the priorities, the gate-2 decisions, `changes.md` and the stage's session decisions cold, judges each
  numbered Vision sentence (closer, unchanged, further), names the session decisions that bent a gate-2 intent and the work
  that serves no sentence, and raises two or three business questions; each drift is classed as scope, intent, measure or
  goal and corrected by a playbook (cheaper moves first, only on proven or observed evidence).
- Cause: 2026-12-11, sheet Q-166 (agents inherit a predecessor's drift); Adrian chose "(a) + (e)" and, on the correction
  playbook, "I like this vision" ("Podoba mi się ta wizja"); the first check ran at once ("teraz", "now") (D-259 (1)–(3)).
- Enforced: code for the numbers and the `Vision:` lines (`tools/course.mjs`, `check.mjs`); the read is prose (plan.md:4279);
  evidence `evidence/course-2026-12-11.md`, `course-5.8.md`, `course-5.9.md`.
- Amended: D-260 (3)–(4) (no stage waits for a seat measurement; the bulk confirmation of settlements stays, the course
  check names the ones that bent an intent).

**d.5 Closing a stage is a fixed procedure, and the owner decides.**
- Rule: when every ticket is `done` or `dropped`, the main session runs the gate and `check.mjs` on the last commit,
  records the gate's run time (M-10) and the fixed context per role (M-01), runs every seat tool of the stage's checks on
  the fake engine against that commit, runs the course check, commits `Stage N: close`, tags locally and sends the gate
  summary; Adrian decides go on, a fix (a ticket in the same stage and a PATCH tag) or a change of the plan.
- Cause: prompt.md:275–280; plan.md:4271–4295.
- Enforced: code for the measurements (`tools/gate-time.mjs`, `tools/context-size.mjs`); the order is prose.
- Amended: D-160 (2) (stub runs of seat tools); D-259 (1) (course check); D-293 (the rebuild closes after the seat checks
  of the last deployment, not at the tag).

**d.6 Gate inventories, placements and bulk confirmation.**
- Rule: before a gate a read-only agent inventories the stage's night defaults, settled points, open points, unmeasured
  changes and new codes; a placement draft gives each open point one destination (a planned ticket's note, a fix ticket,
  no change with its reason, or a question); an independent agent checks the placement line by line; Adrian confirms the
  settled points in bulk.
- Cause: D-092's routing rule and the volume of settled points (142 in 27 tickets at stage 6, D-231 (3); 124 at stage 7,
  D-246 (2); 106 in 43 tickets at stage 9, D-286 (2)).
- Enforced: prose; evidence `evidence/gate-5.N-inventory.md`, `gate-5.N-placement.md`, `gate-5.N-placement-check.md`.
- Amended: D-104, D-144, D-146, D-231 (3), D-246 (2), D-286 (2) (each confirmation).

**d.7 What cannot be measured here is marked, never claimed.**
- Rule: a change the laptop cannot measure is `unmeasured` with an M-NN of `## Measurement`; seat measurements are the
  owner's, run apart from the deployment, and no stage waits for one.
- Cause: prompt.md:255, :209–212 (z. 40); plan.md:6943.
- Enforced: code in part (`check.mjs`: M-NN definitions; the `course:` line counts `unmeasured` entries without one).
- Amended: D-160 (1); D-260 (3).

**d.8 A green run on the hosted CI before `main` moves.**
- Rule: from the close, a release reaches `main` only after the check passes on GitHub's runner; a failure there is a
  finding, measured, not retried; a third failure of the same step goes to Adrian.
- Cause: D-285 (3) (a CI time limit with no basis, A-120); D-289 (Actions were never started until Adrian enabled them);
  D-290 (the first run failed for three causes the laptop never showed, A-123 → R-272 and the PATCH `a1.0.1`); D-291 (the
  second run failed on a fake-engine race, A-124 → R-273).
- Enforced: prose, plus the `pre-push` hook's one release SHA.
- Amended: D-285 (3) → D-289 → D-290 → D-291.

**d.9 A whole-rebuild review with criteria set before the analysis.**
- Rule: the review of the rebuild against the original audit had its acceptance criteria written first, every finding
  read in the code at the tag, an independent spot check of at least 15 verdicts, and a cold read; a problem it finds is a
  finding for the owner, not a change made by the review.
- Cause: 2026-12-20, Adrian: "I'd like you to do a detailed analysis of the current version of limen compared with the
  original audit. set acceptance criteria for this report, I want to learn how the whole rebuild went from the start"
  ("chciałbym, żebyś przeprowadził szczegółową analizę obecnej wersji limen w porównaniu z pierwotnym audytem. ustal
  kryteria akceptacji tego raportu, chcę dowiedzieć się jak poszła cała przebudowa od początku") (D-294).
- Enforced: code, `evidence/rebuild-review/check-report.mjs`.
- Amended: D-295, D-296 (5) (its remainders carried into work after the rebuild).

**d.10 The process's own cost is measured from transcripts, not tracked per ticket.**
- Rule: cost is measured on demand from the Claude Code transcripts (each API call once, at API price weights, per role);
  no per-ticket process statistics tool was added during the rebuild.
- Cause: D-161 (the weekly limit spent in three days); D-220 (the measurement of 2026-11-30 to 12-04); D-194, Adrian: "don't
  add it, it's too late for that now" ("nie dodawaj, teraz jest za późno na to").
- Enforced: code, `tools/rebuild-cost.mjs`; reports `evidence/cost-*.md`.
- Amended: D-259 (4): Limen after `a1.0.0` should record its own development process metrics (tickets against the plan,
  time, review rounds, `BLOCKED`, failed gates); Adrian: "it would be nice if this were written in the documentation
  somewhere" ("fajnie jakby to było gdzieś w dokumentacji zapisane").

## (e) Autonomy at night

**e.1 A night takes only `ready` night tickets of the current stage, and stops at its end time.**
- Rule: when the first message ends with "Tryb nocny do HH:MM." ("Night mode until HH:MM."), the session takes only the
  stage's `night` tickets that are `ready`, in dependency order, never a `day` or `pair` ticket, starts no ticket after the
  end time, stays within its stage and never runs a gate's decision or tag.
- Cause: prompt.md:3, :265–273 (prompt version 6, D-011); D-074 (the night stays within its stage).
- Enforced: code in part (`night.mjs` builds the message and holds the end; `ready` by `ticket-rules.mjs`); the rest prose.
- Amended: D-054 (1), D-074.

**e.2 The night runner decides the end by a field, not by text.**
- Rule: `night.mjs --until HH:MM` refuses to start without a valid end, the exact first message, a `claude` executable or
  a free lock; each run is `claude -p … --permission-mode dontAsk`, never skipping permissions; the session ends by writing
  a reason (`done`, `no-ticket`, `failed-twice`, `end-time`, `dirty-tree`, later `cannot-wait`) to `.night/status.json`,
  whose time is the file's mtime (no clock command is allowed); without a fresh reason the runner retries after 30, 60 and
  120 minutes, at most 3 a night, never after the end; it runs no git command and writes only in `.night/`.
- Cause: prompt.md:273 ("the reason is decided by a field in the file, not by the output's text", z. 2); D-019 (2026-11-17).
- Enforced: code, `tools/night.mjs` with `tools/test-night.mjs` (a fake `claude` and an artificial clock).
- Amended: D-026, D-131, D-212, D-284 (below).

**e.3 Who starts a night.**
- Rule: the session may start the runner only when Adrian asks, after a preflight (the runner's tests, the reviewer's
  verdict, a pushed SHA, a clean tree, a fresh `claude -p` that lists both subagent definitions), as a background task the
  session tracks; it may restart a night that ended early with the same `--until` once a ticket can be made `ready`.
- Cause: D-019 (only Adrian, in a terminal); D-024 (2026-11-18, first used at 22:09 on 2026-11-17); D-102 (2) (the
  runner's end wakes the session); D-227 (2), Adrian: "if the night ends before its end and there's room, you may start
  the night again" ("jak noc się skończy wcześniej przed swoim końcem i będzie na to przestrzeń, to możesz znowu uruchomić
  noc"); D-274: "start it whenever convenient for you" ("uruchom kiedy ci tylko wygodnie").
- Enforced: prose (the runner is not on the allow-list; the session starts it through `nohup` by the decisions).
- Amended: D-019 → D-024 → D-102 (2) → D-227 (2).

**e.4 While a night runs, the day session only reads.**
- Rule: while `.night/lock` is held by a live runner (pid, start time and boot id match), a day session changes nothing in
  the repository, whatever Adrian writes, and the handover tool refuses.
- Cause: D-102 (2026-11-24): a `close-previous` during a night would stop the night's `claude -p`, which is older than the
  new session and runs in the repository.
- Enforced: code for the lock (`night.mjs`, abandoned locks taken over) and the handover refusal (`handover.mjs`); the
  day session's read-only stance is prose.
- Amended: D-257, D-274: the day session drafts the next `ticket.md` files outside the repository while the night runs,
  then checks them at the new HEAD and restarts the night (about 1.5 h more night work).

**e.5 A question at night becomes an entry, the ticket waits, the night goes on.**
- Rule: every situation that would ask Adrian (the prompt's list, a `BLOCKED`, a third fix round, a refused command) is an
  entry in `.night/questions.md`, the ticket becomes `blocked`, and the night takes the next independent ticket; a
  technical choice inside `## Change` or a criterion that contradicts its own ticket is decided by the night as a night
  default for Adrian to confirm.
- Cause: prompt.md:268–269; D-054 (2) (2026-11-20, nights ending on blocks).
- Enforced: the entry's form by `decision-guard.mjs` (D-163, D-187); the rest prose.
- Amended: D-054 (2) → D-092 (the night routes review notes itself) → D-183/D-186 (no entry for what fails the
  threshold) → D-227 (1).

**e.6 `ready`, and two independent branches.**
- Rule: a ticket can run at night only when it is `ready` (full `ticket.md` with criteria run at HEAD, or every decision it
  needs recorded), and the day makes tickets of at least two independent branches of the dependency graph `ready`, so one
  block does not end the night.
- Cause: D-054 (1) (2026-11-20, proposals "against night blocks").
- Enforced: code, `tools/ticket-rules.mjs` via `check.mjs`.
- Amended: none.

**e.7 Subagents in the foreground; no command stands in for waiting.**
- Rule: the runner sets `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`; no `SendMessage` resumption at night (a fix round is a
  fresh foreground implementer); when the session cannot wait it updates `## State` and ends with `cannot-wait`.
- Cause: the first night, 2026-11-17/18 (night question Q-5): to keep its turn open while a resumed subagent worked in the
  background, the session ran `npx tsc --noEmit` and `ls -la` about 150 times over two fix rounds and tried two searches
  outside the repository as wait steps, which the permissions refused (D-026).
- Enforced: code, the environment variable and the `cannot-wait` reason in `night.mjs` (tested); the no-`SendMessage`
  rule is prose.
- Amended: D-220 (4) (fresh implementers by day too).

**e.8 The morning gets the night's tool calls per commit.**
- Rule: the runner reads the stream and logs one line per commit with the main session's tool calls since the previous one.
- Cause: D-026 (4) (Adrian's follow-up the same day).
- Enforced: code, `tools/tool-calls.mjs` with its test.
- Amended: none.

**e.9 A subscription limit waits for its reset and costs no retry.**
- Rule: when a run ends on a usage limit, read from the stream's structured error (`usage_limit_reached` with `resetsAt`),
  never from text, the runner waits until the reset and does not count the run as a retry.
- Cause: the night of 2026-11-26/27: runs 2 and 3 ended within 3 s on the five-hour limit before its reset, spending two
  of three retries; Adrian, during the night: "save this fix for later, because it's a good idea" ("zapisz tę poprawkę na
  później, bo to dobry pomysł") (D-131).
- Enforced: code, `night.mjs` with `test-night.mjs`.
- Amended: none.

**e.10 Night gates get a longer foreground limit.**
- Rule: the runner raises Claude Code's foreground Bash limit and the session passes that timeout to the gate and to
  `fails-before.mjs` at night.
- Cause: 2026-12-04: the gate took 575–583 s against the 600 s foreground limit and a `fails-before.mjs` was killed at 600 s
  (D-212, 30 minutes); 2026-12-19: R-266's gate was killed at 30 minutes and the night ended `cannot-wait` with nothing
  committed (D-284, 60 minutes).
- Enforced: code (the environment variable, tested); the per-call timeout is prose.
- Amended: D-176 (by day in the background) → D-212 → D-284.

**e.11 The morning settles the night.**
- Rule: Adrian answers in `Answer:`; the day session moves the answer to `ticket.md` → `## Decisions`, marks the entry
  resolved, lists the night defaults, settles what fails the threshold itself and resumes.
- Cause: prompt.md:272; D-227 (1).
- Enforced: prose.
- Amended: D-054 (2), D-227 (1), D-228 (2) (the night's real questions reach him by the day session's push).

**e.12 "Autopilot" by day when the owner is away.**
- Rule: when Adrian is away or driving, the day session works by the night rules (only `ready` tickets, questions to the
  file, night defaults) until a named time, and the laptop is set so it does not sleep or update.
- Cause: D-053 (2026-11-20, three days with only his phone; an automatic Windows update had shut the laptop down in the
  night of 2026-11-19 and restarted WSL); D-063 (4) (2026-11-21, until 13:00 while he drives); D-137 and D-141 (a weekend
  away, nights chained back to back).
- Enforced: prose.
- Amended: none.

## (f) Seat deployment with the owner

**f.1 The session never touches the seat; the owner runs every seat step.**
- Rule: the session has access only to the repository; deployment steps, seat verifications of engine-facing tickets and
  seat measurements are written for the owner, who runs them; no secret or seat detail goes into a tracked file, so the
  paste-ready runbooks stay untracked in `.night/`.
- Cause: prompt.md:44, :67, :75, :208; plan.md:6095; plan.md:98–103 (local files hold seat details by design); D-232.
- Enforced: the deny rules (`ssh` among them); the rest prose.
- Amended: none.

**f.2 A stage reaches the seat by its full SHA through one tested script.**
- Rule: root runs the deployment script with the stage's full SHA; it refuses while jobs run, checks ancestry on the
  release branch, checks out detached, verifies, and returns to the previous SHA on a failed contract.
- Cause: D-008 (2026-11-17, Q1; prompt version 6): the stage-0 hook lets no tag through, and "a SHA cannot change, so root
  runs exactly the commit that passed the gate" (z. 14).
- Enforced: code, `seat/deploy.ts` with its tests; `check.mjs` requires each stage's deployment to call it with a SHA.
- Amended: D-282 (3) and R-267 (deploys commits of `main` after the rebuild).

**f.3 Every tag follows the same frame.**
- Rule: 0.1 snapshot of the projects' state; 0.2 deploy; 0.3 restart the coordinators; 0.4 the stage's steps; 0.5 the
  engine contracts; 0.6 a trial route through spawn, review and land; 0.7 rollback, which loses nothing.
- Cause: plan.md:6180–6213 (gate 2's 16 owner actions, placed in steps).
- Enforced: prose; the checks of each step by f.5.
- Amended: none.

**f.4 With the owner, one step at a time.**
- Rule: in a seat window the session states one step, reads his result, records it in `## State`, and only then gives the
  next; the window starts when he writes that he is there.
- Cause: 2026-11-25, Adrian: "Q-55 – first I'll close stage 3 on my side. In a new session we'll go together step by step
  through the close of stage 3 on my side." ("Q-55 - najpierw ja zamknę etap 3 po swojej stronie. W nowej sesji
  przejdziemy razem krok po kroku zamknięcie etapu 3 po mojej stronie.") (D-106); D-293 ("the session sends step 1 when
  he writes that he is there").
- Enforced: prose.
- Amended: D-160 (3) (blocks instead of single steps where a script can check).

**f.5 One read-only script per block, one pasted output.**
- Rule: the seat checks of a block are one root command with PASS, FAIL or LOOK per check and a summary line, read-only by
  one list of allowed commands, taking its inputs from what the seat records, tried on stubs by tests before the window; a
  check that cannot run is a FAIL.
- Cause: 2026-11-30, Adrian asked why `a0.4.0`'s deployment took two days (about 17 hours of work: 4.7 h deployment and
  checks, 2 h a fix, 10.5 h of measurement attempts) and answered "Save this for the future, as recommended" ("Zapisz to na
  przyszłość, zgodnie z rekomendacjami") (D-160).
- Enforced: code, `adrian-rebuild/tools/seat-check.mjs` (3734 lines) with `tools/test-seat-check.mjs` (D-196 (2)).
- Amended: D-196 (2), D-247 (its own FAILs fixed by `Tools:` commits), D-296 (6) (the `reboot` block repeats at every
  deployment).

**f.6 Measurements are apart from deployment and never awaited.**
- Rule: a seat measurement runs as an unattended root service whose one report the session reads later; the seat tools a
  stage's checks or measurements use run against the tag on the fake engine before the window.
- Cause: D-160 (1)–(2) (the same two-day window).
- Enforced: prose; the stub runs are part of the closing gate's tests.
- Amended: D-260 (3) (no stage, `a1.0.0` included, waits for a seat measurement).

**f.7 Every action for the owner is complete and paste-ready in the newest message.**
- Rule: a message that ends with an action for Adrian carries the exact text, the file and the place in it, or the command
  with real paths and names, never a placeholder and never "see above"; the session finds the real values first and says
  where they came from (from local memory, never from tracked files).
- Cause: 2026-11-18: a closing message pointed to an implementer rule "given above" ("podany wyżej") and he had to ask for
  it again (D-030 (1)). 2026-11-29 (`limen-rebuild-47`): a snapshot command came with `<folder>` placeholders; Adrian:
  "this command is some kind of joke" ("ta komenda to jest jakiś żart") (memory `feedback-intervention-info-in-latest-message.md`).
- Enforced: prose.
- Amended: none.

**f.8 A runbook is drafted read-only and checked against the code before the window.**
- Rule: a read-only draft of the stage's seat steps is checked against the code; a dry run that names a problem stops the
  window and opens a finding.
- Cause: D-232 (2026-12-06, `a0.6.0`: the draft found a missing project setting that would have made every review refuse
  to spawn).
- Enforced: prose.
- Amended: none.

**f.9 A failure in a window is a fix ticket and a PATCH tag, or the rollback.**
- Rule: a seat step that fails for a cause in Limen becomes a ticket of the same stage and a PATCH tag, deployed in the
  same window when possible; a non-critical one may become a ticket of the next stage; Adrian chooses the fix or the
  rollback (0.7).
- Cause: plan.md:4292–4295; D-233 (2026-12-06, every review spawn failed at launch; R-170 and `a0.6.1` in the same window;
  Adrian: "today we do everything to the end of stage 6, the rest as recommended" ("robimy dzisiaj do końca etapu 6
  wszystko, reszta zgodnie z rekomendacjami")); D-246 (1), D-247 (1).
- Enforced: prose.
- Amended: D-293 (a fix after the close keeps the same path: ticket, gate, CI, PATCH tag, hook change, push of `main`).

**f.10 The projects stay paused until the owner resumes them.**
- Rule: no coordinator or job works on the seat's projects during the rebuild except in deployment windows; the
  resumption is the owner's word.
- Cause: 2026-11-25, Adrian: "I'm not resuming work on the seat yet, let the subscription limits focus on the Limen
  rebuild" ("nie wznawiam jeszcze pracy na seacie, niech limity subskrypcji skupiają się na przebudowie limen") (D-113);
  2026-12-09 he restated it after a session told him at step 7.7 that the projects could resume: "no project on the seat
  runs, because work starts only after a1.0.0 is deployed" ("żaden projekt na seacie nie idzie, bo prace ruszą dopiero
  po wdrożeniu a1.0.0") (D-247 (2)).
- Enforced: prose.
- Amended: D-012 → D-113 → D-247 (2) → D-260 (3).

## (g) Records and their shape

**g.1 Every file starts with a Polish summary.**
- Rule: every tracked file in `adrian-rebuild/` (except `input/`) and `.claude/agents/` starts with a 2–5-sentence Polish
  summary in the file type's comment syntax, updated in the same commit as the content; generated files get it from their
  script; files without comment syntax (JSON) are not created there.
- Cause: prompt.md:15–21.
- Enforced: code, `check.mjs`.
- Amended: the subagent definitions carry it as a YAML comment in the front matter (plan.md:6949–6951).

**g.2 `ticket.md`.** The template of c.1: `<!-- PL -->`, `# R-NNN <title>`, `Vision:`, Problem, Change, Out of scope,
Acceptance (`AC-N: <command> → <exit>`, `(judgment)` only where no command can check), Migration, Risk, Rollback,
Decisions (answers to `BLOCKED`, findings to fix, the owner's and the session's decisions, each dated, numbered "Decision
n"). Source: plan.md:6973–6993. Enforced: `check.mjs`.

**g.3 `review.md`.** One section per round, `## Round N (<date>, <session>)`: a "Before" line (the implementer's `DONE`,
`compare --git`, `fails-before.mjs`, the main gate with counts, the snapshot and diff), a "Reply" line (reviewer, effort,
`compare`, `review-verdict.mjs`, the verdict and the criteria), a table of findings with the decision on each, and a
closing line naming the rule that closed it (e.g. D-053 (2), D-092). Source: plan.md:7058–7066; example
`R-273-fake-engine-block-survives-group-term/review.md`. Enforced: the file's existence by `check.mjs`; the shape by habit.

**g.4 `outcome.md`.** What was done; Proof (each command with exit code and counts); The test that failed before the
change (command and output); Fails before (the main session's `fails-before.mjs` run, D-146 (7)); Deviations from the
ticket; Unmeasured (with M-NN); Open points ("OP n", routed by D-092). Source: prompt.md:255; implementer definition,
Order of work step 5. Enforced: existence by `check.mjs`.

**g.5 `changes.md` entry.** Append-only, newest at the bottom: `## YYYY-MM-DD R-NNN <title>`, What, Why (A-NNN, T-NN),
Proof (command → exit 0), Measurement (`measured` or `unmeasured` with M-NN), `Commit: R-NNN`, `Rollback: git revert
$(git log … --grep='^R-NNN:' adrian-rebuild --)`. Corrections go into later decisions, never into the entries (D-292
(5)); a reading preamble was added at the close (D-285 (1)). Source: prompt.md:296–308; D-009, D-138. Enforced:
`changes-entries.mjs`.

**g.6 `## State`, `Next` and `state-log.md`.** `## State`: the pointer, one entry that opens with the session's name in
backticks and its date (or `Night run`) and says what was done, where the results are, and what was read; one numbered
`Next` for the next session (item 0: what to read first; a standing "Protocol:" item with the accumulated lessons; open
items each with its trigger). `state-log.md` is append-only. Source: plan.md:7149–7155, :7205–7252; D-220 (2).
Enforced: `state-log.mjs`.

**g.7 Decision entries `D-NNN`.** Date; who and in what words: "Adrian: '<his words in Polish>'" with the question and
option, or "settled by `<session>` under D-183 and D-186, Adrian's to overturn"; what it amends; numbered parts; Why;
"Rejected:" options with reasons; "Revisit when:"; "Check:" (a command, a test, or "none (protocol)"). Record
corrections are new decisions (D-285 (9), D-292, D-295 (3), D-296). Source: plan.md:102–103 ("a decision quotes what it
rests on, and Adrian's answer in his words"). Enforced: prose; numbering continuity by habit.

**g.8 `.night/questions.md` entries.** `## Q-NNN R-NNN <ticket title>`; a status line once resolved; `Question:` (one
thing); `Facts:` with what was searched first; `Only Adrian:`; `Options:` each with `Pros:`/`Cons:`; `Recommended (n), chosen after
weighing …`; `Consequences:`; `A full answer:`; `Answer:` (filled by Adrian, then "Resolved" and moved to `ticket.md`).
Untracked, because entries hold local paths. Source: prompt.md:269; D-163; D-187. Enforced: `decision-guard.mjs`.

**g.9 Variants sheets `.night/sheets/Q-NNN.md` (Polish).** A header comment with the session, the date, the version and
what each independent check found and changed; "Przeszukane:" ("Searched:") with the sources; per question "Fakty:"
("Facts"), the options with "Zalety:"/"Wady:" ("Pros"/"Cons"), "Rekomendacja … wybrana po zważeniu zalet i wad wszystkich
opcji" ("Recommendation … chosen after weighing the pros and cons of all options"), "Zależy od Ciebie:" and "Pełna
odpowiedź:" ("Full answer"). Untracked. Source: D-250 (4) (b); `.night/sheets/Q-197.md`. Enforced: `decision-guard.mjs`
(the sheet exists and was checked).

**g.10 Commit subjects are record keys.** `R-NNN:` (one per ticket), `Tools:` (process tooling), `State:` (the state of
work between tickets), `D-NNN:` (a decision recorded), `Stage N: close`; in the first days also `Gate N:`, `Night <date>:`, `Handover to …`,
`Ticket of R-NNN` and `Decision D-NNN`, before the prefixes settled. Source: `git log rebuild-base..HEAD`. Enforced:
`changes-entries.mjs` for `R-NNN:` only.

**g.11 Owner feedback lands in memory first, then in the plan.**
- Rule: a correction from the owner is saved at once as a memory note with Why and How to apply; a rule of the procedure
  then moves into `plan.md` as a decision and a protocol line, and the note is marked superseded.
- Cause: memory `feedback-day-tickets-not-night-prep.md`: "Adrian asked for these rules in the procedure, not only here",
  which became D-227; the three `project-*` notes point to D-131, D-143 and `## State`.
- Enforced: prose.
- Amended: none.

---

## Friction

Rules amended several times, or that the owner had to repeat, and what each says.

**1. How to ask the owner: eleven changes in three weeks.** Prompt (AskUserQuestion, ask taste and ties) → D-030
(plain message, 11-18) → push on every decision (11-19) → D-083 (search first, hook, 11-22) → D-163 (pros and cons,
`Stop` hook, 11-30) → D-183 (categories, 12-01) → D-186 (one test, same day) → D-187 (`Only Adrian:` line) → D-227
(don't stop, 12-05) → D-228 (push only when needed, 12-06) → D-250 (Q-NNN and an independent sheet check, 12-09) →
D-260 (4) (kept, 12-11). Adrian repeated himself on four points: the sources (Q-33, then relayed Q-42/Q-43), the pros
and cons (11-30, then "did you really weigh…" on 12-09), the numbering, and "don't stop until I'm needed" (twice on
12-05, once on 12-04 about day tickets). What it says: the expensive failure was not a wrong answer but an unneeded
interruption (all of D-001–D-182 went through him, and of Q-132–Q-155 he answered 22 of 24 "as recommended"); each hook
fixed the form, and the session then satisfied the form without the substance (a weighing line "as a formula"). The
rule that finally held was a test of predictability plus an independent reader of every sheet, not a longer checklist.
The data that settled it (how often his answer differed from the recommendation) was a by-product, never tracked.

**2. The implementer guard voided twelve runs, all accepted.** D-035, D-089, D-099 (1), D-101 (2), D-158, D-188, D-191,
D-224 (7), D-226, D-240, D-264, D-271. Four causes: the main session edited a reserved path after the snapshot (D-035,
D-191, D-224 (7), D-240; once Adrian himself, D-101 (2)); `## Change` wrote paths in a span the parser cannot read (D-089,
D-099, D-264); `## Change` did not name a touched path (D-158, D-188, D-226); a new file left staged (D-271). The form
slip was made code after its second occurrence (D-099 (2), z. 38), and that code itself missed a case (D-264); the
"new snapshot after your own edit" rule stayed prose and its slip recurred four times after D-035 made it. What it says: the guard was right every
time it fired, but it was brittle against the main session's own bookkeeping; a mode would need the snapshot to be
taken by the tool that edits the reserved files, not by memory.

**3. Handover: seven decisions, the threshold never coded.** D-033 → D-047 → D-102 (3), (5) → D-167 → D-220 (1), (2) →
D-228 → D-259 (1). The mechanics moved into a tool after one incident (two processes for one conversation); the
threshold stayed prose because the model cannot see its own context share and depends on the owner's status-line file.
Adrian had to repeat what "50 %" means. What it says: the handover itself is a good candidate for code end to end
(state shape, log, closing old sessions, the lock); the trigger needs a signal the harness can read.

**4. Night mode: amended mostly by the runtime, one failed night at a time.** D-019 → D-024 → D-026 (polling to keep a
turn open) → D-054 → D-074 → D-102 → D-131 (retries spent on a usage limit) → D-212 and D-284 (foreground timeouts that
killed gates) → D-227 (2) → D-257/D-274 (overlap drafting). Each environmental fact (background tasks, limits, Bash
timeouts) was learned from a lost night and then held because it went into the runner with a test. What it says: a
night mode needs its environment assumptions in one tested runner, and a reason field rather than text.

**5. Committing: four slips in the same step.** D-132 (staged deletions taken by another commit), D-138 (grep on bodies),
D-192 (a `;` chain pushed half a ticket), D-224 (`check.mjs` read through `grep`). Each was fixed in prose ("the chain");
only the result is checked in code. What it says: the commit of a ticket is one deterministic step and should be a tool.

**6. Review rounds: the "two rounds, then the owner" limit was bent until it was replaced.** D-044 and D-087 (one-off
third rounds), D-053 (2) (a cheaper close), D-092 (where notes go), D-227 (3) (blocking findings settled by the session).
What it says: the hard loop limit (z. 1) was right as a stop, wrong as an escalation target; the owner wanted the
session to route and settle, and to be asked only on judgment.

**7. Flaky tests: one rule, a method that converged.** D-029 (no rerun) held from the second day; D-031 and D-034
corrected its edges, D-133 fixed the method (10 + 10 runs, a finding, a reproduction ticket), and eight later decisions
applied it unchanged, CI included (D-291). What it says: this is stable and ready to be code.

**8. Things the owner said more than once, outside the question protocol.** Polish (twice in one session, 12-04);
paste-ready commands (11-18 "given above", 11-29 "some kind of joke"); no commands for him to type (11-20); the weekly
limit (D-053 (1) added a push, D-064 removed it, 12-04 again); no take-over push (D-228); the projects stay paused (D-113,
again in D-247 (2)). What it says: these are standing preferences of the owner, cheap to state once per mode, and they
drifted because they lived in memory notes and long prose rather than in a check (only the Polish labels of a decision
question are checked).

**9. Owner-only files lag the protocol.** The subagent definitions and the permission settings are writable only by
Adrian (D-016), a real guarantee, so the protocol changed by words in the main session's prompt while the definitions
still said otherwise (the implementer's definition still names the full gate, D-161 (a)); several changes waited for his
paste (D-083, D-101, D-163, D-220 (3)). What it says: the boundary is worth keeping, but a mode needs the role
definitions generated from one protocol source so they cannot drift.

**10. Cost shaped the protocol late.** D-161, D-169, D-177, D-220, D-253: the implementer was about half of the cost, its
own gate broke its cache, resumed runs grew to 740k context, and inventories duplicated its reading. These came from
measurements made on demand (`rebuild-cost.mjs`); D-194 declined a standing process statistic and D-259 (4) asked for
one after the rebuild. What it says: the process metrics that drove the biggest changes were never recorded as they
happened.
