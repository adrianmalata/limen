# Seat setup for a coding agent

**Paste this whole file into your coding agent.** The agent sets up one Limen seat: a Linux VPS, x86_64 or arm64, that runs jobs while the laptop lid is closed. It works from the laptop over SSH, runs a Check after each step, and stops at each HUMAN step. Background: [remote.md](../remote.md).

## Phase map

| Phase | What | Who | Where |
|---|---|---|---|
| 0 | Laptop ready | HUMAN | laptop |
| 1 | CPU, box, break-glass SSH | HUMAN, then agent | laptop → public IP |
| 2 | Tailscale, admin SSH | HUMAN approves, agent | laptop → tailnet |
| 3 | Worker without sudo | agent | root |
| 4 | Tools and logins | agent, then HUMAN logins | root, worker |
| 5 | Project and `limen init` | agent | worker |
| 6 | Phone: Moshi and the alerts | agent, then HUMAN pairs and subscribes | root, worker |
| 7 | Owner channel, Herdr coordinator | agent and HUMAN | root, worker, coordinator pane |
| 8 | Sweep timer | agent | worker |
| 9 | Preview | agent, HUMAN gate | worker, root |
| 10 | Lid-closed proof, lock-down | HUMAN, agent | pane, laptop |
| 11–14 | GitHub module (opt-in) | HUMAN, agent | GitHub, root, pane |

## Fill in

```sh
# Ask the human for these values once, at the start.
SEAT_NAME=        # Tailscale machine name, e.g. shop-seat
PUBLIC_IP=        # VPS public IPv4; break-glass SSH only
ADMIN_KEY=        # laptop private key for root over Tailscale (daily admin), e.g. ~/.ssh/shop-seat-admin
BREAK_GLASS_KEY=  # a different laptop private key for root over PUBLIC_IP, e.g. ~/.ssh/shop-seat-glass
WORKER=           # Unix user for the coordinator and all jobs; never sudo
WORKER_KEY=       # a third laptop private key, for WORKER, e.g. ~/.ssh/shop-seat-worker
PROJECT_REPO=     # OWNER/REPO on github.com; the seat works on its main branch
LIMEN_REPO=       # HTTPS address of the Limen repository that holds this file; the human gives it
LIMEN_REV=        # 40-hex Limen commit on main that contains this file; the human picks it
MODEL_FLAGS=      # --provider P --model M --thinking T: the route of every role in the project's routes file (docs/setup.md#routes-file)
MOSHI=yes         # yes when the phone takes Moshi's agent hooks; the alerts (ntfy) run on every seat
ALERTS=           # Unix user of the alerts: an account of its own, never WORKER; the human picks the name
# The agent writes these during the run.
SEAT_HOST=        # phase 2: the full MagicDNS name
APP_ID=           # phase 11: the human gives it; not a secret
# Fixed values. Do not ask for them.
PROJECT_DIR=/home/$WORKER/REPO_NAME  # REPO_NAME: the REPO part of PROJECT_REPO
ADMIN_SSH=$SEAT_NAME-root            # laptop alias: root over Tailscale
BREAK_GLASS_SSH=$SEAT_NAME-public    # laptop alias: root over PUBLIC_IP
PEM_SOURCE=/root/limen-app.pem       # root-only file; never in a worker home
```

## Who runs a step, and where

| Label | Who | Where |
|---|---|---|
| `mac$` | agent | the laptop |
| `root$` | agent | root on the seat, through `$BREAK_GLASS_SSH` (phases 1–2) or `$ADMIN_SSH` (after phase 2) |
| `worker$` | agent | `WORKER` on the seat, through `ssh $SEAT_HOST` |
| `pane$` | HUMAN | the coordinator pane in Herdr on the seat |
| **HUMAN** | the human | a terminal **on the laptop**, unless the step says `pane$` |

**HUMAN steps run on the laptop.** The SSH keys are on the laptop, so every HUMAN `ssh` starts there. Never run a HUMAN step from another server (for example an older seat). The wrong host shows `Permission denied (publickey)` or `no such identity`.

## Rules for the agent

1. Never ask for, read, print, or store a secret: the App PEM, a Moshi pairing token, a provider login, a `gh` token, an ntfy topic. The HUMAN types them in their own terminal.
2. At a HUMAN step, say what the human must do, with the fill-in values in each command. Then wait until the human says it is done. Then run the Check.
3. Run every Check. A Check states the expected result; some expected results are a non-zero exit. If the result differs, STOP: show the command and its output, and ask the human. Do not invent a repair. `ExperimentalWarning` lines on stderr are not failures.
4. Before you send a command, replace each `$NAME` from the fill-in block with its value. Lower-case variables, such as `$node_arch` or `$token`, belong to the block; leave them. `root$` runs `ssh $ADMIN_SSH bash -ls <<'EOF'`, then `set -euo pipefail`, the commands, and `EOF`, so a failed line stops the block. `worker$` runs the same through `ssh $SEAT_HOST`. Run each Check in its own call without `set -e`. Each call starts in the home directory.
5. A word in capitals inside a HUMAN command, such as `TOPIC` or `PEM_FILE`, is a value that the human types. Never put `<…>` in a command that the human types: the shell reads `<` as a redirect.
6. Identify the seat by `PUBLIC_IP` and its Tailscale address, never by its hostname. A provider can name the VPS `ubuntu-s-…`, the same style as other servers.
7. Public inbound: port 22 only, for break-glass SSH with `BREAK_GLASS_KEY`. Admin and worker SSH run over the tailnet only. Tailnet inbound: allowed. Never run `tailscale up --ssh` (this guide uses OpenSSH keys on the tailnet), `tailscale funnel`, an unattended reboot, or Docker `-p` without `127.0.0.1:`.
8. Run `limen init` only in `PROJECT_DIR`. Never run it in a tool folder such as `~/.nvm`.
9. Do not push, and do not merge into `main` by hand, in any repository. The owner channel publishes each project's `main` to GitHub by the coverage rule ([The owner channel](README.md#the-owner-channel)), and the agents' `gh` login holds a read-only token.
10. Never run `limen github poll`. Never enable `limen-github.timer` while `limen github doctor` shows a `FIX` other than the timer row.

## 0 · Laptop ready

- **HUMAN · laptop:** the laptop has `ssh`, `curl`, Tailscale and Herdr 0.9.3. Limen runs on the seat alone, from root's release that phase 4 installs, since it supports Linux only ([Requirements](../setup.md#requirements)).
- **HUMAN · laptop:** three different key pairs exist at `ADMIN_KEY`, `BREAK_GLASS_KEY`, and `WORKER_KEY`, each with its `.pub` file. To make a missing pair: `ssh-keygen -t ed25519 -f $ADMIN_KEY` (and the same for the other two paths).
- **HUMAN · phone:** Tailscale, the ntfy app (for the alerts), and Moshi when `MOSHI` is `yes`.
- **Check:** mac$ `herdr --version` prints `herdr 0.9.3`; `ssh-keygen -lf $ADMIN_KEY.pub; ssh-keygen -lf $BREAK_GLASS_KEY.pub; ssh-keygen -lf $WORKER_KEY.pub` prints three different `SHA256:` fingerprints; `test -f $ADMIN_KEY && test -f $BREAK_GLASS_KEY && test -f $WORKER_KEY` exits 0. **STOP** if not.

## 1 · CPU, box, and break-glass SSH

- **HUMAN:** create an Ubuntu LTS VPS, x86_64 or arm64, with 8 GB RAM, 150 GB disk or more, 2+ vCPU, and the `BREAK_GLASS_KEY` public key. Write down its public IPv4 as `PUBLIC_IP`. The provider hostname does not matter (rule 6).
- **HUMAN · laptop:** add `Host $BREAK_GLASS_SSH` to `~/.ssh/config`: `HostName $PUBLIC_IP`, `User root`, `IdentityFile $BREAK_GLASS_KEY`, `IdentitiesOnly yes`.
- **Check, before any download:** mac$ `ssh -o StrictHostKeyChecking=accept-new $BREAK_GLASS_SSH uname -m` prints `x86_64` or `aarch64`. **STOP** on any other value. Each later download picks its file from this value. Until phase 2 ends, `root$` runs through `$BREAK_GLASS_SSH`.
- root$ `printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/00-limen.conf && sshd -t && systemctl reload ssh && printf 'Unattended-Upgrade::Automatic-Reboot "false";\n' > /etc/apt/apt.conf.d/51-no-auto-reboot`
- root$ `ufw allow OpenSSH && ufw --force enable && apt-get update && apt-get install -y git gh acl mosh python3` (apt checks the signed Ubuntu archive and picks the CPU type).
- **Check:** root$ `sshd -T | grep -E '^(port|passwordauthentication|kbdinteractiveauthentication|permitrootlogin) '` shows `port 22`, both authentications `no`, and `permitrootlogin without-password`; `ufw status verbose` shows `Status: active`, `Default: deny (incoming)`, and only `22/tcp (OpenSSH)` rules. **STOP** if not.

## 2 · Tailscale and admin SSH

- root$ `curl -fsSL https://tailscale.com/install.sh | sh` (the script adds the signed Tailscale apt repository; apt picks the CPU type).
- **HUMAN · laptop:** `ssh -t $BREAK_GLASS_SSH tailscale up --hostname=$SEAT_NAME`. Open the URL that it prints and approve the node. The command returns after the approval. `--hostname` sets the tailnet name only; the Linux hostname can stay as the provider set it.
- root$ `ufw allow in on tailscale0 && tailscale ip -4 && tailscale status --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))'`. Write the last line into `SEAT_HOST`.
- mac$ `{ printf 'from="100.64.0.0/10,fd7a:115c:a1e0::/48" '; cat $ADMIN_KEY.pub; } | ssh $BREAK_GLASS_SSH 'cat >> /root/.ssh/authorized_keys'`. With the `from=` prefix, sshd accepts `ADMIN_KEY` only from tailnet addresses ([100.x](https://tailscale.com/kb/1015/100.x-addresses), [IPv6](https://tailscale.com/kb/1033/ip-and-dns-addresses)).
- **HUMAN · laptop:** add two hosts to `~/.ssh/config`. `Host $ADMIN_SSH`: `HostName $SEAT_HOST`, `User root`, `IdentityFile $ADMIN_KEY`, `IdentitiesOnly yes`. `Host $SEAT_HOST`: `User $WORKER`, `IdentityFile $WORKER_KEY`, `IdentitiesOnly yes`.
- **Check:** mac$ `tailscale status | grep -w $SEAT_NAME` shows the same `100.` address that root$ `tailscale ip -4` printed. mac$ `ssh -o StrictHostKeyChecking=accept-new $ADMIN_SSH 'echo ${SSH_CONNECTION%% *}'` prints an address that starts with `100.` or `fd7a:115c:a1e0:`; `ssh -o HostName=$PUBLIC_IP $ADMIN_SSH true` exits 255 with `Permission denied (publickey)`. root$ `tailscale status` lists the laptop and the phone; `ufw status verbose` shows `Default: deny (incoming)` and only `22/tcp (OpenSSH)`, `Anywhere on tailscale0`, and their `(v6)` rules. **STOP** if any differs.
- From now on, `root$` runs through `$ADMIN_SSH`. Admin SSH runs over Tailscale only. `$BREAK_GLASS_SSH` is break-glass: use it only when Tailscale is down.

## 3 · Worker without sudo

- root$ `adduser --disabled-password --gecos "" $WORKER && install -d -o $WORKER -g $WORKER -m 700 /home/$WORKER/.ssh && loginctl enable-linger $WORKER`
- mac$ `ssh $ADMIN_SSH "cat > /home/$WORKER/.ssh/authorized_keys && chown $WORKER:$WORKER /home/$WORKER/.ssh/authorized_keys && chmod 600 /home/$WORKER/.ssh/authorized_keys" < $WORKER_KEY.pub`
- root$ `printf 'AllowUsers root %s@100.64.0.0/10 %s@fd7a:115c:a1e0::/48\n' $WORKER $WORKER >> /etc/ssh/sshd_config.d/00-limen.conf && sshd -t && systemctl reload ssh`. The worker logs in over the tailnet only, even with a key that a job adds. Root keeps the public break-glass login.
- **Check:** root$ `id -nG $WORKER` has no `sudo`, `wheel`, or `admin`; `sudo -l -U $WORKER` says `not allowed`; `grep -rl $WORKER /etc/sudoers /etc/sudoers.d` prints nothing; `loginctl show-user $WORKER -p Linger` is `Linger=yes`. mac$ `ssh -o StrictHostKeyChecking=accept-new $SEAT_HOST true` exits 0; `ssh -o IdentitiesOnly=yes -i $WORKER_KEY $WORKER@$PUBLIC_IP true` exits 255 with `Permission denied (publickey)`. **STOP** if any differs.

## 4 · Tools and logins

- root$ one root-owned Limen release, for the worker now and the poller later. Never `npm link` a worker clone. `git clone --branch main $LIMEN_REPO /opt/limen && git -C /opt/limen checkout --detach $LIMEN_REV && chown -R root:root /opt/limen && chmod -R go-w /opt/limen && ln -sfnT /opt/limen/bin/limen /usr/local/bin/limen`
- root$ install root's Node 26.15.0 as its whole release tree, `/opt/node-v26.15.0-linux-x64` on x86_64 or `/opt/node-v26.15.0-linux-arm64` on arm64, and Herdr 0.9.3. The `case` picks the file and checksum for this CPU. Each checksum is checked before its file is extracted or installed, and the block exits when one does not match. The tree is root's and writable by no one else, and four links point into it: `/usr/bin/node` and `/usr/local/bin/node` to its `bin/node`, `/usr/local/bin/npm` to its `bin/npm`, and `/usr/local/bin/npx` to its `bin/npx`. Root installs the engine with that npm below.
```sh
case $(uname -m) in
  x86_64)  node_arch=x64 herdr_arch=x86_64
           node_sha=8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6
           herdr_sha=18a8dc65f1c2fa485884344356dea1cfd911c6f06cf46fa78e193f4087f4dba7 ;;
  aarch64) node_arch=arm64 herdr_arch=aarch64
           node_sha=9e5b85bcf94d014fa1790a3215f9d72974ad5832fa9f9b9459fa01d415fd30af
           herdr_sha=4de7aa3e25678812e92960de64f7c2aaa1bca1f0f80a3c5e559837e231e1f5c0 ;;
  *) echo "unsupported CPU $(uname -m)" >&2; exit 1 ;;
esac
node_dir=node-v26.15.0-linux-$node_arch
install -d -o root -g root -m 0700 /root/install
curl -fsSL https://nodejs.org/dist/v26.15.0/$node_dir.tar.xz -o /root/install/node.tar.xz
echo "$node_sha  /root/install/node.tar.xz" | sha256sum -c - || exit 1
tar -xJf /root/install/node.tar.xz -C /opt --no-same-owner
chown -R root:root /opt/$node_dir && chmod -R go-w /opt/$node_dir
ln -sfnT /opt/$node_dir/bin/node /usr/bin/node
ln -sfnT /opt/$node_dir/bin/node /usr/local/bin/node
ln -sfnT /opt/$node_dir/bin/npm /usr/local/bin/npm
ln -sfnT /opt/$node_dir/bin/npx /usr/local/bin/npx
curl -fsSL https://github.com/herdrdev/herdr/releases/download/v0.9.3/herdr-linux-$herdr_arch -o /root/install/herdr
echo "$herdr_sha  /root/install/herdr" | sha256sum -c - || exit 1
chown root:root /root/install/herdr
chmod 0755 /root/install/herdr
install -o root -g root -m 0755 /root/install/herdr /usr/local/bin/herdr
```
- Checksum sources: Node [SHASUMS256.txt](https://nodejs.org/dist/v26.15.0/SHASUMS256.txt); Herdr, the `sha256:` digest of each asset on the [Herdr v0.9.3](https://github.com/herdrdev/herdr/releases/tag/v0.9.3) release page. **STOP** if a `sha256sum -c` line does not end in `OK`.
- **Check:** root$ `command -v npm` is `/usr/local/bin/npm` and `npm --version` exits 0. **STOP** if not.
- root$ `node /opt/limen/seat/engine-setup.ts install --account $WORKER`. It runs the npm above. It installs Pi 1.11.0, the bridge 5.0.3 and the latest Claude Code into `/opt/limen-engine` with npm's `--ignore-scripts`, checks the integrity of Pi and the bridge, hard-links the native binary `claude` of Claude Code's platform package for the seat's CPU (`@anthropic-ai/claude-code-linux-x64` on x86_64) over the placeholder `bin/claude.exe` that Claude Code's install script would replace, running no package script, makes the job agent folder `/opt/limen-engine/pi-agent` and the coordinator agent folder `/opt/limen-engine/coordinator-agent`, and makes the whole tree root's and writable by no one else ([Engine](README.md#engine)). Pi's store of logins lies outside that tree: Pi locks it at every read with a folder beside it, which `WORKER` could not make in a folder of root's, so each agent folder's `auth.json` is root's link to `/var/lib/limen-engine-auth/pi-agent.json` or `/var/lib/limen-engine-auth/coordinator-agent.json`, and the install makes `/var/lib/limen-engine-auth` `WORKER`'s with mode 0700 and each store `WORKER`'s with mode 0600, `{}` when it is missing and kept when it is there. It refuses an account that does not exist or has uid 0. Before it, read `/home/$WORKER/.claude/settings.json` and `/home/$WORKER/.claude/CLAUDE.md`: jobs and the coordinator stop loading them.
- **Check:** the tool exits 0, its line `installed …` names `@earendil-works/pi-coding-agent 1.11.0` and `@vanillagreen/pi-claude-bridge 5.0.3`, and its line `placed Claude Code's native binary …` names the platform package; root$ `stat -c '%U %a %n' /opt/limen-engine /opt/limen-engine/pi-agent /opt/limen-engine/pi-agent/claude-bridge.json /opt/limen-engine/coordinator-agent /opt/limen-engine/coordinator-agent/claude-bridge.json` prints `root 755`, `root 755`, `root 644`, `root 755` and `root 644`. **STOP** if not.
- **HUMAN · GitHub:** make a fine-grained token that can only read `PROJECT_REPO`: Contents and Metadata read-only, and Actions read-only, which the seat sweep uses to read the check runs of the published `main` ([Sweep](README.md#sweep)). The agents' `gh` login holds this token and no token that writes (rule 9, [The owner channel](README.md#the-owner-channel)).
- **HUMAN · laptop** (not from another server): `ssh -t $SEAT_HOST`. In that seat shell, run `gh auth login --hostname github.com --with-token`, paste the token and end the input with Ctrl-D, then `gh config set git_protocol https -h github.com` and `gh auth setup-git`. Then log `WORKER` in to Claude Code, whose login every job and coordinator turn runs on: `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe auth login`, and open the link it prints. No `pi` of the account runs a job, and step 5.20 removes the account's own ([Engine](README.md#engine)).
- **The login's time limit:** every job and every coordinator turn runs Claude Code on `WORKER`'s Claude Code login, which has a time limit. When it is gone, or cannot be renewed, the alerts ring `seat login <CODE>` (phase 6, [Alerts](README.md#alerts)). The HUMAN then renews it as `WORKER` in a login shell (`bash -l`, so its profile sets the proxy names): `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe auth login`, and opens the link it prints. The usage poll's journal names the same command.
- **Why HTTPS:** Git over SSH on the seat needs a seat key. A key with a passphrase blocks every batch `git` call, and a key without one is a new secret on the seat. HTTPS with the `gh` credential helper needs neither.
- **Who uses the login:** the account's `gh` login and the git helper that `gh auth setup-git` installs serve the coordinator, such as the fetch of `limen github review`, and the seat sweep, which reads the check runs with it. A job does not see them: its environment gives git an empty `credential.helper`, an empty `GIT_ASKPASS` and `GIT_TERMINAL_PROMPT=0`, and gh a configuration folder that does not exist ([A job's environment](../jobs.md#a-jobs-environment)); a login gh keeps in a system keyring instead of its files would still be found. `gh auth status` here names where the token is stored, and `gh api user --silent` fails in a job when no login reaches it. The files stay readable by a job's process, which runs as the same account.
- **Check:** worker$ `node -v` is `v26.15.0`; `command -v limen` is `/usr/local/bin/limen`; `git -C /opt/limen -c safe.directory=/opt/limen rev-parse HEAD` is `LIMEN_REV`; `test -f /opt/limen/docs/seat/agent-setup.md` exits 0; `herdr --version` is `herdr 0.9.3`; `gh auth status` exits 0; `gh config get git_protocol -h github.com` is `https`. **STOP** on any mismatch.

## 5 · Project and `limen init`

`limen init` registers the Git top-level folder of the current directory in `~/.limen/projects` (`src/project/setup.ts:39,91`). In a tool folder that is a Git clone, it registers a junk project.

- worker$ `gh repo clone $PROJECT_REPO $PROJECT_DIR -- --branch main && cd $PROJECT_DIR && test "$(git rev-parse --show-toplevel)" = $PROJECT_DIR && limen init`
- If the clone asks for a passphrase or fails with `Permission denied (publickey)`, Git uses SSH. Run worker$ `gh config set git_protocol https -h github.com && rm -rf $PROJECT_DIR`, then clone again. Do not add a seat SSH key for this.
- **Check:** worker$ `git -C $PROJECT_DIR remote get-url origin` starts with `https://github.com/`; `git -C $PROJECT_DIR branch --show-current` is `main`, the branch the owner channel publishes and the seat sweep's steps move ([The owner channel](README.md#the-owner-channel)); `cat ~/.limen/projects` prints `PROJECT_DIR` and no other line (on a seat with older projects: only roots that the HUMAN names); `test -d $PROJECT_DIR/.limen/jobs` exits 0. **STOP** if not.
- Fix, only with HUMAN approval, for a junk line such as `/home/$WORKER/.nvm`: worker$ `grep -vFx /home/$WORKER/.nvm ~/.limen/projects > ~/.limen/projects.new; cat ~/.limen/projects.new > ~/.limen/projects; rm ~/.limen/projects.new` (`cat >` keeps the file and the poller's read ACL). If the GitHub module already runs on this seat, run the first phase 14 Check (`cd $PROJECT_DIR && limen github doctor && limen github status`) again after this. `limen init` in a new project rewrites the list file and keeps its ACL (`src/project/seat.ts`), but gives the poller no right on the new project's folders; with the GitHub module, run the phase 12 block again after it.
- worker$ `cd $PROJECT_DIR && git status --short`. Show it to the HUMAN: `limen init` adds `spec/`, `.agents/limen/` with `limits.json` and `routes.json`, and a `.gitignore` line; it adds no hook file, since the coordinator's start tool loads Limen's hooks from `/opt/limen`. `limen init` printed each value of the two settings files it wrote (`maxJobs` 1, every module off, and the routes of the coordinator, the worker and the reviewer); a file that was there already has a `kept` line and stays as it was. The HUMAN checks both files and decides whether to commit them. Do not push. Jobs branch from the last commit.

Each checkout where `limen init` runs is its own project, with its own `.limen/` job files, and on this seat `PROJECT_DIR` is the only one that runs jobs. Never copy `.limen/` to another host. A job is visible only on the seat that started it, and only a project on the seat gets the GitHub module's wakes.

## 6 · Phone: Moshi and the alerts

Two channels reach the phone. Moshi's **agent hooks** ring it when an agent needs you (when `MOSHI` is `yes`). The **alerts** send one line for each event of the list in [Alerts](README.md#alerts), of every registered project and of the seat itself, among them a failed job, a long start-queue wait, a forced update or deletion of a watched `main`, and a lost Claude Code login of `WORKER`, `seat login <CODE>` (phase 4), on every seat: they are the only escalation path to the human. Moshi has a second feature, **Host setup** (Easy Pair), which gives the phone SSH access to the seat; this phase does not set it up. The hook token is not an SSH key.

Moshi, when `MOSHI` is `yes`:

- Moshi: root$ install `moshi-hook` 0.3.19 for this CPU. Checksum source: [checksums.txt](https://cdn.getmoshi.app/hook/v0.3.19/checksums.txt).
```sh
case $(uname -m) in
  x86_64)  moshi_arch=x86_64 moshi_sha=c94ce3de5b8e7b6d1b9f12d501a95db047f01bf32b6b837e29a4229267ee79d4 ;;
  aarch64) moshi_arch=arm64  moshi_sha=12c06299a4770f0ad8125e95cd49cc6f712d18ae12308af9d2250859b67a7b8e ;;
  *) echo "unsupported CPU $(uname -m)" >&2; exit 1 ;;
esac
curl -fsSL https://cdn.getmoshi.app/hook/v0.3.19/moshi-hook_Linux_$moshi_arch.tar.gz -o /root/install/moshi.tgz
echo "$moshi_sha  /root/install/moshi.tgz" | sha256sum -c -
tar -xzf /root/install/moshi.tgz -C /usr/local/bin moshi-hook
chown root:root /usr/local/bin/moshi-hook && chmod 0755 /usr/local/bin/moshi-hook
```
- worker$ `moshi-hook install && moshi-hook service install`
- **HUMAN · phone:** in Moshi, open Settings → **Hooks** (Agent Hooks), not Integrations, and copy the pairing token.
- **HUMAN · laptop:** pair on the seat, not in the Mac Keychain. The command asks for the token and does not echo it: `ssh -t $SEAT_HOST 'read -rsp "Moshi token: " token; echo; moshi-hook pair --store file --name $SEAT_NAME --token "$token"'`
- **Check:** worker$ `moshi-hook status` says paired and the daemon runs. **STOP** on `unpaired`. This proves the pairing only.

The alerts, on every seat. An alert is one line with no title, such as `<project folder's base name> failed:<kind> <job id>`, as in `shop failed:quota 2026-11-16-f001-work-a-37c02ed6`, or `<project folder's base name> queue <job id>` for a job whose start-queue wait got its diagnosis; [Alerts](README.md#alerts) lists every event: no path, job text or command line leaves the seat, and of a job's label nothing but the slug of its first words that the job's id carries, and `limen status` over SSH gives the details. A job that ends `done` sends nothing. They run every minute as `limen-alerts.service` on the `ALERTS` account, which reads the job records and cannot write any file of `WORKER`; the topic reaches them only as a systemd credential.

- **HUMAN · phone:** in the ntfy app, subscribe to a long random topic. **HUMAN · laptop:** `curl -d test https://ntfy.sh/TOPIC`; the phone must buzz.
- root$ `useradd --system --no-create-home --shell /usr/sbin/nologin $ALERTS && install -d -o root -g root -m 0755 /etc/limen && install -o root -g root -m 0600 /dev/null /etc/limen/alerts-topic && command -v setfacl && command -v git && command -v ssh`. `setfacl` comes with the package `acl`, `ssh` with the OpenSSH client, which the watch of `main` below needs with `git`; the install checks them too.
- **HUMAN**, as root in their own terminal: write the topic into `/etc/limen/alerts-topic` with an editor, so that it stays out of the shell history.
- root$ `node /opt/limen/seat/alerts.ts install --account $ALERTS`. It refuses unless it runs as root, the account exists and is the alerts' own (not uid 0, and not `WORKER`, whose home holds the registry), the topic file is root's with mode 0600, and the registry names a project. It grants `ALERTS` traverse rights (`--x`) by ACL on each folder above the registry and above each registered project's `.limen/jobs`, read and traverse (`r-x`) on `.limen/jobs`, and read on the registry; it writes `limen-alerts.service` and `limen-alerts.timer` into `/etc/systemd/system/` where they differ, verifies them with `systemd-analyze verify`, reloads systemd every time and enables the timer. Run again, it changes nothing that is in place.
- **Check:** root$ `systemctl is-active limen-alerts.timer` is `active`; after two minutes `systemctl show -p Result limen-alerts.service` is `Result=success`, and `journalctl -u limen-alerts.service --no-pager` shows `first read of … recorded as reported, none sent` once; worker$ `cd $PROJECT_DIR && limen status` prints no `Alerts not working` block. **STOP** if not.
- `limen init` in a new project rewrites `~/.limen/projects` and keeps its ACL, so the alerts still read the registry, but the new project's own folders have no rights yet: run the install again after it. Until then each run names what it cannot read and fails, and `limen status` says so. The first run that reads the new project records its events as reported and sends none, as the journal's `first read of 1 project: …` line says.

The watch of `main`, on every seat whose project's `main` no ruleset protects ([The watch of `main`](README.md#the-watch-of-main)). Each run of the alerts also watches `main` of the project's repository with a deploy key that can only read it, and sends `<project folder's base name> main:forced <tip>` or `<project folder's base name> main:deleted <tip>` when `main` was updated by force or deleted, and `<project folder's base name> main:unwatched` after 15 runs in a row that could not reach it. The key, the address and the host keys are root's files in `/etc/limen/watch/`, never `WORKER`'s, and nothing in `WORKER`'s registry or checkout decides what is watched.

- root$ `umask 077 && W=/etc/limen/watch/$(basename $PROJECT_DIR) && install -d -o root -g root -m 0700 /etc/limen/watch && ssh-keygen -q -t ed25519 -N '' -C limen-main-watch -f /root/install/watch-key && install -o root -g root -m 0600 /root/install/watch-key $W.key && printf 'git@github.com:%s.git\n' $PROJECT_REPO > $W.address && cat /root/install/watch-key.pub`. The public half stays outside the watch folder, which holds only entry files.
- **HUMAN · GitHub:** in the repository's Settings → Deploy keys, add the printed public key with **Allow write access** off.
- root$ `ssh-keyscan -t ed25519 github.com > /etc/limen/watch/known_hosts && ssh-keygen -lf /etc/limen/watch/known_hosts`. **HUMAN:** compare the printed fingerprint with the SSH key fingerprints GitHub publishes in its documentation. **STOP** if they differ.
- root$ `chmod 0600 /etc/limen/watch/* && rm /root/install/watch-key /root/install/watch-key.pub && node /opt/limen/seat/alerts.ts install --account $ALERTS`. Besides its other checks, the install refuses an entry file that is not root's with mode 0600, a link or a folder in the watch folder, a file that is no `<project>.address`, `<project>.key` or `known_hosts`, a project without its address or its key, and entries without `known_hosts`; it needs `git` and `ssh`.
- **Check:** after two minutes, root$ `journalctl -u limen-alerts.service --no-pager` shows `main of <project folder's base name>: holds main at <tip>` once and no line `registered, but no watch entry`; `systemctl show -p Result limen-alerts.service` is `Result=success`. **STOP** if not.
- To stop watching the project: as root, remove its `.address` and `.key` from `/etc/limen/watch/`, and remove the deploy key on GitHub.

## 7 · Owner channel and Herdr coordinator

- **The owner channel first.** The coordinator's start below, and every job's start after it, read the project's routes and limits from its published copy, `/var/lib/limen/published/<id>`, which the owner channel writes after it publishes `main`; without the copy the start exits 4 with `NO_PUBLISHED_COPY` ([Start a coordinator in a Herdr pane](../setup.md#start-a-coordinator-in-a-herdr-pane), step 3). No phase above installs the owner channel: install it as root by the steps of [The owner channel](README.md#the-owner-channel). The HUMAN does each of those steps that pushes `main` or handles a token (rules 1 and 9). **Check:** root$ `systemctl is-active limen-owner-channel.timer` is `active`. **STOP** if not.
- worker$ `herdr integration install pi`. **STOP** if it exits non-zero. The coordinator runs with `--no-extensions`, so it does not load the extension this writes into the agents' Pi folder; note what Herdr shows for its pane without it.
- The HUMAN checks the project's routes file, `.agents/limen/routes.json`, an owner file that `limen init` wrote in phase 5 instead of writing one: its `coordinator` entry, `{"provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high"}`, against `MODEL_FLAGS`, and the worker's and the reviewer's entries with their `timeout` ([Routes file](../setup.md#routes-file)). The file must be in the project's published copy before the start: the start tool reads the coordinator's route only from that copy's file.
- **HUMAN · laptop:** `herdr --remote $WORKER@$SEAT_HOST`. Open a tab, then pane$ `/usr/bin/node /opt/limen/seat/coordinator.ts start $PROJECT_DIR`, with root's Node by its absolute path: the same command with the account's own `node` exits 4 with `ENGINE_UNSAFE`, naming that Node and `/usr/bin/node`. It refuses with exit code 2 for a folder below the project's Git top-level, 4 for a missing tool, engine part or coordinator agent folder, for one that another account can write, for a copy with no coordinator route (`COORDINATOR_ROUTE`), and for a run by an account that does not own the project, and 1 while the project's coordinator already runs, naming its pid. Ask the coordinator to run `echo $HERDR_ENV $HERDR_PANE_ID`.
- **Check:** the human reports `1` and a pane id; the tab's name is the project folder's name; worker$ `cat $PROJECT_DIR/.limen/coordinator.json` names `PROJECT_DIR` and that pane. The human detaches and attaches again: the same tab is there. A second pane$ `/usr/bin/node /opt/limen/seat/coordinator.ts start $PROJECT_DIR` in another tab exits 1 with `COORDINATOR_LIVE` and names the pid. **STOP** if not.
- Live coordinator rule (used by the GitHub module in phases 12–14): the project's `.limen/coordinator.json` names a process that runs and a Herdr pane, which the GitHub module prompts; Herdr's agent status no longer decides. A coordinator started outside a Herdr pane has none, and the GitHub module cannot prompt it.

## 8 · Sweep timer

- worker$ `limen seat sweep --install`, from the worker's login shell (`limen seat sweep` ends dead jobs every minute and, once a day, prunes finished job worktrees and retires landed and abandoned jobs to the job archive; the user timer runs it as `WORKER`, with no root). Without lingering it exits 4 and names root's `loginctl enable-linger $WORKER`; run that as root, then the install again.
- **Check:** worker$ `limen seat sweep --status` prints `limen-sweep.timer is active` and `limen-usage.timer is active` (the same install writes the usage poll). **STOP** if not.

## 9 · Preview

- worker$ `nohup timeout 600 python3 -m http.server 3000 --bind 127.0.0.1 --directory "$(mktemp -d)" >/dev/null 2>&1 &` (a stand-in app that serves an empty folder and stops after 10 minutes).
- root$ `tailscale serve --bg 3000`.
- **HUMAN gate (once per tailnet):** if that command prints a `https://login.tailscale.com/…` URL to enable Serve or HTTPS, it does not serve yet. The HUMAN opens the URL on the laptop, enables the feature, and says done. Then the agent runs `tailscale serve --bg 3000` again. **STOP** until the human says done. Never use `tailscale funnel` to get past this.
- **Check:** root$ `tailscale serve status` shows one `https://…` URL marked `(tailnet only)` that proxies to `http://127.0.0.1:3000`. mac$ `curl -fsS URL` exits 0, with the URL exactly as printed. mac$ `curl -m 5 http://$PUBLIC_IP:3000/` fails. **STOP** if the public call answers or the status names Funnel.
- root$ `tailscale serve reset` (a new seat has no other routes to keep).

## 10 · Lid-closed proof and lock-down

- **HUMAN:** pane$ ask the coordinator to run the smoke job on a ticket, in this order. (1) `limen ticket new "Seat smoke: a worker job ends done and changes no file"`, which prints the ticket's file; its number is `FNNN` in the file's folder name. (2) In that file, replace the comment under `## Acceptance` with the one line ``- AC-1 Check: `true` ``, and remove the sections `## Scope` and `## Out of scope`, whose template items the commit refuses. (3) `limen ticket commit FNNN`. (4) `limen spawn worker FNNN`, which runs on the worker's route of the routes file; it exits 1 with `TICKET_NOT_PUBLISHED` until the owner channel's next run (phase 7), within a minute, publishes the ticket's commit: ask again then. Ask the coordinator to say the token the spawn printed, the last 8 characters of the job's id; Limen labels the job `<title> · worker r1 · FNNN`, the title cut at a word with `…` so that the label is at most 40 characters, here `Seat smoke: a worker… · worker r1 · FNNN`. Then close the laptop lid for five minutes.
- **Check:** worker$ `cd $PROJECT_DIR && limen show <token>` starts with `DONE` (`produced nothing` is fine here). mac$ `herdr --remote $WORKER@$SEAT_HOST` shows the same coordinator tab. **STOP** if not.
- **HUMAN:** pane$ ask the coordinator to close the smoke ticket with `limen ticket drop FNNN "seat smoke"`.
- Prove later, not a gate: the Moshi phone ring. Ask the human if the phone rang, and write the answer in your report. A silent phone does not stop setup. Jobs start with `--no-extensions` (`src/runtime/engine.ts`), so only the coordinator's turn after the completion wake can ring Moshi.
- **Check (lock-down end state):** mac$ `ssh $ADMIN_SSH 'echo ${SSH_CONNECTION%% *}'` prints a `100.` or `fd7a:115c:a1e0:` address; `ssh -o HostName=$PUBLIC_IP $ADMIN_SSH true` and `ssh -o IdentitiesOnly=yes -i $WORKER_KEY $WORKER@$PUBLIC_IP true` both exit 255 with `Permission denied (publickey)`; `ssh $BREAK_GLASS_SSH true` exits 0, so break-glass still works. **STOP** if any differs.

The seat is ready after this phase. **HUMAN:** decide whether this project uses the opt-in GitHub module (phases 11–14): a PR or issue comment with `@limen` or `/limen` from a writer wakes the coordinator. If it does, the HUMAN switches the `github` module on in the project's `.agents/limen/limits.json` (`"modules": {"github": true}`) through the owner channel's `land-owner`, and Limen reads the switch once the owner channel has published it; until then every `limen github` command refuses with `MODULE_OFF` in this project, and the seat's `github poll` skips it. If not, setup ends here.

## 11 · GitHub App (HUMAN)

- **HUMAN:** under the account that owns `PROJECT_REPO`: Settings → Developer settings → GitHub Apps → New GitHub App. Name: any unique name. Homepage URL: `https://github.com/$PROJECT_REPO`. Webhook: clear **Active**. Repository permissions: Metadata **Read-only**, Issues **Read & write**, Pull requests **Read-only**; all others **No access**. Where can this GitHub App be installed: **Only on this account**.
- **HUMAN:** give the agent the App ID for `APP_ID`. Generate a private key. Install the App with **Only select repositories** → `PROJECT_REPO`. One App and one key per seat.
- If GitHub shows an **Authorize** page, its scopes come from the App permissions above. You cannot change them on that page. Click **Authorize**. To change a permission, edit the App settings.
- **MUST: the App is installed on `PROJECT_REPO` before connect, doctor, or any `@limen` test.** Without the install, the poller fails with **HTTP 404** on `GET /repos/$PROJECT_REPO/installation`, and no `@limen` comment reaches the coordinator.
- **Doctor green is not proof.** `limen github doctor` checks the seat, not GitHub. It can pass while the App is not installed on the repository.
- **Check:** HUMAN · laptop, browser: `https://github.com/$PROJECT_REPO/settings/installations` lists this App. **STOP** if not: install it, as in the last step.
- **HUMAN · laptop:** copy the key to the seat. Type the real path of the downloaded file in place of `PEM_FILE`: `ssh $ADMIN_SSH "umask 077; cat > $PEM_SOURCE" < PEM_FILE`
- **Check:** root$ `stat -c '%U %a' $PEM_SOURCE` is `root 600`. Never read the file. **STOP** if not. Then the HUMAN deletes the laptop copy. Keep `PEM_SOURCE`: every setup run reads it.

## 12 · GitHub module install and connect

- root$ (the setup of the root-owned release that phase 4 made; it installs no Node, Herdr or release and refuses
  until `/usr/bin/node` and `/opt/limen/bin/limen` are root's). `--pin` is root's pin of the project's repository
  in the poller's state: the poller polls `PROJECT_DIR` only while its binding names `PROJECT_REPO` (D-170). A seat
  with more projects that use the GitHub module gives one `--pin <project root> <owner/repo>` for each.
```sh
node /opt/limen/seat/github-setup.ts install --worker $WORKER --app-id $APP_ID --key $PEM_SOURCE \
  --pin $PROJECT_DIR $PROJECT_REPO
```
- **Check:** it exits 0 and its last line starts `Setup installed`; root$ `stat -c '%U %G %a' /etc/limen-github/poller.json` prints `root limen-github 640`; root$ `test ! -e /etc/limen-github/poller.env` exits 0; root$ `cat /var/lib/limen-github/state/$(printf '%s' $PROJECT_DIR | sha256sum | cut -d' ' -f1)/repo` prints `PROJECT_REPO`; root$ `systemctl is-enabled limen-github.timer` prints `disabled` (setup runs `systemctl disable --now limen-github.timer`, so a reboot cannot start polling before phase 13 enables it); worker$ `test ! -r /etc/limen-github/app.pem` exits 0. **STOP** if not, and show the setup's message.
- **Check:** worker$ `cd $PROJECT_DIR && limen status` prints `Running (0):` with `  none` under it. **STOP** if it lists a job: wait until the jobs finish.
- The setup added `WORKER` to the `limen-github` group. A process that started before that keeps its old groups. This includes the Herdr server and the user manager that linger keeps alive, which also runs the systemd user scope of every job.
- worker$ `herdr server stop`. This closes every pane; each job runs in its own user scope, outside Herdr, so a job keeps running.
- **Check:** worker$ `id -nG` (a new SSH login) lists `limen-github`. **STOP** if not: the setup did not add the group.
- **HUMAN · laptop:** `herdr --remote $WORKER@$SEAT_HOST`, open a tab, pane$ `/usr/bin/node /opt/limen/seat/coordinator.ts start $PROJECT_DIR`. Ask the coordinator to run `id -nG`.
- If the pane's `id -nG` does not list `limen-github`, the Herdr server started from the old user manager. root$ `systemctl restart user@$(id -u $WORKER).service` (this also restarts the worker's user services, such as `moshi-hook`, and ends every job, whose user scope that manager runs; the check above that no job runs comes first). Then the HUMAN attaches again and starts the coordinator again, as in the last step.
- **HUMAN:** pane$ ask the coordinator to run `id -nG`, then `limen github connect`.
- **Check:** `id -nG` lists `limen-github`; connect prints a line that starts `connected $PROJECT_REPO → Herdr`. **STOP** if not.

## 13 · Doctor, then the timer

- **Check:** worker$ `cd $PROJECT_DIR && limen github doctor` exits 4; this is expected here. The only `FIX` line starts `FIX enabled active GitHub timer`; the last text line on stderr is `github doctor: 1 prerequisite need repair`, followed by the final line `{"class":"environment","code":"GITHUB_DOCTOR_FAILED","next":null}`; `SKIP` lines are fine. **STOP** on any other `FIX`. Doctor also checks every other project bound on this seat; a closed coordinator there is a `FIX` too.
- If the `live registered coordinator in a Herdr pane` row is a `FIX`: worker$ `cat $PROJECT_DIR/.limen/coordinator.json`. The coordinator is live when the process of its `pid` runs and the file names a `pane` (phase 7). If not, the HUMAN attaches, starts the coordinator in its pane again with pane$ `/usr/bin/node /opt/limen/seat/coordinator.ts start $PROJECT_DIR`, and asks it to run `limen github connect` again.
- root$ `systemctl enable --now limen-github.timer`
- **Check:** root$ `systemctl is-enabled limen-github.timer` is `enabled`; `systemctl is-active limen-github.timer` is `active`. **STOP** if not.
- **Check (App install, after one poll):** wait 2 minutes. root$ `journalctl -u limen-github.service --since -3min --no-pager | grep -i 'installation\|404'` prints nothing. **STOP** if it prints `HTTP 404`: the App is not installed on `PROJECT_REPO` (phase 11 MUST). Doctor can stay green here.

## 14 · Doctor again and live trial

- **Check:** worker$ `cd $PROJECT_DIR && limen github doctor && limen github status` exits 0, doctor prints no `FIX`, and status prints `$PROJECT_REPO → Herdr` and the pane id. If not: root$ `systemctl disable --now limen-github.timer`, then **STOP**.
- **HUMAN:** on an open PR in `PROJECT_REPO`, in the **Conversation** tab (not a review or a line comment), comment `@limen please review this PR`. If no PR is open, the HUMAN opens one first.
- **Check:** in about two minutes the coordinator pane gets the request; worker$ `cd $PROJECT_DIR && limen github status` names that PR; root$ `journalctl -u limen-github.service -n 50 --no-pager` shows no error. An `installation` **HTTP 404** means the App is not installed on `PROJECT_REPO` (phase 11 MUST). If not: root$ `systemctl disable --now limen-github.timer`, then **STOP**.

## Upgrade

1. root$ `node /opt/limen/seat/deploy.ts <full sha>`; with the GitHub module, root$ `systemctl disable --now limen-github.timer` first, and the phase 12 command after it, which writes the settings file and both units of the new release and leaves the timer off. A seat that the earlier shell script set up gets its `poller.json` from that phase 12 run, which removes `/etc/limen-github/poller.env` and names it. With the research module, root$ `systemctl stop limen-research-run.timer` first, then waits until `systemctl is-active limen-research-run.service` prints `inactive` or `failed`, and runs root$ `systemctl start limen-research-run.timer` after the deployment, whether it passed or failed: the timer starts the runner again a minute after each run ends. The deployment script refuses while any job of a project registered on the seat runs, or while the research runner runs ([Research](README.md#research)), checks that the commit is on `origin/main` and that the checkout is clean before it checks the commit out detached, and returns `/opt/limen` to the previous commit when anything fails after that. When the alerts are installed, the new release writes their units again for the account in `User=` of `limen-alerts.service`, verifies and reloads them; a failed verification also returns `/opt/limen` to the previous commit, and a failure after the units step, such as the tag's, has the previous release write its own units again once the checkout is back.
2. **HUMAN:** end the coordinator's Pi session in its pane, then start it again there with pane$ `/usr/bin/node /opt/limen/seat/coordinator.ts start $PROJECT_DIR`, so that it loads the new release; the registration of the ended session is replaced. Then run the phase 4 Check; **STOP** on any mismatch. With the GitHub module, then run phases 13 and 14.
3. New pinned versions: take the hash for both CPU types from the vendor source that phase 4 or phase 6 names. Never compute a hash yourself.
4. A newer Claude Code, and after step 1 a release that supports another version of Pi or the bridge, which every start refuses with `ENGINE_VERSION` until this step: root$ `node /opt/limen/seat/engine-setup.ts install --account $WORKER`, when no job runs. It keeps Pi and the bridge as its lockfile holds them, or, when the deployed release supports another version of either, installs that version and prints `moves <package> from <version> to <version>`; it takes the latest Claude Code and hard-links that version's native binary over its placeholder, as phase 4 says, keeps the stores of logins in `/var/lib/limen-engine-auth` as they are, and keeps the tree before it at `/opt/limen-engine.previous`, which root renames back to `/opt/limen-engine` to return to it ([Engine](README.md#engine)).
5. Once, after the first install, when the coordinator and a job have run from root's tree: remove the agents' account's own Pi, bridge and Claude Code, which worker$ `command -v pi claude` and `ls ~/.pi/agent/npm/node_modules` name ([Engine](README.md#engine), step 5.20).
