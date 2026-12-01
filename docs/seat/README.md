# Seat bring-up

Operator checklist and the current setup steps. Limen does not run these. Copy the units, set the drop-ins, enable the timers.

The seat owns the project copy (the Git checkout), the worktrees, and the job files in `.limen/jobs/`. The laptop is only a window.

Files next to this file: the Pi extensions `coordinator-handoff.ts` and `statusline.ts`. The alerts' units are written by `seat/alerts.ts`, the sweep's and the usage poll's by `limen seat sweep --install`, and the egress rule and proxy of the agents' account by `seat/egress.ts` (all below); the sweep prunes and retires once a day, so no prune unit is left.

## Box

- Ubuntu LTS. 4 GB RAM minimum, 8 GB if you run browsers or Docker. 80 GB disk (worktrees are full copies on ext4).
- Public SSH only, key auth, no password. Everything else tailnet-only.
- Hostname you will type: the Tailscale MagicDNS name.

## On the box

1. `tailscale up`. Confirm you can `ssh you@that-name` from the Mac.
2. Node 24, Git, `gh`, and the engine, `pi`, on `PATH`. Install Herdr the same way you did on the Mac.
3. Clone limen, `npm install && npm link`. Clone **one** project. `limen init` there. This is the only project copy that runs jobs.
4. Model provider, `gh auth login`, and deploy tokens stay on the seat. The **GitHub App key** for the optional PR doorbell is different: it belongs only to the separate `limen-github` Unix user, never to the worker/coordinator account.
5. Disable automatic reboot under live jobs (`Unattended-Upgrade::Automatic-Reboot "false";`). Patch when you choose.
6. Start a persistent Herdr session (or `herdr server` under systemd) so attach works with the lid closed. Turn on lingering for the account (root: `loginctl enable-linger <account>`): every job runs in its own systemd user scope, so the account's user instance must run, and `systemd-run --user --scope true` must exit 0 from a Herdr pane. `limen init` checks it.
7. `herdr integration install pi`: Herdr's Pi integration serves the coordinator pane. First smoke job: `limen spawn --detached`.

## Alerts

The alerts send one line to the phone through the public ntfy relay for each failed job of every registered project, `<project folder's base name> failed:<kind> <job id>`, such as `synchronizer failed:quota 2026-11-16-f001-work-a-37c02ed6`, for each job whose wait in the start queue got its diagnosis ([Start queue](../jobs.md#start-queue)), `<project folder's base name> queue <job id>`, and for each forced update or deletion of a watched `main` ([The watch of `main`](#the-watch-of-main)), with no title. No path, label or job text leaves the seat; `limen status` over SSH gives the details, and the diagnosis is in the job's record. A job that ends `done` sends nothing. A job the subscription limit stopped sends `failed:quota` at once only when no reset time was read: with a known reset the sweep resumes it (below), and it sends `failed:quota` only once that resume is 15 minutes overdue with no continuation, or `failed:quota-exhausted` when its third resume stops on the limit again. They are the only escalation path to the owner, so they belong to every seat, and `limen status` warns while their timer is not active or their last run failed.

They run every minute as `limen-alerts.service`, a system service on an account of their own: `/usr/bin/node /opt/limen/seat/alerts.ts run` reads the registries and the job records, and keeps the events it reported and the projects it has read in its own state folder (`StateDirectory=limen-alerts`, the files `reported` and `projects`, and the folder `main/` of the watch of `main`), so it writes no file of the agents' account. The topic reaches it only as the systemd credential `topic` (`LoadCredential=topic:/etc/limen/alerts-topic`). The service sets `NODE_OPTIONS=--dns-result-order=ipv4first`, so Node tries the relay's IPv4 address first, since the relay refuses the seat's IPv6 sender for its daily quota. An event is reported only after ntfy took it, so a failed send comes again on the next run, also the line of a deletion of `main` or of a run of failures that ended since, whose state stays until its line was sent ([The watch of `main`](#the-watch-of-main)); a project or a record it cannot read is named in the journal, the run fails, and the other projects still alert. A run that reads no project at all fails too, naming why: a registry or a registered project it could not read (counted first, since root's own registry is always closed to it, and each root once, however many registries list it), registries that name no project, every registry in a home closed to it, or no registry.

Install, as root, once:

1. On the phone: the ntfy app, subscribed to a long random topic. From the laptop: `curl -d test https://ntfy.sh/$topic`; the phone must buzz.
2. Create the alerts account: `useradd --system --no-create-home --shell /usr/sbin/nologin <account>`; the name stays on the seat.
3. Write the topic into `/etc/limen/alerts-topic`, a file of root's with mode 0600 (`install -d -m 0755 /etc/limen && install -o root -g root -m 0600 /dev/null /etc/limen/alerts-topic`, then an editor).
4. `node /opt/limen/seat/alerts.ts install --account <account>`. It refuses unless it runs as root, the account exists and is the alerts' own (not uid 0, and its home holds no Limen registry, as an agents' account does), the topic file is root's with mode 0600, the watch folder of `main` (below), when there is one, and its entries are root's as the topic file is, and a registry names a project; it needs `setfacl` (the package `acl`), and `git` and the OpenSSH client `ssh` for the watch of `main`. It grants the account traverse rights (`--x`) by ACL on each folder above every registry and every registered project's `.limen/jobs`, read and traverse (`r-x`) on `.limen/jobs` and read on each registry; it makes the watch folder when it is absent; then it writes `limen-alerts.service` and `limen-alerts.timer` into `/etc/systemd/system/` where they differ, verifies them with `systemd-analyze verify` (a failure puts the earlier units back), reloads systemd every time (so a reload that failed before is done now) and enables the timer. Run again, it changes nothing that is in place.
5. The first run records the events that are there already and sends nothing. `limen status` in a project prints no `Alerts not working` block, and a job that fails sends one line.

A project the alerts read for the first time, on their first run or later, has its events recorded as reported the same way, and none is sent; then it alerts as the others do. `limen init` in a new project rewrites the registry, which drops its ACL, and the new project has no rights yet: run the install again after it, and the next run reads the new project first, so its old events send nothing. `node /opt/limen/seat/deploy.ts <sha>` writes the units of the new release again for the account in their `User=`, and makes the watch folder when it is absent. To stop the alerts: `systemctl disable --now limen-alerts.timer`.

Moshi rings the phone when an agent needs you, through Herdr's agent hooks: pair `moshi-hook` on the box (`--store file` on Linux), `service install`, `loginctl enable-linger`.

### The watch of `main`

No ruleset protects `main` of a private repository on every GitHub plan, and a job or a coordinator that holds a write token can force-push or delete it. So after the job records, each run of the alerts watches `main` of every repository that root's watch entries name, and sends `<project folder's base name> main:forced <tip>` when `main` was updated by force, `<project folder's base name> main:deleted <tip>` when it was deleted, each with the first 12 characters of the tip it held, and `<project folder's base name> main:unwatched` when 15 runs in a row could not reach the repository. A forced update or a deletion that is undone within the minute between two runs is not seen.

- The copy: a bare repository of the alerts' own, `main/<project>.git` in their state folder, with no working tree and no tags. It holds the tip of `main` under `refs/watch/main`. Each run asks the repository for its `main` (`git ls-remote --exit-code`: gone, a tip, or out of reach, by its exit code), fetches a new tip as an object with no ref written, and moves the held tip only from its old value: forward when the old tip is an ancestor of the new one, and after a forced update only once the old tip is kept under `refs/watch/forced/<UTC time>`, so the copy loses no history it held. No fetch of the watch can update a ref by force or remove one. After a deletion the held tip stays, and the start of the deletion and the tip held at it are kept in `main/<project>.deleted` until a run sees `main` again after the deletion's line was sent; a run that sees `main` while that line is unsent adds a third word, `ended` (below). A file an older release wrote has no third word and is not ended: it holds the start and the tip, or the start alone, which reads with the held tip. A `main` made again at the held tip or on top of it sends nothing of its own.
- Each occurrence is sent once, through the same record of what was sent as the job events, which keys it by its time: a forced update by its kept ref's time, a deletion by its start, a run of 15 failures by its first run. So each new forced update or deletion sends, a tip sent before included, and so does each new run of 15 failures. A line ntfy refused is sent again at the next run: a forced update's, since its kept ref stays; a deletion's or a run of failures', since its state stays until its line was sent, though a run sees `main` again or reaches the repository again (the journal names such a state at each run), and a deletion's also while the repository cannot be reached. A run that sees `main` again, or reaches the repository, while that line is unsent writes the state back with the word `ended` after it. While that line is still unsent, `main` gone again raises an ended deletion's line again, and the repository out of reach again raises an ended count's line again and adds no failed run to it (a failed run still counts beside an ended deletion); the first such run after the line was sent starts a new deletion or run of failures under its own time, which sends a line of its own. A run of failures counts only its failed runs after that line was sent, and a deletion that no run after the send sees has no line of its own: the ended state's line stands for it, and when that line goes out in a run with `main` gone or the repository out of reach, it arrives while the new deletion or run of failures is on. One ntfy took is never sent again. A run that cannot reach a repository is named in the journal, counted in `main/<project>.failures` (the runs and the first run's time, and `ended` once ended; a file an older release wrote has no third word and is not ended), and does not fail the run; a run that reaches it ends the count, or, once the count reached 15, the first such run after its line was sent. A local failure is named in the journal and fails the run with exit 4 once every entry it can watch is done: an entry file that is missing or malformed stops the watch of its project only, and a credential of the watch that is no entry file stops none; with no `known_hosts`, or no `git` or `ssh`, no entry is watched.
- The entries are root's, never the agents': the folder `/etc/limen/watch/`, root's with mode 0700, holds for each project `<project>.address`, the repository's SSH address on one line, and `<project>.key`, the private half of a deploy key that can only read that repository, and beside them one `known_hosts` with the pinned host keys of the repository's server; `<project>` is the project folder's base name, and each file is root's with mode 0600, no link and no folder. The service loads the folder with `LoadCredential=watch:/etc/limen/watch`, and systemd hands each file over as the credential `watch_<file name>`; git reaches the repository with that key alone, no agent and no configuration of the account, those host keys alone, no prompt, and a bound on each call. The registries only name, in the journal, a registered project that has no entry, so nothing the agents' account writes decides what is watched or where.
- To watch a project: add a read-only deploy key to the repository on GitHub, write its entry files into the watch folder as root, then run the install again, which checks them. The first run of a new entry holds the tip and sends nothing. To stop watching a project, remove its two files as root and remove its deploy key on GitHub; the copy in the state folder holds no secret.

## Sweep

`limen seat sweep` is the seat's one reaper: every minute its user timer ends each running job whose wrapper is dead, in every registered project, ends the scope a finished job left with processes in it, resumes each job the subscription limit stopped 5 minutes after the reset (at most 3 times) and releases the coordinator wakes the limit held, removes the refusal files of coordinator processes that are gone and dead start-queue entries, and rings Herdr for an end nobody heard of; once a day per project it prunes the worktrees of finished jobs, retires landed and abandoned jobs to the job archive and closes the leftover Herdr tabs of closed features, deleting nothing that Git does not hold elsewhere ([Seat sweep](../commands.md#seat-sweep), [Subscription limit](../jobs.md#subscription-limit)). `limen status` and `limen show` only show a dead job (`wrapper dead; limen-sweep will finalize`), so without the timer no dead job is finalized, and `limen status` warns under `Sweep not working` while the timer is not active or the service's last run failed. A job whose processes it cannot end three runs in a row is listed under `Jobs the sweep cannot end` and sends the alert `<project folder's base name> stuck <job id>`.

It runs as `limen-sweep.service`, a user service of the agents' account (no root), with `/usr/bin/node /opt/limen/bin/limen seat sweep` and the declared PATH `/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`, every folder of it root's, stopped after 300 s; a job it resumes finds `node`, `herdr`, git and a project's toolchain on that PATH, never in the agents' home, and Pi in root's install ([The engine's install](../setup.md#package-fallbacks)). So each project's toolchain must resolve to a root-owned path within that PATH.

The same install writes the usage poll: `limen-usage.service`, with `/usr/bin/node /opt/limen/seat/usage-poll.ts run`, stopped after 60 s, and `limen-usage.timer`, every 2 minutes. Each run sends one request to the subscription's usage endpoint (`api.anthropic.com`) with the account's own Claude Code login, `~/.claude/.credentials.json`, which it never refreshes, and writes the answer to `~/.limen/usage.json`; a failed request keeps the last good reading there with the reason. A job or a coordinator wake that the subscription limit stopped with no reset time in the provider's text takes its reset from a reading at most 10 minutes old and taken after the stop ([Subscription limit](../jobs.md#subscription-limit)). The timer is the endpoint's one caller in Limen; the Polish status line below keeps its own poll until R-125 moves it onto `usage.json`, and both reach the seat together, so the seat never runs the two. `limen status` warns under `Usage not read` while the timer is not active or the service's last run failed; its journal says why (`journalctl --user -u limen-usage.service`), and an expired or refused login needs a new login to Claude Code on the account.

Install, on the agents' account, from its login shell, once lingering is on:

1. `limen seat sweep --install`. Without lingering it exits 4 and names the command for root, `loginctl enable-linger <account>`; then run it again. It writes `limen-sweep.service`, with the declared PATH (`Environment="PATH=…"`), whatever PATH the shell holds, `limen-sweep.timer`, `limen-usage.service` and `limen-usage.timer` into `~/.config/systemd/user/` where they differ, verifies the four with `systemd-analyze --user verify` (a failure puts the earlier units back), reloads the user manager and enables both timers. Both services also get each proxy name the shell holds, one `Environment=` line each, none when it holds none ([Egress](#egress)). Run again from the same proxy names, it changes nothing that is in place, whatever its PATH; from other proxy names it rewrites both services. A seat installed before the usage units came gets them from this install run again.
2. `limen seat sweep --status` prints `limen-sweep.timer is active` and `limen-usage.timer is active`, after the first minute `journalctl --user -u limen-sweep.service` ends with a final line of class `ok`, and after the first two minutes `~/.limen/usage.json` holds a `readAt`.

`node /opt/limen/seat/deploy.ts <sha>` verifies the four units of the new release with `systemd-analyze verify` in a temporary folder and writes no home, so a release that changes them needs the install again. To stop the sweep and the usage poll: `limen seat sweep --uninstall`, which disables both timers and removes the four units.

## Egress

The agents' account sends outbound traffic only to an allow-list of hosts (B2c). An nftables rule for its uid lets it send only through loopback and to no resolver, and Limen's own proxy on `127.0.0.1:3128` tunnels `CONNECT <host>:443` to the names of `EGRESS_HOSTS` in `seat/egress.ts`: `api.anthropic.com`; `github.com`, `api.github.com` and `codeload.github.com`; `registry.npmjs.org`; `repo.maven.apache.org` and `repo1.maven.org`. Every other account, root's, the alerts' and the research account's included, is not restricted.

- The rule, `limen-egress-rules.service`: a oneshot that loads `/etc/limen-egress/rules.nft` with `nft -f` before `network-pre.target`. In the table `inet limen_egress`, chain `output`, for the packets of the account's uid (`meta skuid`): TCP and UDP to port 53 are rejected, a stub resolver on loopback included, so only the proxy resolves names; every packet through `lo` is accepted; every other packet is rejected, so a client fails at once instead of after a timeout. Each load replaces the table whole.
- The proxy, `limen-egress.service`: `/usr/bin/node /opt/limen/seat/egress-proxy.ts run` on a system account of its own, with `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome` and `PrivateTmp`, restarted whenever it ends. It reads one request head of at most 8 KiB within 10 s and accepts only `CONNECT <host>:443 HTTP/1.x` whose host, in lower case and without one trailing dot, is a listed name. It resolves the name itself and refuses an address that is loopback, private (the shared space `100.64.0.0/10` included), link-local, unspecified or multicast, so a changed DNS answer cannot lead the account to the seat's own services; an IPv4-mapped address and one of the NAT64 prefix `64:ff9b::/96`, which a DNS64 resolver gives, are judged by the IPv4 address they embed. It connects within 10 s, answers `200 Connection Established` and passes the bytes both ways, those sent after the head included, until a side closes or 15 minutes pass with no byte. Another method gets `405`; anything else, a failed resolution or connection included, gets `403`. It does not inspect TLS: a client can name a listed host in `CONNECT` and another in its TLS handshake on a shared front, which the rule still limits to the listed names' addresses.
- The log: one line per connection in the proxy's journal, `allowed <host>` or `refused <host>:<port>: <reason>` (`-` when no host was read), with control characters escaped. A port the proxy cannot take ends it with exit 4 (`cannot listen on 127.0.0.1:3128: …`), and systemd starts it again; an error of its server once it listens, such as an accept that failed for want of file descriptors, is one line, `the proxy's server failed and keeps serving: …`, and the proxy keeps serving.

The account's network users find the proxy by seven names, which its profile exports (the file its login shell reads, such as `~/.profile`):

```bash
export HTTPS_PROXY=http://127.0.0.1:3128 https_proxy=http://127.0.0.1:3128
export HTTP_PROXY=http://127.0.0.1:3128 http_proxy=http://127.0.0.1:3128
export NO_PROXY=127.0.0.1,localhost,::1 no_proxy=127.0.0.1,localhost,::1
export NODE_USE_ENV_PROXY=1
```

Pi, Claude Code under the bridge, git, gh, npm and curl read the first six; Node's own `fetch`, which the usage poll uses, follows them only with `NODE_USE_ENV_PROXY=1`. The coordinator's shell reads the profile, a job takes the seven names from its spawner ([A job's environment](../jobs.md#a-jobs-environment)), and `limen seat sweep --install` writes those its shell holds into the sweep's and the usage poll's services, as it writes the PATH; before the names are in the profile, those services hold none and reach the network directly. git reaches GitHub only over HTTPS through the proxy: a remote over SSH (port 22) is refused by the rule. Maven reads none of the names: a project that builds with Maven sets the proxy in its own settings (`~/.m2/settings.xml`) as a seat step.

Install in this order (seat step 5.16 of `adrian-rebuild/plan.md`):

1. As root, create the proxy's account: `useradd --system --no-create-home --shell /usr/sbin/nologin <name>`; the name stays on the seat.
2. As root, `node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>`. It refuses unless it runs as root, both accounts exist, they differ and neither has uid 0. It renders the rules for the agents' uid and checks them with `nft -c -f` (a failure writes nothing), writes `/etc/limen-egress/rules.nft`, root's with mode 0644, writes both units into `/etc/systemd/system/` where they differ and verifies them with `systemd-analyze verify` (a failure puts the earlier units back), reloads systemd and enables the rules, then the proxy, each with `--now`. A failed step names what that run put in place and the command to run again; run again, it changes nothing that is in place.
3. On the agents' account: add the seven lines to its profile, open a new login shell, and run `limen seat sweep --install` again from it.
4. Measure: run one job and one coordinator turn, then read the refused lines, `journalctl -u limen-egress.service | grep refused`. Each host that Claude Code under the bridge or Pi needs is added to `EGRESS_HOSTS` by a commit; once that commit is deployed, `systemctl restart limen-egress.service` makes the proxy read the new list. A process that ignores the proxy names fails on the rule's reject, which names no host, and leaves no line in the proxy's journal.

`node /opt/limen/seat/deploy.ts <sha>` checks the new release's rules, rendered for uid 65534 into a temporary file, with `nft -c -f` (`node seat/egress.ts rules`), which loads nothing; a failure returns the checkout to the previous commit with exit 4. The deployment runs the verifications its own deployed version lists, so this check first runs at the deployment after the one that brings it. The deployment writes neither the rules nor the units: after a release that changes them, run the install again, then `systemctl restart limen-egress-rules.service limen-egress.service`, since `enable --now` does not restart a unit that runs.

To remove the rule and the proxy, as root: `node /opt/limen/seat/egress.ts uninstall`. It disables both units with `--now`, removes them and the rules file, deletes the table and reloads systemd; run again, it runs every step again. Then remove the seven lines from the agents' profile and run `limen seat sweep --install` again from a new login shell.

## Pi extensions

`coordinator-handoff.ts` and `statusline.ts` are the Pi extensions that this seat loads from `~/.pi/agent/extensions/` for every session, byte for byte as they run there. Limen does not install them. They change how a coordinator works, so a change of them belongs in a commit here.

- `coordinator-handoff.ts`: when a coordinator's context passes 30 % of the window, it asks for a handoff note and, after `.limen/coordinator-handoff.request`, opens a new session in the same pane with that note as its first message.
- `statusline.ts`: the model, the time, the cost, the context and the 5 h and 7 d limits of Claude in the status line, in Polish.

`herdr-agent-state.ts` lies beside them on the seat, but `herdr integration install pi` writes and updates it, so it is not kept here.

To use the copies of a checkout, link them: `ln -sf "$PWD"/docs/seat/{coordinator-handoff,statusline}.ts ~/.pi/agent/extensions/`. A copy that differs from the seat shows with `for f in coordinator-handoff statusline; do diff docs/seat/$f.ts ~/.pi/agent/extensions/$f.ts; done`.

The extension `quota-resume.ts`, which typed a message into the coordinator after a limit, is cut: `limen seat sweep` resumes the jobs itself. A seat that still links it removes the link: `rm ~/.pi/agent/extensions/quota-resume.ts`.

## Prune

The old `limen-prune.{service,timer}` units are cut: `limen prune` exits 2 and names `limen seat sweep`, whose timer prunes and retires once a day. A seat that still has them disables them as root: `systemctl disable --now limen-prune.timer`, then removes both units from `/etc/systemd/system/` with the drop-in folder `limen-prune.service.d/`.

## From the Mac (window)

```bash
herdr --remote you@seat-name
# optional: --session <name> if the seat is not using the default session
```

The coordinator runs **on the seat**, on the board's engine. Do not `limen spawn` from a laptop clone of the same repo.

Preview: on the seat, bind the app to `127.0.0.1`, then `tailscale serve 3000`. Open the printed HTTPS URL. Do not `tailscale funnel` unless you mean the public internet.

## Prove, in this order

1. Detached job finishes with the lid closed; `limen show <id>` on the box says `done`. A detached job that fails sends one alert to the phone.
2. `herdr --remote` → `limen status` shows that same id.
3. Preview URL opens on the Mac. No `git pull`.

If 1 fails, do not move the coordinator. If 1–3 work, the laptop is a window from then on.

## Linux process identity

Limen reads process identity from `/proc/<pid>/stat`; `limen stop` uses it. Every job runs in its own systemd user scope, `limen-job-<id>.scope`, outside Herdr's cgroup: a restart of Herdr does not end a job, and the end of a job stops every process of its scope, a detached one included. A restart of the account's user manager ends every running job `failed`, kind `signal`, since its TERM comes with no stop request, and the alerts send one line for each. Job files are truth.

## GitHub doorbell

Use root's GitHub setup, `seat/github-setup.ts` in the release, and the [remote operator trial](../remote.md#github-doorbell-opt-in-per-project). Root runs it from the root-owned release at `/opt/limen`, never from the worker checkout: `node /opt/limen/seat/github-setup.ts install --worker <account> --app-id <n> --key <absolute path> [--pin <project root> <owner/repo>]…`. It needs root-owned Node 24, Herdr and the release with its `/usr/local/bin/limen` symlink first (phase 4 of [agent-setup.md](agent-setup.md)) and refuses until `/usr/bin/node` and `/opt/limen/bin/limen` are root's. It makes the poller's account and group, a private poller key and state, root's pins, root's settings file `/etc/limen-github/poller.json` (root's, group `limen-github`, 0640: the App, the worker's uid and its registry), registry and limits-file ACLs, the narrow sudo handoff, the poller's units from their typed definitions in `seat/units.ts`, and a stopped timer; it removes an older `/etc/limen-github/poller.env`, which the poller no longer reads. In a fresh noninteractive SSH shell, `command -v limen` must resolve to that symlink. Do not put the App PEM in a checkout or worker home. Do not run `github poll` until all doctor findings except the stopped timer are repaired, enable the timer, then rerun doctor. Each registered repository switches the `github` module on in its `.agents/limen/limits.json` (`"modules": {"github": true}`) before its `github connect`; the poller skips a registered repository whose switch is off. A second registered repository uses the same seat App/timer and its own `github connect` in its persistent coordinator.

The historical Alice draft under `tmp/` is not a deployment source. Use a root-owned Node 24 binary source, not a symlink to `~overment/.nvm`; a worker-owned Node or Herdr binary is unsafe even at mode 0755. A poller can execute worker-owned code and expose its key.

## Not built

`LIMEN_SPAWN` and `LIMEN_NOTIFY` do not exist.

Pickup narrative and traps: [docs/remote.md](../remote.md).
