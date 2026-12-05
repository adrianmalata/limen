// seat/egress.ts: the egress rules and units as golden texts, and root's install, uninstall and rules check with a fake
// runner in place of nft and systemctl.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import {
	EGRESS_HOSTS,
	EGRESS_PORT,
	EGRESS_RULES_SERVICE,
	EGRESS_SERVICE,
	type EgressInput,
	egressRules,
	egressUnits,
	runEgress,
} from "../../seat/egress.ts";
import type { Ran } from "../../seat/program.ts";
import { renderUnit } from "../../src/platform/systemd-units.ts";

/** The user id the tests run with; the fixtures count it as root's. */
const UID = process.getuid?.() ?? 1000;
const AGENTS = "agents";
const AGENTS_UID = 1001;
const PROXY_ACCOUNT = "egress-proxy";
const INSTALL = ["install", "--account", AGENTS, "--proxy-account", PROXY_ACCOUNT] as const;
const HEADER = "# Written by /opt/limen/seat/egress.ts install, which writes it again only when its text changes.";

// D-223: Claude Code's network requirements name the two sign-in hosts, through which it refreshes a claude.ai login.
test("the starting list holds B2c's categories and Claude Code's sign-in hosts: Anthropic's API, Claude's sign-in hosts, GitHub's web, API and archive hosts, npm and Maven Central", () => {
	assert.deepEqual(
		{ port: EGRESS_PORT, hosts: EGRESS_HOSTS },
		{
			port: 3128,
			hosts: [
				"api.anthropic.com",
				"platform.claude.com",
				"claude.ai",
				"github.com",
				"api.github.com",
				"codeload.github.com",
				"registry.npmjs.org",
				"repo.maven.apache.org",
				"repo1.maven.org",
			],
		},
	);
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

test("limen-egress-rules.service renders as its golden text: a oneshot load of the installed rules before network-pre.target", () => {
	const [rules] = egressUnits(PROXY_ACCOUNT);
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
	const [, proxy] = egressUnits(PROXY_ACCOUNT);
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

test("T-10: every line of the rules and of both units is at most 100 characters", () => {
	const texts = [egressRules(4_294_967_294), ...egressUnits("a".repeat(32)).map((unit) => renderUnit(unit))];
	const wide = texts.flatMap((text) => text.split("\n")).filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("the units refuse a proxy account that is no system account name", () => {
	assert.throws(() => egressUnits("egress\nExecStartPre=/bin/sh"), /account/);
});

type Fixture = {
	readonly dir: string;
	readonly passwd: string;
	readonly units: string;
	readonly rulesFile: string;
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
	return { dir, passwd, units, rulesFile: join(dir, "etc", "limen-egress", "rules.nft"), temporary };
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

const RENDERED = Object.fromEntries(egressUnits(PROXY_ACCOUNT).map((unit) => [unit.file, renderUnit(unit)]));
const STEPS = [
	"nft -c -f <tmp>",
	"systemd-analyze verify <units>",
	"systemctl daemon-reload",
	`systemctl enable --now ${EGRESS_RULES_SERVICE}`,
	`systemctl enable --now ${EGRESS_SERVICE}`,
];

test("install checks the agents' rules with nft -c, writes them, places and verifies both units, reloads, and enables the rules first", async (t) => {
	const f = await fixture(t);
	const fake = runner();
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	const units = [EGRESS_RULES_SERVICE, EGRESS_SERVICE].map((name) => join(f.units, name)).join(" ");
	assert.deepEqual(
		{
			steps: shown(fake.calls, f).map((call) => call.replace(units, "<units>")),
			checked: fake.calls[0]?.file,
			rules: await readFile(f.rulesFile, "utf8"),
			units: await unitFiles(f),
			temporary: await readdir(f.temporary),
		},
		{
			steps: STEPS,
			checked: egressRules(AGENTS_UID),
			rules: egressRules(AGENTS_UID),
			units: RENDERED,
			temporary: [],
		},
	);
});

test("install run again writes and verifies nothing, and reloads and enables both units as before", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEgress(input(f, INSTALL, { run: runner().run }))).code, 0);
	const fake = runner();
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(
		[shown(fake.calls, f), run.stdout.includes(`${f.rulesFile} unchanged`)],
		[[STEPS[0], ...STEPS.slice(2)], true],
	);
});

/** Each refusal of install before it changes anything: its name, its words or input, and a word of its message. */
const REFUSALS: readonly {
	readonly name: string;
	readonly args?: readonly string[];
	readonly root?: boolean;
	readonly says: RegExp;
}[] = [
	{ name: "not root", root: false, says: /runs only as root/ },
	{
		name: "a missing agents' account",
		args: ["install", "--account", "nobody-here", "--proxy-account", PROXY_ACCOUNT],
		says: /nobody-here does not exist/,
	},
	{
		name: "a missing proxy account",
		args: ["install", "--account", AGENTS, "--proxy-account", "nobody-here"],
		says: /nobody-here does not exist/,
	},
	{
		name: "the same account twice",
		args: ["install", "--account", AGENTS, "--proxy-account", AGENTS],
		says: /accounts of their own/,
	},
	{
		name: "an agents' account of uid 0",
		args: ["install", "--account", "toor", "--proxy-account", PROXY_ACCOUNT],
		says: /toor has uid 0/,
	},
	{
		name: "a proxy account of uid 0",
		args: ["install", "--account", AGENTS, "--proxy-account", "toor"],
		says: /toor has uid 0/,
	},
];

test("install refuses with exit 1 when not root, for a missing account, the same account twice and uid 0, and changes nothing", async (t) => {
	for (const refusal of REFUSALS) {
		const f = await fixture(t);
		const fake = runner();
		const overrides = { run: fake.run, ...(refusal.root === false ? { uid: UID + 1 } : {}) };
		const run = await runEgress(input(f, refusal.args ?? INSTALL, overrides));
		assert.deepEqual(
			[run.code, fake.calls, existsSync(f.rulesFile), await readdir(f.units)],
			[1, [], false, []],
			`${refusal.name}: ${run.stderr}`,
		);
		assert.match(run.stderr, refusal.says, refusal.name);
	}
});

test("install refuses a missing account with exit 1, naming it and the password file, and the command to run once it exists", async (t) => {
	const f = await fixture(t);
	const run = await runEgress(input(f, ["install", "--account", AGENTS, "--proxy-account", "nobody-here"]));
	assert.deepEqual(
		{ code: run.code, stderr: run.stderr },
		{
			code: 1,
			stderr: [
				`refused: the account nobody-here does not exist (no line of ${f.passwd} names it)`,
				"next: as root, create the account (step 5.16 of the seat), then node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>",
				"",
			].join("\n"),
		},
	);
});

test("install whose nft -c fails exits 4 with what nft said and writes no rules file and no unit", async (t) => {
	const f = await fixture(t);
	const fake = runner(() => ({ status: 1, stdout: "", stderr: "Error: syntax error, unexpected reject" }));
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.deepEqual(
		[run.code, shown(fake.calls, f), existsSync(f.rulesFile), await readdir(f.units), await readdir(f.temporary)],
		[4, [STEPS[0]], false, [], []],
		run.stderr,
	);
	assert.match(run.stderr, /syntax error, unexpected reject/);
	assert.match(run.stderr, /nothing is in place from this run/);
});

test("install whose enable of the proxy fails exits 4, names what is in place and the command to run again", async (t) => {
	const f = await fixture(t);
	const failing = `systemctl enable --now ${EGRESS_SERVICE}`;
	const fake = runner((argv) =>
		argv.join(" ") === failing
			? { status: 1, stdout: "", stderr: "Failed to start limen-egress.service" }
			: { status: 0, stdout: "", stderr: "" },
	);
	const run = await runEgress(input(f, INSTALL, { run: fake.run }));
	assert.equal(run.code, 4, run.stderr);
	assert.equal(
		run.stderr,
		[
			`${failing} failed: Failed to start limen-egress.service; in place: the rules for uid ${AGENTS_UID} in ${f.rulesFile}, ${EGRESS_RULES_SERVICE} and ${EGRESS_SERVICE} in ${f.units}, systemd reloaded, ${EGRESS_RULES_SERVICE} enabled and started`,
			`next: fix the cause, then run node /opt/limen/seat/egress.ts install --account ${AGENTS} --proxy-account ${PROXY_ACCOUNT}`,
			"",
		].join("\n"),
	);
});

/** A fixture after an install: the rules file and both units in place. */
async function installed(t: TestContext): Promise<Fixture> {
	const f = await fixture(t);
	assert.equal((await runEgress(input(f, INSTALL, { run: runner().run }))).code, 0);
	return f;
}

const UNINSTALL_STEPS = [
	`systemctl disable --now ${EGRESS_SERVICE}`,
	`systemctl disable --now ${EGRESS_RULES_SERVICE}`,
	"nft -f <tmp>",
	"systemctl daemon-reload",
];

test("uninstall disables both units, removes them and the rules file, deletes the table and reloads", async (t) => {
	const f = await installed(t);
	const fake = runner();
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run }));
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(
		{
			steps: shown(fake.calls, f),
			deleted: fake.calls[2]?.file,
			rules: existsSync(f.rulesFile),
			units: await readdir(f.units),
			temporary: await readdir(f.temporary),
		},
		{
			steps: UNINSTALL_STEPS,
			deleted: "table inet limen_egress\ndelete table inet limen_egress\n",
			rules: false,
			units: [],
			temporary: [],
		},
	);
});

// T-38 (3): a rerun finishes what a run that stopped half-way left; systemctl refuses to disable a unit with no file.
test("uninstall run again with nothing in place runs every step, and a failed disable of a unit with no file that is not active stops nothing", async (t) => {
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
		`systemctl disable --now ${EGRESS_RULES_SERVICE}`,
		`systemctl is-active ${EGRESS_RULES_SERVICE}`,
		"nft -f <tmp>",
		"systemctl daemon-reload",
	]);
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
		[run.code, shown(fake.calls, f), existsSync(f.rulesFile), (await readdir(f.units)).length],
		[4, [`systemctl disable --now ${EGRESS_SERVICE}`], true, 2],
		run.stderr,
	);
	assert.match(run.stderr, /Access denied/);
});

test("uninstall refuses with exit 1 when not root and changes nothing", async (t) => {
	const f = await installed(t);
	const fake = runner();
	const run = await runEgress(input(f, ["uninstall"], { run: fake.run, uid: UID + 1 }));
	assert.deepEqual([run.code, fake.calls, existsSync(f.rulesFile)], [1, [], true], run.stderr);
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

test("rules whose nft -c fails exits 4 with what nft said", async (t) => {
	const f = await fixture(t);
	const fake = runner(() => ({
		status: 1,
		stdout: "",
		stderr: "Error: Could not process rule: No such file or directory",
	}));
	const run = await runEgress(input(f, ["rules"], { run: fake.run }));
	assert.deepEqual([run.code, await readdir(f.temporary)], [4, []], run.stderr);
	assert.match(run.stderr, /^nft -c -f failed for the egress rules of \/opt\/limen: Error: Could not process rule/);
});

test("an unknown subcommand, a flag of install missing or given twice, and words after uninstall exit 2 with the usage", async (t) => {
	const f = await fixture(t);
	for (const args of [
		[],
		["load"],
		["install", "--account", AGENTS],
		[...INSTALL, "--account", AGENTS],
		["uninstall", "now"],
	]) {
		const run = await runEgress(input(f, args));
		assert.equal(run.code, 2, `${args.join(" ")}: ${run.stderr}`);
		assert.match(
			run.stderr,
			/usage: node \/opt\/limen\/seat\/egress\.ts install --account <agents> --proxy-account <name>/,
		);
	}
});
