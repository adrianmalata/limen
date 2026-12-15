// seat/units.ts: the alerts' units, the owner channel's, the GitHub poller's, and the research scan's and runner's as
// golden texts, the refusal of an account that is no system account name, the User= reader, and the failures of the
// placement of the seat's system units, whose success each tool's install tests. The renderer itself is
// src/platform/systemd-units.ts's (test/platform/systemd-units.test.ts).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { Runner } from "../../seat/program.ts";
// The placement R-226 added is read through the namespace, so this file loads at the commit before it, and each test
// of it fails there on its own (fails-before).
import * as units from "../../seat/units.ts";
import {
	ALERTS_SERVICE,
	ALERTS_TIMER,
	alertsUnitFiles,
	alertsUnits,
	GITHUB_SERVICE,
	GITHUB_TIMER,
	githubUnitFiles,
	OWNER_SERVICE,
	OWNER_TIMER,
	ownerChannelUnitFiles,
	ownerChannelUnits,
	RESEARCH_RUN_SERVICE,
	RESEARCH_RUN_TIMER,
	RESEARCH_SERVICE,
	RESEARCH_TIMER,
	researchUnitFiles,
	researchUnits,
	unitUser,
} from "../../seat/units.ts";
import { limitMilliseconds, limitValue } from "../../src/limit-registry.ts";
import { LimenError } from "../../src/outcome.ts";

const ACCOUNT = "alerts-test";

/** The text of the alerts unit `name` for `ACCOUNT`. */
function rendered(name: string): string {
	const unit = alertsUnitFiles(ACCOUNT).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

// D-117 (3): the `main` watcher's entries reach the service as a credential, loaded from root's folder.
test("limen-alerts.service renders as its golden text: a oneshot run of /usr/bin/node on the alerts account", () => {
	assert.equal(
		rendered(ALERTS_SERVICE),
		[
			"# Written by /opt/limen/seat/alerts.ts install; seat/deploy.ts rewrites it at each deployment.",
			"[Unit]",
			"Description=Limen alerts: one ntfy line for each failed job and long start-queue wait",
			"",
			"[Service]",
			"Type=oneshot",
			"User=alerts-test",
			"ExecStart=/usr/bin/node /opt/limen/seat/alerts.ts run",
			// D-108: the relay refuses the seat's IPv6 sender for its daily quota, so Node tries its IPv4 address first.
			"Environment=NODE_OPTIONS=--dns-result-order=ipv4first",
			"LoadCredential=topic:/etc/limen/alerts-topic",
			"LoadCredential=watch:/etc/limen/watch",
			"StateDirectory=limen-alerts",
			"StateDirectoryMode=0700",
			"TimeoutStartSec=120",
			"NoNewPrivileges=yes",
			"ProtectSystem=strict",
			"ProtectHome=read-only",
			"PrivateTmp=yes",
			"",
		].join("\n"),
	);
});

test("limen-alerts.timer renders as its golden text: every minute, from boot", () => {
	assert.equal(
		rendered(ALERTS_TIMER),
		[
			"# Written by /opt/limen/seat/alerts.ts install; seat/deploy.ts rewrites it at each deployment.",
			"[Unit]",
			"Description=Run the Limen alerts every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitActiveSec=1min",
			"AccuracySec=1s",
			"Unit=limen-alerts.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

// Review round 1, F6: the header line was 103 characters.
test("T-10: every line of both alerts units is at most 100 characters", () => {
	const wide = [ALERTS_SERVICE, ALERTS_TIMER]
		.flatMap((name) => rendered(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("an account name that is not a system account name is refused before a unit holds it", () => {
	assert.throws(() => alertsUnits("Alerts Test"), /account/);
});

/** The text of the owner channel's unit `name` for `OWNER`. */
function owner(name: string): string {
	const unit = ownerChannelUnitFiles(OWNER).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

const OWNER = "owner-test";

// R-055, B1″: the token and root's entries reach the service as credentials; its umask leaves the copies read-only.
test("limen-owner-channel.service renders as its golden text: a oneshot run on its account with umask 0022 and the copies' folder writable", () => {
	assert.equal(
		owner(OWNER_SERVICE),
		[
			"# Written by /opt/limen/seat/owner-channel.ts install; seat/deploy.ts writes it again at each tag.",
			"[Unit]",
			"Description=Limen owner channel: publish main of each project by the coverage rule",
			"",
			"[Service]",
			"Type=oneshot",
			"User=owner-test",
			"UMask=0022",
			"ExecStart=/usr/bin/node /opt/limen/seat/owner-channel.ts run",
			"LoadCredential=token:/etc/limen/owner-token",
			"LoadCredential=owner:/etc/limen/owner",
			"StateDirectory=limen-owner-channel",
			"StateDirectoryMode=0700",
			"ReadWritePaths=/var/lib/limen/published",
			"TimeoutStartSec=300",
			"NoNewPrivileges=yes",
			"ProtectSystem=strict",
			"ProtectHome=read-only",
			"PrivateTmp=yes",
			"",
		].join("\n"),
	);
});

test("limen-owner-channel.timer renders as its golden text: every minute, from boot", () => {
	assert.equal(
		owner(OWNER_TIMER),
		[
			"# Written by /opt/limen/seat/owner-channel.ts install; seat/deploy.ts writes it again at each tag.",
			"[Unit]",
			"Description=Run the Limen owner channel every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitActiveSec=1min",
			"AccuracySec=1s",
			"Unit=limen-owner-channel.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both owner channel units is at most 100 characters", () => {
	const wide = [OWNER_SERVICE, OWNER_TIMER]
		.flatMap((name) => owner(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("an owner channel account name that is not a system account name is refused before a unit holds it", () => {
	assert.throws(() => ownerChannelUnits("Owner Test"), /account/);
});

/** The text of the GitHub poller's unit `name`. */
function github(name: string): string {
	const unit = githubUnitFiles().find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

// T-03: the poller's settings come from root's file, so the service loads no environment file.
test("limen-github.service renders as its golden text: a oneshot poll by root's Node on the poller's account, with no EnvironmentFile=", () => {
	assert.equal(
		github(GITHUB_SERVICE),
		[
			"# Written by /opt/limen/seat/github-setup.ts install, which writes it again at each run.",
			"[Unit]",
			"Description=Poll GitHub App comments for registered Limen projects",
			"After=network-online.target",
			"Wants=network-online.target",
			"",
			"[Service]",
			"Type=oneshot",
			"User=limen-github",
			"Environment=PATH=/usr/bin:/usr/local/bin",
			"ExecStart=/usr/bin/node /opt/limen/bin/limen github poll",
			"",
		].join("\n"),
	);
});

test("limen-github.timer renders as its golden text: a minute after boot and a minute after each poll ends", () => {
	assert.equal(
		github(GITHUB_TIMER),
		[
			"# Written by /opt/limen/seat/github-setup.ts install, which writes it again at each run.",
			"[Unit]",
			"Description=Poll GitHub App comments for Limen",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitInactiveSec=1min",
			"Persistent=true",
			"Unit=limen-github.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both GitHub poller units is at most 100 characters", () => {
	const wide = [GITHUB_SERVICE, GITHUB_TIMER]
		.flatMap((name) => github(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

/** The text of the research scan's or runner's unit `name` for `RESEARCH`. */
function research(name: string): string {
	const unit = researchUnitFiles(RESEARCH).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

const RESEARCH = "research-test";

// R-201 B4: the state folder and refused/ are readable by the agents' sweep, so the service's umask is 0022; it writes
// nothing outside its state folder but the spool, and sees no home.
test("limen-research-scan.service renders as its golden text: a oneshot scan on the research account that sees no home and writes only its state folder and the spool", () => {
	assert.equal(
		research(RESEARCH_SERVICE),
		[
			"# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each tag.",
			"[Unit]",
			"Description=Limen research: scan each request of the spool again, then queue or refuse it",
			"",
			"[Service]",
			"Type=oneshot",
			"User=research-test",
			"UMask=0022",
			"ExecStart=/usr/bin/node /opt/limen/seat/research-account.ts scan",
			"StateDirectory=limen-research",
			"StateDirectoryMode=0755",
			"ReadWritePaths=/var/spool/limen-research",
			"TimeoutStartSec=1320",
			"NoNewPrivileges=yes",
			"ProtectSystem=strict",
			"ProtectHome=yes",
			"PrivateTmp=yes",
			"",
		].join("\n"),
	);
});

// R-211 Change 4, Decision 3: a scan run fetches the sources of at most one collected run, each key within its time, so
// the unit's bound is the scan's own 120 s and one report's keys at their time each, from the registry.
test("the research scan's unit is stopped after 120 s plus research-sources times research-fetch-seconds, 1,320 s", () => {
	const bound = 120 + (limitValue("research-sources") * limitMilliseconds("research-fetch-seconds")) / 1000;
	assert.equal(bound, 1320);
	assert.ok(research(RESEARCH_SERVICE).split("\n").includes(`TimeoutStartSec=${bound}`));
});

// B6: a timer never starts a second run of its oneshot while one runs, so the scan takes one file at a time.
test("limen-research-scan.timer renders as its golden text: a minute after boot and a minute after each scan ends", () => {
	assert.equal(
		research(RESEARCH_TIMER),
		[
			"# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each tag.",
			"[Unit]",
			"Description=Run the Limen research scan every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitInactiveSec=1min",
			"Unit=limen-research-scan.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both research scan units is at most 100 characters", () => {
	const wide = [RESEARCH_SERVICE, RESEARCH_TIMER]
		.flatMap((name) => research(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

// R-210 Change 5, B18, T-43: the sandbox applies to the whole unit, the runner's own code included, so the runner
// writes only what its engine can: its state folder and the research stores; it sees no home, no spool and no published
// copy.
test("limen-research-run.service renders as its golden text: a oneshot run in a sandbox that writes only its state folder and the research stores and sees no home, spool or copy", () => {
	assert.equal(
		research(RESEARCH_RUN_SERVICE),
		[
			"# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each tag.",
			"[Unit]",
			"Description=Limen research: run one researcher or the judge of a queued question in a sandbox",
			"",
			"[Service]",
			"Type=oneshot",
			"User=research-test",
			"UMask=0077",
			"ExecStart=/usr/bin/node /opt/limen/seat/research-account.ts run",
			"StateDirectory=limen-research-run",
			"StateDirectoryMode=0700",
			"ReadWritePaths=-/var/lib/limen-research-auth",
			"InaccessiblePaths=-/var/spool/limen-research -/var/lib/limen/published",
			// research-run-minutes, 180 minutes.
			"TimeoutStartSec=10800",
			"ProtectSystem=strict",
			"ProtectHome=yes",
			"PrivateTmp=yes",
			"PrivateDevices=yes",
			"PrivateIPC=yes",
			"NoNewPrivileges=yes",
			"ProtectProc=invisible",
			"ProtectKernelTunables=yes",
			"ProtectKernelModules=yes",
			"ProtectKernelLogs=yes",
			"ProtectControlGroups=yes",
			"ProtectClock=yes",
			"ProtectHostname=yes",
			"RestrictSUIDSGID=yes",
			"RestrictNamespaces=yes",
			"LockPersonality=yes",
			"CapabilityBoundingSet=",
			"RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6",
			"",
		].join("\n"),
	);
});

test("limen-research-run.service sets no memory or CPU budget and no MemoryDenyWriteExecute=, which breaks Node's JIT", () => {
	const keys = research(RESEARCH_RUN_SERVICE)
		.split("\n")
		.map((line) => line.split("=", 1)[0]);
	assert.deepEqual(
		keys.filter((key) => ["MemoryMax", "MemoryHigh", "CPUQuota", "MemoryDenyWriteExecute"].includes(key ?? "")),
		[],
	);
});

// B6: a timer never starts a second run of its oneshot while one runs, so one engine runs at a time.
test("limen-research-run.timer renders as its golden text: a minute after boot and a minute after each run ends", () => {
	assert.equal(
		research(RESEARCH_RUN_TIMER),
		[
			"# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each tag.",
			"[Unit]",
			"Description=Run the Limen research runner every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitInactiveSec=1min",
			"Unit=limen-research-run.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both research runner units is at most 100 characters", () => {
	const wide = [RESEARCH_RUN_SERVICE, RESEARCH_RUN_TIMER]
		.flatMap((name) => research(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("the research units are the scan's service and timer, then the runner's", () => {
	assert.deepEqual(
		researchUnitFiles(RESEARCH).map((unit) => unit.file),
		[RESEARCH_SERVICE, RESEARCH_TIMER, RESEARCH_RUN_SERVICE, RESEARCH_RUN_TIMER],
	);
});

test("a research account name that is not a system account name is refused before a unit holds it", () => {
	assert.throws(() => researchUnits("Research Test"), /account/);
});

test("unitUser reads the account from the last User= of the [Service] section and nothing from another section", () => {
	assert.equal(unitUser("[Unit]\nUser=other\n\n[Service]\nUser=first\nUser=alerts-test\n"), ACCOUNT);
	assert.equal(unitUser("[Unit]\nUser=other\n\n[Service]\nType=oneshot\n"), undefined);
	assert.equal(unitUser(rendered(ALERTS_SERVICE)), ACCOUNT);
});

/** The step a tool joins to a failed placement of its units, as the alerts' install does. */
const RERUN = "run the same command again";

/** An empty unit folder of its own for the test `t`, removed after it. */
async function unitFolder(t: TestContext): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-units-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	return folder;
}

/**
 * The placement of the alerts' units in `folder`, run by `run`, which must fail: the Limen error it threw and that
 * error's cause, each by the fields a seat tool's failure shows.
 */
async function placementFailure(run: Runner, folder: string) {
	const thrown = await units.placeSystemUnits(run, folder, alertsUnitFiles(ACCOUNT), RERUN).then(
		() => assert.fail("the placement ended"),
		(error: unknown) => error,
	);
	assert.ok(thrown instanceof LimenError && thrown.cause instanceof LimenError, String(thrown));
	const { cause } = thrown;
	return {
		error: { class: thrown.class, code: thrown.code, next: thrown.next, message: thrown.message },
		cause: { class: cause.class, code: cause.code, message: cause.message },
	};
}

// R-226 Decision 2 (4), T-25 (1): the alerts', egress's, the GitHub module's, the owner channel's and the research
// account's installs place their system units through this one function, so each failure of it reads as one rule.
test("UNITS_INVALID: a placement whose verification fails keeps the code with class environment and the failure as its cause, with the fix of the units and the tool's step joined to the message", async (t) => {
	const folder = await unitFolder(t);
	const calls: string[] = [];
	const run: Runner = (argv) => {
		calls.push(argv.join(" "));
		return { status: 1, stdout: "", stderr: "limen-alerts.service: Unknown key name 'Typo'" };
	};
	const { error, cause } = await placementFailure(run, folder);
	const paths = [ALERTS_SERVICE, ALERTS_TIMER].map((file) => join(folder, file));
	assert.deepEqual(
		[error, cause.class, cause.code, calls, await readdir(folder)],
		[
			{
				class: "environment",
				code: "UNITS_INVALID",
				next: null,
				message: `${cause.message}; fix the units, then ${RERUN}`,
			},
			"environment",
			"UNITS_INVALID",
			[`systemd-analyze verify ${paths.join(" ")}`],
			[],
		],
	);
	assert.match(cause.message, /^systemd-analyze verify failed for .*Unknown key name 'Typo'/);
});

test("UNIT_FILE_UNREADABLE: a placement that cannot read a unit file keeps the code with class environment and the failure as its cause, with the fix of it and the tool's step joined to the message, and runs nothing", async (t) => {
	const folder = await unitFolder(t);
	await mkdir(join(folder, ALERTS_SERVICE));
	const calls: string[] = [];
	const run: Runner = (argv) => {
		calls.push(argv.join(" "));
		return { status: 0, stdout: "", stderr: "" };
	};
	const { error, cause } = await placementFailure(run, folder);
	assert.deepEqual(
		[error, cause.class, cause.code, calls],
		[
			{
				class: "environment",
				code: "UNIT_FILE_UNREADABLE",
				next: null,
				message: `${cause.message}; fix it, then ${RERUN}`,
			},
			"environment",
			"UNIT_FILE_UNREADABLE",
			[],
		],
	);
	assert.ok(cause.message.startsWith(`cannot read ${join(folder, ALERTS_SERVICE)}: EISDIR`), cause.message);
});
