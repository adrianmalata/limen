// seat/egress.ts: the egress rules, units and bus policy as golden texts, and root's install, uninstall and rules check
// with a fake runner in place of nft, setfacl and systemctl.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { appendFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
// The names R-173 added are read through the namespace, so this file loads at the commit before them, and each test
// of those names fails there on its own (fails-before).
import * as egress from "../../seat/egress.ts";
import {
	EGRESS_BUS_POLICY_FILE,
	EGRESS_HOSTS,
	EGRESS_PORT,
	EGRESS_RESOLVER_SERVICE,
	EGRESS_RULES_FILE,
	EGRESS_RULES_SERVICE,
	EGRESS_SERVICE,
	type EgressInput,
	egressBusPolicy,
	egressRules,
	egressUnits,
	RESOLVE_SOCKET,
	runEgress,
} from "../../seat/egress.ts";
import type { Ran } from "../../seat/program.ts";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import type { Outcome } from "../../src/outcome.ts";
import { renderUnit } from "../../src/platform/systemd-units.ts";
import { readOutcome } from "../final-line.ts";

/** The user id the tests run with; the fixtures count it as root's. */
const UID = process.getuid?.() ?? 1000;
const AGENTS = "agents";
const AGENTS_UID = 1001;
const PROXY_ACCOUNT = "egress-proxy";
const INSTALL = ["install", "--account", AGENTS, "--proxy-account", PROXY_ACCOUNT] as const;
const HEADER = "# Written by /opt/limen/seat/egress.ts install, which writes it again only when its text changes.";
/** The highest uid, the widest the rules and the resolver unit hold. */
const MAX_UID = 4_294_967_294;

/**
 * The final line of the tool's run `run` (T-02), read as every caller of Limen reads it, which checks its class against
 * the exit code; a failure without one fails the test.
 */
const ended = (run: SeatOutcome): Outcome => readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr });

// D-223: Claude Code's network requirements name the two sign-in hosts, through which it refreshes a claude.ai login.
// A-104: the journal at step 6.6 refused the two kinds of host GitHub serves an Actions run's logs from.
test("the list holds B2c's categories, Claude Code's sign-in hosts and the hosts of Actions' logs: Anthropic's API, Claude's sign-in hosts, GitHub's web, API, archive and results hosts, npm, Maven Central, and one pattern for the logs' storage hosts", () => {
	assert.deepEqual(
		{ port: EGRESS_PORT, hosts: EGRESS_HOSTS, patterns: egress.EGRESS_HOST_PATTERNS },
		{
			port: 3128,
			hosts: [
				"api.anthropic.com",
				"platform.claude.com",
				"claude.ai",
				"github.com",
				"api.github.com",
				"codeload.github.com",
				"results-receiver.actions.githubusercontent.com",
				"registry.npmjs.org",
				"repo.maven.apache.org",
				"repo1.maven.org",
			],
			patterns: [/^productionresultssa\d{1,3}\.blob\.core\.windows\.net$/],
		},
	);
});

// A-104, z. 14: the number in the name varies, and the pattern admits only the form the journal showed, not GitHub's
// documented `*.blob.core.windows.net`, which holds every Azure storage account.
test("listedHost accepts productionresultssa and one to three digits under blob.core.windows.net, and refuses every other form of that name", () => {
	const hosts = [
		"productionresultssa0.blob.core.windows.net",
		"productionresultssa17.blob.core.windows.net",
		"productionresultssa999.blob.core.windows.net",
		"productionresultssa.blob.core.windows.net",
		"productionresultssa1x.blob.core.windows.net",
		"xproductionresultssa1.blob.core.windows.net",
		"productionresultssa1.blob.core.windows.net.evil.example",
		"evil.blob.core.windows.net",
		"productionresultssa1000.blob.core.windows.net",
	];
	assert.deepEqual(Object.fromEntries(hosts.map((host) => [host, egress.listedHost(host)])), {
		"productionresultssa0.blob.core.windows.net": true,
		"productionresultssa17.blob.core.windows.net": true,
		"productionresultssa999.blob.core.windows.net": true,
		"productionresultssa.blob.core.windows.net": false,
		"productionresultssa1x.blob.core.windows.net": false,
		"xproductionresultssa1.blob.core.windows.net": false,
		"productionresultssa1.blob.core.windows.net.evil.example": false,
		"evil.blob.core.windows.net": false,
		"productionresultssa1000.blob.core.windows.net": false,
	});
});

// B2c, D-175 Decision 3: the account talks to no resolver, a stub on loopback included, reaches only loopback, and a
// client fails at once on the reject; the table is replaced whole, so a load never adds a second copy of a rule.
test("the rules for a uid render as their golden text: port 53 rejected, loopback accepted, every other packet rejected", () => {
	assert.equal(
		egressRules(AGENTS_UID),
		[
			"# Written by /opt/limen/seat/egress.ts install for uid 1001; a load replaces the table whole.",
			"table inet limen_egress",
			"delete table inet limen_egress",
			"",
			"table inet limen_egress {",
			"\tchain output {",
			"\t\ttype filter hook output priority filter; policy accept;",
			"\t\tmeta skuid 1001 tcp dport 53 reject",
			"\t\tmeta skuid 1001 udp dport 53 reject",
			'\t\tmeta skuid 1001 oifname "lo" accept',
			"\t\tmeta skuid 1001 reject",
			"\t}",
			"}",
			"",
		].join("\n"),
	);
});

test("the rules refuse a uid that is no whole number from 1, root's 0 included", () => {
	for (const uid of [0, -1, 1.5, Number.NaN]) {
		assert.throws(() => egressRules(uid), /uid/, String(uid));
	}
});

// R-226 Decision 1, T-02: the install's checks never give uid 0, so the rules for it are a broken invariant, a bug of
// the tool, which its renderer ends with its stack (test/seat/tool-outcome.test.ts).
test("INTERNAL: the rules for uid 0 throw an internal Limen error with the invariant's message", () => {
	assert.throws(() => egressRules(0), {
		name: "LimenError",
		class: "internal",
		code: "INTERNAL",
		message: `the uid 0 is no whole number from 1 to ${MAX_UID}; root's 0 is no agents' account`,
	});
});

test("limen-egress-rules.service renders as its golden text: a oneshot load of the installed rules before network-pre.target", () => {
	const [rules] = egressUnits(AGENTS_UID, PROXY_ACCOUNT);
	assert.ok(rules);
	assert.equal(
		renderUnit(rules),
		[
			HEADER,
			"[Unit]",
			"Description=Limen egress rules: the agents' account reaches only loopback and no resolver",
			"DefaultDependencies=no",
			"Wants=network-pre.target",
			"Before=network-pre.target shutdown.target",
			"Conflicts=shutdown.target",
			"",
			"[Service]",
			"Type=oneshot",
			"RemainAfterExit=yes",
			"ExecStart=/usr/sbin/nft -f /etc/limen-egress/rules.nft",
			"",
			"[Install]",
			"WantedBy=multi-user.target",
			"",
		].join("\n"),
	);
});

test("limen-egress.service renders as its golden text: the proxy under root's Node on its own account, always restarted", () => {
	const [, proxy] = egressUnits(AGENTS_UID, PROXY_ACCOUNT);
	assert.ok(proxy);
	assert.equal(
		renderUnit(proxy),
		[
			HEADER,
			"[Unit]",
			"Description=Limen egress proxy: tunnels the agents' account's HTTPS to the listed hosts",
			"StartLimitIntervalSec=0",
			"",
			"[Service]",
			"Type=simple",
			"User=egress-proxy",
			"ExecStart=/usr/bin/node /opt/limen/seat/egress-proxy.ts run",
			"Restart=always",
			"RestartSec=1s",
			"NoNewPrivileges=yes",
			"ProtectSystem=strict",
			"ProtectHome=yes",
			"PrivateTmp=yes",
			"",
			"[Install]",
			"WantedBy=multi-user.target",
			"",
		].join("\n"),
	);
});

// A-103, R-172: resolved makes its varlink socket again at each start, so a unit that each start of resolved pulls in
// takes the agents' uid off it again; bound to resolved, a failure of it fails this unit alone, never the resolver.
// Ordered before systemd-user-sessions.service, so no login of the account starts at boot before the entry is set.
test("limen-egress-resolver.service renders as its golden text: a oneshot after each start of resolved and before logins that gives the agents' uid no right on its varlink socket", () => {
	const [, , resolver] = egressUnits(AGENTS_UID, PROXY_ACCOUNT);
	assert.ok(resolver);
	assert.equal(
		renderUnit(resolver),
		[
			HEADER,
			"[Unit]",
			"Description=Limen egress resolver: resolved's varlink socket refuses the agents' account",
			"After=systemd-resolved.service",
			"BindsTo=systemd-resolved.service",
			"Before=systemd-user-sessions.service",
			"",
			"[Service]",
			"Type=oneshot",
			"RemainAfterExit=yes",
			"ExecStart=/usr/bin/setfacl -m u:1001:--- /run/systemd/resolve/io.systemd.Resolve",
			"",
			"[Install]",
			"WantedBy=systemd-resolved.service",
			"",
		].join("\n"),
	);
});

// A-103, R-172: a `<policy user=…>` applies after the default context, so its deny overrides the allow that resolved's
// own policy gives every sender, for the agents' account alone.
test("the bus policy for an account renders as its golden text: the account may send nothing to org.freedesktop.resolve1", () => {
	assert.equal(
		egressBusPolicy(AGENTS),
		[
			"<!-- Written by /opt/limen/seat/egress.ts install, which rewrites it only when its text changes. -->",
			'<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-BUS Bus Configuration 1.0//EN"',
			' "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">',
			"<busconfig>",
			'\t<policy user="agents">',
			'\t\t<deny send_destination="org.freedesktop.resolve1"/>',
			"\t</policy>",
			"</busconfig>",
			"",
		].join("\n"),
	);
});

test("the bus policy refuses an account that is no system account name", () => {
	assert.throws(() => egressBusPolicy('agents"><allow send_destination="org.freedesktop.resolve1'), /account/);
});

test("T-10: every line of the rules, of the three units and of the bus policy is at most 100 characters", () => {
	const texts = [
		egressRules(MAX_UID),
		...egressUnits(MAX_UID, "a".repeat(32)).map((unit) => renderUnit(unit)),
		egressBusPolicy("a".repeat(32)),
	];
	const wide = texts.flatMap((text) => text.split("\n")).filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("the units refuse a proxy account that is no system account name", () => {
	assert.throws(() => egressUnits(AGENTS_UID, "egress\nExecStartPre=/bin/sh"), /account/);
});

test("the units refuse an agents' uid that is no whole number from 1, root's 0 included", () => {
	for (const uid of [0, -1, 1.5, Number.NaN]) {
		assert.throws(() => egressUnits(uid, PROXY_ACCOUNT), /uid/, String(uid));
	}
});

type Fixture = {
	readonly dir: string;
	readonly passwd: string;
	readonly units: string;
	readonly rulesFile: string;
	readonly policyFile: string;
	readonly socket: string;
	readonly temporary: string;
};

async function fixture(t: TestContext): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-egress-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const [units, temporary] = [join(dir, "units"), join(dir, "tmp")];
	await Promise.all([mkdir(units), mkdir(temporary)]);
	const passwd = join(dir, "passwd");
	await writeFile(
		passwd,
		[
			`root:x:0:0:root:${join(dir, "root")}:/bin/sh`,
			`${AGENTS}:x:${AGENTS_UID}:${AGENTS_UID}::${join(dir, "agents")}:/bin/bash`,
			`${PROXY_ACCOUNT}:x:997:997::/nonexistent:/usr/sbin/nologin`,
			`toor:x:0:0::${join(dir, "toor")}:/bin/sh`,
			"",
		].join("\n"),
	);
	return {
		dir,
		passwd,
		units,
		rulesFile: join(dir, "etc", "limen-egress", "rules.nft"),
		policyFile: join(dir, "etc", "dbus-1", "system.d", "limen-egress.conf"),
		socket: join(dir, "run", "systemd", "resolve", "io.systemd.Resolve"),
		temporary,
	};
}

/** One call of the fake runner: the program and its words, and the text of the file `nft -f` or `nft -c -f` read. */
type Call = { readonly argv: string; readonly file?: string };

/**
 * A runner that records each program it is asked to run, with the text of the file an nft call names as it is at the
 * call, and answers each with `answer`, success by default.
 */
function runner(answer: (argv: readonly string[]) => Ran = () => ({ status: 0, stdout: "", stderr: "" })) {
	const calls: Call[] = [];
	const run = (argv: readonly [string, ...string[]]): Ran => {
		const file = argv[0] === "nft" && argv.at(-2) === "-f" ? argv.at(-1) : undefined;
		calls.push({ argv: argv.join(" "), ...(file === undefined ? {} : { file: readFileSync(file, "utf8") }) });
		return answer(argv);
	};
	return { calls, run };
}

/** A runner that fails the one program `failing`, with `stderr`, and runs every other. */
const failingAt = (failing: string, stderr: string) =>
	runner((argv) =>
		argv.join(" ") === failing ? { status: 1, stdout: "", stderr } : { status: 0, stdout: "", stderr: "" },
	);

function input(f: Fixture, args: readonly string[], overrides: Partial<EgressInput> = {}): EgressInput {
	return {
		args,
		checkout: "/opt/limen",
		passwd: f.passwd,
		uid: UID,
		rootUid: UID,
		run: runner(() => assert.fail("no program runs")).run,
		unitFolder: f.units,
		rulesFile: f.rulesFile,
		busPolicyFile: f.policyFile,
		resolveSocket: f.socket,
		temporary: f.temporary,
		...overrides,
	};
}

/** The calls with the temporary file of each nft call written as `<tmp>`. */
const shown = (calls: readonly Call[], f: Fixture) =>
	calls.map(({ argv }) => argv.replace(new RegExp(`${f.temporary}/limen-egress-[^/ ]+/[^ ]+`, "g"), "<tmp>"));

/** The unit files the fixture's unit folder holds, by name, with their text. */
async function unitFiles(f: Fixture): Promise<Record<string, string>> {
	const names = (await readdir(f.units)).sort();
	return Object.fromEntries(
		await Promise.all(names.map(async (name) => [name, await readFile(join(f.units, name), "utf8")])),
	);
}

const RENDERED = Object.fromEntries(
	egressUnits(AGENTS_UID, PROXY_ACCOUNT).map((unit) => [unit.file, renderUnit(unit)]),
);
const UNITS = [EGRESS_RULES_SERVICE, EGRESS_SERVICE, EGRESS_RESOLVER_SERVICE];
const STEPS = [
	"nft -c -f <tmp>",
	"systemd-analyze verify <units>",
	"systemctl reload dbus.service",
	"systemctl daemon-reload",
	`systemctl enable --now ${EGRESS_RULES_SERVICE}`,
	`systemctl enable --now ${EGRESS_RESOLVER_SERVICE}`,
	`systemctl enable --now ${EGRESS_SERVICE}`,
];
const AGAIN = `node /opt/limen/seat/egress.ts install --account ${AGENTS} --proxy-account ${PROXY_ACCOUNT}`;

// R-172 Change 4: the bus reads the policy as its own account at the reload, so the file is readable by every account.
test("install checks the agents' rules with nft -c, writes them, places and verifies the three units, writes the bus policy, reloads the bus and systemd, and enables the rules, the resolver unit and the proxy in that order", async (t) => {
	const f = await fixture(t);
	const fake = runner();
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	const units = UNITS.map((name) => join(f.units, name)).join(" ");
	assert.deepEqual(
		{
			steps: shown(fake.calls, f).map((call) => call.replace(units, "<units>")),
			checked: fake.calls[0]?.file,
			rules: await readFile(f.rulesFile, "utf8"),
			units: await unitFiles(f),
			policy: await readFile(f.policyFile, "utf8"),
			policyMode: (await stat(f.policyFile)).mode & 0o777,
			temporary: await readdir(f.temporary),
		},
		{
			steps: STEPS,
			checked: egressRules(AGENTS_UID),
			rules: egressRules(AGENTS_UID),
			units: RENDERED,
			policy: egressBusPolicy(AGENTS),
			policyMode: 0o644,
			temporary: [],
		},
	);
});

test("install's last lines say that the agents' account reaches only loopback and no local resolver, then what to do next", async (t) => {
	const f = await fixture(t);
	const run = await runEgress(input(f, INSTALL, { run: runner().run }));
	assert.equal(run.code, 0, run.stderr);
	const said = run.stdout.trimEnd().split("\n");
	// R-085 Change 4: the proxy's line counts the names and the patterns as the proxy's start line does (R-173 open point
	// 1), and it and the next: step each take two lines, which fit 100 characters (T-10).
	const listed = `names: ${EGRESS_HOSTS.length}, patterns: ${egress.EGRESS_HOST_PATTERNS.length}`;
	assert.deepEqual(said.slice(-6), [
		`enabled ${EGRESS_RULES_SERVICE}: ${AGENTS} reaches only loopback`,
		`enabled ${EGRESS_RESOLVER_SERVICE}: ${AGENTS} reaches no local resolver`,
		`enabled ${EGRESS_SERVICE}: the proxy runs as ${PROXY_ACCOUNT} on 127.0.0.1:${EGRESS_PORT}`,
		`the proxy tunnels port 443 of listed hosts (${listed})`,
		`next: export the proxy names in the profile of ${AGENTS},`,
		"then run limen seat sweep --install there from a new login shell (docs/seat/README.md, Egress)",
	]);
});

// T-10, R-172 (review round 1, note 4), R-085 Change 4 (R-172 open point 5): each line install and uninstall say fits
// 100 characters for the widest input, two 32-character accounts, the agents' of the highest uid, at the seat's paths.
test("T-10: each line of install and uninstall, run once and again, fits 100 characters at the widest", async (t) => {
	const f = await fixture(t);
	const [agents, proxy] = ["a".repeat(32), "b".repeat(32)];
	const entry = (name: string, uid: number) => `${name}:x:${uid}:${uid}::/nonexistent:/bin/bash\n`;
	await appendFile(f.passwd, `${entry(agents, MAX_UID)}${entry(proxy, MAX_UID - 1)}`);
	const seatPaths: readonly (readonly [string, string])[] = [
		[f.units, "/etc/systemd/system"],
		[f.rulesFile, EGRESS_RULES_FILE],
		[f.policyFile, EGRESS_BUS_POLICY_FILE],
		[f.socket, RESOLVE_SOCKET],
	];
	const install = ["install", "--account", agents, "--proxy-account", proxy];
	const lines: string[] = [];
	for (const args of [install, install, ["uninstall"], ["uninstall"]]) {
		const run = await runEgress(input(f, args, { run: runner().run }));
		assert.equal(run.code, 0, run.stderr);
		const said = run.stdout.split("\n").filter((line) => line !== "");
		lines.push(...said.map((line) => seatPaths.reduce((text, [path, seat]) => text.replaceAll(path, seat), line)));
	}
	assert.deepEqual(
		lines.filter((line) => [...line].length > 100),
		[],
	);
});

test("install run again writes and verifies nothing, and reloads the bus and systemd and enables the three units as before", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEgress(input(f, INSTALL, { run: runner().run }))).code, 0);
	const fake = runner();
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(
		[
			shown(fake.calls, f),
			run.stdout.includes(`${f.rulesFile} unchanged`),
			run.stdout.includes(`${f.policyFile} unchanged`),
		],
		[[STEPS[0], ...STEPS.slice(2)], true, true],
	);
});

test("install run again writes the bus policy again when its text differs", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEgress(input(f, INSTALL, { run: runner().run }))).code, 0);
	await writeFile(f.policyFile, "<busconfig/>\n");
	const run = await runEgress(input(f, INSTALL, { run: runner().run }));
	assert.deepEqual(
		[run.code, await readFile(f.policyFile, "utf8"), run.stdout.includes(`wrote ${f.policyFile}`)],
		[0, egressBusPolicy(AGENTS), true],
		run.stderr,
	);
});

/**
 * Each refusal of install before it changes anything: its name, its words or input, a word of its message and the
 * code of its final line.
 */
const REFUSALS: readonly {
	readonly name: string;
	readonly args?: readonly string[];
	readonly root?: boolean;
	readonly says: RegExp;
	readonly code: string;
}[] = [
	{ name: "not root", root: false, says: /runs only as root/, code: "NOT_ROOT" },
	{
		name: "a missing agents' account",
		args: ["install", "--account", "nobody-here", "--proxy-account", PROXY_ACCOUNT],
		says: /nobody-here does not exist/,
		code: "ACCOUNT_MISSING",
	},
	{
		name: "a missing proxy account",
		args: ["install", "--account", AGENTS, "--proxy-account", "nobody-here"],
		says: /nobody-here does not exist/,
		code: "ACCOUNT_MISSING",
	},
	{
		name: "the same account twice",
		args: ["install", "--account", AGENTS, "--proxy-account", AGENTS],
		says: /accounts of their own/,
		code: "ACCOUNT_NOT_OWN",
	},
	{
		name: "an agents' account of uid 0",
		args: ["install", "--account", "toor", "--proxy-account", PROXY_ACCOUNT],
		says: /toor has uid 0/,
		code: "ACCOUNT_NOT_OWN",
	},
	{
		name: "a proxy account of uid 0",
		args: ["install", "--account", AGENTS, "--proxy-account", "toor"],
		says: /toor has uid 0/,
		code: "ACCOUNT_NOT_OWN",
	},
];

test("install refuses with exit 1 and the refusal's code when not root, for a missing account, the same account twice and uid 0, and changes nothing", async (t) => {
	for (const refusal of REFUSALS) {
		const f = await fixture(t);
		const fake = runner();
		const overrides = { run: fake.run, ...(refusal.root === false ? { uid: UID + 1 } : {}) };
		const run = await runEgress(input(f, refusal.args ?? INSTALL, overrides));
		assert.deepEqual(
			[run.code, ended(run), fake.calls, existsSync(f.rulesFile), await readdir(f.units), existsSync(f.policyFile)],
			[1, { class: "refused", code: refusal.code, next: null }, [], false, [], false],
			`${refusal.name}: ${run.stderr}`,
		);
		assert.match(run.stderr, refusal.says, refusal.name);
	}
});

test("ACCOUNT_MISSING: install refuses a missing account with exit 1, naming it and the password file, and the command to run once it exists", async (t) => {
	const f = await fixture(t);
	const run = await runEgress(input(f, ["install", "--account", AGENTS, "--proxy-account", "nobody-here"]));
	assert.deepEqual(
		{ code: run.code, stderr: run.stderr },
		{
			code: 1,
			stderr: [
				`refused: the account nobody-here does not exist (no line of ${f.passwd} names it); as root, create the account (step 5.16 of the seat), then node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>`,
				'{"class":"refused","code":"ACCOUNT_MISSING","next":null}',
				"",
			].join("\n"),
		},
	);
});

test("RULES_INVALID: install whose nft -c fails exits 4 with what nft said and writes no rules file, no unit and no bus policy", async (t) => {
	const f = await fixture(t);
	const fake = runner(() => ({ status: 1, stdout: "", stderr: "Error: syntax error, unexpected reject" }));
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.deepEqual(
		[
			run.code,
			ended(run).code,
			shown(fake.calls, f),
			existsSync(f.rulesFile),
			await readdir(f.units),
			existsSync(f.policyFile),
			await readdir(f.temporary),
		],
		[4, "RULES_INVALID", [STEPS[0]], false, [], false, []],
		run.stderr,
	);
	assert.match(run.stderr, /syntax error, unexpected reject/);
	assert.match(run.stderr, /nothing is in place from this run/);
});

/** What an install has put in place once each of its steps is done, in the words of its failure message. */
const inPlace = (f: Fixture) => ({
	rules: `the rules for uid ${AGENTS_UID} in ${f.rulesFile}`,
	units: `${EGRESS_RULES_SERVICE}, ${EGRESS_SERVICE} and ${EGRESS_RESOLVER_SERVICE} in ${f.units}`,
	policy: `the bus policy for ${AGENTS} in ${f.policyFile}`,
	bus: "the system bus reloaded",
	systemd: "systemd reloaded",
	rulesUnit: `${EGRESS_RULES_SERVICE} enabled and started`,
	resolverUnit: `${EGRESS_RESOLVER_SERVICE} enabled and started`,
});

test("install whose enable of the proxy fails exits 4, names what is in place and the command to run again", async (t) => {
	const f = await fixture(t);
	const failing = `systemctl enable --now ${EGRESS_SERVICE}`;
	const fake = failingAt(failing, "Failed to start limen-egress.service");
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.equal(run.code, 4, run.stderr);
	assert.equal(
		run.stderr,
		[
			`${failing} failed: Failed to start limen-egress.service; in place: ${Object.values(inPlace(f)).join(", ")}; fix the cause, then run ${AGAIN}`,
			'{"class":"environment","code":"STEP_FAILED","next":null}',
			"",
		].join("\n"),
	);
});

test("install whose bus reload or enable of the resolver unit fails exits 4, names what is in place and the command to run again", async (t) => {
	for (const [failing, placed] of [
		["systemctl reload dbus.service", ["rules", "units", "policy"]],
		[`systemctl enable --now ${EGRESS_RESOLVER_SERVICE}`, ["rules", "units", "policy", "bus", "systemd", "rulesUnit"]],
	] as const) {
		const f = await fixture(t);
		const fake = failingAt(failing, "Job failed");
		const run = await runEgress(input(f, INSTALL, { run: fake.run }));
		const names = inPlace(f);
		assert.deepEqual(
			[run.code, run.stderr],
			[
				4,
				[
					`${failing} failed: Job failed; in place: ${placed.map((step) => names[step]).join(", ")}; fix the cause, then run ${AGAIN}`,
					'{"class":"environment","code":"STEP_FAILED","next":null}',
					"",
				].join("\n"),
			],
			failing,
		);
	}
});

/** A fixture after an install: the rules file, the three units and the bus policy in place, and resolved's socket. */
async function installed(t: TestContext): Promise<Fixture> {
	const f = await fixture(t);
	assert.equal((await runEgress(input(f, INSTALL, { run: runner().run }))).code, 0);
	await mkdir(dirname(f.socket), { recursive: true });
	await writeFile(f.socket, "");
	return f;
}

const DISABLE_STEPS = [EGRESS_SERVICE, EGRESS_RESOLVER_SERVICE, EGRESS_RULES_SERVICE].map(
	(unit) => `systemctl disable --now ${unit}`,
);
const REMOVE_ENTRY = (f: Fixture) => `setfacl -x u:${AGENTS_UID} ${f.socket}`;
const AFTER_ENTRY = ["systemctl reload dbus.service", "nft -f <tmp>", "systemctl daemon-reload"];

/** Whether the rules file and the bus policy are there, and the names of the unit files left. */
async function left(f: Fixture): Promise<[boolean, boolean, string[]]> {
	return [existsSync(f.rulesFile), existsSync(f.policyFile), (await readdir(f.units)).sort()];
}

// R-172 Decision 2: the entry goes before the files, so a run again after a failure at it still reads the uid.
test("uninstall disables the three units, removes the resolver's ACL entry, the units, the rules file and the bus policy, reloads the bus, deletes the table and reloads systemd", async (t) => {
	const f = await installed(t);
	const fake = runner();
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	const units = [EGRESS_SERVICE, EGRESS_RESOLVER_SERVICE, EGRESS_RULES_SERVICE];
	assert.deepEqual(
		{
			steps: shown(fake.calls, f),
			deleted: fake.calls.find((call) => call.argv.startsWith("nft -f"))?.file,
			left: await left(f),
			temporary: await readdir(f.temporary),
			said: run.stdout.split("\n"),
		},
		{
			steps: [...DISABLE_STEPS, REMOVE_ENTRY(f), ...AFTER_ENTRY],
			deleted: "table inet limen_egress\ndelete table inet limen_egress\n",
			left: [false, false, []],
			temporary: [],
			// R-085 Change 4 (R-172 open point 5): one removed path per line, and the summary on two lines (T-10).
			said: [
				`removed the entry of uid ${AGENTS_UID} from ${f.socket}`,
				...[...UNITS.map((unit) => join(f.units, unit)), f.rulesFile, f.policyFile].map((path) => `removed ${path}`),
				`${units[0]}, ${units[1]} and ${units[2]} are disabled`,
				"the bus is reloaded; the table inet limen_egress is deleted; systemd is reloaded",
				"",
			],
		},
	);
});

// T-38 (3): a rerun finishes what a run that stopped half-way left; systemctl refuses to disable a unit with no file.
test("uninstall run again with nothing in place runs every step but the ACL's, says so, and a failed disable of a unit with no file that is not active stops nothing", async (t) => {
	const f = await fixture(t);
	const fake = runner((argv) => {
		const words = argv.join(" ");
		if (words.startsWith("systemctl disable")) {
			return { status: 1, stdout: "", stderr: `Failed to disable unit: Unit file ${argv.at(-1)} does not exist.` };
		}
		return words.startsWith("systemctl is-active")
			? { status: 4, stdout: "inactive\n", stderr: "" }
			: { status: 0, stdout: "", stderr: "" };
	});
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(shown(fake.calls, f), [
		`systemctl disable --now ${EGRESS_SERVICE}`,
		`systemctl is-active ${EGRESS_SERVICE}`,
		`systemctl disable --now ${EGRESS_RESOLVER_SERVICE}`,
		`systemctl is-active ${EGRESS_RESOLVER_SERVICE}`,
		`systemctl disable --now ${EGRESS_RULES_SERVICE}`,
		`systemctl is-active ${EGRESS_RULES_SERVICE}`,
		...AFTER_ENTRY,
	]);
	assert.match(run.stdout, new RegExp(`^no entry on ${f.socket}: no ${EGRESS_RESOLVER_SERVICE} was in place$`, "m"));
});

test("uninstall takes a failed setfacl -x on a socket that is not there as nothing to remove, and finishes", async (t) => {
	const f = await installed(t);
	await rm(f.socket);
	const fake = failingAt(REMOVE_ENTRY(f), `setfacl: ${f.socket}: No such file or directory`);
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.deepEqual(
		[run.code, shown(fake.calls, f), await left(f)],
		[0, [...DISABLE_STEPS, REMOVE_ENTRY(f), ...AFTER_ENTRY], [false, false, []]],
		run.stderr,
	);
	assert.match(run.stdout, new RegExp(`^${f.socket} is not there, so it holds no entry of uid ${AGENTS_UID}$`, "m"));
});

test("uninstall whose setfacl -x fails on a socket that is there exits 4 and removes no file", async (t) => {
	const f = await installed(t);
	const fake = failingAt(REMOVE_ENTRY(f), `setfacl: ${f.socket}: Operation not supported`);
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.deepEqual(
		[run.code, ended(run).code, shown(fake.calls, f), await left(f)],
		[4, "STEP_FAILED", [...DISABLE_STEPS, REMOVE_ENTRY(f)], [true, true, [...UNITS].sort()]],
		run.stderr,
	);
	assert.match(run.stderr, /Operation not supported/);
	assert.match(run.stderr, /; fix the cause, then run node \/opt\/limen\/seat\/egress\.ts uninstall$/m);
});

test("RESOLVER_UID_UNKNOWN: uninstall of a resolver unit whose ExecStart names no uid exits 4 before it changes anything", async (t) => {
	const f = await installed(t);
	await writeFile(join(f.units, EGRESS_RESOLVER_SERVICE), "[Service]\nExecStart=/usr/bin/true\n");
	const fake = runner();
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.deepEqual(
		[run.code, ended(run).code, fake.calls, await left(f)],
		[4, "RESOLVER_UID_UNKNOWN", [], [true, true, [...UNITS].sort()]],
		run.stderr,
	);
	assert.match(run.stderr, /names no uid in its ExecStart line/);
});

test("uninstall whose disable fails while the unit's file is there exits 4 and removes nothing", async (t) => {
	const f = await installed(t);
	const fake = runner((argv) =>
		argv.join(" ").startsWith("systemctl disable")
			? { status: 1, stdout: "", stderr: "Access denied" }
			: { status: 0, stdout: "", stderr: "" },
	);
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.deepEqual(
		[run.code, ended(run).code, shown(fake.calls, f), await left(f)],
		[4, "STEP_FAILED", [`systemctl disable --now ${EGRESS_SERVICE}`], [true, true, [...UNITS].sort()]],
		run.stderr,
	);
	assert.match(run.stderr, /Access denied/);
});

test("NOT_ROOT: uninstall refuses with exit 1 when not root and changes nothing", async (t) => {
	const f = await installed(t);
	const fake = runner();
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run, uid: UID + 1 }));
	assert.deepEqual(
		[run.code, ended(run).code, fake.calls, existsSync(f.rulesFile)],
		[1, "NOT_ROOT", [], true],
		run.stderr,
	);
});

// D-010: deploy's check renders the new checkout's rules for nobody's uid, which every seat has, and loads nothing.
test("rules checks the rules for uid 65534 with nft -c from a temporary file, removes it, and writes nothing else", async (t) => {
	const f = await fixture(t);
	const fake = runner();
	const run = await runEgress(input(f, ["rules"], { run: fake.run }));
	assert.deepEqual(
		{
			code: run.code,
			stdout: run.stdout,
			steps: shown(fake.calls, f),
			checked: fake.calls[0]?.file,
			left: [await readdir(f.temporary), existsSync(f.rulesFile), await readdir(f.units)],
		},
		{
			code: 0,
			stdout: "checked the egress rules of /opt/limen with nft -c\n",
			steps: ["nft -c -f <tmp>"],
			checked: egressRules(65_534),
			left: [[], false, []],
		},
		run.stderr,
	);
});

test("RULES_INVALID: rules whose nft -c fails exits 4 with what nft said", async (t) => {
	const f = await fixture(t);
	const fake = runner(() => ({
		status: 1,
		stdout: "",
		stderr: "Error: Could not process rule: No such file or directory",
	}));
	const run = await runEgress(input(f, ["rules"], { run: fake.run }));
	assert.deepEqual([run.code, ended(run).code, await readdir(f.temporary)], [4, "RULES_INVALID", []], run.stderr);
	assert.match(run.stderr, /^nft -c -f failed for the egress rules of \/opt\/limen: Error: Could not process rule/);
});

test("an unknown subcommand, a flag of install missing or given twice, and words after uninstall exit 2 with the usage and their code", async (t) => {
	const f = await fixture(t);
	for (const [args, code] of [
		[[], "BAD_ARGUMENT"],
		[["load"], "UNKNOWN_COMMAND"],
		[["install", "--account", AGENTS], "BAD_ARGUMENT"],
		[[...INSTALL, "--account", AGENTS], "BAD_ARGUMENT"],
		[["uninstall", "now"], "BAD_ARGUMENT"],
	] as const) {
		const run = await runEgress(input(f, args));
		assert.deepEqual([run.code, ended(run).code], [2, code], `${args.join(" ")}: ${run.stderr}`);
		assert.match(
			run.stderr,
			/usage: node \/opt\/limen\/seat\/egress\.ts install --account <agents> --proxy-account <name>/,
		);
	}
});
