/**
 * The egress proxy of the agents' account (D-175): the one place beyond loopback that account reaches, since the seat's
 * nftables rule (seat/egress.ts) leaves it only loopback and no resolver. It accepts only `CONNECT <host>:443` for a
 * host `listedHost` accepts (seat/egress.ts), resolves the name itself, refuses an address of a local or private
 * network (R-056 Decision 4), and passes the bytes both ways without reading them; it inspects no TLS. Each connection
 * writes one line on stdout, which the journal keeps: `allowed <host>`, or `refused <host>:<port>: <reason>`, which
 * step 5.16 reads to add the names Claude Code under the bridge needs. The resolver, the address policy, the clock and
 * the connection to the host are inputs, so a test runs the proxy against a fake host. Its start ends as every seat
 * tool's does, a failure with T-02's final line (`startProxy`).
 *
 *   node /opt/limen/seat/egress-proxy.ts run      limen-egress.service, on the proxy's own system account
 */
import { lookup } from "node:dns/promises";
import { existsSync, realpathSync } from "node:fs";
import { BlockList, connect, createServer, isIPv4, isIPv6, type Server, type Socket } from "node:net";
import { fileURLToPath } from "node:url";
import { limitValue } from "../src/limit-registry.ts";
import { LimenError, usageError } from "../src/outcome.ts";
import { bestEffort, type SideFailureSink } from "../src/side.ts";
import { hasCode } from "../src/system-error.ts";
import { EGRESS_HOST_PATTERNS, EGRESS_HOSTS, EGRESS_PORT, listedHost } from "./egress.ts";
import { printable, reason, type SeatOutcome, toolOutcome } from "./tool-outcome.ts";

const SCRIPT = "/opt/limen/seat/egress-proxy.ts";
/** The one port the proxy tunnels to: HTTPS. */
const TUNNEL_PORT = 443;
/** The longest request head the proxy reads, its empty line included. */
const HEAD_LIMIT = limitValue("egress-head-bytes");
/** How long a client has to send its request head, and how long a refused client may stay before it is closed. */
const HEAD_MS = 10_000;
/** How long the connection to a host may take. */
const CONNECT_MS = 10_000;
/** How long a tunnel may pass no byte either way before it is closed. */
const IDLE_MS = 15 * 60_000;
/** The longest target a log line shows, a little above the 253 characters of the longest DNS name. */
const SHOWN = limitValue("egress-target-characters");
const STATUS_TEXT = { 403: "Forbidden", 405: "Method Not Allowed" } as const;

/** The proxy's time and its timers; a test gives one whose time moves only when the test moves it. */
export type ProxyClock = {
	readonly now: () => number;
	/** Runs `run` once after `ms`; the function it returns cancels that. */
	readonly after: (ms: number, run: () => void) => () => void;
};

export type EgressProxyInput = {
	/** One address of the name `host`, as the seat's resolver gives it. */
	readonly resolve: (host: string) => Promise<string>;
	/** Why the proxy does not connect to `address`, or undefined for an address it connects to. */
	readonly refusal: (address: string) => string | undefined;
	readonly clock: ProxyClock;
	/** A connection to `port` of `address`, which emits `connect` or `error`. */
	readonly connect: (address: string, port: number) => Socket;
	/** Writes one line of the proxy's log. */
	readonly log: (line: string) => void;
};

/**
 * The proxy as a server that listens nowhere yet; `run` listens on 127.0.0.1:`EGRESS_PORT`. A connection that fails in
 * an unexpected way is a side channel of the proxy, which serves every other connection on (T-01): its failure is its
 * one log line, and it is closed.
 */
export function egressProxy(input: EgressProxyInput): Server {
	return createServer((client) => {
		const once = oneLine(input.log);
		// A socket error ends its connection; the connection's one line says how it ended.
		client.on("error", () => client.destroy());
		const failed: SideFailureSink = {
			add: ({ error }) => {
				once(`refused -: the proxy failed: ${reason(error)}`);
				client.destroy();
			},
		};
		void bestEffort(failed, "the connection", () => serveConnection(client, input, once));
	});
}

/** A writer of the one log line of a connection: the first line it gets, made safe for the journal; no later one. */
function oneLine(log: (line: string) => void): (line: string) => void {
	let written = false;
	return (line) => {
		if (!written) {
			written = true;
			log(printable(line, "escape"));
		}
	};
}

/** One connection: its head read, its target decided, the name resolved and checked, then the tunnel opened. */
async function serveConnection(client: Socket, input: EgressProxyInput, once: (line: string) => void): Promise<void> {
	const refused = (refusal: Refusal) => refuseConnection(client, input.clock, once, refusal);
	const head = await readHead(client, input.clock);
	if (head.kind === "refused") {
		return refused({ status: 403, target: "-", why: head.why });
	}
	const target = targetOf(head.text);
	if (target.kind === "refused") {
		return refused(target);
	}
	const shown = `${target.host}:${TUNNEL_PORT}`;
	const resolved = await resolution(input, target.host);
	if ("why" in resolved) {
		return refused({ status: 403, target: shown, why: resolved.why });
	}
	const { address } = resolved;
	const refusal = input.refusal(address);
	if (refusal !== undefined) {
		return refused({ status: 403, target: shown, why: `it resolves to ${address}, ${refusal}` });
	}
	const upstream = input.connect(address, TUNNEL_PORT);
	upstream.on("error", () => upstream.destroy());
	const unopened = await upstreamOpened(upstream, address, input.clock);
	if (unopened !== undefined) {
		upstream.destroy();
		return refused({ status: 403, target: shown, why: unopened });
	}
	if (client.destroyed) {
		upstream.destroy();
		once(`refused ${shown}: the client closed before the tunnel opened`);
		return;
	}
	once(`allowed ${target.host}`);
	tunnel(client, upstream, head.rest, input.clock);
}

/**
 * The address the seat's resolver gives for `host`, or why it gives none, the connection's refusal: the resolver reports
 * a name it cannot resolve only by rejecting, so this handler gives that back as a value, listed with its reason among
 * the handler scan's exceptions (test/structure.test.ts, R-240 Decision 1).
 */
async function resolution(
	input: EgressProxyInput,
	host: string,
): Promise<{ readonly address: string } | { readonly why: string }> {
	try {
		return { address: await input.resolve(host) };
	} catch (error) {
		return { why: `it does not resolve: ${reason(error)}` };
	}
}

/** A request head and the bytes the client sent after it, or why the proxy read none. */
type Head = { readonly kind: "head"; readonly text: string; readonly rest: Buffer } | Refused;
type Refused = { readonly kind: "refused"; readonly why: string };

/**
 * The client's request head, up to its empty line, read within `HEAD_MS` and at most `HEAD_LIMIT` bytes long, and the
 * bytes after it; then the client is paused, so nothing it sends while the proxy connects is lost.
 */
function readHead(client: Socket, clock: ProxyClock): Promise<Head> {
	return new Promise((resolve) => {
		let buffer = Buffer.alloc(0);
		let settled = false;
		let cancel = () => {};
		const done = (head: Head) => {
			if (settled) {
				return;
			}
			settled = true;
			cancel();
			client.off("data", onData);
			client.off("end", onEnd);
			client.off("close", onEnd);
			client.pause();
			resolve(head);
		};
		const onData = (chunk: Buffer) => {
			buffer = Buffer.concat([buffer, chunk]);
			const end = buffer.indexOf("\r\n\r\n");
			if (end !== -1 && end + 4 <= HEAD_LIMIT) {
				done({ kind: "head", text: buffer.subarray(0, end).toString("latin1"), rest: buffer.subarray(end + 4) });
			} else if (end !== -1 || buffer.length >= HEAD_LIMIT) {
				done({ kind: "refused", why: `the request head is over ${HEAD_LIMIT} bytes` });
			}
		};
		const onEnd = () => done({ kind: "refused", why: "the client closed before its request head ended" });
		cancel = clock.after(HEAD_MS, () => done({ kind: "refused", why: `no request head within ${HEAD_MS / 1000} s` }));
		client.on("data", onData);
		client.once("end", onEnd);
		client.once("close", onEnd);
	});
}

/** A refusal: its status, the target its line names, and why. */
type Refusal = { readonly status: 403 | 405; readonly target: string; readonly why: string };
type Target = { readonly kind: "tunnel"; readonly host: string } | ({ readonly kind: "refused" } & Refusal);

/**
 * What the head `text` asks for: a tunnel to a listed host, or its refusal. Only `CONNECT <host>:443 HTTP/1.x` with
 * `<host>`, in lower case and without one trailing dot, a host `listedHost` accepts is a tunnel; another method gets
 * 405, and anything else 403.
 */
function targetOf(text: string): Target {
	const [line = ""] = text.split("\r\n", 1);
	const [method = "", target = "", version = "", ...more] = line.split(" ");
	if (method !== "CONNECT") {
		const why = `the method ${shortened(method) || "-"} is not CONNECT`;
		return { kind: "refused", status: 405, target: urlAuthority(target), why };
	}
	const colon = target.lastIndexOf(":");
	if (!/^HTTP\/1\.\d$/.test(version) || more.length > 0 || colon < 1) {
		return { kind: "refused", status: 403, target: target || "-", why: "it is no CONNECT <host>:<port> HTTP/1.x" };
	}
	const lower = target.slice(0, colon).toLowerCase();
	const host = lower.endsWith(".") ? lower.slice(0, -1) : lower;
	const port = target.slice(colon + 1);
	const shown = `${host}:${port}`;
	if (port !== String(TUNNEL_PORT)) {
		return { kind: "refused", status: 403, target: shown, why: `only port ${TUNNEL_PORT} is tunnelled` };
	}
	if (!listedHost(host)) {
		return { kind: "refused", status: 403, target: shown, why: "the host is not on the list" };
	}
	return { kind: "tunnel", host };
}

/**
 * The host and port of an absolute HTTP URL, the target of a request of another method, or `-`; a log line names no
 * path or query, which may hold a token.
 */
function urlAuthority(target: string): string {
	const url = URL.canParse(target) ? new URL(target) : undefined;
	if (url === undefined || url.hostname === "" || (url.protocol !== "http:" && url.protocol !== "https:")) {
		return "-";
	}
	return `${url.hostname}:${url.port || (url.protocol === "https:" ? "443" : "80")}`;
}

/** `text` cut to `SHOWN` characters with a visible ellipsis, so one line of the log stays one readable line. */
function shortened(text: string): string {
	return text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text;
}

/**
 * Logs the refusal and answers it, then reads on until the client closes, so the kernel does not reset a connection
 * with unread bytes and lose the answer; a client that does not close within `HEAD_MS` is closed.
 */
function refuseConnection(client: Socket, clock: ProxyClock, once: (line: string) => void, refusal: Refusal): void {
	once(`refused ${shortened(refusal.target)}: ${refusal.why}`);
	if (!client.writable) {
		client.destroy();
		return;
	}
	const allow = refusal.status === 405 ? "Allow: CONNECT\r\n" : "";
	const status = `HTTP/1.1 ${refusal.status} ${STATUS_TEXT[refusal.status]}`;
	client.end(`${status}\r\n${allow}Connection: close\r\nContent-Length: 0\r\n\r\n`);
	const cancel = clock.after(HEAD_MS, () => client.destroy());
	client.once("close", cancel);
	client.resume();
}

/** Undefined once `upstream` is connected, or why it is not within `CONNECT_MS`. */
function upstreamOpened(upstream: Socket, address: string, clock: ProxyClock): Promise<string | undefined> {
	return new Promise((resolve) => {
		let settled = false;
		let cancel = () => {};
		const done = (unopened: string | undefined) => {
			if (!settled) {
				settled = true;
				cancel();
				resolve(unopened);
			}
		};
		cancel = clock.after(CONNECT_MS, () => done(`no connection to ${address} within ${CONNECT_MS / 1000} s`));
		upstream.once("connect", () => done(undefined));
		upstream.once("error", (error) => done(`no connection to ${address}: ${error.message}`));
	});
}

/**
 * Answers 200, passes the bytes both ways, those the client sent after its head first, and closes both sides when one
 * closes or no byte passed either way for `IDLE_MS`.
 */
function tunnel(client: Socket, upstream: Socket, rest: Buffer, clock: ProxyClock): void {
	let last = clock.now();
	let cancel = () => {};
	const close = () => {
		cancel();
		client.destroy();
		upstream.destroy();
	};
	const watch = (wait: number) => {
		cancel = clock.after(wait, () => {
			const idle = clock.now() - last;
			if (idle >= IDLE_MS) {
				close();
			} else {
				watch(IDLE_MS - idle);
			}
		});
	};
	watch(IDLE_MS);
	client.once("close", close);
	upstream.once("close", close);
	client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
	if (rest.length > 0) {
		upstream.write(rest);
	}
	const touch = () => {
		last = clock.now();
	};
	client.on("data", touch);
	upstream.on("data", touch);
	client.pipe(upstream);
	upstream.pipe(client);
}

/**
 * The addresses the proxy never connects to (R-056 Decision 4), each kind with its IPv4 and IPv6 networks; an
 * IPv4-mapped IPv6 address is checked by its IPv4 address, and so is an address of the NAT64 prefix (`NAT64`). The
 * proxy runs outside the rule, so a changed DNS answer of a listed name could otherwise lead a job to the seat's own
 * services or its network.
 */
const NON_PUBLIC: ReadonlyArray<{ readonly kind: string; readonly networks: readonly (readonly [string, number])[] }> =
	[
		{
			kind: "a loopback address",
			networks: [
				["127.0.0.0", 8],
				["::1", 128],
			],
		},
		{
			kind: "a private address",
			// 100.64.0.0/10 is the shared address space of RFC 6598, which carrier NATs and tailnets use.
			networks: [
				["10.0.0.0", 8],
				["172.16.0.0", 12],
				["192.168.0.0", 16],
				["100.64.0.0", 10],
				["fc00::", 7],
			],
		},
		{
			kind: "a link-local address",
			networks: [
				["169.254.0.0", 16],
				["fe80::", 10],
			],
		},
		// 0.0.0.0/8 is "this network": on Linux a connection to 0.0.0.0 reaches the seat itself.
		{
			kind: "an unspecified address",
			networks: [
				["0.0.0.0", 8],
				["::", 128],
			],
		},
		{
			kind: "a multicast address",
			networks: [
				["224.0.0.0", 4],
				["ff00::", 8],
			],
		},
	];
/**
 * The well-known NAT64 prefix of RFC 6052, whose addresses a DNS64 resolver gives for a name with only IPv4 addresses:
 * each embeds an IPv4 address in its last 32 bits, so behind DNS64 a listed name could lead to a private IPv4 network
 * (review round 1, note 4). Each IPv4 network of a kind is also listed inside it, `64:ff9b::<network>/<96 + prefix>`.
 */
const NAT64 = "64:ff9b::";
const NAT64_BITS = 96;
const NON_PUBLIC_LISTS = NON_PUBLIC.map(({ kind, networks }) => {
	const list = new BlockList();
	for (const [network, prefix] of networks) {
		if (isIPv6(network)) {
			list.addSubnet(network, prefix, "ipv6");
		} else {
			list.addSubnet(network, prefix, "ipv4");
			list.addSubnet(`${NAT64}${network}`, NAT64_BITS + prefix, "ipv6");
		}
	}
	return { kind, list };
});

/** The kind of `address` the proxy does not connect to, or undefined for a public address; a non-address is refused. */
export function nonPublicAddress(address: string): string | undefined {
	const family = isIPv4(address) ? "ipv4" : isIPv6(address) ? "ipv6" : undefined;
	if (family === undefined) {
		return "no IP address";
	}
	return NON_PUBLIC_LISTS.find(({ list }) => list.check(address, family))?.kind;
}

/**
 * Listens on 127.0.0.1:`port`; the promise settles once the server listens, or rejects with the error that kept it
 * from listening, a port another process holds among them, after which the server is closed and the run ends. An error
 * after it listens, such as an accept that failed for want of file descriptors (EMFILE), goes to `failed` as one line
 * made safe for the journal, and the server keeps serving, since every network call of the agents' account passes it
 * (review round 1, note 5).
 */
export function listenProxy(server: Server, port: number, failed: (line: string) => void): Promise<void> {
	return new Promise((resolve, reject) => {
		server.on("error", (error) => {
			if (server.listening) {
				failed(printable(`the proxy's server failed and keeps serving: ${reason(error)}`, "escape"));
				return;
			}
			server.close();
			reject(error);
		});
		server.listen(port, "127.0.0.1", () => resolve());
	});
}

/** The address the seat's resolver gives first for `host`, as a client on the seat would get it. */
async function firstAddress(host: string): Promise<string> {
	return (await lookup(host)).address;
}

/** The real clock: the system's time and Node's timers. */
const SYSTEM_CLOCK: ProxyClock = {
	now: () => Date.now(),
	after: (ms, run) => {
		const timer = setTimeout(run, ms);
		return () => clearTimeout(timer);
	},
};

/**
 * The proxy's start, which ends as every seat tool does (seat/tool-outcome.ts, D-269 (4) (a)): `run` alone, else a
 * usage error, BAD_ARGUMENT (exit 2); then `listen` on 127.0.0.1:`port`, and the line of what it tunnels. A port it
 * cannot take is the environment's failure, naming the port, and systemd starts it again: PORT_IN_USE for a port another
 * process holds, as `picture serve` names one, else STEP_FAILED (exit 4 each).
 */
export async function startProxy(
	args: readonly string[],
	port: number,
	listen: () => Promise<void>,
): Promise<SeatOutcome> {
	return toolOutcome(
		async () => {
			if (args.length !== 1 || args[0] !== "run") {
				const given = printable(args.join(" ") || "nothing", "escape");
				throw usageError("BAD_ARGUMENT", `usage: node ${SCRIPT} run (given: ${given})`);
			}
			await listen().catch((error: unknown) => {
				throw unlistened(port, error);
			});
			const listed = `the listed hosts (names: ${EGRESS_HOSTS.length}, patterns: ${EGRESS_HOST_PATTERNS.length})`;
			return {
				code: 0,
				stdout: `listening on 127.0.0.1:${port}; tunnels CONNECT to port 443 of ${listed}\n`,
				stderr: "",
			};
		},
		(failure) => ({ ...failure, stdout: "" }),
	);
}

/** The failure of a listen on 127.0.0.1:`port` that failed with `error`: PORT_IN_USE or STEP_FAILED (`startProxy`). */
function unlistened(port: number, error: unknown): LimenError {
	const inUse = hasCode(error, "EADDRINUSE");
	return new LimenError({
		class: "environment",
		code: inUse ? "PORT_IN_USE" : "STEP_FAILED",
		message: `cannot listen on 127.0.0.1:${port}: ${reason(error)}; ${inUse ? "stop what holds the port (ss -ltnp shows it)" : "fix the cause"}, and systemd starts the proxy again`,
		next: null,
		cause: error,
	});
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so an import by a test runs
// nothing. Only `run` exists; the service listens until systemd stops it, and a port it cannot take ends it with 4,
// while a later error of the server is one line on stderr (`listenProxy`).
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const listen = () => {
		const server = egressProxy({
			resolve: firstAddress,
			refusal: nonPublicAddress,
			clock: SYSTEM_CLOCK,
			connect: (address, port) => connect({ host: address, port }),
			log: (line) => process.stdout.write(`${line}\n`),
		});
		return listenProxy(server, EGRESS_PORT, (line) => process.stderr.write(`${line}\n`));
	};
	const outcome = await startProxy(process.argv.slice(2), EGRESS_PORT, listen);
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
