<!-- source: G1.2, D-254, D-262, D-263 -->
Start a group when a ticket gains from independent answers of several models, or when the owner asks for one. Run `limen group start` from this session; do not build a group from spawn and continue. Each entry of the `team` list of `.agents/limen/routes.json` is one team on its own route, `team-1` first; the owner changes the list through the owner channel. Limen runs the rounds, gives each round the previous round's results and the final round every round's results, and wakes you once, at the end:

```sh
limen group start spec/features/active/FNNN-slug --rounds draft,critique,final
```

Rounds: `draft` (each team alone), `critique` (each team checks the others), `revise` (each team fixes its own result) and `final` (one team writes the group's synthesis). The default is `draft`, and Limen adds `final` when `--rounds` lacks it. Commit the ticket first with `limen ticket commit FNNN`; `group/brief.md` and `group/teams/team-N.md` are optional. `--workers N` gives each team an allowance of N jobs for its workers, their continuations and their reviews, `--timeout` defaults to 90 minutes<!-- limit: group-minutes -->, and each feature holds one open group, so several features run groups at once. At the wake, read the group's `result.md`, whose path `limen group status ID` prints. `limen group stop ID` stops the rounds. Details: `docs/groups.md` of the Limen package.
