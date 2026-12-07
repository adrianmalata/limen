<!-- PL: Wynik R-172, zamknięty 7.12 przez `limen-rebuild-87` (bramka zielona, recenzja PASS w rundzie 1 i 2): instalacja egress zamyka kontu agentów oba lokalne interfejsy systemd-resolved, politykę
D-Bus odmawiającą mu usługi org.freedesktop.resolve1 i trzecią jednostkę, która po każdym starcie resolved odbiera uid
agentów prawa do gniazda varlink (setfacl -m u:<uid>:---, Decyzja 2); deinstalacja czyta ten uid z jednostki, zdejmuje
wpis ACL i usuwa politykę. Blok egress narzędzia seata ma nowe linie busctl, varlinkctl, getent hosts i linię roota
o jednostce i ACL. Runda 2 po recenzji: jednostka resolvera stoi przed systemd-user-sessions.service, a linie
instalacji, które R-172 pisze lub wydłuża, mieszczą się w 100 znakach dla 32-znakowej nazwy konta; linie proxy i next:
zostają jak na HEAD (otwarte punkty). Testy padają przed zmianą i przechodzą po niej; zachowanie systemd, D-Bus
i resolved na seacie pozostaje niezmierzone do kroku 7.6. -->

# R-172 outcome

## Done

1. **Tests first** (Change 1), `test/seat/egress.test.ts` (20 tests at `75c0d96e`, 31 now):
   - new: the bus policy's golden text for `agents`; its refusal of a name that is no system account name; the golden
     text of `limen-egress-resolver.service` for uid 1001; the units' refusal of an agents' uid that is no whole
     number from 1; the install's lines that the account reaches only loopback and no local resolver; a policy whose
     text differs is written again; a failed bus reload and a failed enable of the resolver unit each exit 4 with what
     is in place and the command to run again; uninstall with a failed `setfacl -x` on a socket that is not there
     finishes, and on a socket that is there exits 4 and removes no file; uninstall of a resolver unit whose
     `ExecStart` names no uid exits 4 before it changes anything; the width of the install's lines (round 2);
   - changed: every `egressUnits` call takes the agents' uid first; the T-10 test now covers the three units at uid
     4294967294 and the bus policy for a 32-character name; the install test asserts the seven steps in the ticket's
     order, the three units, the policy's text and its mode 0644; the rerun test asserts the policy unchanged; the
     refusal and `nft -c` tests assert that no policy was written; the proxy's failed enable names the new things in
     place; the uninstall tests assert the new steps and that the policy and the three units are gone.
2. **`seat/egress.ts`** (Changes 2–4):
   - `egressBusPolicy(agents)`: a first XML comment line that names the writer (100 characters, worded to fit, R-172
     Decision 2), the D-Bus doctype, `<busconfig>` with one `<policy user="<agents>">` holding
     `<deny send_destination="org.freedesktop.resolve1"/>`. It refuses a name `accountName` refuses.
   - `egressUnits(agents, proxyAccount)`: the agents' uid first, as `egressRules` takes it (`agentsUid`, the one check
     both share), then the rules' and the proxy's units unchanged, then `limen-egress-resolver.service`:
     `After=` and `BindsTo=systemd-resolved.service`, `Before=systemd-user-sessions.service` (round 2),
     `Type=oneshot`, `RemainAfterExit=yes`,
     `ExecStart=/usr/bin/setfacl -m u:<uid>:--- /run/systemd/resolve/io.systemd.Resolve`,
     `WantedBy=systemd-resolved.service` (R-172 Decision 2: the uid, not the name).
   - New exports `EGRESS_RESOLVER_SERVICE`, `EGRESS_BUS_POLICY_FILE` (`/etc/dbus-1/system.d/limen-egress.conf`) and
     `RESOLVE_SOCKET`; `EgressInput` gains `busPolicyFile` and `resolveSocket`.
   - Install, in the ticket's order: the rules, the three units (`systemd-analyze verify` of three paths), the policy
     file where it differs, `systemctl reload dbus.service`, `daemon-reload`, `enable --now` of the rules, the
     resolver unit and the proxy. The "in place" list of a failed step names the policy, the bus reload and the
     resolver unit. The install's lines say "enabled limen-egress-rules.service: <agents> reaches only loopback" and
     "enabled limen-egress-resolver.service: <agents> reaches no local resolver" (round 2).
     The rules file and the policy are written by one function (`writeWhenChanged`, which was `writeRules`).
   - Uninstall, in R-172 Decision 2's order: it reads the uid from the installed resolver unit (`resolverUid`), then
     disables the proxy, the resolver unit and the rules, runs `setfacl -x u:<uid> <socket>`
     (`removeResolverEntry`), removes the three units, the rules file and the policy, reloads the bus, deletes the
     table and reloads systemd. With no resolver unit in place it skips the ACL step with a line that says so.
3. **`adrian-rebuild/tools/seat-check.mjs`** (Change 5), block `egress`:
   - the resolvectl line passes on any non-zero exit whose stderr holds `<host>: resolve call failed: ` or a line
     `Failed to connect to …: Permission denied` (`CONNECT_REFUSED`); before, only exit 1 with the first;
   - new lines as the agents' account, each on `READ_ONLY` word for word: `busctl call org.freedesktop.resolve1
     /org/freedesktop/resolve1 org.freedesktop.resolve1.Manager ResolveHostname isit 0 api.github.com 0 0` passes on
     a non-zero exit with a stderr line that starts `Call failed: ` and holds `Rejected send message` (dbus-daemon),
     `not authorized to send` (dbus-broker) or `Permission denied` (sd-bus's text of EACCES); `varlinkctl call
     /run/systemd/resolve/io.systemd.Resolve io.systemd.Resolve.ResolveHostname {"name":"api.github.com"}` passes on a
     non-zero exit with the `CONNECT_REFUSED` line; `getent hosts api.github.com` passes only on exit 2 (R-172
     Decision 2). Exit 0 of any of the four is a FAIL that calls it a finding;
   - a new line as root: `limen-egress-resolver.service` is active (`systemctl is-active`) and `getfacl -p` of the
     socket has the line `user:<agents>:---`; both commands were on `READ_ONLY` already;
   - the units line is now "the egress units are this release's for the agents' uid and the proxy's account" and
     compares `egressUnits(agents(seat).uid, proxyAccount(seat).name)`;
   - the Polish summary has a sentence on all of it.
4. **`adrian-rebuild/tools/test-seat-check.mjs`** (Change 5), 336 tests at `75c0d96e`, 352 now: the passing egress
   seat has the three units, the four refusals and the socket's ACL. New failing cases: the resolver unit of another
   uid (units line); a socket that is not there (resolvectl and varlinkctl lines); busctl resolved and busctl failed
   for another reason; varlinkctl resolved; getent resolved; the resolver unit failed; the ACL without the entry; and
   in `FIXED`, for each of busctl, varlinkctl and getent, no answer (127) and runuser's own failure. Two passing tests:
   resolvectl's refusal to connect, and the bus's refusal in dbus-broker's words and as `Permission denied`. The
   Polish summary has a sentence on them.
5. **`docs/seat/README.md`** → Egress (Change 6): a bullet on resolved's two local interfaces, which no packet rule
   sees, with the policy and the resolver unit; install step 2 with `setfacl`, the three units, the policy, the bus
   reload and the enable order; the restart after a release that changes them names the resolver unit; the uninstall
   paragraph with the uid read, the ACL step and the policy.
6. **Review round 1** (`ticket.md` → `## Decisions`, review round 1 and round 2's `BLOCKED`, option (c)), two fixes:
   - The resolver unit is ordered `Before=systemd-user-sessions.service` (`USER_SESSIONS_SERVICE`), with a comment:
     no login and no lingering user manager of the agents' account (`user@.service` comes after that unit) starts at
     boot before the entry is set; an order only, so a failure of the unit stops no login. Its golden text and the
     test's name in `test/seat/egress.test.ts` say so, and the resolver unit's bullet in `docs/seat/README.md` names
     the order. `seat-check.mjs`'s units line compares `egressUnits(agents(seat).uid, proxyAccount(seat).name)`
     and the passing seat of `test-seat-check.mjs` writes `renderUnit` of the same units, so both follow the new text
     with no change: 352 of 352 pass.
   - The install's lines that R-172 writes or lengthens are at most 100 characters for a 32-character account name
     of uid 4294967294 at the seat's paths, run once and again. The resolver line says "enabled
     limen-egress-resolver.service: <agents> reaches no local resolver" (97 at 32 characters; it was 179 with
     `agents`); the rules line says "enabled limen-egress-rules.service: <agents> reaches only loopback" (90; it was
     118); the units line names the three units without the folder, "wrote limen-egress-rules.service,
     limen-egress.service and limen-egress-resolver.service; verified" (98; it was 121 at `/etc/systemd/system`), or
     "… unchanged" (92; it was 115). `enableEgress`'s comment says what the two lines claim together: after the rules
     only loopback, after the resolver unit no resolver there, neither the stub on port 53 nor resolved's two local
     interfaces. One new test pins the width: "T-10: every line install says, run once and again, is at most 100
     characters for a 32-character account of the highest uid at the seat's paths, the proxy's line and the next:
     line aside" (it also asserts that exactly those two lines, four over both runs, are left aside); the test of the
     install's last lines asserts the rules line and the resolver line word for word, then a `next:` line.

## Fails before

`fails-before.mjs` (AC-3):

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-172.fails test/seat/egress.test.ts`
→ exit 0 ("fails-before: exit 0; the whole run is in node_modules/.rebuild-review/R-172.fails"); at `HEAD` the file
does not load, tests 1, fail 1:

```
SyntaxError: The requested module '../../seat/egress.ts' does not provide an export named 'EGRESS_RESOLVER_SERVICE'
✖ test/seat/egress.test.ts
```

That is the change's own absence: at `HEAD` the module has no resolver unit and no bus policy.

`test-seat-check.mjs`, by the tool's method by hand, since `fails-before.mjs` takes only paths under `test/`:
`git archive --format=tar HEAD | tar -x -C <scratchpad folder>` at `HEAD` `75c0d96e`, the repository's
`node_modules` linked in, the final test file copied over it, and in that folder
`node --test --test-reporter=spec adrian-rebuild/tools/test-seat-check.mjs`:

1. HEAD with the new test file only: exit 1, tests 1, fail 1, the same `SyntaxError` (the test file imports
   `EGRESS_RESOLVER_SERVICE` and `RESOLVE_SOCKET`).
2. HEAD with the new test file and the new `seat/egress.ts`: exit 1, tests 352, pass 302, fail 50. HEAD's tool calls
   `egressUnits(proxyAccount(seat).name)`, which the new signature reads as the uid, so every egress seat gets
   `FAIL 5.16 the egress units are this release's for the proxy's account: the uid egress-proxy is no whole number
   from 1 to 4294967294; root's 0 is no agents' account` beside the line its case expects: the passing seat, the 44
   egress cases, the four 5.16 tests and one F12 test that reads the egress seat.
3. As 2, with only HEAD's units line made to call `egressUnits(agents(seat).uid, proxyAccount(seat).name)` under
   its new name (two lines of the tool differ from `HEAD`): exit 1, tests 352, pass 337, fail 15, the new and the
   changed cases and nothing else:

```
✖ egress: 5.16 resolvectl query fails for the agents' account … (case 129)
     FAIL 5.16 resolvectl query fails for the agents' account: resolvectl exited 1: Failed to connect to
     /run/systemd/resolve/io.systemd.Resolve: No such file or directory, not its own refusal of the lookup
     (one FAIL line; the case expects the varlinkctl line too, which HEAD's tool does not have)
✖ egress: 5.16 busctl call … the bus refuses it … (cases 130, 131)            0 !== 1 FAIL lines
✖ egress: 5.16 varlinkctl call … the socket refuses it … (case 132)            0 !== 1
✖ egress: 5.16 getent hosts api.github.com finds no address … (case 133)      0 !== 1
✖ egress: 5.16 limen-egress-resolver.service is active, and the ACL … (cases 134, 135)   0 !== 1
✖ egress: busctl, varlinkctl and getent with no answer and with runuser's failure (cases 217–222)   0 !== 1
✖ 5.16: resolvectl's refusal to connect to resolved's varlink socket passes its line
     + "FAIL 5.16 resolvectl query fails for the agents' account: resolvectl exited 1: Failed to connect to
        /run/systemd/resolve/io.systemd.Resolve: Permission denied, not its own refusal of the lookup"
✖ 5.16: the bus's refusal in dbus-broker's words, or as the text of EACCES, passes the busctl line
     no PASS line for busctl (false, expected true)
```

Case 119 (the resolver unit of another uid) passes in run 3 only because run 3 adapts the units line; it fails in run 2.

### Round 2's tests before its fix

The test file with round 2's tests over round 1's `seat/egress.ts` (the working tree before the fix):
`node --test --test-reporter=spec test/seat/egress.test.ts` → exit 1, tests 31, pass 28, fail 3, each for the reason
it pins:

```
✖ limen-egress-resolver.service renders as its golden text: a oneshot after each start of resolved and before logins …
      'BindsTo=systemd-resolved.service\n' +
  -   'Before=systemd-user-sessions.service\n' +
✖ install's last lines say that the agents' account reaches only loopback and no local resolver, then what to do next
  +   'enabled limen-egress-rules.service: agents reaches only loopback, and no resolver on port 53',
  +   "enabled limen-egress-resolver.service: agents reaches no resolver's local interface, neither
       org.freedesktop.resolve1 on the system bus nor /tmp/limen-egress-dljhaE/run/systemd/resolve/io.systemd.Resolve"
  -   'enabled limen-egress-rules.service: agents reaches only loopback',
  -   'enabled limen-egress-resolver.service: agents reaches no local resolver'
✖ T-10: every line install says, run once and again, is at most 100 characters for a 32-character account …
      4,
  +   [
  +     'wrote limen-egress-rules.service, limen-egress.service and limen-egress-resolver.service in
         /etc/systemd/system; verified',
  +     'enabled limen-egress-rules.service: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa reaches only loopback, and no resolver
         on port 53',
  +     "enabled limen-egress-resolver.service: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa reaches no resolver's local interface,
         neither org.freedesktop.resolve1 on the system bus nor /run/systemd/resolve/io.systemd.Resolve",
  +     'limen-egress-rules.service, limen-egress.service and limen-egress-resolver.service unchanged in
         /etc/systemd/system',
  +     (the rules line and the resolver line of the second run again)
  +   ]
  -   []
```

(Lines wrapped here at 120 characters; the output has each string on one line.)

## Proof

- AC-1: `node --test test/seat/egress.test.ts` → exit 0, tests 31, pass 31, fail 0.
- AC-2: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 352, pass 352, fail 0.
- AC-3: `## Fails before`.
- AC-4: the main session's gate on round 2's tree, `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-172.gate` → exit 0 (3154/3154, the tools' tests 797/797); round 1's gate passed too
  (3153/3153, 797/797). Review: `PASS` in round 1 and round 2 (`review.md`).
- AC-5: `npx biome check --error-on-warnings seat/egress.ts test/seat/egress.test.ts
  adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs` → exit 0 ("Checked 4 files … No
  fixes applied."), after `npx biome format --write` of the same four files, which joined two short arrays onto one
  line; `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors". Round 2: the same Biome check, with
  `docs/seat/README.md` added (Biome does not take Markdown) → exit 0 ("Checked 4 files … No fixes applied.");
  `check.mjs` → exit 0, "0 errors".
- Also: `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0;
  `node --test test/seat/egress.test.ts test/seat/egress-proxy.test.ts test/boundary.test.ts test/references.test.ts
  test/structure.test.ts test/limit-registry.test.ts test/seat/units.test.ts` → exit 0, tests 196, pass 196 (the
  scans of comments, identifiers and module structure over the changed files). Round 2, each again: `tsc` → exit 0;
  Biome over `adrian-rebuild` → exit 0 (44 files); the same seven files → exit 0, tests 197, pass 197;
  `node --test test/cli/replay.test.ts`, the one test that reads `docs/seat/README.md` → exit 0, tests 16, pass 16.
- AC-6 (judgment), as built: the policy names one `user=`, the agents' account, and denies only sends to
  `org.freedesktop.resolve1`; the unit's entry names only the agents' uid and gives it `---`, so every other account
  keeps the socket's mode. The unit is its own oneshot bound to resolved, not a step of resolved's unit: a failed
  `setfacl` fails `limen-egress-resolver.service` alone. Uninstall removes the entry, the unit, the policy and
  reloads the bus; `test/seat/egress.test.ts` asserts that the policy and the three units are gone.
- `unmeasured`, no M-NN (`plan.md` → `## Measurement` has no metric of egress); seat step 7.6 of `## Deployment`
  shows them with block `egress`:
  1. that the seat's bus (dbus-daemon or dbus-broker) reads the policy at `systemctl reload dbus.service`, a first
     comment line before the doctype included, and then refuses the agents' `ResolveHostname`; and the words busctl
     and resolvectl print for that refusal (`SEND_DENIED`, `RESOLVE_REFUSED` are guessed);
  2. which of the bus and the varlink socket the seat's `resolvectl query` (systemd 259) uses;
  3. that `systemd-analyze verify` takes the resolver unit, that `enable --now` sets the entry, that each start of
     resolved (a restart, an automatic restart after a crash, a boot) pulls the unit in after the socket exists, and
     that `setfacl` sets the entry on a socket in `/run`; that at boot the unit runs before
     `systemd-user-sessions.service` and so before `user@<uid>.service` of the agents' account, with no ordering
     cycle (`systemctl show -p Before limen-egress-resolver.service`, `systemd-analyze critical-chain
     user@<uid>.service`, the boot's journal);
  4. that the agents' connect to the socket is refused with EACCES, the words varlinkctl prints for it
     (`CONNECT_REFUSED` is guessed), and that `getent hosts` exits 2 there;
  5. that `setfacl -x` of an entry that is not there exits 0;
  6. that root's and the proxy's lookups keep working, and that one job and one coordinator turn reach the model
     through the proxy (7.6).

## Deviations

1. **The uid in the ACL entry, the uninstall's order, the policy comment and getent's exit 2** follow R-172
   Decision 2 (the answer to this run's `BLOCKED`), not the literal `u:<agents>` of Change 3. `egressUnits` takes the
   agents' uid; the bus policy keeps the name.
2. **The mode 0644 is set exactly.** `writeWhenChanged` gives the temporary file `chmod 0644` before it takes the
   target's name (`atomicWrite`'s `beforeCommit`), for the rules file and the policy, so root's umask cannot make the
   policy unreadable to the bus, which reads its configuration again at a reload as its own account. Before, the
   rules file was written with mode 0644 under the umask. Not asked by the ticket.
3. **The rules' install line.** "enabled limen-egress-rules.service: <agents> reaches only loopback, and no resolver"
   now ends at "reaches only loopback" (round 2; round 1 had "and no resolver on port 53", 118 characters at a
   32-character name): A-103 showed the old words false, and the resolver unit's line, which comes next, says the
   rest. The rules unit's `Description=` is unchanged, so its golden text and the seat's file stay as they are.
4. **The resolver line's words and place.** "Its last lines say that the account reaches no resolver's local
   interface": the line says "<agents> reaches no local resolver", since "no resolver's local interface" and the
   names of the two interfaces do not fit 100 characters after a 32-character name (round 2's answer, option (c)).
   After "reaches only loopback" it covers both of the account's local ways to a resolver, the stub on port 53 and
   resolved's two interfaces, which `docs/seat/README.md` → Egress names. The line comes when the resolver unit is
   enabled, before the proxy's line and the `next:` line, in the enable order of Change 4.
5. **seat-check's units line** has a new name (it compares units that now depend on the agents' uid) and a second
   failing case, a resolver unit of another uid.
6. **The root line's ACL match** takes the entry as the first word of a `getfacl` line, so a `#effective:` comment
   after it would not hide it; `---` gives the mask nothing to cut, so none is expected.
7. **Round 2's units line names no folder.** The three unit names and "; verified" leave no room for
   `/etc/systemd/system` within 100 characters; the list of what is in place, which a later step's failure prints,
   still names the folder. As at `HEAD`, the line names every unit once it wrote one (`placeUnitFiles` writes only
   those that differ), where the alerts' and the owner channel's lines name only those written; not changed here.
8. **Round 2 also touches `docs/seat/README.md`**: the resolver unit's bullet names the order before
   `systemd-user-sessions.service`, so the documented directives match the unit (Change 6). The review's decision
   names the code, its comment, the golden text and the test.

## Open points

1. A window per start of resolved (z. 14): between the moment resolved has made its new socket, with its own mode
   open to every account, and the moment the resolver unit's `setfacl` has run, the agents' account can connect, and
   a connection made then stays open after the entry is set (`guessed`: the kernel checks the rights at `connect`).
   It is the design of R-172 Decision 1; the bus policy has no such window. At boot, round 2's
   `Before=systemd-user-sessions.service` keeps the account's logins and its lingering user manager waiting until the
   entry is set (unmeasured, item 3); at a restart of resolved while the account runs, the window stays. A closure
   without the window (an `ExecStartPost=` in resolved's own unit, or the account's sockets limited) is the broader
   change that Decision 1 and the ticket's `## Out of scope` turned down.
2. Step 7.6 could also restart `systemd-resolved` once and run block `egress` again: the root line reads the ACL of
   the socket resolved made at that start, so it shows whether the unit ran again (item 3 of the unmeasured list).
3. If the seat's `setfacl -x` fails on an entry that is not there (item 5), uninstall exits 4 at every run while the
   socket is there; the message names the command and its error, and the fix is a commit to `removeResolverEntry`.
4. The words of the refusals are guessed (the ticket's `## Risk`); a refusal the check reads as a FAIL is a `Tools:`
   commit at 7.6 (D-196 (2)). Each FAIL line names the exit code and the last stderr line, which is what that commit
   needs.
5. Two install lines are over 100 characters and keep their words (round 2's answer, option (c)), both unchanged
   since `HEAD`: the proxy's line, "enabled limen-egress.service: the proxy on 127.0.0.1:3128 runs as <proxy> and
   tunnels port 443 of 9 hosts", 110 characters with `egress-proxy` and 130 with a 32-character name; the `next:`
   line, "next: export the proxy names in the profile of <agents>, then run limen seat sweep --install there from a new
   login shell (docs/seat/README.md, Egress)", 149 with `agents` and 175 with a 32-character name. No T-10 view
   names a seat tool's progress lines, and rewording `next:` would touch the form every seat tool uses; the T-10
   test leaves exactly these two aside. Uninstall's summary line, which no decision names, is also over 100: 114
   characters at `HEAD`, 177 now (three units, the bus, the table and systemd). Review round 2, note 1: two more uninstall
   lines are over 100, the new "no limen-egress-resolver.service was in place, so no entry of it is on …" (110) and
   "removed …" with five paths (216 at the seat's paths; three at `HEAD`). The uninstall's lines go to R-085, which
   sets the final texts, or to a ticket of the seat tools' output width if one is made (D-092).
6. Review round 2, note 2 (guessed): at boot, `Before=systemd-user-sessions.service` holds back logins and
   `user@<uid>.service`, not a system unit that runs as the agents' account with `User=` and no order after
   `systemd-user-sessions.service`; none is known. Step 7.6's `systemd-analyze critical-chain` shows the order.
