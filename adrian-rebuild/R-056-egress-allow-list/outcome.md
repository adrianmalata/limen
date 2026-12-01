<!-- PL: Wynik R-056 (noc 1.12, przy `bd9c431`, szkic implementera): nowe `seat/egress-proxy.ts` (własne proxy
tunelujące tylko `CONNECT <host>:443` do hostów z listy, z odmową adresów prywatnych i jedną linią logu na połączenie)
i `seat/egress.ts` (lista `EGRESS_HOSTS`, reguła nftables dla UID konta agentów, dwie jednostki systemowe, `install`,
`uninstall` i sprawdzenie `rules` dla deploy); siedem nazw proxy przechodzi do jobów i usług sweepa i pollera zużycia.
Poprawki rundy 1 (1.12 w dzień): F1 wspólny moduł odczytu konta z passwd `seat/accounts.ts`, F2 adres NAT64 oceniany
po osadzonym IPv4, F3 błąd serwera proxy po starcie to jedna linia logu bez zatrzymania; każda z testem, który
najpierw nie przechodził. Bramka sesji głównej 1810/1810 (426,5 s), recenzja PASS w dwóch rundach; ticket
zamknięty. -->

# R-056 outcome

## Done

1. `seat/egress-proxy.ts` (new, Change 1): `egressProxy(input)` returns a `net.Server` that listens nowhere yet; its
   inputs are the host list, the resolver (`resolve(host)` → one address), the address policy (`refusal(address)` → a
   reason or undefined), the clock (`now`, `after(ms, run)` → cancel), the connection to a host (`connect(address,
   port)`, Deviation 1) and the log writer. One connection: it reads one request head of at most 8192 bytes, its empty
   line included, within 10 s (after it the client is paused, so bytes sent while the proxy connects wait); only
   `CONNECT <host>:443 HTTP/1.x` whose host, lower-cased and without one trailing dot, equals a listed name is a tunnel.
   Another method gets `405 Method Not Allowed` with `Allow: CONNECT`; everything else `403 Forbidden` (Deviation 2).
   It resolves the name itself, refuses an address the policy names, connects to that same address on port 443 within
   10 s, logs `allowed <host>`, answers `HTTP/1.1 200 Connection Established`, writes the bytes the client sent after
   the head first, pipes both ways, and closes both sides when one closes or 15 minutes pass with no byte either way
   (counted from the last byte). A refused connection is answered, then read on until the client closes (bound 10 s),
   so no unread byte makes the kernel reset it and lose the answer. Exactly one log line per connection (`oneLine`),
   escaped with `printable(…, "escape")` and its target cut at 260 characters: `allowed <host>` or `refused
   <host>:<port>: <reason>`, `-` for the target when no head was read, and for another method the host and port of an
   absolute `http`/`https` URL only (never its path or query, which may hold a token). `nonPublicAddress(address)`, the
   default policy, by `net.BlockList`: loopback (127.0.0.0/8, ::1), private (10/8, 172.16/12, 192.168/16, 100.64/10,
   fc00::/7), link-local (169.254/16, fe80::/10), unspecified (0.0.0.0/8, ::), multicast (224/4, ff00::/8); an
   IPv4-mapped IPv6 address is checked by its IPv4 address (the test holds `::ffff:127.0.0.1`); a value that is no IP
   address is refused. Entry point: `run` listens on `127.0.0.1:3128` with `dns.promises.lookup`, `Date.now` and
   `setTimeout`, and writes a start line; other arguments exit 2; a port it cannot take exits 4.
2. `seat/egress.ts` (new, Change 2): `EGRESS_PORT` (3128), `EGRESS_HOSTS` (the seven names of Change 2, in its order,
   each category with a comment), `EGRESS_RULES_SERVICE`, `EGRESS_SERVICE`, `EGRESS_RULES_FILE`
   (`/etc/limen-egress/rules.nft`).
   - `egressRules(uid)`: a header comment, `table inet limen_egress` and `delete table inet limen_egress` (one `nft -f`
     transaction replaces the table whole), then chain `output` (`type filter hook output priority filter; policy
     accept;`) with, for `meta skuid <uid>`: `tcp dport 53 reject`, `udp dport 53 reject`, `oifname "lo" accept`,
     `reject`. It refuses a uid that is no whole number from 1 to 4294967294.
   - `egressUnits(proxyAccount)`: `limen-egress-rules.service` (oneshot, `RemainAfterExit=yes`, `ExecStart=/usr/sbin/nft
     -f /etc/limen-egress/rules.nft`, `Before=network-pre.target`, `WantedBy=multi-user.target`, Deviation 4) and
     `limen-egress.service` (`User=<proxyAccount>`, `ExecStart=/usr/bin/node /opt/limen/seat/egress-proxy.ts run`,
     `Restart=always`, `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`, Deviation 5),
     rendered by `renderUnit`; a proxy account that is no system account name is refused.
   - `runEgress(input)` with `install --account <agents> --proxy-account <name>` (the flags in either order, each once;
     else exit 2 with the usage), `uninstall` and `rules`. `install`: exit 1 unless root, for a missing account, the same
     account twice, or uid 0 of either account, all before any change; then `nft -c -f` on the agents' rules in a
     temporary file (a failure exits 4 and writes nothing), the rules file written atomically with mode 0644 when its
     text differs (folder made with `makeDurableFolder`), both units placed by `placeUnitFiles` with `systemd-analyze
     verify`, `systemctl daemon-reload`, `systemctl enable --now limen-egress-rules.service`, then `systemctl enable
     --now limen-egress.service`. Each failure after the check exits 4 with `<step> failed: <cause>; in place: <what this
     run put in place>` and `next: fix the cause, then run node /opt/limen/seat/egress.ts install --account <a>
     --proxy-account <p>`. `uninstall`: exit 1 unless root; `systemctl disable --now` of the proxy, then of the rules (a
     failed disable stops the removal only while the unit's file is there or `systemctl is-active` says active, as
     `uninstallSweepUnits` does), removes both units and the rules file, deletes the table by `nft -f` on a temporary
     `table …` / `delete table …` file (so a rerun with no table succeeds), `systemctl daemon-reload`. `rules`: renders
     the rules for uid 65534 into a temporary file and runs `nft -c -f` on it; exit 0 with `checked the egress rules of
     <checkout> with nft -c`, or 4 with nft's words; it writes nothing else. Every temporary file is in a new folder of
     the OS temporary folder, mode 0600, removed whatever happened.
3. `seat/deploy.ts` (Change 3): `VERIFICATIONS` gains `{ name: "egress rules", argv: [process.execPath,
   seat/egress.ts, "rules"], timeoutMs: 60_000 }`; its comment names the check and no longer says "R-056 adds the
   nftables check".
4. The proxy names (Change 4): `src/config.ts` holds them once, `PROXY_PASSES` (`HTTPS_PROXY`, `https_proxy`,
   `HTTP_PROXY`, `http_proxy`, `NO_PROXY`, `no_proxy`, `NODE_USE_ENV_PROXY`, each `reaches: "job"` with what it
   carries), spread into `JOB_PASSES`; `ProxyName`, `ProxyValues` and `proxyValues(environment)` (the names an
   environment holds, with their values, in the list's order). `src/platform/systemd-units.ts`: `sweepUnits(packageRoot,
   path, proxy)` and `usageUnits(packageRoot, proxy)` add one `Environment="<name>=<value>"` line per held name (after
   the sweep's `PATH` line; after `ExecStart` in the usage service), quoted and escaped by the PATH's rule, now
   `environmentLine(name, value)`; none when the shell holds none. `installSweepUnits(packageRoot, path, proxy)`;
   `src/runtime/sweeping.ts` passes `proxyValues(process.env)` (Deviation 7). `seat/sweep-units.ts`, deploy's units
   check, renders with its own environment's proxy names, as with its own PATH (Deviation 7).
5. Docs (Change 5): `docs/seat/README.md` → a new section "Egress" (what the rule and the proxy allow and log, the
   seven profile lines, which tools read them, the HTTPS-only git remote and Maven's own setting, the install in its
   order, reading `journalctl -u limen-egress.service | grep refused`, adding a name by a commit and restarting the
   proxy, deploy's check and when it first runs, `uninstall`), its files line and the Sweep install step (the proxy
   names in both services); `docs/jobs.md` → "A job's environment" (the seven names pass); `docs/commands.md` → the
   `seat sweep --install` paragraph (Deviation 8).
6. Tests (Change 6): `test/seat/egress-proxy.test.ts` (new, 11: tunnel both ways with the bytes after the head, upper
   case and one trailing dot, unlisted host, port 22, another method with `Allow: CONNECT` and no path in the log, a
   private address, an oversized head, a slow head on the fake clock, the 15-minute idle close counted from the last
   byte, an escaped control character, the address policy); `test/seat/egress.test.ts` (new, 19: the starting list,
   the golden rules, the uid refusal, both golden units, line widths, the account refusal, install's steps and order
   with a fake runner, install run again, the six install refusals, a failing `nft -c` writes nothing, a failed enable
   names what is in place and the command, uninstall's steps, uninstall run again with nothing in place, a failed
   disable with the unit's file there, uninstall not as root, `rules` with a fake nft passing and failing, usage
   errors); `test/seat/deploy.test.ts` (the verifications' list with the egress entry; a failing egress check, the real
   tool from its absolute path with a fake `nft` first on PATH, returns the checkout with exit 4 and no tag; the units
   check renders with its environment's proxy name); `test/config.test.ts` (the seven names pass into the wrapper and
   the engine, in and out of test mode, and none is dropped); `test/platform/systemd-units.test.ts` (both services
   carry the shell's proxy names in order, the timers none, and neither service any without them; the existing call
   sites pass `[]`); `test/cli/sweep.test.ts` (the existing call sites pass `[]`, the plant's environment holding no
   proxy name; one new test that `--install` writes the shell's proxy names into both services and an install without
   them writes none, Deviation 9).

Review round 1's fixes (`ticket.md` → Decision 6, `review.md` → Round 1, notes 3–5), by day on 2026-12-01:

7. F1 (note 3, T-25 (2)): `seat/accounts.ts` (new) owns the passwd lookup: `accountEntry(passwd, account, path,
   next)` returns the `uid` (as the line writes it) and the `home` of the line whose name field is exactly the account,
   and refuses an account no line names with exit 1, `refused: the account <account> does not exist (no line of <path>
   names it)`, and the caller's `next`. `seat/alerts.ts` (`alertsAccountEntry`, used by `install` and `units`, and
   `requireOwnAccount`, which now reads the entry's `uid` and `home`) and `seat/egress.ts` (`accountUid`, which still
   parses the uid itself, exit 4 for a line with no uid, and refuses uid 0) call it with their own `next` texts, so
   both tools keep their refusal texts and exit classes. Tests: `test/seat/accounts.test.ts` (new, 2: the exact-name
   lookup with its fields, the refusal with exit 1, its message and the caller's `next`); the tool tests of the missing
   account now compare the whole stderr and exit code (`test/seat/alerts.test.ts`, the existing test;
   `test/seat/egress.test.ts`, one new test), so each tool's text is held, before and after the move.
8. F2 (note 4): the address policy (`NON_PUBLIC_LISTS`, `seat/egress-proxy.ts`) also lists each IPv4 network of a
   kind inside the NAT64 prefix of RFC 6052, `64:ff9b::<network>/<96 + prefix>`, so an address in `64:ff9b::/96` gets
   the kind of the IPv4 address it embeds, as an IPv4-mapped one does through Node's `BlockList`. Test: one new test in
   `test/seat/egress-proxy.test.ts` (`64:ff9b::10.1.2.3` and `64:ff9b::a01:203` private, `64:ff9b::7f00:1` loopback,
   `64:ff9b::192.0.2.10` passes).
9. F3 (note 5): `listenProxy(server, port, failed)` (new, `seat/egress-proxy.ts`) listens on `127.0.0.1:<port>` and
   owns the server's error policy: an error while the server does not listen closes it and rejects the promise, and
   the entry point writes `cannot listen on 127.0.0.1:3128: <reason>` and exits 4 as before; an error once it listens
   (Node's `net` server emits an accept error as `error`, `lib/net.js` → `onconnection`) goes to `failed` as one line,
   `the proxy's server failed and keeps serving: <reason>`, escaped by `printable(…, "escape")`, which the entry point
   writes on stderr, and the server keeps listening; the handler is registered with `on`, so a second error is handled
   too. Tests: two new tests in `test/seat/egress-proxy.test.ts` (a port another server holds rejects the listen with
   `EADDRINUSE`, writes no line and leaves the server not listening; two emitted errors after the listen give two
   escaped lines, the server still listens and still answers a `CONNECT`). `docs/seat/README.md` → Egress names the
   NAT64 rule, the listen failure's exit 4 and the run-time error line.

## Proof

All from the repository root at `HEAD` `bd9c431`, on the final tree. As D-161 (a) says, I ran the tests of the scope,
`npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-7) and not `fails-before.mjs` (AC-6).

- AC-1, AC-2, AC-3, AC-4, AC-5 and the related files: `node --test test/config.test.ts
  test/platform/systemd-units.test.ts test/seat/deploy.test.ts test/structure.test.ts test/seat/egress.test.ts
  test/seat/egress-proxy.test.ts test/cli/sweep.test.ts test/seat/units.test.ts test/seat/alerts.test.ts`: tests 290,
  pass 290, fail 0 (66.2 s). Alone: `node --test test/seat/egress-proxy.test.ts` tests 11, pass 11;
  `node --test test/seat/egress.test.ts` tests 19, pass 19.
- `node --test test/help.test.ts` (it compares `docs/commands.md`'s generated sections): tests 13, pass 13.
- `npx tsc --noEmit`: exit 0, no output.
- AC-8: `npx biome check --error-on-warnings .`: exit 0 ("Checked 324 files … No fixes applied."; its first run asked
  for line breaks in the new files, which `npx biome format --write` on the changed files made);
  `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 433 files; ticket folders: 88; changes: 87 entries;
  0 errors", before this file was written). After this file was written: `npx tsc --noEmit` exit 0; `npx biome check
  --error-on-warnings .` exit 0 (324 files); `npx biome check --error-on-warnings adrian-rebuild` exit 0 ("Checked 36
  files … No fixes applied."); `node adrian-rebuild/tools/check.mjs` exit 0 ("… PL summaries: 434 files; ticket
  folders: 88; changes: 87 entries; 0 errors").
- AC-9: `git grep -n 'R-056 adds the nftables check' -- seat/deploy.ts`: no line.
- Names (T-18, T-25): no function I added has the name of a function of another file of `src/`, `seat/`, `hook/` or
  `bin/` (`cut` and `refuse` became `shortened` and `refuseConnection`, since `src/boundary.ts` and
  `src/runtime/pi-api.ts` define the first two). No new comment line is over 120 characters, and none holds a
  `LIMEN_` token. No seat host, address or account name is in a changed file: the addresses are loopback, RFC ranges
  and documentation ones (192.0.2.10, 2001:db8::1), and the accounts are `<agents>` and `<name>` in the docs and fixture
  names in the tests.
- AC-7: the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-056.gate` → exit 0,
  tests 1804, pass 1804, fail 0, cancelled 0 (435.2 s), by day on 2026-12-01 at 08:35–08:43, after the night's two
  runs were cut by the 600 s tool limit with no failed test (Q-131, D-176); after F1–F3, exit 0, tests 1810, pass
  1810, fail 0, cancelled 0 (426.5 s), at 09:04–09:11.
- AC-6: the main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-056.fails`
  → exit 0 (`## Fails before`), before and after F1–F3.

Review round 1's fixes (items 7–9), on the final tree at `HEAD` `bd9c431`, by D-161 (a) without the gate:

- The tests of the scope: `node --test test/seat/accounts.test.ts test/seat/egress.test.ts
  test/seat/egress-proxy.test.ts test/seat/alerts.test.ts test/seat/deploy.test.ts test/seat/units.test.ts
  test/seat/main-watch.test.ts test/structure.test.ts test/references.test.ts test/cli/status.test.ts`: tests 282,
  pass 282, fail 0, cancelled 0 (42.4 s). Alone: `test/seat/accounts.test.ts` tests 2, pass 2;
  `test/seat/egress-proxy.test.ts` tests 14, pass 14; `test/seat/egress.test.ts` tests 20, pass 20;
  `test/seat/alerts.test.ts` tests 64, pass 64.
- `npx tsc --noEmit`: exit 0, no output. `npx biome check --error-on-warnings .`: exit 0 ("Checked 326 files … No
  fixes applied."; its first run asked to sort the new import of `seat/alerts.ts`, which `npx biome check --write
  seat/alerts.ts` did). `npx biome check --error-on-warnings adrian-rebuild`: exit 0. `node
  adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 435 files; ticket folders: 88; changes: 87 entries; 0
  errors"), before and after this file was changed.
- The proxy's entry point, by hand on a free port 3128 of the workstation: `node seat/egress-proxy.ts run` printed
  `listening on 127.0.0.1:3128; tunnels CONNECT to port 443 of 7 listed hosts`; a second `node seat/egress-proxy.ts
  run` beside it printed `cannot listen on 127.0.0.1:3128: listen EADDRINUSE: address already in use
  127.0.0.1:3128` and exited 4; `node seat/egress-proxy.ts bogus` exited 2 with its usage line.
- Names (T-18, T-25): the new functions `accountEntry`, `alertsAccountEntry` and `listenProxy` have no namesake in
  another file of `src/`, `seat/`, `hook/` or `bin/` (`alertsAccount` became `alertsAccountEntry`, since
  `seat/deploy.ts` defines the first). The new test addresses are documentation and RFC ones (`64:ff9b::192.0.2.10`,
  `10.1.2.3`), and the passwd fixture's accounts are fixture names.

## Fails before

Each test of a mechanism was written first and run against the code as at `HEAD` (no source file changed yet):

- `node --test --test-name-pattern='seven proxy names' test/config.test.ts` → tests 1, pass 0, fail 1:
  ```
  ✖ the seven proxy names pass from the spawner into a job's wrapper and its engine, in and out of test mode
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    +     dropped: [
    -     dropped: [],
    -     engine: { HTTPS_PROXY: 'http://127.0.0.1:3128', … },
    -     wrapper: [ 'HTTPS_PROXY', 'HTTP_PROXY', 'NODE_USE_ENV_PROXY', 'NO_PROXY', 'http_proxy', …
    +     engine: {},
    +     wrapper: []
  ```
  The allow-list dropped all seven names.
- `node --test --test-name-pattern='proxy name' test/platform/systemd-units.test.ts` → tests 1, pass 0, fail 1:
  ```
  ✖ the sweep and usage services carry each proxy name of the installing shell on an Environment= line of its own, and none without them
      sweep: [
        'Environment="PATH=/home/agents/.local/bin:/usr/local/bin:/usr/bin:/bin"',
    -     'Environment="HTTPS_PROXY=http://127.0.0.1:3128"',
    …
    +   usage: [],
    -   usage: [ 'Environment="HTTPS_PROXY=http://127.0.0.1:3128"', …
  ```
  The services carried no proxy name.
- `node --test --test-name-pattern='D-010|R-056|R-032: the sweep units' test/seat/deploy.test.ts` → tests 3, pass 1,
  fail 2:
  ```
  ✖ D-010: the deployment's verifications are the sweep units' check and the egress rules' check, each run from the new checkout under root's Node
    actual: [ { name: 'sweep units', argv: [Array], timeoutMs: 60000 } ],
    expected: [ { name: 'sweep units', … }, { name: 'egress rules', argv: [Array], timeoutMs: 60000 } ],
  ✖ R-056: a failing egress rules check returns the checkout to the previous commit and exits 4 with no tag
    AssertionError [ERR_ASSERTION]: no egress rules verification
  ```
  The changed units-check test passes at `HEAD`, where both its sides ignore the new argument.
- `node --test test/seat/egress-proxy.test.ts` and `node --test test/seat/egress.test.ts` → each exit 1 (`✖
  test/seat/egress-proxy.test.ts 'test failed'`, the same for `egress.test.ts`): the modules they import do not exist
  at `HEAD`.
- The new test of `test/cli/sweep.test.ts` was written after `src/runtime/sweeping.ts` changed; at `HEAD` the install
  writes no proxy name, which it asserts.

The main session's run (AC-6), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-056.fails` → exit 0: at `HEAD` `bd9c431` the new and changed tests give tests 119, pass
112, fail 7, and `test/cli/sweep.test.ts`, `test/config.test.ts`, `test/platform/systemd-units.test.ts`,
`test/seat/deploy.test.ts`, `test/seat/egress-proxy.test.ts` and `test/seat/egress.test.ts` each fail there. The seven:
- `--install writes each proxy name of the shell it runs from into both services, and an install without them writes
  none` (`test/cli/sweep.test.ts`);
- `the seven proxy names pass from the spawner into a job's wrapper and its engine, in and out of test mode`
  (`test/config.test.ts`);
- `the sweep and usage services carry each proxy name of the installing shell on an Environment= line of its own, and
  none without them` (`test/platform/systemd-units.test.ts`);
- `D-010: the deployment's verifications are the sweep units' check and the egress rules' check, each run from the new
  checkout under root's Node` and `R-056: a failing egress rules check returns the checkout to the previous commit and
  exits 4 with no tag` (`test/seat/deploy.test.ts`);
- `test/seat/egress-proxy.test.ts` and `test/seat/egress.test.ts`, whose modules do not exist at `HEAD`.

After F1–F3 the same run → exit 0: tests 184, pass 176, fail 8; the seven above and `test/seat/accounts.test.ts`, whose
module does not exist at `HEAD`. `test/seat/alerts.test.ts` is among the changed files, and every test of it passes at
`HEAD`, since F1 keeps the alerts' refusal text.

Review round 1's fixes: each test was written first and run against the working tree as the night left it (R-056
implemented, F1–F3 not), one fix at a time, F1, then F2, then F3:

- F1: `node --test test/seat/accounts.test.ts` → tests 1, pass 0, fail 1, the module it tests not there yet:
  ```
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<repository>/seat/accounts.ts' imported from
  <repository>/test/seat/accounts.test.ts
  ✖ test/seat/accounts.test.ts
  ```
  The tool tests that hold each tool's refusal text passed there, as they must before and after a move: `node --test
  --test-name-pattern='does not exist|missing account' test/seat/alerts.test.ts test/seat/egress.test.ts` → 3 tests,
  3 passed (the alerts' missing account, egress's six refusals, egress's missing account with its whole stderr).
- F2: `node --test --test-name-pattern='NAT64' test/seat/egress-proxy.test.ts` → tests 1, pass 0, fail 1:
  ```
  ✖ the address policy judges an address of the NAT64 prefix 64:ff9b::/96 by the IPv4 address it embeds
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    +   '64:ff9b::10.1.2.3': undefined,
    -   '64:ff9b::10.1.2.3': 'a private address',
        '64:ff9b::192.0.2.10': undefined,
    +   '64:ff9b::7f00:1': undefined,
    +   '64:ff9b::a01:203': undefined
    -   '64:ff9b::7f00:1': 'a loopback address',
    -   '64:ff9b::a01:203': 'a private address'
  ```
- F3: `node --test test/seat/egress-proxy.test.ts` → tests 1, pass 0, fail 1, the error policy still inline in the
  entry point, which no test can import:
  ```
  SyntaxError: The requested module '../../seat/egress-proxy.ts' does not provide an export named 'listenProxy'
  ✖ test/seat/egress-proxy.test.ts
  ```
  So that the run-time test fails for the old policy, not only for a missing name: with `listenProxy`'s handler set
  for one run to the entry point's former one (`server.once("error", …)` that closes the server), then set back,
  `node --test --test-name-pattern="server" test/seat/egress-proxy.test.ts` → tests 2, pass 1, fail 1: the listen
  failure passed, and `an error of the proxy's server after it listens, such as a failed accept, is one escaped line
  each and it keeps serving` failed with the second error unhandled:
  ```
  Error: accept ENFILE
  forged line
      at TestContext.<anonymous> (file:///<repository>/test/seat/egress-proxy.test.ts:372:23)
  ```

## Deviations from the ticket

1. The proxy has a fifth input beside the host list, the resolver, the address policy, the clock and the log: the
   connection to a host (`connect(address, port)`). A fake host cannot listen on port 443 without root, so the test's
   connector reaches the fake host on its own port and records the address and port the proxy asked for, which the
   test asserts (`192.0.2.10:443`).
2. A reading of "Anything else gets 403 … or 405": every refusal other than another method gets 403, an oversized or
   slow head, a malformed request line, a name that does not resolve and a host that does not connect within 10 s
   included; the log line names the reason (`it does not resolve: …`, `no connection to <address>: …`). A target the
   proxy did not read is `-`, and another method's line names only the host and port of an absolute URL.
3. The address policy counts the shared address space `100.64.0.0/10` (RFC 6598, used by carrier NATs and tailnets)
   as private, and `0.0.0.0/8` as unspecified, since on Linux a connection to `0.0.0.0` reaches the host itself.
4. `limen-egress-rules.service` also has `DefaultDependencies=no`, `Wants=network-pre.target`, `Before=… shutdown.target`
   and `Conflicts=shutdown.target`, as Debian's `nftables.service`: default dependencies would order a unit that loads
   before `network-pre.target` after `basic.target`. Its `ExecStart` names `/usr/sbin/nft`, nftables' path on Ubuntu.
5. `limen-egress.service` also has a `Description`, `Type=simple`, `RestartSec=1s`, `StartLimitIntervalSec=0` and
   `WantedBy=multi-user.target` (which `enable` needs): without the start-limit line, systemd stops restarting a
   proxy that failed 5 times in 10 s, against the ticket's Risk ("`Restart=always` brings it back").
6. Texts and codes the ticket does not list: install's and uninstall's lines, a usage error exits 2, an unexpected
   exception 5 (as `seat/alerts.ts`), and a password-file line with no uid exits 4.
7. `src/runtime/sweeping.ts` (the install's wiring, `proxyValues(process.env)`) and `seat/sweep-units.ts` (deploy's
   units check, which calls `sweepUnits` and `usageUnits` and now passes its own environment's proxy names, as it
   passes its own PATH) changed; neither is named in `## Change`.
8. `docs/commands.md` → `seat sweep --install`, and `docs/seat/README.md` → the files line and the Sweep install step,
   now name the proxy names in both services; they would be false otherwise.
9. `test/cli/sweep.test.ts` gains one test (the install takes the shell's proxy names), beyond Change 6's list, since
   the unit tests do not run the install's wiring; its four call sites of `sweepUnits`/`usageUnits` pass `[]`.
10. A reading of F1's "its tests move with it": the lookup's own tests are in `test/seat/accounts.test.ts`, and each
    tool keeps a test of its missing-account refusal, now comparing the whole stderr and exit code, since those tests
    are what shows that "both tools keep their refusal texts and exit classes". What stays in each tool: egress's
    parse of the uid (exit 4 for a line with no uid) and each tool's uid-0 refusal, whose texts and reasons differ;
    F1 names the lookup with its "does not exist" refusal.
11. F3: the run-time error line goes to stderr, as the listen failure's line does, and not to stdout, where each
    connection's line is; the journal keeps both. The listen failure's reason is now escaped by `printable` as every
    other line of the proxy; a listen error of Node holds no control character, so its text is as before.
12. `docs/seat/README.md` → Egress (Change 5's section) names the NAT64 rule, the listen failure's exit 4 and the
    run-time error line; it would be incomplete otherwise.

## Unmeasured

- Whether the seat's `nft` accepts the ruleset (`nft -c -f` as root), whether `systemd-analyze verify` passes both
  units, and which hosts Claude Code under the bridge and Pi need beyond the starting list: `unmeasured` here; seat
  step 5.16 (no M-NN fits; plan.md → Measurement: M-10 holds the gate's run time, 426.5 s here).
- That Pi's undici `EnvHttpProxyAgent`, Claude Code, git, gh and npm tunnel through the proxy, and that
  `NODE_USE_ENV_PROXY=1` makes the usage poll's `fetch` follow it under root's Node 24 (`/usr/bin/node`; the engine fact
  was checked on Node 26.13.1): `unmeasured` here; seat steps 5.16 and 5.18 (no M-NN fits).

## Open points

1. `install` enables both units with `--now`, as the ticket says, and `enable --now` does not restart a unit that runs.
   So a second install with another agents' account writes the new rules file but leaves the loaded table as it was,
   and a release that changes the rules, the units or `EGRESS_HOSTS` takes effect only after a restart.
   `docs/seat/README.md` → Egress names `systemctl restart limen-egress-rules.service limen-egress.service` for both
   cases. A restart step in `install` would be a change of the ticket.
2. The proxy connects to the first address the seat's resolver gives (`dns.promises.lookup`) and tries no other: on a
   seat where that address is IPv6 and IPv6 does not route, every tunnel is refused with `no connection to <address>`
   in the journal. Step 5.16's measurement shows it.
3. Root's tools now need `nft` (nftables) on root's PATH and at `/usr/sbin/nft`; `plan.md` → `## System requirements`
   (a reserved file) does not list it yet.
4. Review round 1, note 1 (guessed): on a seat with systemd-resolved, any account can make the resolver send queries
   through its D-Bus or varlink socket, which the rule's port-53 reject does not see. Step 5.16 checks that a lookup
   through the resolver's socket fails as the agents' account; if it succeeds, gate 5.5 decides what closes it.
5. Review round 1, note 2 (observed): the rule accepts every packet through `lo` (Change 2), so a service on the seat's
   loopback that forwards outward would bypass the list. Step 5.16 lists the seat's loopback listeners; any that
   forwards outward is a finding for gate 5.5 (`ticket.md` → Decision 5).
6. F2 (observed): only the well-known NAT64 prefix `64:ff9b::/96` is judged by its embedded IPv4 address, as F2 says.
   The local-use prefix `64:ff9b:1::/48` (RFC 8215) and a network-specific prefix of RFC 6052 are not: behind a DNS64
   that uses one of them, a listed name's AAAA answer could embed a private IPv4 address and pass the policy. Whether
   the seat's resolver gives DNS64 answers at all is a fact of the seat, for step 5.16 to look at.
7. F3 (guessed): libuv answers most `EMFILE` accept failures itself, with a descriptor it holds in reserve
   (`uv__emfile_trick`, `src/unix/stream.c`): it accepts and closes the waiting connections and reports nothing, so at
   that limit clients see a reset and the proxy's journal has no line; Node's `error` event, and so the new line, comes
   only when that fails too. Not checked here.
