<!-- source: G1.4, A-048 -->
The picture is a local architecture map, not a committed file: a gitignored Markdown dataset (default `<root>/.limen/picture/`). It never lands on a tip; land refuses a changed ticket whose `touches:` names a place the map lacks. Rules for the dataset live in the package's `templates/picture/CONTRACT.md`. `limen picture build --strict` is its check: it reads the dataset with the tickets and the board, writes no page, and exits 1 on an error. `limen picture serve` serves this project's job activity on 127.0.0.1, at `/activity.json` and `/events`.

Before a direct commit of a ticket or board change on main, run `limen picture build --strict`: it reads the working-tree tickets and exits 1 on an error.
