// src/platform/systemd-units.ts: the seat sweep's user units and the usage poll's as golden texts, the width of their
// lines, the sweep's declared PATH, the installing shell's proxy names in both services, the renderer's refusal of a
// value that would add a line and of a package root ExecStart cannot hold as one word, and the one placement of unit
// files: what it writes, verifies and puts back.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { ProxyValues } from "../../src/config.ts";
import { LimenError } from "../../src/outcome.ts";
import type { ManagerCall } from "../../src/platform/platform.ts";
import {
	placeUnitFiles,
	renderUnit,
	SWEEP_PATH,
	SWEEP_SERVICE,
	SWEEP_TIMER,
	sweepUnits,
	type UnitDefinition,
	type UnitFile,
	USAGE_SERVICE,
	USAGE_TIMER,
	unitNames,
	usageUnits,
} from "../../src/platform/systemd-units.ts";
import { withEnvironment } from "../environment.ts";

/** The service's line of the declared PATH: Ubuntu's default list of system folders, each root's on the seat (R-128). */
const PATH_LINE = 'Environment="PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"';

/** The text of the sweep unit `name` for the seat's package root and the installing shell's proxy names. */
function rendered(name: string, root = "/opt/limen", proxy: ProxyValues = []): string {
	const unit = sweepUnits(root, proxy).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return renderUnit(unit);
}

const HEADER = "# Written by limen seat sweep --install, which writes it again only when its text changes.";

// A-024, T-26 (4), D-056 (4): `limen` by an absolute path under root's Node, with a bound above the 60 s lock wait;
// A-025 (R-128): the declared PATH of root's folders, where a resumed job finds its tools, never the account's own.
test("limen-sweep.service renders as its golden text: a oneshot run of the package's limen seat sweep with the declared PATH, stopped after 300 s", () => {
	assert.equal(
		rendered(SWEEP_SERVICE),
		[
			HEADER,
			"[Unit]",
			"Description=Limen seat sweep: end the dead jobs of every registered project",
			"",
			"[Service]",
			"Type=oneshot",
			"ExecStart=/usr/bin/node /opt/limen/bin/limen seat sweep",
			PATH_LINE,
			"TimeoutStartSec=300",
			"",
		].join("\n"),
	);
});

test("limen-sweep.timer renders as its golden text: every minute, from boot", () => {
	assert.equal(
		rendered(SWEEP_TIMER),
		[
			HEADER,
			"[Unit]",
			"Description=Run the Limen seat sweep every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitActiveSec=1min",
			"AccuracySec=1s",
			"Unit=limen-sweep.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both sweep units is at most 100 characters", () => {
	const wide = [SWEEP_SERVICE, SWEEP_TIMER]
		.flatMap((name) => rendered(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

/** The text of the usage poll's unit `name` for the package root `root` and the installing shell's proxy names. */
function renderedUsage(name: string, root = "/opt/limen", proxy: ProxyValues = []): string {
	const unit = usageUnits(root, proxy).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return renderUnit(unit);
}

// D-165, D-010: the poll's tool by an absolute path under root's Node, with the sweep units' header, as the sweep's
// install writes both pairs.
test("limen-usage.service renders as its golden text: a oneshot run of the package's seat/usage-poll.ts, stopped after 60 s", () => {
	assert.equal(
		renderedUsage(USAGE_SERVICE),
		[
			HEADER,
			"[Unit]",
			"Description=Limen usage poll: write the subscription's usage reading to usage.json",
			"",
			"[Service]",
			"Type=oneshot",
			"ExecStart=/usr/bin/node /opt/limen/seat/usage-poll.ts run",
			"TimeoutStartSec=60",
			"",
		].join("\n"),
	);
});

// A-047: the endpoint takes about one request per 2 minutes per account, so the one timer runs every 2 minutes.
test("limen-usage.timer renders as its golden text: every 2 minutes, from a minute after boot", () => {
	assert.equal(
		renderedUsage(USAGE_TIMER),
		[
			HEADER,
			"[Unit]",
			"Description=Run the Limen usage poll every 2 minutes",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitActiveSec=2min",
			"AccuracySec=1s",
			"Unit=limen-usage.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both usage units is at most 100 characters", () => {
	const wide = [USAGE_SERVICE, USAGE_TIMER]
		.flatMap((name) => renderedUsage(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("the usage service runs the seat/usage-poll.ts of the package root it is given, and refuses a root of two words", () => {
	assert.match(
		renderedUsage(USAGE_SERVICE, "/home/agents/limen/"),
		/^ExecStart=\/usr\/bin\/node \/home\/agents\/limen\/seat\/usage-poll\.ts run$/m,
	);
	assert.throws(() => usageUnits("/opt/my limen", []), /one word/);
});

/** The proxy names a shell of the agents' profile holds (R-056), in the order of the allow-list of src/config.ts. */
const PROXY: ProxyValues = [
	["HTTPS_PROXY", "http://127.0.0.1:3128"],
	["https_proxy", "http://127.0.0.1:3128"],
	["HTTP_PROXY", "http://127.0.0.1:3128"],
	["http_proxy", "http://127.0.0.1:3128"],
	["NO_PROXY", "127.0.0.1,localhost,::1"],
	["no_proxy", "127.0.0.1,localhost,::1"],
	["NODE_USE_ENV_PROXY", "1"],
];

// D-175, R-034 Decision 2: the rule leaves the agents' account only the proxy on loopback, so a job the sweep resumes
// and the usage poll's fetch reach the network only through the names the installing shell holds, copied from it.
test("the sweep and usage services carry each proxy name of the installing shell on an Environment= line of its own, and none without them", () => {
	const environment = (text: string) => text.split("\n").filter((line) => line.startsWith("Environment="));
	const proxyLines = PROXY.map(([name, value]) => `Environment="${name}=${value}"`);
	const timers = [rendered(SWEEP_TIMER, "/opt/limen", PROXY), renderedUsage(USAGE_TIMER, "/opt/limen", PROXY)];
	assert.deepEqual(
		{
			sweep: environment(rendered(SWEEP_SERVICE, "/opt/limen", PROXY)),
			usage: environment(renderedUsage(USAGE_SERVICE, "/opt/limen", PROXY)),
			timers: timers.flatMap(environment),
			sweepWithout: environment(rendered(SWEEP_SERVICE)),
			usageWithout: environment(renderedUsage(USAGE_SERVICE)),
		},
		{
			sweep: [PATH_LINE, ...proxyLines],
			usage: proxyLines,
			timers: [],
			sweepWithout: [PATH_LINE],
			usageWithout: [],
		},
	);
});

test("unitNames names one, two and four units in one phrase", () => {
	assert.deepEqual(
		[unitNames(["a.service"]), unitNames(["a.service", "a.timer"]), unitNames(["a", "b", "c", "d"])],
		["a.service", "a.service and a.timer", "a, b, c and d"],
	);
});

test("the service runs the bin/limen of the package root it is given, a trailing slash left out", () => {
	assert.match(
		rendered(SWEEP_SERVICE, "/home/agents/limen/"),
		/^ExecStart=\/usr\/bin\/node \/home\/agents\/limen\/bin\/limen seat sweep$/m,
	);
});

// T-02: a root that the install's place gives is the environment's (exit 4), where it was an untyped refusal (exit 1).
test("PACKAGE_ROOT_INVALID: a package root with a space, which ExecStart would read as two words, is refused as the environment's before a unit holds it", () => {
	assert.throws(() => sweepUnits("/opt/my limen", []), {
		class: "environment",
		code: "PACKAGE_ROOT_INVALID",
		message: 'the package root "/opt/my limen" is no absolute path ExecStart holds as one word',
	});
});

// systemd splits an unquoted Environment= at white space, reads C escapes inside quotes and specifiers after %.
test("a proxy value in the service is quoted with its quotes, backslashes and percent signs escaped, so systemd reads it whole", () => {
	assert.match(
		rendered(SWEEP_SERVICE, "/opt/limen", [["NO_PROXY", 'my host,a"b,c\\d,e%f']]),
		/^Environment="NO_PROXY=my host,a\\"b,c\\\\d,e%%f"$/m,
	);
});

// A-025 (R-128): the agents' account sets the PATH of the shell it installs from, so the text reads none of it.
test("the sweep's service holds the declared PATH whatever PATH the process that renders it holds, also with none", (t) => {
	withEnvironment(t, { PATH: "/home/agents/.local/bin:/usr/bin" });
	const fromAccount = rendered(SWEEP_SERVICE);
	delete process.env.PATH;
	const fromNone = rendered(SWEEP_SERVICE);
	const pathLines = (text: string) => text.split("\n").filter((line) => line.includes("PATH="));
	assert.deepEqual([pathLines(fromAccount), pathLines(fromNone)], [[PATH_LINE], [PATH_LINE]]);
	assert.equal(fromAccount, fromNone);
});

// T-12 (2): the platform adapter declares what the seat provides; the PATH line renders this one constant.
test("the declared PATH is the platform adapter's constant, the line the service renders", () => {
	assert.equal(PATH_LINE, `Environment="PATH=${SWEEP_PATH}"`);
});

// T-02: a value comes from the installing shell or the seat, so a value systemd cannot read is the environment's.
test("UNIT_DIRECTIVE_INVALID: a unit value with a line break is refused as the environment's, so a value cannot add a directive of its own", () => {
	const unit = {
		file: "odd.service",
		header: "# a unit of the test",
		sections: [{ name: "Service", directives: [["User", "alerts\nExecStartPre=/bin/sh -c id"]] }],
	} satisfies UnitDefinition;
	assert.throws(() => renderUnit(unit), {
		class: "environment",
		code: "UNIT_DIRECTIVE_INVALID",
		message: 'odd.service: the directive "User"="alerts\\nExecStartPre=/bin/sh -c id" cannot be written',
	});
});

// R-210 Decision 10 (1): systemd reads an empty CapabilityBoundingSet= as the empty set; any other empty value resets a
// list an earlier line set, which no unit means.
test("an empty value is written only for CapabilityBoundingSet, which systemd reads as the empty set, and refused for any other key", () => {
	const unit = (key: string) =>
		({
			file: "odd.service",
			header: "# a unit of the test",
			sections: [{ name: "Service", directives: [[key, ""]] }],
		}) satisfies UnitDefinition;
	assert.equal(renderUnit(unit("CapabilityBoundingSet")), "# a unit of the test\n[Service]\nCapabilityBoundingSet=\n");
	assert.throws(() => renderUnit(unit("ReadWritePaths")), /ReadWritePaths/);
});

// T-02: every header is a constant of Limen's code, so one that is no comment line is Limen's fault, an internal error.
test("UNIT_HEADER_INVALID: a header that is no comment line is refused as an internal error, so the first line of a unit cannot be a directive", () => {
	const unit = {
		file: "odd.service",
		header: "ExecStartPre=/bin/sh -c id",
		sections: [{ name: "Service", directives: [["Type", "oneshot"]] }],
	} satisfies UnitDefinition;
	assert.throws(() => renderUnit(unit), {
		class: "internal",
		code: "UNIT_HEADER_INVALID",
		message: 'odd.service: the header "ExecStartPre=/bin/sh -c id" is not one comment line of 100 characters',
	});
});

/** Two unit files in a new folder of the OS temporary folder, removed after the test; their paths and the folder. */
async function unitFolder(t: TestContext): Promise<{ readonly folder: string; readonly files: UnitFile[] }> {
	const folder = await mkdtemp(join(tmpdir(), "limen-place-units-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const files = ["a.service", "a.timer"].map((name) => ({ path: join(folder, name), text: `# ${name}\n[Unit]\n` }));
	return { folder, files };
}

/** A verifier that answers `answer` and keeps the paths of each call. */
function verifier(answer: ManagerCall = { kind: "done" }) {
	const calls: (readonly string[])[] = [];
	const verify = (paths: readonly string[]): ManagerCall => {
		calls.push(paths);
		return answer;
	};
	return { calls, check: { name: "the tests' verify", verify } };
}

// T-25 (1), R-032 review round 1, note 1: the sweep's install and the alerts' install place unit files by one policy.
test("placeUnitFiles writes only a file whose text differs, verifies every file once when it wrote one, and returns what it wrote", async (t) => {
	const { files } = await unitFolder(t);
	await writeFile(files[1]?.path ?? "", files[1]?.text ?? "");
	const first = verifier();
	const written = await placeUnitFiles(files, first.check, null);
	const second = verifier();
	const again = await placeUnitFiles(files, second.check, null);
	assert.deepEqual(
		[written, first.calls, again, second.calls, await Promise.all(files.map((file) => readFile(file.path, "utf8")))],
		[[files[0]?.path], [files.map((file) => file.path)], [], [], files.map((file) => file.text)],
	);
});

test("UNITS_INVALID: a failed verification puts each file placeUnitFiles wrote back as it was, an earlier text or none", async (t) => {
	const { files } = await unitFolder(t);
	await writeFile(files[1]?.path ?? "", "# earlier\n");
	const failing = verifier({ kind: "failed", detail: "Unknown key name 'Typo'" });
	await assert.rejects(placeUnitFiles(files, failing.check, "limen seat sweep --install"), (error: unknown) => {
		assert.ok(error instanceof LimenError);
		assert.deepEqual(
			[error.class, error.code, error.next],
			["environment", "UNITS_INVALID", "limen seat sweep --install"],
		);
		assert.equal(
			error.message,
			"the tests' verify failed for a.service and a.timer: Unknown key name 'Typo'; the units are back as they were",
		);
		return true;
	});
	assert.deepEqual(
		[existsSync(files[0]?.path ?? ""), await readFile(files[1]?.path ?? "", "utf8")],
		[false, "# earlier\n"],
	);
});

test("UNIT_FILE_UNREADABLE: a unit file that cannot be read ends placeUnitFiles before it writes any file", async (t) => {
	const { files } = await unitFolder(t);
	await mkdir(files[1]?.path ?? "");
	const check = verifier();
	await assert.rejects(placeUnitFiles(files, check.check, null), { code: "UNIT_FILE_UNREADABLE" });
	assert.deepEqual([existsSync(files[0]?.path ?? ""), check.calls], [false, []]);
});
