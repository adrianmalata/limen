// seat/egress-proxy.ts: the agents' account's tunnelling proxy against a fake upstream, with a fake resolver and clock,
// its address policy and its start.
import assert from "node:assert/strict";
import { connect, createServer, type Server, type Socket } from "node:net";
import test, { type TestContext } from "node:test";
import { EGRESS_HOST_PATTERNS, EGRESS_HOSTS } from "../../seat/egress.ts";
// The namespace import names `startProxy` (R-249) only where a test calls it, so the file loads at a commit before it.
import * as proxyTool from "../../seat/egress-proxy.ts";
import { egressProxy, listenProxy, nonPublicAddress, type ProxyClock } from "../../seat/egress-proxy.ts";
import { readOutcome } from "../final-line.ts";

const MINUTE = 60_000;

/** A clock whose time moves only when the test moves it, so no test waits a real 10 s or 15 minutes (T-31 (4)). */
function fakeClock() {
	let time = 0;
	const timers: { readonly due: number; readonly run: () => void; live: boolean }[] = [];
	const waiting: (() => void)[] = [];
	const clock: ProxyClock = {
		now: () => time,
		after: (ms, run) => {
			const timer = { due: time + ms, run, live: true };
			timers.push(timer);
			for (const waiter of waiting.splice(0)) {
				waiter();
			}
			return () => {
				timer.live = false;
			};
		},
	};
	/** Resolves once a timer is armed and not cancelled: at once when there is one. */
	const armed = (): Promise<void> =>
		timers.some((timer) => timer.live) ? Promise.resolve() : new Promise((resolve) => waiting.push(resolve));
	/** Moves the time on by `ms` and fires each live timer that is due by then, once. */
	const advance = (ms: number) => {
		time += ms;
		for (const timer of timers.filter((each) => each.live && each.due <= time)) {
			timer.live = false;
			timer.run();
		}
	};
	return { clock, armed, advance };
}

/** A server on an ephemeral port of 127.0.0.1, closed after `t` once its connections end, and its port. */
async function listening(t: TestContext, server: Server): Promise<number> {
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(() => {
		server.close();
	});
	return portOf(server);
}

/** The port a listening server took. */
function portOf(server: Server): number {
	const address = server.address();
	assert.ok(address !== null && typeof address === "object", "the server listens on no port");
	return address.port;
}

/** A fake upstream, the host the proxy tunnels to: each connection it takes, in order. */
async function upstream(t: TestContext) {
	const taken: Socket[] = [];
	const waiting: ((socket: Socket) => void)[] = [];
	const server = createServer((socket) => {
		t.after(() => socket.destroy());
		const waiter = waiting.shift();
		if (waiter === undefined) {
			taken.push(socket);
		} else {
			waiter(socket);
		}
	});
	const port = await listening(t, server);
	const next = (): Promise<Socket> =>
		new Promise((resolve) => {
			const socket = taken.shift();
			if (socket === undefined) {
				waiting.push(resolve);
			} else {
				resolve(socket);
			}
		});
	return { port, next };
}

/**
 * The bytes of `socket` from now until `done` holds for all it read, or until it closes, as text; then the socket is
 * paused, so the bytes after them wait for the next read.
 */
function readUntil(socket: Socket, done: (text: string) => boolean): Promise<string> {
	return new Promise((resolve, reject) => {
		let text = "";
		const finish = () => {
			socket.off("data", onData);
			socket.pause();
			resolve(text);
		};
		const onData = (chunk: Buffer) => {
			text += chunk.toString("latin1");
			if (done(text)) {
				finish();
			}
		};
		socket.on("data", onData);
		socket.once("error", reject);
		socket.once("close", finish);
		socket.resume();
	});
}

const RESPONSE_END = (text: string) => text.includes("\r\n\r\n");

/**
 * The proxy on an ephemeral port, which decides by the real host list, with a resolver that gives `address` for every
 * name, the real address policy, the fake clock and a connector to the fake upstream; the names it resolved, the
 * addresses and ports it connected to, and its log lines.
 */
async function proxy(t: TestContext, address = "192.0.2.10") {
	const target = await upstream(t);
	const { clock, armed, advance } = fakeClock();
	const resolved: string[] = [];
	const connected: string[] = [];
	const lines: string[] = [];
	const server = egressProxy({
		resolve: async (host) => {
			resolved.push(host);
			return address;
		},
		refusal: nonPublicAddress,
		clock,
		connect: (to, port) => {
			connected.push(`${to}:${port}`);
			return connect(target.port, "127.0.0.1");
		},
		log: (line) => lines.push(line),
	});
	const port = await listening(t, server);
	/** A client of the proxy that has sent `bytes`. */
	const client = (bytes: string | Buffer): Socket => {
		const socket = connect(port, "127.0.0.1");
		t.after(() => socket.destroy());
		socket.write(bytes);
		return socket;
	};
	return { target, client, resolved, connected, lines, armed, advance };
}

/** The status line of a response. */
const statusLine = (text: string) => text.split("\r\n")[0];

test("a CONNECT to port 443 of a listed host tunnels bytes both ways to the address it resolved, the bytes after the head included", async (t) => {
	const p = await proxy(t);
	const client = p.client("CONNECT api.anthropic.com:443 HTTP/1.1\r\nHost: api.anthropic.com:443\r\n\r\nhello");
	const head = await readUntil(client, RESPONSE_END);
	const far = await p.target.next();
	const sent = await readUntil(far, (text) => text === "hello");
	far.write("world");
	const back = await readUntil(client, (text) => text === "world");
	assert.deepEqual(
		{ head, sent, back, resolved: p.resolved, connected: p.connected, lines: p.lines },
		{
			head: "HTTP/1.1 200 Connection Established\r\n\r\n",
			sent: "hello",
			back: "world",
			resolved: ["api.anthropic.com"],
			connected: ["192.0.2.10:443"],
			lines: ["allowed api.anthropic.com"],
		},
	);
});

test("a listed host in upper case with one trailing dot is the listed name, and one with two trailing dots is not", async (t) => {
	const p = await proxy(t);
	const one = await readUntil(p.client("CONNECT GitHub.COM.:443 HTTP/1.0\r\n\r\n"), RESPONSE_END);
	const two = await readUntil(p.client("CONNECT github.com..:443 HTTP/1.1\r\n\r\n"), RESPONSE_END);
	assert.deepEqual(
		{ one: statusLine(one), two: statusLine(two), resolved: p.resolved, lines: p.lines },
		{
			one: "HTTP/1.1 200 Connection Established",
			two: "HTTP/1.1 403 Forbidden",
			resolved: ["github.com"],
			lines: ["allowed github.com", "refused github.com.:443: the host is not on the list"],
		},
	);
});

// A-104: GitHub serves an Actions run's logs from storage hosts whose number varies, which only a pattern can list.
test("a CONNECT to port 443 of a host the list's pattern matches tunnels to the address it resolved", async (t) => {
	const p = await proxy(t);
	const host = "productionresultssa3.blob.core.windows.net";
	const response = await readUntil(p.client(`CONNECT ${host}:443 HTTP/1.1\r\n\r\n`), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), resolved: p.resolved, connected: p.connected, lines: p.lines },
		{
			status: "HTTP/1.1 200 Connection Established",
			resolved: [host],
			connected: ["192.0.2.10:443"],
			lines: [`allowed ${host}`],
		},
	);
});

// A-104, z. 14: the pattern admits the measured form only, not every storage account under blob.core.windows.net.
test("a CONNECT to another storage account under blob.core.windows.net is refused with 403 and its log line, and nothing is resolved", async (t) => {
	const p = await proxy(t);
	const response = await readUntil(p.client("CONNECT other.blob.core.windows.net:443 HTTP/1.1\r\n\r\n"), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), resolved: p.resolved, connected: p.connected, lines: p.lines },
		{
			status: "HTTP/1.1 403 Forbidden",
			resolved: [],
			connected: [],
			lines: ["refused other.blob.core.windows.net:443: the host is not on the list"],
		},
	);
});

test("a CONNECT to a host not on the list is refused with 403 and its log line, and nothing is resolved", async (t) => {
	const p = await proxy(t);
	const response = await readUntil(p.client("CONNECT example.com:443 HTTP/1.1\r\n\r\n"), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), resolved: p.resolved, connected: p.connected, lines: p.lines },
		{
			status: "HTTP/1.1 403 Forbidden",
			resolved: [],
			connected: [],
			lines: ["refused example.com:443: the host is not on the list"],
		},
	);
});

// T-10: one log line stays one readable line, so a longer target than a DNS name can be keeps its start.
test("the log line of a refused target longer than 260 characters shows its first 260, then an ellipsis", async (t) => {
	const p = await proxy(t);
	const target = `${"h".repeat(300)}.example:443`;
	const response = await readUntil(p.client(`CONNECT ${target} HTTP/1.1\r\n\r\n`), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), lines: p.lines },
		{
			status: "HTTP/1.1 403 Forbidden",
			lines: [`refused ${target.slice(0, 260)}…: the host is not on the list`],
		},
	);
});

test("a CONNECT to a listed host on a port other than 443 is refused with 403 and its log line", async (t) => {
	const p = await proxy(t);
	const response = await readUntil(p.client("CONNECT github.com:22 HTTP/1.1\r\n\r\n"), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), resolved: p.resolved, connected: p.connected, lines: p.lines },
		{
			status: "HTTP/1.1 403 Forbidden",
			resolved: [],
			connected: [],
			lines: ["refused github.com:22: only port 443 is tunnelled"],
		},
	);
});

test("a request of another method is refused with 405, Allow: CONNECT and its log line, which names no path", async (t) => {
	const p = await proxy(t);
	const request = "GET http://github.com/login?token=secret HTTP/1.1\r\nHost: github.com\r\n\r\n";
	const response = await readUntil(p.client(request), RESPONSE_END);
	assert.deepEqual(
		{ head: response.split("\r\n").slice(0, 2), connected: p.connected, lines: p.lines },
		{
			head: ["HTTP/1.1 405 Method Not Allowed", "Allow: CONNECT"],
			connected: [],
			lines: ["refused github.com:80: the method GET is not CONNECT"],
		},
	);
});

// D-175 Decision 4: the proxy runs outside the rule, so a listed name that resolves to a private address would reach a
// service of the seat's network through it.
test("a listed host that resolves to a private address is refused with 403 and its log line, and nothing is connected", async (t) => {
	const p = await proxy(t, "10.1.2.3");
	const response = await readUntil(p.client("CONNECT registry.npmjs.org:443 HTTP/1.1\r\n\r\n"), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), resolved: p.resolved, connected: p.connected, lines: p.lines },
		{
			status: "HTTP/1.1 403 Forbidden",
			resolved: ["registry.npmjs.org"],
			connected: [],
			lines: ["refused registry.npmjs.org:443: it resolves to 10.1.2.3, a private address"],
		},
	);
});

test("a request head over 8 KiB is refused with 403 and its log line before it ends", async (t) => {
	const p = await proxy(t);
	const head = `CONNECT api.anthropic.com:443 HTTP/1.1\r\nX: ${"a".repeat(8192)}`;
	const response = await readUntil(p.client(head), RESPONSE_END);
	assert.deepEqual(
		{ status: statusLine(response), resolved: p.resolved, lines: p.lines },
		{ status: "HTTP/1.1 403 Forbidden", resolved: [], lines: ["refused -: the request head is over 8192 bytes"] },
	);
});

test("a request head that does not end within 10 s is refused with 403 and its log line", async (t) => {
	const p = await proxy(t);
	const response = readUntil(p.client("CONNECT api.anthropic.com:443 HTTP/1.1\r\n"), RESPONSE_END);
	await p.armed();
	p.advance(10_000);
	assert.deepEqual(
		{ status: statusLine(await response), resolved: p.resolved, lines: p.lines },
		{ status: "HTTP/1.1 403 Forbidden", resolved: [], lines: ["refused -: no request head within 10 s"] },
	);
});

test("a tunnel is closed after 15 minutes with no byte either way, counted from its last byte", async (t) => {
	const p = await proxy(t);
	const client = p.client("CONNECT api.anthropic.com:443 HTTP/1.1\r\n\r\n");
	await readUntil(client, RESPONSE_END);
	const far = await p.target.next();
	p.advance(10 * MINUTE);
	far.write("x");
	await readUntil(client, (text) => text === "x");
	// 15 minutes after the tunnel opened and 5 after its last byte, a byte still passes.
	p.advance(5 * MINUTE);
	far.write("y");
	const kept = await readUntil(client, (text) => text === "y");
	const closed = new Promise<void>((resolve) => client.once("close", () => resolve()));
	p.advance(15 * MINUTE);
	await closed;
	assert.deepEqual([kept, p.lines], ["y", ["allowed api.anthropic.com"]]);
});

test("a control character of a refused host is escaped in its log line", async (t) => {
	const p = await proxy(t);
	await readUntil(p.client("CONNECT ex\u001b]0;x\u0007ample.com:443 HTTP/1.1\r\n\r\n"), RESPONSE_END);
	assert.deepEqual(p.lines, ["refused ex\\x1b]0;x\\x07ample.com:443: the host is not on the list"]);
});

test("the address policy names a loopback, private, link-local, unspecified or multicast address, and passes a public one", () => {
	const addresses = [
		"127.0.0.1",
		"::1",
		"::ffff:127.0.0.1",
		"10.0.0.1",
		"172.16.5.4",
		"192.168.1.1",
		"100.64.0.1",
		"fd00::1",
		"169.254.169.254",
		"fe80::1",
		"0.0.0.0",
		"::",
		"224.0.0.1",
		"ff02::1",
		"192.0.2.10",
		"2001:db8::1",
	];
	assert.deepEqual(Object.fromEntries(addresses.map((address) => [address, nonPublicAddress(address)])), {
		"127.0.0.1": "a loopback address",
		"::1": "a loopback address",
		"::ffff:127.0.0.1": "a loopback address",
		"10.0.0.1": "a private address",
		"172.16.5.4": "a private address",
		"192.168.1.1": "a private address",
		"100.64.0.1": "a private address",
		"fd00::1": "a private address",
		"169.254.169.254": "a link-local address",
		"fe80::1": "a link-local address",
		"0.0.0.0": "an unspecified address",
		"::": "an unspecified address",
		"224.0.0.1": "a multicast address",
		"ff02::1": "a multicast address",
		"192.0.2.10": undefined,
		"2001:db8::1": undefined,
	});
});

// Review round 1, note 4: behind DNS64, a listed name's AAAA answer can embed a private IPv4 address.
test("the address policy judges an address of the NAT64 prefix 64:ff9b::/96 by the IPv4 address it embeds", () => {
	const addresses = ["64:ff9b::10.1.2.3", "64:ff9b::a01:203", "64:ff9b::7f00:1", "64:ff9b::192.0.2.10"];
	assert.deepEqual(Object.fromEntries(addresses.map((address) => [address, nonPublicAddress(address)])), {
		"64:ff9b::10.1.2.3": "a private address",
		"64:ff9b::a01:203": "a private address",
		"64:ff9b::7f00:1": "a loopback address",
		"64:ff9b::192.0.2.10": undefined,
	});
});

/** The proxy, not listening yet, with the real address policy, which resolves and connects nothing. */
function unlistened(lines: string[]): Server {
	return egressProxy({
		resolve: () => Promise.reject(new Error("no name is resolved")),
		refusal: nonPublicAddress,
		clock: fakeClock().clock,
		connect: () => assert.fail("no host is connected"),
		log: (line) => lines.push(line),
	});
}

test("an error of the proxy's server before it listens, a port another server holds, rejects the listen and writes no line", async (t) => {
	const port = await listening(t, createServer());
	const failures: string[] = [];
	const server = unlistened([]);
	await assert.rejects(
		listenProxy(server, port, (line) => failures.push(line)),
		/EADDRINUSE/,
	);
	assert.deepEqual({ listening: server.listening, failures }, { listening: false, failures: [] });
});

// R-249, D-269 (4) (a): the proxy is a seat tool, so a port it cannot take ends it as the environment's failure, with
// its class, its code and T-02's final line, and systemd starts it again.
test("PORT_IN_USE: a proxy whose port another server holds exits 4 naming the port, with the final line", async (t) => {
	const port = await listening(t, createServer());
	const server = unlistened([]);
	const run = await proxyTool.startProxy(["run"], port, () => listenProxy(server, port, () => undefined));
	assert.deepEqual(
		{
			code: run.code,
			stdout: run.stdout,
			first: run.stderr.startsWith(`cannot listen on 127.0.0.1:${port}: listen EADDRINUSE`),
			final: readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr }),
			listening: server.listening,
		},
		{
			code: 4,
			stdout: "",
			first: true,
			final: { class: "environment", code: "PORT_IN_USE", next: null },
			listening: false,
		},
		run.stderr,
	);
});

// R-249 review round 1, note 7 (T-02): a listen that fails for another reason than a held port ends the proxy as the
// environment's failure too, under the code of a failed step.
test("STEP_FAILED: a proxy whose listen fails for another reason than a port another process holds exits 4 naming the port, with the final line", async () => {
	const denied = Object.assign(new Error("listen EACCES: permission denied 127.0.0.1:3128"), { code: "EACCES" });
	const run = await proxyTool.startProxy(["run"], 3128, () => Promise.reject(denied));
	assert.deepEqual(
		{
			code: run.code,
			stdout: run.stdout,
			first: run.stderr.split("\n")[0],
			final: readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr }),
		},
		{
			code: 4,
			stdout: "",
			first:
				"cannot listen on 127.0.0.1:3128: listen EACCES: permission denied 127.0.0.1:3128; fix the cause, and systemd starts the proxy again",
			final: { class: "environment", code: "STEP_FAILED", next: null },
		},
		run.stderr,
	);
});

// T-10, R-085 Change 4 (R-173 open point 4): the start line, which the journal keeps, counts the names and the patterns
// the proxy tunnels to within 100 characters, at the widest port.
test("T-10: the proxy's start line counts its hosts within 100 characters, at the widest port", async () => {
	const run = await proxyTool.startProxy(["run"], 65_535, async () => undefined);
	const listed = `names: ${EGRESS_HOSTS.length}, patterns: ${EGRESS_HOST_PATTERNS.length}`;
	const line = `listening on 127.0.0.1:65535; tunnels CONNECT to port 443 of listed hosts (${listed})`;
	assert.deepEqual([run.code, run.stdout, [...line].length <= 100], [0, `${line}\n`, true], run.stderr);
});

test("the proxy's start with other words than run exits 2 with its usage and the final line, and listens nowhere", async () => {
	let listened = false;
	const run = await proxyTool.startProxy(["serve", "\u001b[2J"], 0, async () => {
		listened = true;
	});
	assert.deepEqual(
		{
			code: run.code,
			first: run.stderr.split("\n")[0],
			final: readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr }),
			listened,
		},
		{
			code: 2,
			first: "usage: node /opt/limen/seat/egress-proxy.ts run (given: serve \\x1b[2J)",
			final: { class: "usage", code: "BAD_ARGUMENT", next: null },
			listened: false,
		},
		run.stderr,
	);
});

// Review round 1, note 5: an accept error at run time (EMFILE) closed the server, and a second one went unhandled.
test("an error of the proxy's server after it listens, such as a failed accept, is one escaped line each and it keeps serving", async (t) => {
	const lines: string[] = [];
	const failures: string[] = [];
	const server = unlistened(lines);
	await listenProxy(server, 0, (line) => failures.push(line));
	t.after(() => {
		server.close();
	});
	server.emit("error", new Error("accept EMFILE"));
	server.emit("error", new Error("accept ENFILE\nforged line"));
	const client = connect(portOf(server), "127.0.0.1");
	t.after(() => client.destroy());
	client.write("CONNECT example.com:443 HTTP/1.1\r\n\r\n");
	const response = await readUntil(client, RESPONSE_END);
	assert.deepEqual(
		{ failures, listening: server.listening, status: statusLine(response), lines },
		{
			failures: [
				"the proxy's server failed and keeps serving: accept EMFILE",
				"the proxy's server failed and keeps serving: accept ENFILE\\x0aforged line",
			],
			listening: true,
			status: "HTTP/1.1 403 Forbidden",
			lines: ["refused example.com:443: the host is not on the list"],
		},
	);
});
