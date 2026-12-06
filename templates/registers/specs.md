## Specs
<!-- source: AU-129, AU-130, AU-131, T-22, T-21, A-031, T-10, A-070, D-215, T-34 -->

Write a ticket for two readers: the worker who implements it in a new worktree, and the owner who decides whether it is worth doing. Remove each line that serves neither of them, and repeat nothing that the folder, the board, Git or the vision already says, because a fact kept in two places goes out of date in one of them.

- Title: what becomes true, in the plain words you use with the owner. The name of the ticket's folder holds the slug and the folder it sits in holds the status, so the title holds neither, and no date, author, emoji or badge.
- Outcome: two to four sentences on what a user can do or see afterwards that they could not before, in product words with no mechanism, and why now when the board does not say it, because the owner decides from the Outcome whether the ticket is worth doing; a survey ticket's Outcome holds its questions instead. Ask: can the owner decide from the Outcome alone, with no word of mechanism, whether the ticket is worth doing?<!-- judgment -->
- Scope: one-line bullets that bound the change and name the seam where the worker starts. Do not list each file to edit, because such a list is out of date after the first commit and takes the worker's judgment away. Ask: is the Scope a starting point for the worker, not a list of edits?<!-- judgment -->
- Out of scope: bullets that name only the nearby work that someone can do by mistake, because work that nobody would do by mistake needs no line. Ask: would someone do the work of each bullet by mistake?
- Acceptance: one criterion per line, `- AC-<n> Check: <command>` (the command in backticks; passes on exit 0) or `- AC-<n> Judgment: <criterion>` (judged by the reviewer); never "tests pass". Spawn refuses other lines.
- Notes: optional, and only decisions and open questions, because the worker's `notes.md` in the ticket's folder holds the rest.

Keep the following out of a ticket's body, because each goes out of date there or has a better place:

- Another ticket that neither gates nor bounds this one: name one that does after a sentence that says what it is, as in "builds on the shared transcript renderer that landed earlier (F373)".
- Prerequisites: commits and the board hold the progress and `outcome.md` holds the end, so a ticket's body never changes to track its progress.
- The shape of the implementation, diagrams of internals or a long rationale: they belong in the worker's `notes.md`, except a diagram that is itself the decision.
- Anything that the worker learns faster by editing than by reading.

The same rules apply to the other files of a ticket's folder, because each has one reader too. Limen writes the outcome file when the ticket lands or is dropped, one fact a line; the coordinator's note in it says what the next reader must know. `notes.md` lists seams, decisions and open questions for the next worker, with no story. A review file is the reviewer's verdict, word for word. A board line is one clause.
