<!-- PL: Recenzja ticketu R-126 (instalacja dzwonka GitHub jako narzędzie TypeScript `seat/github-setup.ts`, plik
ustawień roota zamiast `poller.env`, deploy przywraca unity po nieudanym tagu). Runda 1 (1.12, dzień, recenzent na
effort high): FAIL z jednym znaleziskiem blokującym (chown i chmod roota idą przez symlinki w folderach konta pollera)
i pięcioma uwagami; `review-guard` unieważnił rundę przez zmianę `.claude/settings.local.json` przez Adriana (wpis
`Stop`), więc jej znaleziska są ustaleniami sesji głównej, sprawdzonymi w kodzie. Poprawki F1–F4 w Decision 7. Runda 2:
PASS, cztery uwagi (wyścig na komponencie nadrzędnym zostaje jako znany punkt, nieaktualne zdanie w `outcome.md`
poprawione, okno trybu 0640 bez zmian, klasa błędu walidacji do R-082). Stan: recenzja zamknięta po dwóch rundach. -->

# R-126 review

## Round 1 (2026-12-01, by day, `limen-rebuild-62`)

- Before: `rebuild-implementer` replied `DONE`; `review-guard.mjs compare --git` → "the implementer's run is within its
  limits", exit 0. The main session ran `gate.mjs --out node_modules/.rebuild-review/R-126.gate` → exit 0, 1836/1836
  (473.8 s), and `fails-before.mjs --out node_modules/.rebuild-review/R-126.fails` → exit 0 (39 of 207 tests in ten
  files fail at `HEAD`), and put that run into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high` (D-177) with the ticket, `node_modules/.rebuild-review/R-126.diff` and
  `taste.md`: 29 tool calls, 325 s. `review-verdict.mjs` → "consistent", exit 0.
- Void: `review-guard.mjs compare` → exit 1, naming only `.claude/settings.local.json` (a protected path). Adrian added
  D-163's `Stop` entry to that file while the review ran (his "zrobione"; the file is excluded from Git, and the main
  session read its hooks block then); the reviewer has no `Write` or `Edit`. By the protocol the round does not count:
  its findings are taken as the main session's own, each checked in the code below, and round 2 is a full review.
- Verdict: **FAIL** (void). AC-1–AC-14 met; one blocking finding, five notes. Taste questions: T-29 mostly yes, T-30,
  T-38, T-03 and T-27 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: root's `folder()` and `own()` chown and chmod by path, through a symlink the poller account can plant under its home, its state root or a project's state folder (`seat/github-setup.ts:451-463`, `:473-474`, `:516-518`) | fix F1; checked: `mkdir` then path-based `chown`/`chmod`, and the pin chowned by path after its rename into a folder the poller owns |
| 2 | note: `setfacl -m` follows a symlink the agents' account can swap in between validate and apply (`:336-366`, `:490-498`); the implementer's open point 1: the registry path is granted without a real-path check | fix F2 |
| 3 | note: the doctor checks the settings file's owner as uid 0 even where the poller's `settingsOwner()` takes the tests' uid (`src/integrations/github-doctor.ts:179`) | fix F3 |
| 4 | note: `lstat(…).catch(() => undefined)` swallows every error (`src/integrations/github-doctor.ts:338`, T-01) | fix F4 |
| 5 | note: `GITHUB_SETTINGS`'s `next` is `limen github doctor`, not root's setup | rejected: `next` holds only a Limen command (D-046); the message names root's command, as `outcome.md` Deviation 1 says |
| 6 | note: the timer and service are stopped only when their unit files are in `/etc/systemd/system` | rejected: the setup places its units only there, and the doctor checks the units' `FragmentPath` |

The implementer's other open points: 2 (the ACL on the checkout's `limits.json` is lost when the file is replaced) ends
with R-137, which removes that grant since the poller reads the published copy; 3 (deploy does not write the GitHub
units again at each tag) is added to R-055's Change 6, which makes `seat/deploy.ts` write the seat services' units
again; 4 (a scratch copy of `HEAD` under `~/.cache/limen-rebuild-gate/r126-head`, outside the repository) is harmless.

## Round 2 (2026-12-01, by day, `limen-rebuild-62`)

- Before: the resumed `rebuild-implementer` made F1–F4 (`ticket.md` → Decision 7) and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 1845/1845
  (413.9 s), and `fails-before.mjs` → exit 0 (41 of 233 tests in eleven files fail at `HEAD`), and put that run into
  `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 26 tool calls, 274 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-14 met; four notes, no blocking finding. Taste questions: T-29 yes, T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: `O_NOFOLLOW` guards only the last path component; the poller account can swap its state root for a link between `folder()` and `writePins`, so root makes an empty poller-owned folder and a root-owned pin under the link's target | no change: Node has no `openat` or `mkdirat`; it needs the poller account acting during root's run of the setup by hand and yields an empty folder and a file naming a repository, no code run and no read; `outcome.md` open point 6 names it (settled by the session under D-183, D-186) |
| 2 | note: `outcome.md` Done 1 still says `writeGithubSettings` chowns and chmods after the write | fixed by the main session in `outcome.md` |
| 3 | note: `writeReadable` and `withPollLock` set 0640 by path after the write; a read in that window may get EACCES | no change: Change 3 sets the mode after the write, and the transient `GITHUB_STATE` (exit 4) is cleared by the next run |
| 4 | note: a `realpath` or `stat` error in validate ends exit 5, not exit 4 naming the path (T-02) | to R-082, which brings the seat tools' failures into Limen's error type (a note on R-082 in `## Tickets`) |

The round closes with the main session's fix of `outcome.md` alone (protocol step 6); the review is closed after two
rounds.
