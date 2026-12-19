# Remote seat

The seat that runs jobs is not the computer you sit at.

A **seat** is one always-on Linux host (typically a VPS on a Tailscale tailnet) that runs Limen from root's release, `/opt/limen`. The seat owns the project copy (the Git checkout), the worktrees, and the job files in `.limen/jobs/`. Your laptop, phone, or studio Mac is only a **window**: attach, look, type, leave. Closing the lid must not kill a worker.

This is operator guidance, not a provisioner. Limen does not install Tailscale or Herdr for you. The current checklist is [docs/seat/](seat/README.md).

## Two layers

| Layer | Role | What it is not |
|---|---|---|
| **Seat** | Runs the engine (Pi from root's install), `limen`, and Herdr; owns the project copy, worktrees, and job files | A second clone you `limen spawn` from |
| **GitHub module** | An opt-in GitHub App poller (the `github` module, off until the `.agents/limen/limits.json` of the project's published copy switches it on), isolated under its own Unix user, routes one exact PR or issue comment, or a new issue body, to the Herdr pane of the project's registered coordinator | A runner, a merge gate, or CI |

The App identity is seat-scoped; each project opts in: its owner switches the `github` module on (`"modules": {"github": true}` in `.agents/limen/limits.json`, through the owner channel's `land-owner`, [Owner files](setup.md#owner-files)), then its coordinator runs `limen github connect`. The poller reads the switch from the project's published copy, which every account reads, and skips a registered project whose switch is off there. No inbound port or laptop consumer. Never install the private key in a checkout or in an account that runs workers. Its setup and its live trial are in [GitHub module](seat/README.md#github-module).

## One disk

Coordinator and workers must agree on the same `repoRoot` and `.limen/jobs/`.

```
Mac (window)                         VPS (seat)
────────────                         ──────────
Tailscale                            Tailscale + limen + Pi + Herdr
herdr --remote / session attach  ──► same session, same job files
browser: tailscale serve URL         app, tests, workers
optional local git clone             never a second .limen/
```

Do not: SSHFS the worktrees; run a coordinator anywhere but the seat; copy `.limen/` to another host; `limen spawn` from a laptop clone.

## Daily loop

1. **Direct agents** — Tailscale up, attach with `herdr --remote you@seat-name` (optional `--session` if the seat is not the default). The coordinator runs *there*. Spawn only on the seat; every job runs detached, and inside Herdr it gets a tab that follows its log. Close the window; jobs keep running. No Limen command needs the laptop awake.
2. **Judge** — wake, `limen status`, or `limen open`. Job files on the seat are truth; the status line can lag.
3. **See the product**
   - Usual: preview bound to localhost on the seat, published with `tailscale serve` — open that HTTPS URL. No pull.
   - Local feel (simulator, GPU, your browser profile): `git fetch` the **branch** into a disposable laptop clone and run the app. That clone is a viewer, not a Limen root.
4. **PR or issue command** (after the [GitHub module's setup](seat/README.md#github-module)) — an authorized collaborator comments `/limen review` on an open PR, `@limen <request>` on an open issue, or opens an issue with `@limen <request>` in its body; the seat prompts its registered coordinator, which starts a review or task job, or answers without a job. `limen github status` shows the latest delivery; attach to inspect the actual job.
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

1. Ubuntu LTS, 8 GB RAM, ≥150 GB disk, Tailscale, SSH key only. Root's Node 26.15.0 and Herdr 0.9.3 as phase 4 of the [seat setup](seat/agent-setup.md#4--tools-and-logins) installs them, Git and `gh`, root's release at `/opt/limen` from this repository's `main`, and root's engine install of Pi, the bridge and Claude Code; no `pi` of the account runs a job.
2. Clone the project's `main`, the branch the owner channel publishes. `limen init` in that checkout. Keys stay on the seat. This checkout is the only project copy that runs jobs.
3. Phone: the alerts (ntfy) on their own account, one line for each event of their [list](seat/README.md#alerts), such as a failed job, installed by root with `node /opt/limen/seat/alerts.ts install --account <account>`; Moshi (`moshi-hook pair --store file`, `service install`, `loginctl enable-linger`) for agents that need you — [seat/](seat/README.md).
4. Persistent Herdr session on the box. Attach with `herdr --remote`. For the GitHub module, the registered coordinator must stay available in that session; its jobs run detached, as every job does.
5. `tailscale serve` for previews. `limen seat sweep --install` on the agents' account, whose timer also prunes and retires once a day. No unattended reboot.

Do not move the coordinator until a job finishes with the lid closed and a job that fails sends its alert to the phone.

## Seat notes (stolen from the field, not required by Limen)

These are operational facts that keep a seat alive. They are not Limen features.

- Tailnet-only services; one public port at most (SSH break-glass). Bind app servers to `127.0.0.1`. Docker `-p` bypasses the host firewall unless you pin `127.0.0.1:`.
- Do not let unattended OS upgrades reboot the box under live jobs. Patch the kernel when you choose.
- Many worktrees will fill a small ext4 disk. Plan disk (btrfs reflinks, or accept the tax).
- The seat sweep's timer prunes once a day, so finished checkouts do not accumulate.
- Two jobs on one repo still share whatever database you pointed them at. Files isolate; schema may not.
- Herdr/`tmux` is the layer that survives a GUI dying. A browser IDE is a viewer.

## Linux process identity

Limen tells a job's wrapper from another process under the same pid by the start ticks that `/proc/<pid>/stat` holds and by the boot id; `limen stop` signals the process group of the pid the job's record holds, and the end of a job stops every process of its systemd user scope. The stall rule reads the CPU time of the job's scope (`usage_usec` of its `cpu.stat`), not the process table. A `cpu.stat` that cannot be read leaves an advisory rather than a stall: the job shows the note `advisory`, and the coordinator that follows it gets one wake about it.

## Traps (will bite on day one)

- **A wake is not an alert.** The status line, the toast, and the `limen-wake` custom message fire in the coordinator session *on the seat*. You are not looking at it. The alerts send one ntfy line for each event of their [list](seat/README.md#alerts), such as `<project> failed:<kind> <job id>`, `<project> queue <job id>` or `<project> no-coordinator <job id>`, with the details in `limen status`. Moshi (`pair --store file` + linger) rings for agents that need you. `host setup` is SSH/Mosh onto the box, not the hook. `LIMEN_NOTIFY` does not exist.
- **Every job is detached.** Inside Herdr a job gets a tab that follows its log, and nobody types into it: correct a running job with `limen steer`, and give a finished one more work with `limen continue`. The GitHub module starts its jobs the same way.
- **Herdr `done` is unseen idle**, not process exit. On a seat you attach twice a day, so almost every coordinator tab reads `done`. A job's state comes from its wrapper, never from Herdr's state word.
- **A laptop clone is not a Limen root.** Attach; do not `limen spawn` from it. That would be a second set of job files.
- **The project's checkout stays on `main`.** The owner channel publishes `main` alone, and the seat sweep's owner and hold steps refuse to move `main` while HEAD names another branch ([The owner channel](seat/README.md#the-owner-channel)). `gh` on the box is HTTPS — do not `git@` unless you added a key. Do not copy `.limen/` to the laptop.
- **A wake can come twice.** A coordinator session suspended mid-claim for over 30 s can produce a rare duplicate wake — at-least-once is the designed failure direction, not a bug to file.

## When you come back

1. Walk through the [seat checklist](seat/README.md). Ubuntu LTS, 8 GB / 150 GB+, public SSH key-only, Tailscale MagicDNS.
2. Install the alerts as root (`node /opt/limen/seat/alerts.ts install --account <account>`, [seat/](seat/README.md)) and pair Moshi on the box (`--store file`, linger) **before** moving the coordinator.
3. Root's Node, Herdr, Git, `gh`, the release at `/opt/limen` and the engine, as phase 4 of the [seat setup](seat/agent-setup.md#4--tools-and-logins) installs them. Clone the project's `main`. `limen init`.
4. Persistent Herdr session. `herdr --remote <account>@<seat>` (or your `Host` alias). First smoke: a worker job on a ticket whose one criterion is ``Check: `true` ``, as phase 10 of the [seat setup](seat/agent-setup.md#10--lid-closed-proof-and-lock-down) gives its commands; every job is detached.
5. Prove, in order: a job that ends with the lid closed → a job that fails sends its alert to the phone → `limen status` on attach shows the same id → `tailscale serve` preview opens on the Mac.
6. Only then live on the seat. The opt-in GitHub module needs the `github` module switched on in the limits file of the project's published copy, through the owner channel's `land-owner`, and the separate App account's setup of [GitHub module](seat/README.md#github-module). `LIMEN_SPAWN` and `LIMEN_NOTIFY` do not exist.

## Related

- [SECURITY.md](../SECURITY.md) — a job runs as the agents' account, in its own systemd user scope, on Pi with `--offline --no-extensions --no-approve`, so Pi loads only the extensions Limen names and leaves the worktree's `.pi/` files untrusted ([A job's environment](jobs.md#a-jobs-environment)).
