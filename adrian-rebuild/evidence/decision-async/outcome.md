<!-- PL: Wynik poprawki hooka tools/decision-guard.mjs (sprawdzenie D-250 uruchomione asynchronicznie liczy się
dopiero po swoim końcu: raporcie subagenta albo powiadomieniu `completed`). Zawiera dowody: testy 134/134, cztery
z pięciu nowych testów padają na kopii hooka z HEAD, przebieg na prawdziwym transkrypcie sesji (przed raportem
blokada, po nim przejście), oraz otwarte punkty. Stan: zamknięte, recenzja PASS w rundzie 3. -->

# Decision async outcome

## Done

`adrian-rebuild/tools/decision-guard.mjs` takes an `Agent` call whose result is an asynchronous launch as pending
(`toolUseResult`), with its `agentId`, and completes it at the first of three ends that reach the main session: the
launched agent's report (a peer message whose `origin.body` starts with `[Subagent hand-back]`), a task notification
of status `completed` delivered while the session is idle (a `user` entry of origin `task-notification`, unless
`resultEndsInWaitingNote`), or the same notification delivered during a turn (an `attachment` of type
`queued_command`). A notification is read by its header alone. A pending check covers no id, and the block says the
check has not completed. Tests in `adrian-rebuild/tools/test-decision-guard.mjs`; Polish summaries updated.

## Proof

- `node --test adrian-rebuild/tools/test-decision-guard.mjs` → exit 0, `tests 134, pass 134`.
- `npx biome check --error-on-warnings adrian-rebuild/tools/decision-guard.mjs adrian-rebuild/tools/test-decision-guard.mjs` → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0.

## Fails before

The final test file against a copy of `HEAD`'s guard (`f1e1a0e4`), as in `evidence/decision-check/outcome.md`
(`fails-before.mjs` reads only `test/`), with a scratch directory:

```
T=<scratch> && mkdir -p "$T/adrian-rebuild/tools" \
  && git show HEAD:adrian-rebuild/tools/decision-guard.mjs > "$T/adrian-rebuild/tools/decision-guard.mjs" \
  && cat adrian-rebuild/tools/test-decision-guard.mjs > "$T/adrian-rebuild/tools/test-decision-guard.mjs" \
  && node --test "$T/adrian-rebuild/tools/test-decision-guard.mjs"
```

Exit 1: `tests 134, pass 130, fail 4`: "an asynchronously launched check counts only after its completed
notification", "the launched agent's final report completes its check, and no other peer message does", "a
notification that is no completed end of this call completes no check", "a push after a launched check without its
notification is refused". The fifth new test, "a completed notification delivered while the session is idle completes
the check", passes at `HEAD`, which counts the launch itself; it guards the shape of the idle delivery (review round 1,
finding 1).

## Live run

On this session's own transcript (`limen-rebuild-102`; the `Stop` input holds the question of
`.night/sheets/Q-163.md` version 2, which two checks covered), cut after a given line:
- cut at line 552, after the first check's launch, before its report: exit 2, "- Q-163: its check runs
  asynchronously and has not completed (D-250 (4) (b)); wait for its task notification, read the report, then ask";
- cut at line 555, right after the report, before the attachment (written at line 571): exit 0;
- the whole transcript: exit 0.

## Deviations

- Review round 1 widened the change from one end (the attachment) to three (`review.md`, F1–F4). Round 2 (`PASS`)
  left text and naming notes, fixed with no change of behaviour, and one rejected with its reason. Those fixes were
  committed without a round, against D-053 (2); round 3 (`PASS`) reviewed them after the commit.

## Open points

1. `unmeasured` (no M-NN: a rebuild tool, not Limen): no idle delivery of a check's notification under 2.1.341 has
   been recorded yet; the idle shape is from 2.1.327–2.1.340 transcripts (review round 1, finding 1).
2. The attachment shape has no field for an agent still waiting on background work of its own (`ticket.md` → Risk).
