<!-- PL: Ticket R-172 (A-103, high; D-234 (5)): konto agentów rozwiązuje nazwy przez lokalne interfejsy
systemd-resolved (D-Bus `org.freedesktop.resolve1` i gniazdo varlink `io.systemd.Resolve`), których reguła nftables nie
widzi, więc nazwy i niesione w nich dane wychodzą z seata poza listą dozwolonych hostów. Zmiana: instalacja egress
dokłada politykę D-Bus odmawiającą kontu agentów usługi resolve1 i jednostkę, która po każdym starcie resolved odbiera
temu kontu prawo do gniazda varlink (ACL), deinstalacja je usuwa; blok `egress` narzędzia seata sprawdza obie drogi.
Dowód na seacie w kroku 7.6. Stan: napisany 7.12 przez `limen-rebuild-87`, tryb delegated. -->

# R-172 The agents' account resolves no name but through the proxy

## Problem

A-103 (high), its Decision `fix`, quoted from `audit.md`: "block `egress` at a0.6.0's seat window (2026-12-06, step
6.6, 23 pass, 1 fail, 3 look) failed 5.16 "resolvectl query fails for the agents' account: it resolved the name". The
rule (B2c, `seat/egress.ts` at HEAD) rejects the account's packets to port 53, a loopback stub included, so only the
proxy should resolve names; resolvectl asks systemd-resolved over its local socket, which no packet rule sees, and
resolved sends the query out as root's service. glibc's own lookup does take the rule … So a process of the account that
talks to resolved's socket gets names resolved, and the names it asks leave the seat, outside the allow-list." Its
Direction: "the account reaches no resolver by any path: resolved's local interfaces closed to its uid, or the account's
network limited where sockets are too; block `egress`'s 5.16 line passes on the seat (R-172, D-234)."

D-234 (5), quoted: "R-172 (A-103) goes first with R-169 … R-172, R-173, R-175 and R-176 have seat steps 7.6–7.9."
`## Deployment` → 7.6, quoted: "A-103's fix (R-172): block `egress` again; its 5.16 line "resolvectl query fails for the
agents' account" passes, and one job and one coordinator turn still reach the model through the proxy."

Facts at `75c0d96e`:
1. `seat/egress.ts`, `egressRules`: the account's TCP and UDP to port 53 are rejected, its packets through `lo` accepted,
   every other packet of it rejected. A Unix socket is no packet of the output hook, so the rule cannot see a local
   socket.
2. systemd-resolved answers lookups on two local interfaces besides its stub on port 53 (resolved.service(8),
   org.freedesktop.resolve1(5)): the system bus service `org.freedesktop.resolve1` (its `ResolveHostname` and the other
   `Manager` methods), which `resolvectl` calls, and the varlink socket `/run/systemd/resolve/io.systemd.Resolve`, which
   `nss-resolve` and `resolvectl` use in newer versions. Both are open to every account by default: the bus policy that
   resolved ships allows any sender to call it, and the socket's mode lets any account connect. Which of the two
   `resolvectl` of the seat's systemd uses is not known here (no vendored source; unmeasured, step 7.6).
3. The system bus's policy files in `/etc/dbus-1/system.d/` are read by the bus (dbus-daemon(1), "the system bus
   configuration"; dbus-broker reads the same files); a `<policy user="…">` applies after `<policy context="default">`,
   so its `deny` overrides the default's `allow` for that user (dbus-daemon(1), the order of policies). A reload of the
   bus's configuration (`systemctl reload dbus.service`, which both bus implementations take) applies a new file.
4. A Unix socket's connect needs write permission on the socket file, which the kernel checks with its POSIX ACL
   (unix(7), acl(5)): a named user entry with no rights refuses that user whatever the "other" entry allows. The seat
   has `setfacl` already (`seat/alerts.ts` and `seat/owner-channel.ts` grant rights with it; `docs/seat/README.md`,
   the alerts' install: "it needs `setfacl` (the package `acl`)"). resolved makes the socket again at each start, so an
   ACL set once is gone after a restart of resolved or a reboot.
5. `seat/egress.ts`, `installEgress`: refuses unless root, checks and writes the rules, places and verifies both units
   (`placeEgressUnits`, `systemd-analyze verify`), reloads systemd, enables the rules and the proxy; `uninstallEgress`
   disables and removes them and deletes the table. Units are typed definitions (`egressUnits`, D-010), each line at
   most 100 characters (T-10), with golden-text tests in `test/seat/egress.test.ts`.
6. `adrian-rebuild/tools/seat-check.mjs`, block `egress`, check 5.16 "resolvectl query fails for the agents' account":
   it passes only on exit 1 with resolvectl's own words `<host>: resolve call failed: ` (`RESOLVE_REFUSED`). A refusal
   by the bus policy comes back to resolvectl as the bus call's error, which it prints after those words (systemd's
   resolvectl.c, `resolve_host`; guessed, no vendored source); a varlink socket it may not connect to gives another
   message (unmeasured).
7. Neither `getent`, `busctl` nor `varlinkctl` is on `READ_ONLY` of `seat-check.mjs` today but `getent passwd`.

Rules: z. 14 (a guarantee a path around it breaks is no guarantee); B2c (gate 2 §2: the egress allow-list in code on the
seat); T-28 (5) (a seat change's proof is a seat step, here 7.6); D-010 (typed units, no shell on the seat).

## Change

1. Tests first, failing at `75c0d96e`, in `test/seat/egress.test.ts`:
   - the bus policy for an account renders as its golden text (Change 2) and refuses a name that is no system account
     name, as the units do;
   - the resolver unit renders as its golden text (Change 3), every line at most 100 characters;
   - install writes the policy file (root's, mode 0644) where it differs, places and verifies the resolver unit with
     the other two, reloads the bus's configuration, enables the resolver unit with `--now`, and run again changes
     nothing that is in place; a failed step names what is in place and the command to run again, as today;
   - uninstall disables and removes the resolver unit, removes the policy file, reloads the bus, removes the account's
     ACL entry from the socket (`setfacl -x`), a socket that is not there being no failure, and reloads systemd.
2. `seat/egress.ts`: a typed policy `egressBusPolicy(agents)` for `/etc/dbus-1/system.d/limen-egress.conf`: the D-Bus
   doctype, then one `<policy user="<agents>">` with `<deny send_destination="org.freedesktop.resolve1"/>`, and a first
   comment line that names the writer, as the units' header does.
3. `seat/egress.ts`, `egressUnits`: a third unit, `limen-egress-resolver.service`: `After=` and `BindsTo=`
   `systemd-resolved.service`, `Type=oneshot`, `RemainAfterExit=yes`, `ExecStart=/usr/bin/setfacl -m u:<agents>:---
   /run/systemd/resolve/io.systemd.Resolve`, `WantedBy=systemd-resolved.service`, so each start of resolved sets the
   entry again on the socket it made, and a failure shows as a failed unit, never as a failed resolver for root and the
   proxy. The units take the agents' account as an argument beside the proxy's.
4. `seat/egress.ts`, install and uninstall as Change 1 says, in this order at install: the rules, the units (three),
   the policy file, the bus reload, `daemon-reload`, the rules unit, the resolver unit, the proxy. Its last lines say
   that the account reaches no resolver's local interface.
5. `adrian-rebuild/tools/seat-check.mjs` and `adrian-rebuild/tools/test-seat-check.mjs`, block `egress`, step 5.16
   (named here because the change touches a reserved path, D-226): the resolvectl line passes on a non-zero exit whose
   stderr is resolvectl's refusal of the lookup, `<host>: resolve call failed: …` or its refusal to connect; three new
   lines, each as the agents' account and each on `READ_ONLY`: `busctl call` of resolve1's `ResolveHostname` for the
   listed host fails with the bus's access denial; `varlinkctl call` of `io.systemd.Resolve.ResolveHostname` on the
   socket fails with a permission denial; `getent hosts` of the listed host exits non-zero; and one line as root that
   the resolver unit is active and the socket's ACL (`getfacl -p`) names the agents' account with `---`. Each new line
   has its passing case and its failing case on the fake seat. The polish summaries of both files say so.
6. `docs/seat/README.md` → Egress: the install's new steps and files, and why (resolved's local interfaces, which no
   packet rule sees).

## Out of scope

- Other daemons that resolve names for a caller over the bus (Avahi and the like): none is known on the seat; block
  `egress`'s LOOK of the listeners stays, and a new one is a finding.
- The account's own lookups through glibc with `nss-resolve`: they use the varlink socket, which Change 3 closes;
  without it they use the stub on port 53, which the rule closes.
- A rule on the account's sockets of every kind (a namespace or seccomp filter): a broader change for the same effect,
  with more moving parts (the rebuild prompt's priorities).

## Acceptance

- AC-1: `node --test test/seat/egress.test.ts` → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-172.fails
  test/seat/egress.test.ts` → exit 0 (the new tests fail at `HEAD`); its run in `outcome.md` → `## Fails before`; the
  seat-check tests' run before the change by the tool's method by hand, as `evidence/seat-check-steer-and-wake/`
  recorded it.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-172.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat/egress.ts test/seat/egress.test.ts
  adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): the policy and the unit close resolved's two local interfaces to the agents' account alone, a failure
  of the unit leaves root's and the proxy's resolver working, and uninstall leaves nothing of them.

## Migration

None in a project: a seat change. Step 7.6 runs `egress.ts install` again on a0.7.0, which adds the policy and the unit
beside what is in place; `uninstall` removes them.

## Risk

- The words of resolvectl's and busctl's refusals on the seat's systemd are guessed; a passing refusal the check reads as
  a FAIL is a `Tools:` commit at 7.6 (D-196 (2)).
- A systemd that moves resolved's varlink socket leaves the unit failed and the socket open; block `egress`'s new lines
  name it at the next window.
- The agents' account loses `resolvectl` for every use; nothing of Limen or the projects calls it.

## Rollback

`git revert $(git log --format=%H --grep='^R-172:' adrian-rebuild)`; on the seat `node /opt/limen/seat/egress.ts
uninstall`, then `install` of the earlier tag (0.7).

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, how a decided fix is built): both of resolved's local
  interfaces close to the agents' account alone, by a bus policy and a socket ACL that a unit bound to resolved sets on
  each of its starts, rather than the account's system bus or resolved's folder closed whole (either would cut more than
  the resolver: the folder holds the `resolv.conf` every account reads; the bus may serve the account's login session),
  and rather than a drop-in in resolved's own unit (a failed step there would stop resolved for root and the proxy too).
- 2026-12-07 (the implementer's `BLOCKED`, settled by `limen-rebuild-87` under D-183, technical): (1) the resolver
  unit's ACL entry names the agents' account by its uid, `ExecStart=/usr/bin/setfacl -m u:<uid>:---
  /run/systemd/resolve/io.systemd.Resolve`, so the line stays within T-10's 100 characters for every valid input
  (a name of 32 characters would give 108); `egressUnits` takes the agents' uid, the one `egressRules` takes, and the
  bus policy keeps the name (`<policy user="<agents>">`); `install` still takes `--account <agents>` and looks up the
  uid; the uid is also the rule's identity (`meta skuid`), and setfacl needs no name lookup at resolved's start.
  Rejected: (b) a refusal of names over 24 characters (a valid name refused for a line width); (c) no refusal (a line
  over 100 characters that nothing refuses, against T-10). (2) The implementer's points stand: `uninstall` reads the
  account's uid from the installed resolver unit before it removes anything, and runs, in order, the disable of the
  three units, `setfacl -x`, the removal of the unit files, the rules file and the policy file, the bus reload, the
  table's deletion and `daemon-reload`; no resolver unit in place skips the ACL step with a line saying so, a unit
  whose `ExecStart` names no uid is exit 4, and a failed `setfacl -x` on a socket that is not there is no failure;
  the policy file's first comment is worded to fit 100 characters; the `getent hosts` line passes only on getent's
  own exit 2 ("not found"), as the tool accepts only a command's own refusal.
- 2026-12-07 (review round 1, `PASS` with four notes; settled by `limen-rebuild-87`, D-053 (2): a fix of code gets a
  round): (1) note 2 is fixed: the resolver unit is ordered `Before=systemd-user-sessions.service`, so no login and no
  lingering user manager of the agents' account (`user@.service` is ordered after `systemd-user-sessions.service`)
  starts at boot before the entry is set; ordering only, so a failed resolver unit stops no login; its comment says
  why, and the golden text and its test change. (2) Note 4 is fixed: the install's line for the resolver unit is at
  most 100 characters (T-10's width, which the file's `HEADER` comment names). (3) Note 3 stays: `atomicWrite`'s
  `owner` path chowns as well, which a test run as a normal account cannot do to root, and the explicit `chmodSync`
  before the commit is one line with its reason in a comment. (4) Note 1 stays: the egress test file cannot load at
  `HEAD` without the new exports, so its run shows one failure; the seat-check tests' run by hand shows the cases one
  by one, and `outcome.md` says so.
- 2026-12-07 (round 2's `BLOCKED`, settled by `limen-rebuild-87` under D-183, technical): option (c): every install
  line that R-172 writes or lengthens (the resolver line, the units line, the rules line) is at most 100 characters at
  the widest input (a 32-character account name, the seat's paths), and one test pins them; the proxy line and the
  `next:` line, unchanged since `HEAD`, keep their words and go to `outcome.md` → Open points with their widths, since
  no T-10 view names a seat tool's progress lines and rewording `next:` would touch every seat tool's form. Rejected:
  (a) only the resolver line (R-172 would leave two lines it lengthened over 100); (b) every line (rewrites lines from
  before R-172).
