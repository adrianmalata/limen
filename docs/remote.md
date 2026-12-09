# Remote seat

The machine that runs jobs is not the machine you sit at.

A **seat** is one always-on host (typically a VPS on a Tailscale tailnet). The seat owns the project copy (the Git checkout), the worktrees, and the job files in `.limen/jobs/`. Your laptop, phone, or studio Mac is only a **window**: attach, look, type, leave. Closing the lid must not kill a worker.

This is operator guidance, not a provisioner. Limen does not install Tailscale or Herdr for you. The current checklist is [docs/seat/](seat/README.md).

## Two layers

| Layer | Role | What it is not |
|---|---|---|
| **Seat** | Runs the engine (`pi`), `limen`, and Herdr; owns the project copy, worktrees, and job files | A second clone you `limen spawn` from |
| **Doorbell** | An opt-in GitHub App poller (the `github` module, off until the `.agents/limen/limits.json` of the project's published copy switches it on), isolated under its own Unix user, routes one exact PR or issue comment, or a new issue body, to the Herdr pane of the project's registered coordinator | A runner, a merge gate, or CI |

The App identity is seat-scoped; each project opts in: its owner switches the `github` module on (`"modules": {"github": true}` in `.agents/limen/limits.json`, through the owner channel's `land-owner`, [Owner files](setup.md#owner-files)), then its coordinator runs `limen github connect`. The poller reads the switch from the project's published copy, which every account reads, and skips a registered project whose switch is off there. No inbound port or laptop consumer. Never install the private key in a checkout or in an account that runs workers.

## One disk

Coordinator and workers must agree on the same `repoRoot` and `.limen/jobs/`.

```
Mac (window)                         VPS (seat)
────────────                         ──────────
Tailscale                            Tailscale + limen + pi + Herdr
herdr --remote / session attach  ──► same session, same job cabinet
browser: tailscale serve URL         app, tests, workers
optional local git clone             never a second .limen/
```

Do not: SSHFS the worktrees; run a coordinator on the laptop against a different disk; copy `.limen/` between machines; `limen spawn` from a laptop clone.

## Daily loop

1. **Direct agents** — Tailscale up, attach with `herdr --remote you@seat-name` (optional `--session` if the seat is not the default). The coordinator runs *there*. Spawn only on the seat; every job runs detached, and inside Herdr it gets a tab that follows its log. Close the window; jobs keep running. No Limen command needs the laptop awake.
2. **Judge** — wake, `limen status`, or `limen open`. Job files on the seat are truth; the status line can lag.
3. **See the product**
   - Usual: preview bound to localhost on the seat, published with `tailscale serve` — open that HTTPS URL. No pull.
   - Local feel (simulator, GPU, your browser profile): `git fetch` the **branch** into a disposable laptop clone and run the app. That clone is a viewer, not a Limen root.
4. **PR or issue command** (after setup below) — an authorized collaborator comments `/limen review` on an open PR, `@limen <request>` on an open issue, or opens an issue with `@limen <request>` in its body; the seat prompts its registered coordinator, which starts a review or task job, or answers without a job. `limen github status` shows the latest delivery; attach to inspect the actual job.
5. **Travel** — any tailnet device: attach, or just the preview URL.

## What you pull, and when

| Want | Do |
|---|---|
| Continue jobs, board, wakes | Attach to the seat. Do not pull `.limen/`. |
| Click the app the agent just built | Open the seat preview URL. |
| Device-specific UI | Pull the git branch to a normal clone. Do not `limen spawn` from it. |
| After merge | Pull `main` locally only if you still want a laptop checkout. |

## Bring up

Buy the box, then follow the [seat checklist](seat/README.md). Short version:

1. Ubuntu LTS, 8 GB RAM, ≥150 GB disk, Tailscale, SSH key only. Node 24, Git, `gh`, `pi`, Herdr, `limen` linked from a clone of this repo.
2. Clone the work **branch** (not only `origin/HEAD`). `limen init` in that checkout. Keys stay on the seat. This checkout is the only project copy that runs jobs.
3. Phone: the alerts (ntfy) on their own account, one line for each failed job (a job the subscription limit stopped, with a known reset, only once its resume is 15 minutes overdue or Limen's 3 resumes are used up), each long start-queue wait and each project whose finished jobs wait past their grace for a coordinator that does not run, installed by root with `node /opt/limen/seat/alerts.ts install --account <account>`; Moshi (`moshi-hook pair --store file`, `service install`, `loginctl enable-linger`) for agents that need you — [seat/](seat/README.md).
4. Persistent Herdr session on the box. Attach with `herdr --remote`. For the GitHub doorbell, the registered coordinator must stay available in that session; its jobs run detached, as every job does.
5. `tailscale serve` for previews. `limen seat sweep --install` on the agents' account, whose timer also prunes and retires once a day. No unattended reboot.

Do not move the coordinator until a detached job finishes with the lid closed and a job that fails sends its alert to the phone. Do not run a coordinator on the Mac **and** the VPS during migration.

## Seat notes (stolen from the field, not required by Limen)

These are operational facts that keep a seat alive. They are not Limen features.

- Tailnet-only services; one public port at most (SSH break-glass). Bind app servers to `127.0.0.1`. Docker `-p` bypasses the host firewall unless you pin `127.0.0.1:`.
- Do not let unattended OS upgrades reboot the box under live jobs. Patch the kernel when you choose.
- Many worktrees will fill a small ext4 disk. Plan disk (btrfs reflinks, or accept the tax).
- The seat sweep's timer prunes once a day, so finished checkouts do not accumulate.
- Two jobs on one repo still share whatever database you pointed them at. Files isolate; schema may not.
- Herdr/`tmux` is the layer that survives a GUI dying. A browser IDE is a viewer.

## Linux process identity

Limen reads process identity from `/proc/<pid>/stat` start ticks; `limen stop` uses it, and the end of a job stops every process of its systemd user scope. The stall rule reads the CPU time of the job's scope (`usage_usec` of its `cpu.stat`), not the process table. A `cpu.stat` that cannot be read leaves an advisory rather than a stall: the job shows the note `advisory`, and the coordinator that follows it gets one wake about it.

## Traps (will bite on day one)

- **A wake is not an alert.** The status line, the toast, and the `limen-wake` custom message fire in the coordinator session *on the seat*. You are not looking at it. The alerts send one ntfy line for each failed job (a job the subscription limit stopped, with a known reset, only once its resume is 15 minutes overdue or Limen's 3 resumes are used up), each long start-queue wait and each project whose wakes wait for a coordinator that does not run, among their other events: `<project> failed:<kind> <job id>`, `<project> queue <job id>` or `<project> no-coordinator <job id>`, with the details in `limen status`. Moshi (`pair --store file` + linger) rings for agents that need you. `host setup` is SSH/Mosh onto the box, not the hook. `LIMEN_NOTIFY` does not exist.
- **Every job is detached.** Inside Herdr a job gets a tab that follows its log, and nobody types into it: correct a running job with `limen steer`, and give a finished one more work with `limen continue`. The GitHub doorbell starts its jobs the same way.
- **Herdr `done` is unseen idle**, not process exit. On a seat you attach twice a day, so almost every coordinator tab reads `done`. A job's state comes from its wrapper, never from Herdr's state word.
- **A laptop clone is not a Limen root.** Attach; do not `limen spawn` from it. That is a second cabinet.
- **Checkout the work branch.** `origin/HEAD` plus `limen init` is a blank cabinet. `gh` on the box is HTTPS — do not `git@` unless you added a key. Do not copy `.limen/` to the laptop.
- **Two coordinators can double-deliver a wake.** A machine suspended mid-claim for over 30 s can produce a rare duplicate wake — at-least-once is the designed failure direction, not a bug to file.

## GitHub doorbell (opt in per project)

On the Alice VPS (SSH alias `alice`), **Alice** is the project checkout at `/home/overment/alice` (origin `https://github.com/iceener/alice.git`), not the Limen package checkout at `/opt/limen` and not a Mac clone. Its Herdr coordinator is the owner's persistent coordinator pane. Do not edit `alice/` to provision the doorbell. The root-owned `/opt/limen` poller and the coordinator's `limen` CLI must run the **same landed version**: deliberately update both when deploying or upgrading; mismatched claim and command protocols fail closed rather than being treated as a successful handoff.

Provision once **per seat**, as root. On the Alice VPS the worker/coordinator is `overment`; it must have **no sudo, wheel, or admin membership, no NOPASSWD rule, and no cached noninteractive sudo authority**. The old VPS recipe granted `overment ALL=(ALL) NOPASSWD:ALL`: run `rm /etc/sudoers.d/overment && gpasswd -d overment sudo` as root, audit `sudo -l -U overment`, and log out/in before connecting. A worker sharing that account can otherwise sudo-read any App key, regardless of its mode bits. Keep root administration on a separate SSH login/identity not available to workers. `limen github connect` and `github deliver` refuse a privileged account.

Root's setup, `seat/github-setup.ts` in the release, is the repeatable alternative to manually transcribing steps 2–6 below. Root runs it from the root-owned release as `node /opt/limen/seat/github-setup.ts install --worker <account> --app-id <n> --key <absolute path> [--pin <project root> <owner/repo>]…`; it checks every flag, the worker's sudo, the key's source and the registry before it changes anything, and refuses a registry, a project path it grants a right on, or a path below the poller's home that is a symbolic link. It installs no Node, no Herdr and no release: root installs root-owned Node 24 at `/usr/bin/node` and `/usr/local/bin/node`, Herdr at `/usr/local/bin/herdr`, and the release at `/opt/limen` with its `/usr/local/bin/limen` symlink first, as phase 4 of the [seat setup](seat/agent-setup.md) says, and later releases come with `node /opt/limen/seat/deploy.ts <full sha>`; the setup refuses until `/usr/bin/node` and `/opt/limen/bin/limen` are root's. On Alice, stop the timer before repairing any worker-owned binary; mode 0755 does not make worker-owned interpreter or Herdr code safe. On future upgrades, stage trusted binaries under root-owned paths first. **Never** link the poller interpreter to `~overment/.nvm`, run `limen github poll` as a proof, or enable the timer until both binaries and their parents are root-owned and not group/other writable.

For Alice x86_64, stage the sources as root from official releases and install them as root before the setup (versions verified 2026-09-25). Compare the Node archive checksum with [Node's published list](https://nodejs.org/dist/v24.19.0/SHASUMS256.txt) and the Herdr digest with [its release asset](https://github.com/herdrdev/herdr/releases/tag/v0.9.1); never promote a worker-owned binary from `/usr/local/bin` into a trusted source:

```bash
install -d -o root -g root -m 0700 /root/install
curl -fsSL https://nodejs.org/dist/v24.19.0/node-v24.19.0-linux-x64.tar.xz -o /root/install/node.tar.xz
echo '14b342e71204f811bde6153be8e04b62aef63c236fef92b55f9c83154b409647  /root/install/node.tar.xz' | sha256sum -c -
tar -xJf /root/install/node.tar.xz -C /root/install --strip-components=2 node-v24.19.0-linux-x64/bin/node
curl -fsSL https://github.com/herdrdev/herdr/releases/download/v0.9.1/herdr-linux-x86_64 -o /root/install/herdr
echo '2a02fed16beb651ef006e1d43f048f652ca4dc58ad053cd2d44450563d5c54b7  /root/install/herdr' | sha256sum -c -
chown root:root /root/install/node /root/install/herdr
chmod 0755 /root/install/node /root/install/herdr
install -o root -g root -m 0755 /root/install/node /usr/bin/node
install -o root -g root -m 0755 /root/install/node /usr/local/bin/node
install -o root -g root -m 0755 /root/install/herdr /usr/local/bin/herdr
```

```bash
# On the seat, root shell; never execute the setup from a worker-writable checkout.
systemctl stop limen-github.timer limen-github.service
# Root's Node, Herdr and the release at /opt/limen are in place (phase 4 of docs/seat/agent-setup.md; later releases
# with node /opt/limen/seat/deploy.ts <full sha>).
# --pin: root's pin of each project's repository, one "--pin <project root> <owner/repo>" per project (D-170).
node /opt/limen/seat/github-setup.ts install --worker overment --app-id <numeric-app-id> --key /root/app.pem \
  --pin /home/overment/alice iceener/alice
# The owner switches the GitHub module on first, in the owner file .agents/limen/limits.json through the owner
# channel's land-owner: { "modules": { "github": true } }   (until it is published, every limen github command
# refuses with MODULE_OFF, and the seat's github poll skips the project)
# From the Mac, verify a fresh noninteractive SSH shell finds the installed CLI:
ssh alice 'cd /home/overment/alice && command -v limen && limen github doctor'
# In a new login for overment, inside Alice's coordinator, which /usr/bin/node /opt/limen/seat/coordinator.ts start
# /home/overment/alice runs in a Herdr pane:
cd /home/overment/alice
limen github connect             # if not already bound
limen github doctor              # inspect all registered repositories; no PEM bytes
# As root only after every FIX line except the expected stopped timer has been repaired:
systemctl enable --now limen-github.timer
# In the coordinator again:
limen github doctor && limen github status
```

The setup requires the worker to have no sudo/admin grant; remove the old `overment` sudo rule first. It does not start the poller. A stopped timer is the expected doctor finding until the operator deliberately enables it; all other findings must pass first. Keep the CLI and `/opt/limen` at the same landed commit when upgrading. A seat that the earlier shell script set up holds `/etc/limen-github/poller.env` and units that load it: as root, stop the timer, deploy the release, and run the setup again with the same values; it writes `/etc/limen-github/poller.json`, removes `poller.env`, naming it, and writes both units again, with the timer left off until the doctor passes. To add another repository on this seat: run `limen init` in that checkout (registry entry), run root's setup again for its ACLs with a `--pin <project root> <owner/repo>` for each project, then have the owner switch its `github` module on in its `.agents/limen/limits.json` (`"modules": {"github": true}`) through the owner channel's `land-owner`, start that project's own coordinator with `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>` in a Herdr pane and run `limen github connect` and `limen github doctor` there. Each project has its own registered coordinator, and the commands of one refuse another project's root with `NOT_COORDINATOR`; no second key or unit is needed. After a package upgrade, end that coordinator's Pi session and start it again with the same start tool, so its hooks and guidance match the new command contract: its process keeps the Limen code it loaded at its start, also through `/reload`.

1. Create a GitHub App for this seat, installed **only** on repositories this seat owns. Set repository permissions **Metadata: read, Issues: read and write, Pull requests: read** (and the GitHub collaborator-permission endpoint must return the actor's effective repository role). Disable webhooks; polling needs no inbound port. Record App ID; generate a private key. A second VPS gets its own App and key.
2. Install an immutable, root-owned Limen release at `/opt/limen` (`git clone` as root in phase 4 of the seat setup, then `seat/deploy.ts`; the runtime has no npm dependencies, so the poller does not run `npm ci` or need npm in its PATH). The setup creates the Unix group and service user: `groupadd limen-github`; `useradd --system --home-dir /var/lib/limen-github --create-home --shell /usr/sbin/nologin --gid limen-github limen-github`; `usermod -aG limen-github overment`. Keep `/opt/limen` and every parent root-owned and not group/other writable. Polling refuses worker-owned code or an unsafe parent.
3. As root: `install -d -o root -g limen-github -m 0750 /etc/limen-github`; put the App PEM there **without first staging it in overment's home**, then `chown limen-github:limen-github /etc/limen-github/app.pem && chmod 0600 /etc/limen-github/app.pem`. Verify as the worker `test ! -r /etc/limen-github/app.pem` and as root `sudo -u limen-github test -r /etc/limen-github/app.pem`; stop if either fails. The worker may traverse this directory but cannot read the key. Do not give the worker the App key or an installation token in its environment, task, log, or worktree.
4. The poller reads the seat's existing project registry (`/home/overment/.limen/projects`). Grant `limen-github` traverse ACLs on `/home/overment`, each checkout parent, and each project root (`setfacl -m u:limen-github:--x /home/overment /path/to/project`); the registry must be readable. The poll reads each project's module switches from its published copy in `/var/lib/limen/published/`, whose folders and files every account reads, so the poller needs no right on the checkout's `.agents/`, `.agents/limen/` or limits file; a limits file it cannot read there, or a project with no copy, makes every pass name that project as failed (`LIMITS_UNREADABLE` or `NO_PUBLISHED_COPY`, exit 4). Project `.limen/` must already exist from `limen init`; `connect` gives the shared group read/traverse access to `.limen/` and `.limen/github/` (both 2750) and no write: the poller writes nothing in the checkout. Provision the authoritative state separately: `install -d -o limen-github -g limen-github -m 0710 /var/lib/limen-github /var/lib/limen-github/state`, so the group traverses to its project's folder and lists no project. Its parents must not be worker-writable. The poller refuses a state root of another owner or with any mode but 0700 or 0710. Each project has its own folder there, named by the SHA-256 of its root, which the poller owns and keeps at 0750 for the group: its own claims with their outcome nonces in `claims/` (0700, files 0600) and its cursors (0600), which no worker reads or writes, a readable copy of each claim without the nonce in `readable/` (0750, files 0640), its poll lock `poll.lock` (0640), and root's pin `repo` (root-owned, 0640), which only the setup writes from its `--pin` flags. The poller gives its readable copies and its poll lock their 0640 itself after each write, so a stricter umask cannot keep the coordinator's account from reading them. The poller refuses a project's folder that its group may write or others may enter. Do not put the key in the group-readable checkout.
5. Permit **only the poller** to check the coordinator and invoke the narrow Herdr handoff as its Unix account. A root-owned sudoers file (mode 0440, validate with `visudo -cf`) contains `limen-github ALL=(overment) NOPASSWD: /opt/limen/bin/limen github ensure *` and `limen-github ALL=(overment) NOPASSWD: /opt/limen/bin/limen github deliver *`. Give `overment` traverse-only ACL on `/etc/sudoers.d` so worker-side doctor can inspect the policy file metadata without reading its contents. This does **not** grant `overment` sudo. The poller's settings are root's settings file `/etc/limen-github/poller.json` (root-owned, group `limen-github`, mode 0640), version 1: `{"version": 1, "appId": <numeric-id>, "workerUid": <id -u overment>, "projectsFile": "/home/overment/.limen/projects"}`. The setup writes it and removes an older `/etc/limen-github/poller.env`, which the poller no longer reads; the poller refuses a settings file that is missing, not root's, writable by its group or by others, or of another shape (`GITHUB_SETTINGS`, exit 4). The key `/etc/limen-github/app.pem`, the state `/var/lib/limen-github/state` and the CLI `/opt/limen/bin/limen` are fixed in the code; no environment variable changes any of the poller's settings or paths outside the tests. Do not place private key bytes or a token in the settings file.
6. The setup writes `limen-github.service` and `limen-github.timer` as root-owned files under `/etc/systemd/system/` from their typed definitions in `seat/units.ts` and verifies them with `systemd-analyze verify`. The service invokes `/usr/bin/node` explicitly, with a safe PATH for the narrow Herdr handoff, and loads no environment file. Install `acl` for `setfacl`; install root-owned Node 24 at `/usr/bin/node` and `/usr/local/bin/node`, and root-owned Herdr at `/usr/local/bin/herdr`. Expose the root-owned `/opt/limen/bin/limen` through a root-owned `/usr/local/bin/limen` symlink for fresh SSH shells. Run `systemctl daemon-reload`, but do not enable the timer until all doctor findings other than the stopped timer are repaired. One service invocation scans all registered projects; systemd serializes its timer. Inspect `journalctl -u limen-github.service` for failures.
7. In **each project's coordinator**, which its start tool `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>` runs in a Herdr pane and registers in the project's `.limen/coordinator.json`, once the owner has switched the project's `github` module on (`"modules": {"github": true}` in `.agents/limen/limits.json`, through the owner channel's `land-owner`, and published; until then every `limen github` command there refuses with `MODULE_OFF`, and the seat's `github poll` skips the project and names it), run `limen github connect` from its initialized Git checkout. `connect`, `resolve`, `review` and `work` run only in the registered coordinator: a process that descends from the pid its registration names and runs in no job's scope; any other refuses with `NOT_COORDINATOR` (exit code 1), whatever its environment holds. `connect` detects `origin`, writes a private, ignored `.limen/github/binding.json`, which names no pane (one an older connect wrote is left out), and enables that repository for the already running seat timer once root has pinned it: the poller polls a project only while root's pin in its state names the repository the binding names, and skips it with a journal line otherwise, before any GitHub request; it never reads `origin` and runs no git in the checkout. `connect` refuses with `GITHUB_PIN_MISMATCH` when the pin names another repository, and says so when no pin exists yet; a project moved to another repository needs root to change its pin. Each `limen github` command of this account that reads the poller's state (`connect`, `disconnect`, `status`, `show`, `deliver`, `resolve`, `review`, `work`) reads it before it writes anything: when this account cannot read the project's folder there, as on a seat whose state root an older setup left at 0700, it fails with `GITHUB_STATE` (exit 4) and names that folder, and root runs the setup again, which makes the root 0710. `limen github status` shows the binding and the newest readable claim copy without credentials; authoritative receipts belong to the poller. A laptop clone has no registration and consumes nothing. For a move: `limen github disconnect` on the old seat **before** `connect` on the new seat; it removes the binding and waits for an in-flight poll, up to 60 seconds, then fails with `LOCK_TIMEOUT`, reading the poll lock in the poller's state only. A poll lock whose poller died (a reboot, or its process gone) ends that wait at once, and the next poll takes it over; `limen github doctor` names it. A claim copy folder and a poll lock that an older poller left in `.limen/github/` are leftovers that `limen status` lists and `limen init --drop-leftovers` removes. Never copy `.limen/`.

**Live trial, after doctor passes on the seat:**

```bash
# Mac window: leave this connected to the existing seat coordinator; do not run limen in a Mac clone.
herdr --remote alice
# Mac GitHub CLI, as a write-authorized collaborator on an open PR:
gh pr comment <pr-number> --repo iceener/alice --body '@limen Please review this PR; do not edit the app.'
# `/limen` also wakes the coordinator; free text after either token is optional.

# Alice VPS, in /home/overment/alice:
limen github doctor
limen github status
limen github ensure              # the registered coordinator is live in a Herdr pane
limen status --all
# Root operator, only if diagnosing the service:
journalctl -u limen-github.service -n 50 --no-pager
```

`@limen` or `/limen` in a PR or issue conversation comment reaches the registered coordinator. So does `@limen` or `/limen` in the body of an open issue opened after `limen github connect`: once per issue, judged on the body as the poller first reads it, so a later edit never rings again. An issue title alone, a pull request body, `@limenology`, an issue already closed when first read, and comments on a closed PR or closed issue do not. The App checks the effective write-or-higher role of the comment or issue author and the installed repository. A review runs the pull request's head, so for a pull request whose head lies in a fork, or in a fork that was deleted, the pull's author must have that role too; otherwise the poller records the claim as refused, the App replies once with the reason, and the coordinator gets nothing; `github review` and `github work` run by hand on that claim refuse with `GITHUB_CLAIM_REFUSED`. The coordinator is live while the process its registration names runs; the doorbell prompts the Herdr pane that registration names, and a project whose coordinator is gone or runs in no Herdr pane refuses the handoff with `GITHUB_NO_COORDINATOR`, naming the start tool. Herdr's agent status no longer decides. The prompt that Herdr types into the coordinator's pane is a pointer of Limen's own fields: the registered root, the repository, the pull request or issue and its number, the claim ID, the requester, who passed the write check, a pull request's real base and head, the thread's link, and the commands. The request's title, body, discussion and triggering comment reach the coordinator only as the result of `limen github show <root> <claim-id>`, which the prompt names with the registered root filled in, since an `issue-<number>` claim ID repeats across projects: each in a block that opens and closes with a fixed line naming it untrusted GitHub data, a line of the text that repeats such a line marked `(GitHub text)`, the whole cut at 24,000 characters with the cut and the thread's link named. For an issue, the prompt says it is an issue, with no base or head, and `show` says when the body carries the request. The claim keeps the comments, review comments and reviews of the thread only by authors who can write to the repository, asked once per login in a poll, and one line counts the others; a thread whose author cannot write keeps a fixed line in place of its title and of its body. A job of the claim gets the same text in its task. Each project has its own registered coordinator.

The coordinator chooses a review job (`limen github review <root> <claim-id>` with explicit board model flags), a different task job (`limen github work … --task <instruction>`), or an explicit no-job answer (`limen github resolve …`). The claim ID is the triggering comment ID, or `issue-<number>` for an issue body, so the two never share a name. Review verifies the pinned PR head and real base on GitHub (`git ls-remote`), then fetches both commits: the fetch stores their objects and writes no ref and no `FETCH_HEAD`, so a refusal after it leaves only objects that no ref names. Work uses a separate branch from the registered project, not a claim of having reviewed the PR. Both make every check, the spawn's own included, before they write: the claim's handoff gate (`.limen/github/inflight/<claim-id>`) is the first write of the spawn, after it read its facts again under the jobs lock, so a refusal, or a state that changed in between (`STATE_CHANGED`, or `LOCK_TIMEOUT` on that lock), leaves neither the gate nor a branch. The job record comes next, under the same lock, and only after it the review's branch and the job's worktree, so a start that ends before its record leaves no branch. A start that fails after the gate and before its job record removes the gate (and the folder of gates when it made it) under the jobs lock, so the same command can run again with no recovery by hand; a crash there, which no cleanup follows, leaves the gate. `github resolve` makes the gate and writes its no-job answer in one hold of the jobs lock too, and a gate leaves only under that lock. The same command run again first reads the claim's state with no lock, in this order. A job of the claim that runs or ended, in the pinned review's shape or the work job's, makes the command name that job and start none, also when the daily retire of `limen seat sweep` moved its record to the job archive, where the claim's job is looked up after `.limen/jobs/`; a job record that carries the claim in another shape refuses with `GITHUB_CONFLICT`, whose `next` is `limen show <id>` for a job in `.limen/jobs/` and none for one in the archive, whose folder the message names. A gate whose claim a `starting` job record carries refuses with `GITHUB_HANDOFF_GATE`, so a live handoff is never taken over. So does a gate whose readable claim copy in the poller's state names a job that has no record any more, in `.limen/jobs/` or the archive, as after its folder was removed by hand: a new job for that claim needs a new request on GitHub. Its message names that job only when the copy's value has the form of a job id, since the poller copies it from a job record, which a job can write; the message names the claim, not a path. So does, last, a gate that `github resolve` answered. A folder of the job archive with no record or a `starting` one is none of these, since the daily prune of `limen seat sweep` moves there only what a start left that ended before its wrapper ran, such as the creation folder, `.limen/.creating-<id>` (an older version's `.limen/.publishing-<id>`), of a crashed handoff. A gate with none of these may be a crash's, and only its facts are read again under the jobs lock, before the gate is removed: a job record of the claim, a job in the claim's copy or a no-job answer found then ends the command in `STATE_CHANGED` with nothing written. With none of them the gate was left by a crash: the command removes it, says so, and enters the gate again. An issue claim accepts `work` (branch `limen/github-issue-<number>-<claim-id>`) and `resolve`; `review` refuses it, because an issue has no pull request head to review. The poller posts a start reply only after observing a matching job and a terminal reply after actual completion; prompt acceptance alone is never success. The App's replies carry Limen's fields: the start reply names the job, a review's pinned head and base, and the job's branch only when it is the claim's own, `limen/github-pr-<number>-<claim-id>` or `limen/github-issue-<number>-<claim-id>`, which every job of the claim is started with (its record, which a job can write, naming any other gets none); the terminal reply names the job, its state, a review's pinned head and the request's link. The poller reads the repository's visibility from GitHub once per poll: only in a repository GitHub reports private does the terminal reply also carry the fragment of the job's result, or of its log's last lines, and only when a scan finds no credential in it (GitHub, Anthropic and AWS keys, PEM private keys, home paths); a match posts `content withheld` instead, and a repository that is public, or whose visibility cannot be read, gets no word the job wrote. The coordinator's no-job answer goes through the same scan in every repository. For a job in the job archive, the terminal reply carries the result and log from its folder there, and both replies name that folder instead of `limen show <id>`, which refuses an archived job; when a read of the result or the log misses, as after a retire between the poller's lookup and its reads, the poller finds the job once more, in the archive too, and reads it there. `done` does not mean approval. A GitHub job is an ordinary detached job: it waits in the seat's start queue like any other job and has the limits of [Limits](jobs.md#limits), and its terminal reply carries the reason it ended.

No-job answer text is written under the coordinator's Unix identity, which workers share; the answer names the registered coordinator that recorded it, by its pid and when it registered, and the poller takes it only while that registration is the project's live one, read from `.limen/coordinator.json` through the group's read access to `.limen/`. The poller's private nonce prevents a forged checkout claim from creating a new App request, but it does not authenticate that answer against a compromised worker account; the PR reply labels this limit and is never an approval.

Accepted claims and cursors live under `/var/lib/limen-github/state/<sha256-of-absolute-project-root>/`, which the poller owns. Its own claims in `claims/` and its cursors stay private to it. Comments use `cursor.json` and issue bodies use `issue-cursor.json`; a failed poll leaves either cursor in place. `readable/<claim-id>.json` beside them is the copy of each claim without the no-job nonce, which the poller writes after each write of its own claim and the coordinator's commands read through the limen-github group (`github resolve`, `deliver`, `review`, `work`, `status`, `show`); it is never posting authority, and no worker can write it. A claim with no readable copy refuses with `GITHUB_NO_CLAIM`. The first poll after an upgrade gives a state of an older Limen these modes and writes the readable copy of every claim it holds. The poller writes nothing in the checkout. A missing or rejected bare-shell coordinator gets one pending notice and a safe retry after it becomes live; an ambiguous accepted prompt is not automatically replayed. Inspect `limen github status`, `limen github doctor`, `limen status --all`, and the coordinator tab before deliberate recovery. If the handoff is truly unresolved, submit a new mention rather than deleting private state; a moved PR head/base needs a new review request. No automatic job, approval, or merge.

## When you come back

1. Walk through the [seat checklist](seat/README.md). Ubuntu LTS, 8 GB / 150 GB+, public SSH key-only, Tailscale MagicDNS.
2. Install the alerts as root (`node /opt/limen/seat/alerts.ts install --account <account>`, [seat/](seat/README.md)) and pair Moshi on the box (`--store file`, linger) **before** moving the coordinator.
3. Node 24, Git, `gh`, `pi`, Herdr, `limen` (`npm link` from `~/limen`). Checkout the work branch. `limen init`.
4. Persistent Herdr session. `herdr --remote alice` (or your `Host` alias). First smoke: `--detached`.
5. Prove, in order: lid-closed `--detached` job → a job that fails sends its alert to the phone → `limen status` on attach shows the same id → `tailscale serve` preview opens on the Mac.
6. Only then live on the seat. The opt-in PR doorbell needs the `github` module switched on in the limits file of the project's published copy, through the owner channel's `land-owner`, and the separate App-user setup above. `LIMEN_SPAWN` and `LIMEN_NOTIFY` do not exist.

## Related

- [SECURITY.md](../SECURITY.md) — a job runs as you (`pi --offline`, with no project trust), wherever the seat is.
