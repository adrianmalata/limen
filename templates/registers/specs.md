## Specs
<!-- source: AU-129, AU-130, AU-131, T-22, T-21, A-031, T-10, A-070 -->

Write a ticket for two readers: the worker who implements it in a new worktree, and the owner who decides whether it is worth doing. Remove each line that serves neither of them, and repeat nothing that the folder, the board, Git or the vision already says, because a fact kept in two places goes out of date in one of them.

Keep an ordinary ticket to about three hundred words and a hard one under five hundred, because a longer ticket hides its outcome; split a longer one into two tickets, or into a survey job that writes a notes file.

- Title: `FNNN · what becomes true`, in the plain words you use with the owner. The name of the ticket's folder holds the slug and the folder it sits in holds the status, so the title holds neither, and no date, author, emoji or badge.
- Outcome: two to four sentences on what a user can do or see afterwards that they could not before, in product words with no mechanism, and why now when the board does not say it, because the owner decides from the Outcome whether the ticket is worth doing.
- Scope: three to six one-line bullets that bound the change and name the seam where the worker starts. Do not list each file to edit, because such a list is out of date after the first commit and takes the worker's judgment away.
- Out of scope: two to four bullets that name only the nearby work that someone can do by mistake, because work that nobody would do by mistake needs no line.
- Acceptance: one criterion per line, `- AC-<n> Check: <command>` (the command in backticks; passes on exit 0) or `- AC-<n> Judgment: <criterion>` (judged by the reviewer); never "tests pass". Spawn refuses other lines.
- Notes: optional, and only decisions and open questions, because the worker's notes file holds the rest.

Keep the following out of a ticket's body, because each goes out of date there or has a better place:

- A status line, a date or an author tag: the folder that the ticket sits in and the board hold the state, and a body that says ACTIVE is false once its folder moves.
- Tag lines or badges: when a vision principle governs the ticket, say so in one plain clause in the Outcome.
- Another ticket by its number alone: say what that ticket is, as in "builds on the shared transcript renderer that landed earlier (F373)", and name another ticket only when it gates or bounds this one.
- Prerequisites, phases, or landed and remaining markers: commits and the board hold the progress and `outcome.md` holds the end, so a ticket's body never changes to track its progress.
- The shape of the implementation, branch names, diagrams of internals or a long rationale: they belong in the worker's notes file, except a diagram that is itself the decision.
- Anything that the worker learns faster by editing than by reading.

The same rules apply to the other files of a ticket's folder, because each has one reader too. Limen writes the outcome file when the ticket lands or is dropped, one fact a line; the coordinator's note in it says what the next reader must know. A notes file lists seams, decisions and open questions for the next worker, with no story. A review file is the reviewer's verdict, word for word. A board line is one clause.
