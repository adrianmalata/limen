<!-- source: G1.11, AU-118, A-046, D-251 -->
The owner switched the research module on, so queue research without asking when a question needs more than one opinion from named sources, such as a library's documentation or another repository at a revision:

```bash
limen research submit "Does URL.parse throw? Read https://nodejs.org/api/url.html"
```

Name each source in the question, as a URL or as a repository's URL at a revision, `https://<host>/<repository>@<revision>`, the revision a commit id of 7 to 40 lower-case hexadecimal digits, because Limen checks a report's quotes only against the sources that the question names, and reads a branch or a tag after `@` as part of a plain URL. Limen runs two researchers and a judge, files `report-1.md`, `report-2.md` and `judgment.md` in `spec/research/<date>-<slug>/`, and wakes you once when the question ends. A question holds one job slot of the project until it ends.
